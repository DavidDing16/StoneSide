/*
 * 留一手 · W4. A small custom CPU evaluator for b10c128 (model v8, inputs v7).
 * Layout is channels-last. Inner convolutions use Winograd F(4x4,3x3).
 * All memory is statically allocated once per worker. No libc or runtime imports.
 */
#include <wasm_simd128.h>
#include <stdint.h>

#define EXPORT(name) __attribute__((export_name(#name)))
#define ALIGN __attribute__((aligned(16)))
#define COUNT (19*19)
#define DENSE 120679
#define FILTER 2875392
#define CH 128
#define TILES 28
#define STEP 8
typedef float four __attribute__((vector_size(16)));
static inline four vec(const float *a){return (four)wasm_v128_load(a);}
static inline void put(float *a,four x){wasm_v128_store(a,(v128_t)x);}
static inline four dup(float x) {return (four)wasm_f32x4_splat(x);}
static inline four relu(four x){return (four)wasm_f32x4_pmax((v128_t)x,wasm_f32x4_splat(0));}
static inline four madd(four a,four b,four c) {
#ifdef __wasm_relaxed_simd__
    return (four)wasm_f32x4_relaxed_madd((v128_t)a,(v128_t)b,(v128_t)c);
#else
    return a*b+c;
#endif
}

static uint16_t raw[DENSE+FILTER] ALIGN;
static float weights[DENSE] ALIGN, packed[FILTER*4] ALIGN;
static float in[22*COUNT] ALIGN, params[19] ALIGN;
static float policy[COUNT+1] ALIGN, val[7] ALIGN, owner[COUNT] ALIGN;
static float residual[CH*COUNT] ALIGN, block[CH*COUNT] ALIGN, mid[CH*COUNT] ALIGN;
static float ti[36*TILES*CH] ALIGN, to[36*TILES*CH] ALIGN;
static float pool[96] ALIGN, bias[128] ALIGN;
EXPORT(model) uint16_t *model(void){return raw;}
EXPORT(input) float *input(void){return in;}
EXPORT(globals) float *globals(void){return params;}
EXPORT(logits) float *logits(void){return policy;}
EXPORT(value) float *value(void){return val;}
EXPORT(area) float *area(void){return owner;}

static float expand(uint16_t bits) {
    int exp=(bits>>10)&31, mantissa=bits&1023;
    if(!exp) return (bits&32768 ? -1.f:1.f)*(1.f/16777216.f)*mantissa;
    union {uint32_t i; float f;} f;
    f.i=((uint32_t)(bits&32768)<<16) | ((exp+112)<<23) | (mantissa<<13);
    return f.f;
}
static inline void filterTransform(float *v,float a,float b,float c) {
    v[0]=a*.25f;
    v[1]=-(a+b+c)*(1.f/6);
    v[2]=(b-a-c)*(1.f/6);
    v[3]=(a+2*b+4*c)*(1.f/24);
    v[4]=(a-2*b+4*c)*(1.f/24);
    v[5]=c;
}
EXPORT(setup) int setup(void) {
    for(int i=0;i<DENSE;i++) weights[i]=expand(raw[i]);
    const uint16_t *p=raw+DENSE;
    float *q=packed;
    for(int layer=0;layer<20;layer++){
        int channels=(layer==9 || layer==15)?96:128;
        int size=channels*128;
        for(int ob=0;ob<128;ob+=STEP) for(int ic=0;ic<channels;ic++) {
            for(int oc=ob;oc<ob+STEP;oc++){
                float tmp[3][6],u[6];
                for(int y=0;y<3;y++) {
                    const uint16_t *w=p+ic*128+oc+y*size*3;
                    filterTransform(tmp[y],expand(w[0]),expand(w[size]),expand(w[size*2]));
                }
                for(int x=0;x<6;x++) {
                    filterTransform(u,tmp[0][x],tmp[1][x],tmp[2][x]);
                    for(int y=0;y<6;y++) q[(y*6+x)*size+ob*channels+ic*STEP+(oc-ob)]=u[y];
                }
            }
        }
        p+=9*size;
        q+=36*size;
    }
    return p-raw;
}

static inline void inputTrans(four *v, four a, four b, four c, four d, four e, four f){
    four be=d-b*4.f, ce=e-c*4.f, cd=e-c, db=(d-b)*2.f;
    v[0]=a*4.f+e-c*5.f;
    v[1]=ce+be;
    v[2]=ce-be;
    v[3]=cd+db;
    v[4]=cd-db;
    v[5]=b*4.f+f-d*5.f;
}
static inline void outputTrans(four *v, four a, four b, four c, four d, four e, four f){
    four p=b+c, q=b-c, r=d+e, s=d-e;
    v[0]=a+p+r;
    v[1]=q+s*2.f;
    v[2]=p+r*4.f;
    v[3]=f+q+s*8.f;
}
static void lower(int n, int nc, const float* src,int tileCount) {
    int tile=0;
    for(int sy=-1;sy<n-1;sy+=4) for(int sx=-1;sx<n-1;sx+=4,tile++) {
        int index[6][6];
        for(int y=0;y<6;y++) for(int x=0;x<6;x++) {
            int row=sy+y, col=sx+x;
            index[y][x]=(unsigned)row<(unsigned)n && (unsigned)col<(unsigned)n ? (row*n+col)*nc : -1;
        }
        for(int c=0;c<nc;c+=4) {
            four tmp[6][6], v[6];
            for(int y=0;y<6;y++) {
                for(int x=0;x<6;x++) v[x]=index[y][x]>=0 ? vec(src+index[y][x]+c):dup(0);
                inputTrans(tmp[y],v[0],v[1],v[2],v[3],v[4],v[5]);
            }
            float *dest=ti+tile*nc+c;
            for(int x=0;x<6;x++){
                inputTrans(v,tmp[0][x],tmp[1][x],tmp[2][x],tmp[3][x],tmp[4][x],tmp[5][x]);
                for(int y=0;y<6;y++) put(dest+(y*6+x)*tileCount*nc,v[y]);
            }
        }
    }
}

// Each group of 8 channels shares a tight contiguous panel of transformed filters.
// Select a row count that divides the number of tiles on common boards.
static inline __attribute__((always_inline)) void kernel(int nc,int tileCount,const float *w,int height) {
    for(int plane=0;plane<36;plane++){
        const float *a=ti+plane*tileCount*nc;
        float *dst=to+plane*tileCount*128;
        for(int col=0;col<128;col+=8,w+=nc*8){
            for(int tile=0;tile<tileCount;tile+=height) {
                const float *x=a+tile*nc;
                four acc[5][2];
                #pragma clang loop unroll(full)
                for(int t=0;t<height;t++) acc[t][0]=acc[t][1]=dup(0);
                for(int k=0;k<nc;k++) {
                    four p0=vec(w+k*8), p1=vec(w+k*8+4);
                    #pragma clang loop unroll(full)
                    for(int t=0;t<height;t++){
                        four r=dup(x[k+nc*t]);
                        acc[t][0]=madd(p0,r,acc[t][0]);
                        acc[t][1]=madd(p1,r,acc[t][1]);
                    }
                }
                float *p=dst+tile*128+col;
                #pragma clang loop unroll(full)
                for(int t=0;t<height;t++){
                    put(p+t*128,acc[t][0]);put(p+t*128+4,acc[t][1]);
                }
            }
        }
    }
}
static void upper(int n,float *dst,int add,int tileCount){
    int tile=0, step=128*tileCount;
    for(int sy=0;sy<n;sy+=4) for(int sx=0;sx<n;sx+=4,tile++){
        for(int c=0;c<128;c+=4){
            four tmp[6][4],v[4];
            const float *src=to+tile*128+c;
            for(int y=0;y<6;y++,src+=6*step)
                outputTrans(tmp[y],vec(src),vec(src+step),vec(src+2*step),vec(src+3*step),vec(src+4*step),vec(src+5*step));
            for(int x=0;x<4&&sx+x<n;x++) {
                outputTrans(v,tmp[0][x],tmp[1][x],tmp[2][x],tmp[3][x],tmp[4][x],tmp[5][x]);
                for(int y=0;y<4&&sy+y<n;y++){
                    float *p=dst+((sy+y)*n+sx+x)*128+c;
                    put(p,add?vec(p)+v[y]:v[y]);
                }
            }
        }
    }
}

static const float* conv3(int n,int nc,const float *src,const float *w,float *dst,int add){
    int cols=(n+3)/4, tileCount=cols*cols;
    if(cols==1) tileCount=4;
    lower(n,nc,src,tileCount);
    if(cols==3)kernel(nc,tileCount,w,3);
    else if(cols==5)kernel(nc,tileCount,w,5);
    else kernel(nc,tileCount,w,4);
    upper(n,dst,add,tileCount);
    return w+36*nc*128;
}

static void dense(const float *x,const float *w,int count,int m,float *y,const float *b) {
    for(int i=0;i<m;i++) y[i]=b?b[i]:0.f;
    for(int k=0;k<count;k++) for(int i=0;i<m;i++) y[i]+=x[k]*w[k*m+i];
}
static const float* activate(const float *x,const float *w,float *y,int count,int m,int inc,const float *extra){
    for(int i=0;i<count;i++,x+=inc,y+=m) for(int j=0;j<m;j+=4) {
        four v=vec(x+j);
        if(extra) v+=vec(extra+j);
        put(y+j,relu(v*vec(w+j)+vec(w+m+j)));
    }
    return w+2*m;
}
static void pool32(const float *x,int n,int isValue){
    for(int c=0;c<32;c+=4){
        four sum=dup(0), mx=dup(0);
        for(int k=0;k<n*n;k++){
            four v=vec(x+32*k+c);
            sum+=v;
            mx=(four)wasm_f32x4_pmax((v128_t)mx,(v128_t)v);
        }
        sum=sum*(1.f/(n*n));
        put(pool+c,sum);
        put(pool+32+c,sum*((n-14)*.1f));
        put(pool+64+c,isValue?sum*((n-14)*(n-14)*.01f-.1f):mx);
    }
}
static const float* first(int n,const float *w){
    const float *global=w+5*5*22*128;
    dense(params,global,19,128,bias,0);
    for(int i=0;i<n*n;i++) for(int c=0;c<128;c+=4) put(residual+i*128+c,vec(bias+c));
    // Input planes are binary and sparse.
    for(int y=0;y<n;y++) for(int x=0;x<n;x++) for(int f=0;f<22;f++) if(in[(y*n+x)*22+f]!=0){
        for(int ky=0;ky<5;ky++){
            int oy=y+2-ky;
            if((unsigned)oy>=(unsigned)n)continue;
            for(int kx=0;kx<5;kx++){
                int ox=x+2-kx;
                if((unsigned)ox>=(unsigned)n)continue;
                float *out=residual+(oy*n+ox)*128;
                const float *add=w+((ky*5+kx)*22+f)*128;
                for(int c=0;c<128;c+=4) put(out+c,vec(out+c)+vec(add+c));
            }
        }
    }
    return global+19*128;
}
// Shared 1x1 convolution for policy, its global branch, and value.
static void heads(int m,const float *w){
    for(int i=0;i<m;i++){
        const float *x=block+i*128;
        float *y=mid+i*96;
        for(int c=0;c<96;c+=16){
            four a=dup(0),b=dup(0),d=dup(0),e=dup(0);
            for(int k=0;k<128;k++){
                four s=dup(x[k]);
                const float *p=w+96*k+c;
                a=madd(s,vec(p),a);b=madd(s,vec(p+4),b);
                d=madd(s,vec(p+8),d);e=madd(s,vec(p+12),e);
            }
            put(y+c,a);put(y+c+4,b);put(y+c+8,d);put(y+c+12,e);
        }
    }
}
static float dot(const float *x,const float *w,int m){
    four a=dup(0);
    for(int i=0;i<m;i+=4) a=madd(vec(x+i),vec(w+i),a);
    return a[0]+a[1]+a[2]+a[3];
}
EXPORT(run) int run(int n){
    if(n<1||n>19) return -1;
    int size=n*n;
    const float *d=first(n,weights);
    const float *w=packed;
    for(int layer=0;layer<10;layer++){
        d=activate(residual,d,block,size,128,128,0);
        w=conv3(n,128,block,w,mid,0);
        if(layer==4||layer==7){
            d=activate(mid+96,d,block,size,32,128,0);
            pool32(block,n,0);
            dense(pool,d,96,96,bias,0);d+=96*96;
            d=activate(mid,d,block,size,96,128,bias);
            w=conv3(n,96,block,w,residual,1);
        } else {
            d=activate(mid,d,block,size,128,128,0);
            w=conv3(n,128,block,w,residual,1);
        }
    }
    d=activate(residual,d,block,size,128,128,0);
    heads(size,d);d+=128*96;
    d=activate(mid+32,d,block,size,32,96,0);
    pool32(block,n,0);
    dense(pool,d,96,32,bias,0);d+=96*32;
    d=activate(mid,d,block,size,32,96,bias);
    for(int i=0;i<size;i++) policy[i]=dot(block+i*32,d,32);
    d+=32;
    policy[size]=dot(pool,d,96);d+=96;
    d=activate(mid+64,d,block,size,32,96,0);
    pool32(block,n,1);
    dense(pool,d,96,80,bias,d+96*80);d+=96*80+80;
    for(int i=0;i<80;i++) if(bias[i]<0) bias[i]=0;
    dense(bias,d,80,3,val,d+80*3);d+=80*3+3;
    dense(bias,d,80,4,val+3,d+80*4);d+=80*4+4;
    for(int i=0;i<size;i++) owner[i]=dot(block+i*32,d,32);
    d+=32;
    return d-weights;
}

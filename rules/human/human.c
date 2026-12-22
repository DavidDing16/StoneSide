// 19x19 humanv0 policy-only, single-thread WASM SIMD. Shared transforms from full/infer.c.
#include "kernels.h"
static float inner[192*COUNT] ALIGN, conv[192*COUNT] ALIGN, tmp[192*COUNT] ALIGN;
static float pooled[192] ALIGN, add[384] ALIGN;
static int isPool(int j){return j>=2 && j<=14 && j%3==2;}

// Mish(x) = x * (e^(2x) + 2e^x) / (e^(2x) + 2e^x + 2).
static inline four mish(four x){
    four y=(four)wasm_f32x4_max((v128_t)x,wasm_f32x4_splat(-18));
    y=(four)wasm_f32x4_min((v128_t)y,wasm_f32x4_splat(10));
    four k=(four)wasm_f32x4_nearest((v128_t)(y*1.44269504f));
    four r=madd(k,dup(-.69314718056f),y);
    four p=madd(r,dup(1.f/720),dup(1.f/120));
    p=madd(p,r,dup(1.f/24));p=madd(p,r,dup(1.f/6));p=madd(p,r,dup(.5));
    p=madd(p,r,dup(1));p=madd(p,r,dup(1));
    four e=p*(four)wasm_i32x4_shl(wasm_i32x4_trunc_sat_f32x4((v128_t)(k+127.f)),23);
    four a=e*(e+2.f);
    return x*a/(a+2.f);
}
static const float* act(const float *x,const float *w,float *y,int m,int stride,const float *b){
    for(int i=0;i<COUNT;i++,x+=stride,y+=m)for(int j=0;j<m;j+=4){
        four v=vec(x+j);
        if(b)v+=vec(b+j);
        put(y+j,mish(madd(v,vec(w+j),vec(w+m+j))));
    }
    return w+2*m;
}
static void pool(const float *x,int m){
    for(int j=0;j<m;j+=4){
        four s=dup(0),mx=dup(-1e20f);
        for(int i=0;i<COUNT;i++){
            four a=vec(x+i*m+j);
            s+=a;mx=(four)wasm_f32x4_pmax((v128_t)mx,(v128_t)a);
        }
        s*=1.f/COUNT;
        put(pooled+j,s);put(pooled+m+j,.5f*s);put(pooled+2*m+j,mx);
    }
}
// Output panels are arranged as [out/8,in,8]. Reuse each filter over 4 rows.
static const float* point(const float *x,const float *w,float *dest,int n,int m,int plus){
    for(int col=0;col<m;col+=8,w+=n*8){
        for(int pos=0;pos<360;pos+=4){
            four a[4],b[4];
            #pragma clang loop unroll(full)
            for(int i=0;i<4;i++)a[i]=b[i]=dup(0);
            for(int k=0;k<n;k++){
                four v=vec(w+k*8),u=vec(w+k*8+4);
                #pragma clang loop unroll(full)
                for(int i=0;i<4;i++){
                    four r=dup(x[(pos+i)*n+k]);
                    a[i]=madd(r,v,a[i]); b[i]=madd(r,u,b[i]);
                }
            }
            #pragma clang loop unroll(full)
            for(int i=0;i<4;i++){
                float *p=dest+(pos+i)*m+col;
                put(p,plus?a[i]+vec(p):a[i]);
                put(p+4,plus?b[i]+vec(p+4):b[i]);
            }
        }
        float *p=dest+360*m+col;
        four a=dup(0),b=dup(0);
        for(int k=0;k<n;k++){
            four r=dup(x[360*n+k]);
            a=madd(r,vec(w+k*8),a);b=madd(r,vec(w+k*8+4),b);
        }
        put(p,plus?a+vec(p):a);put(p+4,plus?b+vec(p+4):b);
    }
    return w;
}
EXPORT(run) int run(int rank){
    if(rank<1||rank>9)return -1;
    const float *d=weights+9*22*384,*w=packed;
    dense(params,d,19,384,add,d+(19+rank-1)*384);d+=(19+9)*384;
    for(int i=0;i<COUNT;i++)for(int j=0;j<384;j+=4)put(residual+i*384+j,vec(add+j));
    for(int y=0;y<19;y++)for(int x=0;x<19;x++)for(int k=0;k<22;k++)if(in[(y*19+x)*22+k]){
        for(int a=0;a<3;a++)for(int b=0;b<3;b++){
            int yy=y+1-a,xx=x+1-b;
            if((unsigned)xx>=19||(unsigned)yy>=19)continue;
            float *p=residual+(yy*19+xx)*384;
            const float *f=weights+((a*3+b)*22+k)*384;
            for(int j=0;j<384;j+=4)put(p+j,vec(p+j)+vec(f+j));
        }
    }
    for(int j=0;j<18;j++){
        d=act(residual,d,block,384,384,0);
        d=point(block,d,inner,384,192,0);
        for(int t=0;t<2;t++){
            d=act(inner,d,tmp,192,192,0);
            w=conv3(19,192,tmp,w,conv,0);
            if(t==0&&isPool(j)){
                d=act(conv+128,d,tmp,64,192,0); pool(tmp,64);
                dense(pooled,d,192,128,add,0); d+=192*128;
                d=act(conv,d,tmp,128,192,add);
                w=conv3(19,128,tmp,w,inner,1);
            }else{
                d=act(conv,d,tmp,192,192,0);
                w=conv3(19,192,tmp,w,inner,1);
            }
        }
        d=act(inner,d,tmp,192,192,0);
        d=point(tmp,d,residual,192,384,1);
    }
    d=act(residual,d,block,384,384,0);
    d=point(block,d,inner,384,96,0);
    d=act(inner+48,d,tmp,48,96,0);pool(tmp,48);
    dense(pooled,d,144,48,add,0);d+=144*48;
    d=act(inner,d,tmp,48,96,add);
    for(int i=0;i<COUNT;i++)policy[i]=dot(tmp+i*48,d,48);
    d+=48;
    policy[COUNT]=dot(pooled,d,144)+d[144];
    return (w==packed+4*FILTER && d+145==weights+DENSE)?1:0;
}

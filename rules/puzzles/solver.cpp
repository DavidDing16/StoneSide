// Exhaustive bounded capture-Go solver for 5x5 and 7x7 positions.
// All legal replies are considered. A threat may be ignored only if
// the opponent then wins on the very next move. Stalemate is a draw.
// Standalone C++17, standard library only.
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <iostream>
#include <limits>
#include <random>
#include <stdexcept>
#include <string>
#include <vector>
#ifdef _MSC_VER
#include <intrin.h>
#endif

using namespace std;
using Bits = uint64_t;
inline Bits first(Bits x) { return x & (0-x); }
inline bool many(Bits x) { return x&(x-1); }
inline int pos(Bits x) {
#ifdef _MSC_VER
    unsigned long i=0; _BitScanForward64(&i,x); return int(i);
#else
    return __builtin_ctzll(x);
#endif
}
inline int countBits(Bits x) {
#ifdef _MSC_VER
    return int(__popcnt64(x));
#else
    return __builtin_popcountll(x);
#endif
}
struct Groups {
    Bits one=0, two=0, safe=0, three=0;
    bool dead=false;
};
struct Entry {
    Bits b,w;
    unsigned minWin,maxLose;
};
struct RangeStop { };
struct Engine {
    int n;
    Bits all,left=0,right,edges,corners;
    static constexpr size_t cap=1<<20;
    vector<Entry> cache;
    uint64_t nodes=0, limit=0;
    Engine(int n):n(n),cache(cap) {
        if(n<3 || n>7) throw runtime_error("Only 3..7 are supported");
        all=(Bits(1)<<(n*n))-1;
        for(int i=0;i<n;i++) left|=Bits(1)<<(i*n);
        right=left<<(n-1);
        Bits row=(Bits(1)<<n)-1,rows=row|(row<<(n*n-n));
        edges=left|right|rows; corners=(left|right)&rows;
    }
    Bits adj(Bits x) const {
        return ((x<<n)|(x>>n)|((x&~left)>>1)|((x&~right)<<1))&all;
    }
    Bits group(Bits seeds, Bits mask) const {
        while(true) {
            Bits add=adj(seeds)&mask&~seeds;
            if(!add)return seeds;
            seeds|=add;
        }
    }
    Groups scan(Bits self,Bits empty) const {
        Groups g;
        for(Bits a=self;a;) {
            Bits c=group(first(a),self),l=adj(c)&empty;
            if(!l) g.dead=true;
            else if(!many(l)) g.one|=l;
            else {
                g.safe|=l;
                Bits rest=l&(l-1);
                if(!many(rest)) g.two|=l;
                else if(!many(rest&(rest-1))) g.three|=l;
            }
            a^=c;
        }
        return g;
    }
    // Placement is legal if it captures, touches an empty neighbour, or
    // connects to a string with another liberty. Safe also encodes that last case.
    Bits legal(Bits b,Bits w) const {
        Bits e=all&~(b|w);
        return (adj(e)&e)|scan(b,e).safe|scan(w,e).one;
    }
    // One colour is trying to force a capture within k of its own turns.
    // b denotes the attacker here and need not be the black stones.
    template<bool attacking> bool solve(Bits b,Bits w,int k) {
        if(++nodes>limit && limit) throw RangeStop{};
        if(k<=0) return false;
        constexpr Bits mark=attacking?0:(Bits(1)<<63);
        Bits key=b|mark;
        Bits z=(key^((w<<1)+(w>>17)+0x9e3779b97f4a7c15ull));
        z=(z^(z>>27))*0x94d049bb133111ebull;
        z^=z>>29;
        Entry &v=cache[z&(cap-1)];
        if(v.b==key && v.w==w) {
            if(v.minWin && v.minWin<=unsigned(k)) return true;
            if(v.maxLose>=unsigned(k)) return false;
        }
        bool yes=search<attacking>(b,w,k);
        if(v.b!=key || v.w!=w) v={key,w,0,0};
        if(yes) v.minWin=unsigned(k);
        else v.maxLose=unsigned(k);
        return yes;
    }
    template<bool attacking> bool search(Bits b,Bits w,int k) {
        Bits me=attacking?b:w,them=attacking?w:b;
        Bits e=all&~(me|them);
        Groups opp=scan(them,e);
        if(opp.one) return attacking;  // A legal capture wins instantly.
        if(attacking && k==1) return false;
        Groups own=scan(me,e);
        Bits moves=(adj(e)&e)|own.safe;
        if(!moves) return false; // No legal play for side to move = draw.
        if(own.one) {
            // Only this point can save every atari. With distinct liberties,
            // or no legal extension, a capture is unavoidable next turn.
            if(many(own.one) || !(own.one&moves)) return !attacking;
            moves=own.one;
        }
        // Move ordering only, never a filter. Counter-ataris first.
        Bits order[]={opp.two,own.two,opp.three,own.three,all};
        for(Bits priority:order) {
            for(Bits m=moves&priority;m;m&=m-1) {
                Bits q=first(m);
                bool ok=attacking?solve<false>(b|q,w,k-1):solve<true>(b,w|q,k);
                if(ok==attacking)return attacking;
            }
            moves&=~priority;
            if(!moves)break;
        }
        return !attacking;
    }
    bool winAfter(Bits b,Bits w,Bits q,int k) {
        if(k<=0) return false;
        if(scan(w,all&~(b|w)).one&q)return true;
        return k>1 && solve<false>(b|q,w,k-1);
    }
    Bits winning(Bits b,Bits w,int k) {
        if(k<1) return 0;
        Bits opts=legal(b,w),wins=0;
        for(Bits m=opts;m;m&=m-1) {
            Bits q=first(m);
            if(winAfter(b,w,q,k))wins|=q;
        }
        return wins;
    }
    int distance(Bits b,Bits w,int top=9) {
        for(int k=1;k<=top;k++) if(solve<true>(b,w,k))return k;
        return 0;
    }
    int captures(Bits w,Bits e,Bits q) const {
        int s=0;
        for(Bits a=adj(q)&w;a;) {
            Bits c=group(first(a),w);
            if((adj(c)&e)==q)s+=countBits(c);
            a&=~c;
        }
        return s;
    }
    int score(Bits b,Bits w,Bits q) const {
        Bits e=all&~(b|w),a=adj(q);
        Groups og=scan(w,e),bg=scan(b,e);
        if(og.one&q) return 100000+captures(w,e,q);
        int v=0;
        if(bg.one&q) v+=3000+300*captures(b,e,q);
        if(og.two&q) v+=600;
        if(bg.two&q) v+=260;
        if(og.three&q) v+=60;
        // Prefer a local counterattack or extending a weak group to tenuki.
        v+=20*countBits(a&b)+35*countBits(a&w);
        Bits grp=group(q,b|q);
        int libs=countBits(adj(grp)&e&~q);
        if(libs<2) v-=1800;
        else v+=6*min(4,libs);
        return v;
    }
    Bits choose(Bits b,Bits w,Bits opts) const {
        int maxv=numeric_limits<int>::min();
        Bits best=0;
        for(Bits m=opts;m;m&=m-1) {
            Bits q=first(m);
            int v=score(b,w,q);
            if(v>maxv){maxv=v;best=q;}
        }
        return best;
    }
    // For a correct move, minimize the remaining black budget. Then find
    // every white reply which exhausts that budget. A losing black move
    // instead gets the fastest proved white win where available, then a
    // move refuting the requested bound.
    struct Result { Bits white=0; int bdist=0,wdist=0; };
    Result response(Bits b,Bits w,Bits q,int k, bool seekWhite) {
        Bits e=all&~(b|w);
        if(scan(w,e).one&q)return {0,1,0};
        b|=q;
        Bits opts=legal(w,b);
        if(!opts)return {};
        Bits now=scan(b,e&~q).one;
        if(now)return {choose(w,b,now),0,1};
        for(int r=1;r<k;r++) {
            if(!solve<false>(b,w,r))continue;
            Bits best=0;
            for(Bits m=opts;m;m&=m-1) {
                Bits j=first(m);
                if(!solve<true>(b,w|j,r-1))best|=j;
            }
            if(!best) throw runtime_error("No best white reply");
            return {choose(w,b,best),r+1,0};
        }
        if(seekWhite) {
            int bound=max(k-1,2);
            int p=distance(w,b,bound);
            if(p)return {choose(w,b,winning(w,b,p)),0,p};
        }
        Bits survive=0;
        for(Bits m=opts;m;m&=m-1) {
            Bits j=first(m);
            if(!solve<true>(b,w|j,k-1))survive|=j;
        }
        if(!survive) throw runtime_error("No white refutation");
        return {choose(w,b,survive),0,0};
    }
    string str(Bits b,Bits w) const {
        string s;
        for(int i=0;i<n*n;i++) {
            Bits x=Bits(1)<<i;
            s+=(b&x)?'X':((w&x)?'O':'.');
        }
        return s;
    }
    string coord(Bits q) const {
        return q?string(1,char('A'+pos(q)%n))+to_string(n-pos(q)/n):"-";
    }
    struct Line {
        string moves="",flags="";
        int quiet=0,forced=0,unique=0;
    };
    Line mainline(Bits b,Bits w,int k) {
        Line out;
        while(k>=1) {
            Bits opts=winning(b,w,k);
            if(!opts) throw runtime_error("No winning answer");
            Bits q=choose(b,w,opts);
            Bits e=all&~(b|w);
            bool force=scan(b,e).one!=0,quiet=k>1 && !scan(w,e&~q).one;
            out.forced+=force;
            out.quiet+=quiet;
            out.unique+=!many(opts);
            out.flags+=to_string(countBits(opts));
            out.flags+=force?'!':(quiet?'~':'+');
            out.moves+=coord(q);
            if(k==1)break;
            auto r=response(b,w,q,k,false);
            if(r.bdist!=k) throw runtime_error("Incorrect distance");
            b|=q;w|=r.white;
            out.moves+=coord(r.white);k--;
        }
        return out;
    }
    // Compact node output. Every legal black play gets a reply and a proof
    // classification. Recursing on every accepted move prevents line-lock.
    void book(Bits b,Bits w,int k,vector<string>&seen) {
        string s=str(b,w);
        if(find(seen.begin(),seen.end(),s)!=seen.end())return;
        seen.push_back(s);
        Bits opts=legal(b,w);
        int minDist=distance(b,w,k);
        if(!minDist)throw runtime_error("Unsolvable book node");
        Bits best=choose(b,w,winning(b,w,minDist));
        string a=s+" "+to_string(k)+" "+to_string(pos(best));
        vector<pair<Bits,Bits>>next;
        for(Bits m=opts;m;m&=m-1) {
            Bits q=first(m);
            Result r=response(b,w,q,k,true);
            a+=" "+to_string(pos(q))+","+to_string(r.white?pos(r.white):-1)+","+to_string(r.bdist)+","+to_string(r.wdist);
            if(r.bdist>1)next.push_back({b|q,w|r.white});
        }
        cout<<a<<'\n';
        for(auto pr:next)book(pr.first,pr.second,k-1,seen);
    }
};

static void sample(int argc,char **argv) {
    if(argc<10)throw runtime_error("sample n k minpairs maxpairs seed trials maxnodes limit [shape]");
    int n=stoi(argv[2]),k=stoi(argv[3]),minpairs=stoi(argv[4]),maxpairs=stoi(argv[5]);
    mt19937 rng(stoul(argv[6]));
    int trials=stoi(argv[7]),maxnodes=stoi(argv[8]),wanted=stoi(argv[9]);
    int mode=argc>10?stoi(argv[10]):0;
    Engine eng(n);
    int matches=0,capped=0,valid=0;
    uint64_t calls=0;
    auto start=chrono::steady_clock::now();
    for(int t=0;t<trials && matches<wanted;t++){
        int pairs=minpairs+int(rng()%(maxpairs-minpairs+1));
        Bits b=0,w=0;
        auto draw=[&](Bits mask)->Bits {
            if(!mask)return 0;
            int r=int(rng()%countBits(mask));
            while(r--)mask&=mask-1;
            return first(mask);
        };
        Bits land=eng.all;
        if(mode==1) {
            // Corner wedge
            land=0;
            for(int y=0;y<n;y++)for(int x=0;x<n;x++)if(x+y<=n)land|=Bits(1)<<(y*n+x);
        } else if(mode==2) {
            land=(Bits(1)<<(n*(n-2)))-1;
        }
        if(countBits(land)<pairs*2)continue;
        for(int j=0;j<pairs*2;j++) {
            Bits free=land&~(b|w);
            Bits near=eng.adj(b|w)&free;
            Bits q=draw(near && rng()%100<85?near:free);
            if(j%2) w|=q;
            else b|=q;
        }
        Bits e=eng.all&~(b|w);
        auto bg=eng.scan(b,e),wg=eng.scan(w,e);
        if(bg.dead||wg.dead||wg.one||many(bg.one))continue;
        if(k>=3 && bg.one && rng()%5)continue;
        valid++;
        calls+=eng.nodes;
        eng.limit=maxnodes;
        eng.nodes=0;
        try {
            if(eng.distance(b,w,k)!=k)continue;
            Bits wins=eng.winning(b,w,k);
            if(!wins || many(wins))continue;
            auto line=eng.mainline(b,w,k);
            cout<<eng.str(b,w)<<" "<<2*k-1<<" "<<line.moves<<" "<<line.flags
                <<" "<<line.quiet<<" "<<line.forced<<" "<<line.unique<<" "<<eng.nodes<<'\n';
            matches++;
        } catch(RangeStop&) { capped++; }
    }
    cerr<<"Generated "<<matches<<" / "<<valid<<" capped "<<capped<<", "<<calls<<" nodes, "
        <<chrono::duration<double>(chrono::steady_clock::now()-start).count()<<" s\n";
}

int main(int argc,char **argv) {
    if(argc>=2 && string(argv[1])=="sample"){sample(argc,argv);return 0;}
    string s;
    int k;
    while(cin>>s>>k) {
        int n=int(round(sqrt(double(s.size()))));
        if(n*n!=int(s.size()))throw runtime_error("Not square");
        Engine eng(n);
        Bits b=0,w=0;
        for(int i=0;i<n*n;i++) {
            if(s[i]=='X')b|=Bits(1)<<i;
            else if(s[i]=='O')w|=Bits(1)<<i;
            else if(s[i]!='.')throw runtime_error("Unknown position code");
        }
        Bits empty=eng.all&~(b|w);
        if(eng.scan(b,empty).dead||eng.scan(w,empty).dead)throw runtime_error("Dead chain on setup");
        auto start=chrono::steady_clock::now();
        if(argc>=2 && string(argv[1])=="book") {
            if(eng.distance(b,w,k)!=k || many(eng.winning(b,w,k)))throw runtime_error("Not a unique shortest problem");
            vector<string> seen;
            eng.book(b,w,k,seen);
            cout<<".\n"<<flush;
        } else {
            int d=eng.distance(b,w,k);
            if(d){
                auto line=eng.mainline(b,w,d);
                cout<<s<<" "<<2*d-1<<" "<<line.moves<<" "<<line.flags<<" "<<line.quiet<<" "<<line.forced<<" "<<line.unique<<" "<<eng.nodes<<'\n';
            } else cout<<s<<" none\n";
        }
        cerr<<s<<" "<<eng.nodes<<" nodes "<<chrono::duration<double>(chrono::steady_clock::now()-start).count()<<" s\n";
    }
}

"""Gently bias candidate probabilities, without changing legality or the pass decision."""
import math

# contact with opponent, reinforcement, nearby reply, third line, influence
STYLES={
    'plain': (0,0,0,0,0),
    'mian':  (.19,0,.16,.04,0),
    'snow':  (0,.04,-.08,-.04,.21),
    'claude':(-.08,.16,.08,-.04,.10),
    'gem':   (0,0,-.22,-.02,.12),
    'deep':  (0,.20,.13,0,0),
    'run':   (.14,0,-.15,0,.06),
    'ink':   (-.10,.10,0,0,.15),
    'jazz':  (0,-.08,-.16,.13,0),
}

def bias(k,n,i,b,c,prev,adjacent):
    if k=='plain':return 1
    x,y=i%n,i//n
    distance=min(x,y,n-1-x,n-1-y)+1
    local=0 if prev<0 else max(0,1-math.hypot(x-prev%n,y-prev//n)/6)
    a,d,r,s,t=STYLES[k]
    score=a*any(b[j]==3-c for j in adjacent)+d*any(b[j]==c for j in adjacent)
    score+=r*local+s*(distance==3)+t*(distance>=4)
    return math.exp(max(-.32,min(.32,score)))

def weights(n,level,style,board,color,last,allowed,edges,policy,human):
    # Historical Fox sample, equal ranks only. Keep high dan unchanged.
    beta=-.08 if n==19 and level in ('1d','2d','3d','4d','5d','6d','7d') else 0
    return [human[i]*max(1e-6,policy[i])**beta*bias(style,n,i,board,color,last,edges[i]) for i in allowed]


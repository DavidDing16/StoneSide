function styleBias(i,board,c,prev,style){
  const [a,d,r,s,t]=styles[style]||styles.plain
  const x=i%19,y=Math.floor(i/19),line=Math.min(x,y,18-x,18-y)+1
  const near=prev<0?0:Math.max(0,1-Math.hypot(x-prev%19,y-Math.floor(prev/19))/6)
  const around=[x?board[i-1]:0,x<18?board[i+1]:0,board[i-19],board[i+19]]
  const v=a*around.includes(3-c)+d*around.includes(c)+r*near+s*(line===3)+t*(line>=4)
  return Math.exp(Math.max(-.32,Math.min(.32,v)))
}

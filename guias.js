// Las 15 guías de composición, en coordenadas de 0 a 1 dentro del cuadro.
const T=1/3,U=2/3,A=.382,B=.618;
/* ---------- guías ---------- */
const L=(a,b,c,d,k='s')=>({a:[a,b],b:[c,d],k}); // s sólida, d punteada, t objetivo
const H=(y,k)=>L(0,y,1,y,k),V=(x,k)=>L(x,0,x,1,k);
const th=k=>[H(T,k),H(U,k)],tv=k=>[V(T,k),V(U,k)],P4=[[T,T],[U,T],[T,U],[U,U]];
const G=[
{n:'Elemento central',m:'sujeto',s:'Pon el sujeto justo en el centro.',l:[H(.5,'d'),V(.5,'d')],p:[[.5,.5]]},
{n:'Línea central horizontal',m:'horizonte',s:'Parte la imagen en dos con el horizonte.',l:[H(.5,'t')],p:[]},
{n:'Línea central vertical',m:'vertical',s:'Usa una vertical como eje de la foto.',l:[V(.5,'t')],p:[]},
{n:'Horizontal con elemento central',m:'sujeto',s:'Horizonte al medio y el sujeto sobre él.',l:[H(.5)],p:[[.5,.5]]},
{n:'Vertical con elemento central',m:'sujeto',s:'El sujeto en el centro del eje vertical.',l:[V(.5)],p:[[.5,.5]]},
{n:'Punto de los tercios',m:'sujeto',s:'Lleva el sujeto a una de las cuatro intersecciones.',l:[...th('d'),...tv('d')],p:P4},
{n:'Horizontales en los tercios',m:'horizonte',s:'Horizonte alto o bajo, nunca al medio.',l:[...th('t'),...tv('d')],p:[]},
{n:'Verticales en los tercios',m:'vertical',s:'Apoya una vertical en un tercio lateral.',l:[...th('d'),...tv('t')],p:[]},
{n:'Horizontales y puntos',m:'sujeto',s:'Horizonte en un tercio y sujeto en una intersección.',l:[...th(),...tv('d')],p:P4},
{n:'Verticales y puntos',m:'sujeto',s:'Vertical en un tercio y sujeto en una intersección.',l:[...tv(),...th('d')],p:P4},
{n:'Diagonales',m:'sujeto',s:'Coloca el sujeto sobre una de las diagonales.',l:[L(0,0,1,1,'t'),L(0,1,1,0,'t'),...th('d'),...tv('d')],p:[]},
{n:'Perspectiva central',m:'fuga',s:'Haz que las líneas se fuguen hacia el centro.',l:[L(0,0,.43,.43),L(1,0,.57,.43),L(0,1,.43,.57),L(1,1,.57,.57),L(.43,.43,.57,.43),L(.43,.57,.57,.57),L(.43,.43,.43,.57),L(.57,.43,.57,.57)],p:[[.5,.5]]},
{n:'Perspectiva y tercios',m:'fuga',f:1,s:'Lleva el punto de fuga a un tercio.',l:[L(0,0,T,T),L(T,T,0,1),L(T,T,1,1),L(T,T,1,0),...th('d'),...tv('d')],p:[[T,T]]},
{n:'Sección áurea',m:'sujeto',s:'Como los tercios, pero más cerca del centro.',l:[H(A),H(B),V(A),V(B)],p:[[A,A],[B,A],[A,B],[B,B]]},
{n:'Espiral áurea',m:'sujeto',f:1,s:'El sujeto va en el ojo de la espiral.',l:[],p:[],sp:1}];
{ // espiral en un rectángulo áureo normalizado a 0..1
 const F=(1+Math.sqrt(5))/2,pts=[],g=G[14];let x=0,y=0,w=F,h=1;
 for(let i=0;i<9;i++){const k=i%4,s=Math.min(w,h);let c,a0=Math.PI*(1+k/2);
  if(k==0){c=[x+s,y+h];g.l.push(L((x+s)/F,y,(x+s)/F,y+h,'d'))}
  if(k==1){c=[x,y+s];g.l.push(L(x/F,y+s,(x+w)/F,y+s,'d'))}
  if(k==2){c=[x+w-s,y];g.l.push(L((x+w-s)/F,y,(x+w-s)/F,y+h,'d'))}
  if(k==3){c=[x+w,y+h-s];g.l.push(L(x/F,y+h-s,(x+w)/F,y+h-s,'d'))}
  for(let j=0;j<=12;j++){const a=a0+j/12*Math.PI/2;pts.push([(c[0]+s*Math.cos(a))/F,c[1]+s*Math.sin(a)])}
  if(k==0){x+=s;w-=s}if(k==1){y+=s;h-=s}if(k==2)w-=s;if(k==3)h-=s}
 g.l=g.l.slice(0,6);g.c=pts;g.p=[[(x+w/2)/F,y+h/2]]}
const geo=(g,o,FA)=>{const q=([x,y])=>{if(g.sp&&FA<1)[x,y]=[y,x];if(g.f){if(o&1)x=1-x;if(o&2)y=1-y}return[x,y]};
 return{l:g.l.map(l=>({a:q(l.a),b:q(l.b),k:l.k})),p:g.p.map(q),c:(g.c||[]).map(q)}};
const svgG=(e,W,Hh,r)=>{const z=([x,y])=>[(x*W).toFixed(1),(y*Hh).toFixed(1)];
 const ln=(d,c,w,da)=>`<path d="${d}" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="${w+1.6}" ${da}/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${da}/>`;
 return e.l.map(l=>ln(`M${z(l.a)}L${z(l.b)}`,l.k=='t'?'#1fc46a':'#fff',l.k=='d'?1:1.6,l.k=='d'?'stroke-dasharray="4 4"':'')).join('')+(e.c.length?ln('M'+e.c.map(z).join('L'),'#fff',1.8,''):'')+e.p.map(p=>{const[x,y]=z(p);return`<circle cx="${x}" cy="${y}" r="${r}" fill="#1fc46a" stroke="#000" stroke-opacity=".5"/>`}).join('')};

// Distancia entre el punto marcado y la guía, convertida en puntaje de 0 a 100.
const evalua=(gi,o,FA,m)=>{const g=G[gi],e=geo(g,o,FA),W=FA,M=[m[0]*W,m[1]],sh=Math.min(W,1);let best=null;
 const tr=q=>{const d=Math.hypot(q[0]*W-M[0],q[1]-M[1])/sh;if(!best||d<best.d)best={d,q}};
 if(e.p.length)e.p.forEach(tr);else e.l.filter(l=>l.k=='t').forEach(l=>{const a=[l.a[0]*W,l.a[1]],b=[l.b[0]*W,l.b[1]],v=[b[0]-a[0],b[1]-a[1]],t=((M[0]-a[0])*v[0]+(M[1]-a[1])*v[1])/(v[0]**2+v[1]**2);tr([(a[0]+v[0]*t)/W,a[1]+v[1]*t])});
 const c=Math.min(1,Math.max(0,1-(best.d-.015)/.22));best.s=Math.round(100*c);return best};
export{G,geo,svgG,evalua};

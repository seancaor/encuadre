// Seguimiento del sujeto: compara un recorte pequeño alrededor del punto tocado con cada cuadro nuevo.
const R=9,D=24; // medio lado de la plantilla y radio de búsqueda, en píxeles de la imagen reducida
export class Seguidor{
 constructor(){this.on=false}
 stop(){this.on=false}
 set(x,y){this.want=[x,y]} // 0..1
 take(g,w,h,x,y){const t=new Float32Array((2*R+1)**2);let i=0,m=0;for(let b=-R;b<=R;b++)for(let a=-R;a<=R;a++){const v=g[Math.min(h-1,Math.max(0,y+b))*w+Math.min(w-1,Math.max(0,x+a))];t[i++]=v;m+=v}m/=i;for(let j=0;j<i;j++)t[j]-=m;return t}
 cost(g,w,h,x,y,st){let m=0,n=0,s=0;for(let b=-R;b<=R;b+=st)for(let a=-R;a<=R;a+=st){const X=x+a,Y=y+b;if(X<0||Y<0||X>=w||Y>=h)continue;m+=g[Y*w+X];n++}if(n<20)return 1e9;m/=n;n=0;
  for(let b=-R;b<=R;b+=st)for(let a=-R;a<=R;a+=st){const X=x+a,Y=y+b;if(X<0||Y<0||X>=w||Y>=h)continue;s+=Math.abs(g[Y*w+X]-m-this.t[(b+R)*(2*R+1)+a+R]);n++}return s/n}
 step(g,w,h){ // devuelve null, 'perdido' o [x,y]
  if(this.want){const[x,y]=this.want;this.want=null;this.x=Math.round(x*w);this.y=Math.round(y*h);this.w=w;this.h=h;this.vx=this.vy=0;this.bad=0;this.t=this.take(g,w,h,this.x,this.y);this.sx=x*w;this.sy=y*h;this.ox=this.sx-this.x;this.oy=this.sy-this.y;this.on=true;return[x,y]}
  if(!this.on)return null;if(w!=this.w||h!=this.h){this.on=false;return'perdido'}
  const px=Math.round(this.x+this.vx),py=Math.round(this.y+this.vy);let B=1e9,bx=this.x,by=this.y;
  for(let b=-D;b<=D;b+=2)for(let a=-D;a<=D;a+=2){const X=px+a,Y=py+b;if(X<0||Y<0||X>=w||Y>=h)continue;const c=this.cost(g,w,h,X,Y,3)+Math.hypot(a,b)*.12;if(c<B){B=c;bx=X;by=Y}}
  let C=1e9,cx=bx,cy=by;for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++){const X=bx+a,Y=by+b;if(X<0||Y<0||X>=w||Y>=h)continue;const c=this.cost(g,w,h,X,Y,1);if(c<C){C=c;cx=X;cy=Y}}
  if(C>26){if(++this.bad>12){this.on=false;return'perdido'}return[this.sx/w,this.sy/h]}
  this.bad=0;this.vx=(cx-this.x)*.7;this.vy=(cy-this.y)*.7;this.x=cx;this.y=cy;
  if(C<14&&cx>R&&cy>R&&cx<w-R&&cy<h-R){const n=this.take(g,w,h,cx,cy);for(let i=0;i<n.length;i++)this.t[i]+=(n[i]-this.t[i])*.06}
  this.sx+=(cx+this.ox-this.sx)*.6;this.sy+=(cy+this.oy-this.sy)*.6;return[this.sx/w,this.sy/h]}}

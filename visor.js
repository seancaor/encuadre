// Procesa la imagen de la cámara en la GPU: encuadre, exposición, color y ayudas de enfoque/exposición.
const FS=`precision highp float;varying vec2 v;uniform sampler2D t;uniform vec4 c;uniform vec2 px;
uniform float ev,wb,ti,co,sa,mi;uniform vec3 lift,gain;uniform float mode,pk,zb,fc;
vec2 at(vec2 q){return c.xy+vec2(mix(q.x,1.-q.x,mi),q.y)*c.zw;}
float lu(vec2 p){return dot(texture2D(t,p).rgb,vec3(.2126,.7152,.0722));}
vec3 grade(vec3 k){k=pow(k,vec3(2.2))*exp2(ev)*vec3(1.+wb*.45+ti*.12,1.+wb*.03-ti*.22,1.-wb*.5+ti*.12);
 k=k/(1.+max(k-.8,0.)*.6);k=pow(clamp(k,0.,1.),vec3(.4545));
 k=k*gain+lift*(1.-k);k=(k-.5)*(1.+co)+.5;float l=dot(k,vec3(.2126,.7152,.0722));return clamp(mix(vec3(l),k,sa),0.,1.);}
void main(){vec2 u=at(v);vec3 k=grade(texture2D(t,u).rgb);
 if(mode<.5){gl_FragColor=vec4(k,1.);return;}
 float l=dot(k,vec3(.2126,.7152,.0722));vec4 o=vec4(0.);
 if(fc>.5){vec3 f=vec3(l);if(l<.03)f=vec3(.45,.1,.7);else if(l<.1)f=vec3(.1,.3,.9);else if(l>.38&&l<.46)f=vec3(.2,.75,.3);else if(l>.52&&l<.6)f=vec3(1.,.6,.65);else if(l>.97)f=vec3(1.,.1,.1);else if(l>.9)f=vec3(1.,.85,.1);o=vec4(f,1.);}
 if(zb>.5&&l>.95&&mod(gl_FragCoord.x+gl_FragCoord.y,14.)<6.)o=vec4(0.,0.,0.,.85);
 if(pk>.5){float a=lu(u-vec2(px.x,0.)),b=lu(u+vec2(px.x,0.)),d=lu(u-vec2(0.,px.y)),e=lu(u+vec2(0.,px.y)),m=lu(u);
  float s=abs(a+b-2.*m)+abs(d+e-2.*m);if(s>.085)o=vec4(1.,.2,.15,1.);}
 gl_FragColor=vec4(o.rgb*o.a,o.a);}`;
const N=['c','px','ev','wb','ti','co','sa','mi','lift','gain','mode','pk','zb','fc'];
export function visor(cv){
 const gl=cv.getContext('webgl',{alpha:true,antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});if(!gl)return null;
 const u={};const init=()=>{const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)&&!gl.isContextLost())console.error(gl.getShaderInfoLog(o));return o},p=gl.createProgram();
  gl.attachShader(p,sh(gl.VERTEX_SHADER,'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}'));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(p);gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const a=gl.getAttribLocation(p,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());for(const[k,v]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  N.forEach(n=>u[n]=gl.getUniformLocation(p,n))};init();
 cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',init);
 return{max:gl.getParameter(gl.MAX_TEXTURE_SIZE),
 clear(){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)},
 draw(src,w,h,cr,L,aid){if(gl.isContextLost())return;if(cv.width!=w||cv.height!=h){cv.width=w;cv.height=h}gl.viewport(0,0,w,h);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,src);
  gl.uniform4f(u.c,...cr);const s=Math.max(1/1920,cr[2]/w);gl.uniform2f(u.px,s,s*(src.videoWidth/src.videoHeight||1));
  for(const k of['ev','wb','ti','co','sa','mi'])gl.uniform1f(u[k],L[k]);gl.uniform3f(u.lift,...L.lift);gl.uniform3f(u.gain,...L.gain);
  gl.uniform1f(u.mode,aid?1:0);gl.uniform1f(u.pk,aid?.pk?1:0);gl.uniform1f(u.zb,aid?.zb?1:0);gl.uniform1f(u.fc,aid?.fc?1:0);gl.drawArrays(gl.TRIANGLES,0,3)}}}

import{G,geo,svgG,evalua}from'./guias.js';
import{visor}from'./visor.js';
import{Seguidor}from'./seguidor.js';
import{medios}from'./medios.js';

const $=i=>document.getElementById(i),clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),app=$('app'),video=$('video');
const es=(v,d=1)=>v.toFixed(d).replace('.',','),sg=(v,d=0)=>(v>0?'+':v<0?'−':'')+es(Math.abs(v),d);
const load=()=>{try{return JSON.parse(localStorage.getItem('encuadre'))||{}}catch{return{}}};
const S={modo:'foto',g:5,o:0,ratio:'4:3',res:'1080',fps:30,dev:null,z:1,look:0,ev:0,wb:5600,ti:0,co:0,sa:0,iso:null,sh:null,
 as:{guia:true,pk:false,zb:false,fc:false,nivel:true,auto:false},...load()};
const persist=()=>{try{const{modo,g,o,ratio,res,fps,look,as}=S;localStorage.setItem('encuadre',JSON.stringify({modo,g,o,ratio,res,fps,look,as}))}catch{}};
let stream=null,track=null,caps={},lenses=[],front=false,torch=false,muted=false,open_=null,rec=null,reto=null,mark=null,lost=false,FA=.75,busy=false;
const out=visor($('out')),aid=visor($('aid')),seg=new Seguidor();
let tT;const toast=t=>{const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),2600)};

/* ---------- imagen ---------- */
const LOOKS=[['Neutro',[0,0,0],[1,1,1],0,1],['Cine',[.0,.025,.05],[1.04,1,.93],.1,.92],['Cálido',[.03,.01,0],[1.06,1.01,.9],.04,1.05],['Noche',[0,.015,.06],[.9,.97,1.08],.08,.82],['Mate',[.09,.085,.09],[.95,.94,.92],-.04,.86],['Blanco y negro',[0,0,0],[1.02,1.02,1.02],.18,0]];
const look=()=>{const l=LOOKS[S.look];return{ev:hwEV()?0:S.ev,wb:hwWB()?0:S.wb>=5600?(S.wb-5600)/4400:(S.wb-5600)/3100,ti:S.ti/50,co:l[3]+S.co/100,sa:Math.max(0,l[4]*(1+S.sa/100)),lift:l[1],gain:l[2],mi:front?1:0}};
const hwZ=()=>!!caps.zoom&&caps.zoom.max>caps.zoom.min,hwEV=()=>!!caps.exposureCompensation,hwWB=()=>!!caps.colorTemperature,hwE=()=>!!(caps.iso&&caps.exposureTime);
const crop=()=>{const a=video.videoWidth/video.videoHeight||1,z=hwZ()?1:S.z,w=Math.min(1,FA/a)/z,h=Math.min(1,a/FA)/z;return[.5-w/2,.5-h/2,w,h]};
const RT={'16:9':16/9,'4:3':4/3,'3:2':1.5,'5:4':1.25,'1:1':1,'2,39':2.39};
const layout=()=>{const st=$('stage').getBoundingClientRect(),f=$('free').getBoundingClientRect(),W=st.width,H=st.height,r=RT[S.ratio];
 if(!rec)FA=S.ratio=='2,39'?r:W>H?r:1/r;
 let w,h,x,y;const fit=(a,b)=>{w=Math.min(a,b*FA);h=w/FA};
 const land=W>H;fit(land?f.width:W,f.height);const full=land?Math.min(W,H*FA):W;
 if(!land&&W/FA>f.height||land&&w<f.width*.98){fit(W,H);if(land){const k=Math.min(W,(H-(f.top-st.top))*FA);w=Math.max(k,Math.min(w,f.width));h=w/FA}x=(W-w)/2;y=(H-h)/2;if(land)x=clamp(f.left-st.left+(f.width-w)/2,0,W-w)}
 else{x=land?f.left-st.left+(f.width-w)/2:(W-w)/2;y=f.top-st.top+(f.height-h)/2}
 if(h<H)y=clamp(y,0,H-h);
 Object.assign($('frame').style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});seg.stop();if(mark)mark=null;overlay()};

/* ---------- cámara ---------- */
const RES={'720':[1280,720],'1080':[1920,1080],'4K':[3840,2160]};
const lensName=l=>/front|frontal|user|facetime|selfie/i.test(l)?'Frontal':/ultra/i.test(l)&&!/triple|dual/i.test(l)?'Ultra angular':/tele/i.test(l)?'Tele':/triple|dual|doble/i.test(l)?'Automático':'Principal';
const stop=()=>{stream?.getTracks().forEach(t=>t.stop());stream=track=null};
async function start(){
 if(!navigator.mediaDevices?.getUserMedia)throw Object.assign(new Error,{name:'SinCamara'});
 const foto=S.modo=='foto',[w,h]=foto?[4032,3024]:RES[S.res],v={width:{ideal:w},height:{ideal:h},frameRate:{ideal:foto?30:S.fps}};
 if(S.dev)v.deviceId={exact:S.dev};else v.facingMode={ideal:'environment'};
 stop();const a=foto?false:{echoCancellation:false,noiseSuppression:false,autoGainControl:false};
 const ask=async(v,a)=>{try{return await navigator.mediaDevices.getUserMedia({video:v,audio:a})}catch(e){if(a){const s=await navigator.mediaDevices.getUserMedia({video:v,audio:false});toast('Sin permiso de micrófono: el video irá sin sonido');return s}throw e}};
 try{stream=await ask(v,a)}catch(e){if(e.name!='OverconstrainedError')throw e;S.dev=null;delete v.deviceId;v.facingMode={ideal:'environment'};stream=await ask(v,a)}
 track=stream.getVideoTracks()[0];video.srcObject=stream;await video.play();caps=track.getCapabilities?.()||{};const s=track.getSettings?.()||{};
 S.dev=s.deviceId||S.dev;front=s.facingMode=='user'||lensName(track.label)=='Frontal';torch=false;S.z=1;if(hwZ())S.z=s.zoom||1;S.iso=S.sh=null;
 const seen=new Set;lenses=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind=='videoinput'&&!/desk|escritorio/i.test(d.label)).map(d=>({id:d.deviceId,n:lensName(d.label)})).filter(d=>!seen.has(d.n)&&seen.add(d.n));
 track.onended=()=>{if(!document.hidden)restart()};audio();cells();tools();status();requestAnimationFrame(layout)}
async function restart(){if(busy)return;busy=true;try{await start()}catch(e){fail(e)}busy=false}
const fail=e=>{stop();$('start').hidden=false;$('open').textContent='Volver a intentar';$('open').disabled=false;
 $('startE').textContent=e.name=='NotAllowedError'?'La cámara está bloqueada. En iPhone: Ajustes, Apps, Safari, Cámara, Permitir. Luego vuelve aquí.':e.name=='SinCamara'?'Este navegador no da acceso a la cámara. Abre la página en Safari.':e.name=='NotReadableError'?'Otra app está usando la cámara. Ciérrala y vuelve a intentar.':'No se pudo abrir la cámara. Vuelve a intentarlo.'};
const apply=(()=>{let t;return c=>{clearTimeout(t);t=setTimeout(()=>track?.applyConstraints({advanced:[c]}).catch(()=>toast('La cámara no aceptó ese valor')),50)}})();
$('open').onclick=async()=>{$('open').disabled=true;$('startE').textContent='';
 ac();try{const D=window.DeviceMotionEvent;if(D?.requestPermission)await D.requestPermission().catch(()=>{});await start();$('start').hidden=true;wake()}catch(e){fail(e)}$('open').disabled=false};
const wake=()=>navigator.wakeLock?.request('screen').catch(()=>{});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(rec)recStop()}else if($('start').hidden){wake();if(!track||track.readyState=='ended'||track.muted)restart();else video.play().catch(()=>{})}});

/* ---------- audio ---------- */
let AC=null,an=null,src=null;const ac=()=>{try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();AC.resume?.()}catch{}};
const audio=()=>{src?.disconnect();src=an=null;const t=stream?.getAudioTracks()[0];if(!t||!AC)return;t.enabled=!muted;src=AC.createMediaStreamSource(new MediaStream([t]));an=AC.createAnalyser();an.fftSize=1024;src.connect(an)};
let pkv=0;const vu=()=>{if(S.modo!='video')return;const x=$('vu').getContext('2d');x.clearRect(0,0,220,28);let db=-60;if(an&&!muted){const d=new Float32Array(1024);an.getFloatTimeDomainData?.(d);let m=0;for(const v of d)m=Math.max(m,Math.abs(v));db=20*Math.log10(m+1e-4)}
 const v=clamp((db+60)/60,0,1);pkv=Math.max(v,pkv-.012);for(let i=0;i<36;i++){const t=i/36;x.fillStyle=t<v?(t>.92?'#ff3b30':t>.75?'#ff9a3c':'#25d07a'):'#ffffff26';x.fillRect(4+i*6,6,4,16)}x.fillStyle='#fff';if(pkv>.01)x.fillRect(4+pkv*210,6,2,16);
 if(muted||!an){x.fillStyle='#000c';x.fillRect(0,0,220,28);x.fillStyle='#fff';x.font='600 20px -apple-system,sans-serif';x.fillText(muted?'Silenciado':'Sin audio',10,21)}};
$('mic').onclick=()=>{muted=!muted;stream?.getAudioTracks().forEach(t=>t.enabled=!muted);$('mic').setAttribute('aria-label',muted?'Activar micrófono':'Silenciar micrófono')};

/* ---------- parámetros ---------- */
const shF=t=>t>=.4?es(t)+' s':'1/'+Math.round(1/t);
const P={
 lente:{n:'Lente',t:'lens',f:()=>es(S.z)+'×',ch:()=>false},
 ratio:{n:'Formato',t:'ch',o:()=>Object.keys(RT).map(k=>[k,k]),f:()=>S.ratio,set:v=>{S.ratio=v;layout()}},
 res:{n:'Resolución',t:'ch',if:()=>S.modo=='video',o:()=>Object.keys(RES).map(k=>[k,k=='4K'?k:k+'p']),f:()=>S.res=='4K'?'4K':S.res+'p',set:v=>{S.res=v;restart()}},
 fps:{n:'Cuadros',t:'ch',if:()=>S.modo=='video',o:()=>[24,25,30,60].map(k=>[k,k+' c/s']),f:()=>S.fps,set:v=>{S.fps=+v;restart()}},
 sh:{n:'Obturador',t:'w',if:hwE,log:1,min:()=>Math.max(caps.exposureTime.min,1)/1e4,max:()=>Math.min(caps.exposureTime.max/1e4,1),d:null,lab:shF,f:()=>S.sh?shF(S.sh):'Auto'},
 iso:{n:'ISO',t:'w',if:hwE,log:1,min:()=>caps.iso.min,max:()=>caps.iso.max,d:null,lab:v=>Math.round(v),f:()=>S.iso?Math.round(S.iso):'Auto'},
 ev:{n:'Exposición',t:'w',min:()=>-3,max:()=>3,st:.1,big:10,d:0,lab:v=>sg(v,0),f:()=>sg(S.ev,1)},
 wb:{n:'Blancos',t:'w',min:()=>2500,max:()=>10000,st:100,big:10,d:5600,lab:v=>es(v/1000,1)+'K',f:()=>S.wb+'K'},
 ti:{n:'Tinte',t:'w',min:()=>-50,max:()=>50,st:1,big:10,d:0,lab:v=>sg(v),f:()=>sg(S.ti)},
 look:{n:'Look',t:'ch',o:()=>LOOKS.map((l,i)=>[i,l[0]]),f:()=>['Neutro','Cine','Cálido','Noche','Mate','B y N'][S.look],set:v=>S.look=+v},
 co:{n:'Contraste',t:'w',min:()=>-50,max:()=>50,st:1,big:10,d:0,lab:v=>sg(v),f:()=>sg(S.co)},
 sa:{n:'Saturación',t:'w',min:()=>-100,max:()=>100,st:2,big:10,d:0,lab:v=>sg(v),f:()=>sg(S.sa)}};
const cells=()=>{const sc=$('cells').scrollLeft;$('cells').innerHTML=Object.entries(P).filter(([,p])=>!p.if||p.if()).map(([k,p])=>`<button data-k="${k}" aria-expanded="${open_==k}" class="${p.t=='w'&&S[k]!=p.d?'ch':''}"><span>${p.n}</span><b>${p.f()}</b></button>`).join('');$('cells').scrollLeft=sc};
const cell=k=>{const b=$('cells').querySelector(`[data-k=${k}]`);if(b){b.lastChild.textContent=P[k].f();b.className=P[k].t=='w'&&S[k]!=P[k].d?'ch':''}};
$('cells').onclick=e=>{const b=e.target.closest('button');if(b)drawer(open_==b.dataset.k?null:b.dataset.k)};
const hw=k=>{if(k=='z'&&hwZ())apply({zoom:S.z});if(k=='ev'&&hwEV())apply({exposureCompensation:clamp(S.ev,caps.exposureCompensation.min,caps.exposureCompensation.max)});
 if(k=='wb'&&hwWB())apply(S.wb==5600?{whiteBalanceMode:'continuous'}:{whiteBalanceMode:'manual',colorTemperature:clamp(S.wb,caps.colorTemperature.min,caps.colorTemperature.max)});
 if(k=='iso'||k=='sh'){const s=track.getSettings();if(S.iso==null&&S.sh==null)apply({exposureMode:'continuous'});else{S.iso=S.iso??s.iso??caps.iso.min;S.sh=S.sh??(s.exposureTime||100)/1e4;apply({exposureMode:'manual',iso:S.iso,exposureTime:S.sh*1e4});cell('iso');cell('sh')}}};
// Rueda: la aguja queda fija y la escala se desliza bajo el dedo.
function wheel(box,{get,set,min,max,st,big,log,lab,reset,name}){
 box.className='wheel';box.innerHTML='<canvas tabindex="0" role="slider"></canvas>'+(reset?`<button>${log?'Auto':'Cero'}</button>`:'');const c=box.firstChild,x=c.getContext('2d'),sp=9;
 const toU=v=>log?Math.log2(v/min)*12:(v-min)/st,toV=u=>log?min*2**(u/12):min+Math.round(u)*st,M=toU(max);let u=toU(get());
 const draw=()=>{const r=devicePixelRatio||1,W=c.clientWidth,H=c.clientHeight;if(!W)return;c.width=W*r;c.height=H*r;x.scale(r,r);x.textAlign='center';x.font='600 13px -apple-system,Inter,sans-serif';const B=log?12:big;
  for(let i=Math.max(0,Math.floor(u-W/2/sp));i<=Math.min(M,u+W/2/sp);i++){const X=W/2+(i-u)*sp,b=i%B==0,a=1-Math.abs(X-W/2)/(W/2)*.85;x.fillStyle=`rgba(255,255,255,${a})`;x.fillRect(X-.75,b?26:33,1.5,b?24:12);if(b)x.fillText(lab(toV(i)),X,17)}
  x.fillStyle='#ff9a3c';x.fillRect(W/2-1.5,22,3,34);c.setAttribute('aria-label',name);c.setAttribute('aria-valuemin',min);c.setAttribute('aria-valuemax',max);c.setAttribute('aria-valuenow',get())};
 const mv=d=>{u=clamp(u+d,0,M);set(clamp(toV(u),min,max));draw()};let lx=null;
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);lx=e.clientX};c.onpointermove=e=>{if(lx==null)return;mv((lx-e.clientX)/sp);lx=e.clientX};c.onpointerup=c.onpointercancel=()=>{lx=null;if(!log){u=toU(get());draw()}};
 c.onkeydown=e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(d){u=Math.round(u);mv(d)}};if(reset)box.lastChild.onclick=()=>{reset();u=clamp(toU(get()),0,M);draw()};requestAnimationFrame(draw);return{sync(){u=toU(get());draw()}}}
let zw=null;
function drawer(k){open_=k;const d=$('drawer');zw=null;d.hidden=!k;d.replaceChildren();cells();tools();if(!k)return;
 if(k=='guias'){const c=document.createElement('div');c.className='chips';c.innerHTML=G.map((g,i)=>`<button class="g" data-i="${i}" aria-label="${g.n}" aria-pressed="${i==S.g}"><svg viewBox="0 0 72 54">${svgG(geo(g,i==S.g?S.o:0,1.34),72,54,3.4)}</svg></button>`).join('');
  c.onclick=e=>{const b=e.target.closest('button');if(!b)return;const i=+b.dataset.i;if(i==S.g&&G[i].f)S.o=(S.o+1)%4;else{if(G[i].m!=G[S.g].m)seg.stop(),mark=null;S.g=i;S.o=0}S.as.guia=true;persist();const x=c.scrollLeft;drawer('guias');$('drawer').firstChild.scrollLeft=x;overlay()};d.append(c);
  const n=document.createElement('p');n.className='dn';n.textContent=G[S.g].f?'Toca otra vez la guía para girarla.':G[S.g].s;d.append(n);requestAnimationFrame(()=>c.scrollLeft=c.children[S.g].offsetLeft-c.clientWidth/2+36);return}
 const p=P[k];
 if(p.t=='ch'||k=='lente'){const c=document.createElement('div');c.className='chips';const o=k=='lente'?lenses.map(l=>[l.id,l.n]):p.o(),cur=k=='lente'?S.dev:S[k];
  for(const[v,n]of o){const b=document.createElement('button');b.textContent=n;b.setAttribute('aria-pressed',v==cur);b.onclick=async()=>{if(rec&&k!='look'){toast('Detén la grabación para cambiar esto');return}if(k=='lente'){S.dev=v;await restart()}else p.set(v);persist();if(open_==k)drawer(k)};c.append(b)}d.append(c)}
 if(k=='lente'){const w=document.createElement('div');d.append(w);const mi=hwZ()?Math.max(.5,caps.zoom.min):1,ma=hwZ()?Math.min(caps.zoom.max,10):5;zw=wheel(w,{name:'Zoom',get:()=>clamp(S.z,mi,ma),set:v=>setZ(v),min:mi,max:ma,log:0,st:.05,big:10,lab:v=>es(v)+'×'});return}
 if(p.t=='w'){const w=document.createElement('div');d.append(w);const mi=p.min(),ma=p.max(),s=()=>track?.getSettings?.()||{};wheel(w,{name:p.n,min:mi,max:ma,st:p.st,big:p.big,log:p.log,lab:p.lab,get:()=>clamp(S[k]??(k=='iso'?s().iso:(s().exposureTime||100)/1e4)??mi,mi,ma),set:v=>{S[k]=p.st?+v.toFixed(2):v;cell(k);hw(k)},reset:()=>{S[k]=p.d;if(p.log)S.iso=S.sh=null;cell(k);hw(k)}})}}
const setZ=v=>{const mi=hwZ()?Math.max(.5,caps.zoom.min):1,ma=hwZ()?Math.min(caps.zoom.max,10):5;S.z=clamp(v,mi,ma);cell('lente');hw('z')};

/* ---------- ayudas ---------- */
const I={guias:'<path d="M3 5h18v14H3zM9 5v14M15 5v14M3 9.7h18M3 14.3h18"/>',pk:'<circle cx="12" cy="12" r="3"/><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/>',zb:'<path d="M3 5h18v14H3zM5 19 15 5M10 19 20 5M3 14l6-9"/>',fc:'<path d="M12 3a9 9 0 1 0 0 18zM12 3a9 9 0 0 1 0 18M12 8h7.8M12 12h9M12 16h7.8"/>',nivel:'<path d="M2 12h4M18 12h4M8 14.5l8-5"/><circle cx="12" cy="12" r="9" stroke-dasharray="2 3.6"/>',auto:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',luz:'<path d="M13 2 5 13h6l-1 9 8-12h-6z"/>',reto:'<path d="M5 22V3M5 4h13l-3 4.5L18 13H5"/>'};
const TL=[['guias','Guías'],['pk','Foco'],['zb','Cebra'],['fc','Tonos'],['nivel','Nivel'],['auto','Auto'],['luz','Luz'],['reto','Reto']];
const tools=()=>{$('tools').innerHTML=TL.filter(([k])=>(k!='luz'||caps.torch)&&(k!='auto'||S.modo=='foto')&&(k!='reto'||S.modo=='foto')).map(([k,n])=>`<button data-k="${k}" ${k=='guias'?`aria-expanded="${open_==k}"`:''} aria-pressed="${k=='guias'?S.as.guia:k=='luz'?torch:k=='reto'?!!reto:S.as[k]}"><svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>${k=='reto'&&reto?'Salir':n}</button>`).join('')};
$('tools').onclick=e=>{const k=e.target.closest('button')?.dataset.k;if(!k)return;
 if(k=='guias'){if(reto)return toast('En el reto la guía aparece después de disparar');if(open_=='guias'){S.as.guia=!S.as.guia;drawer(S.as.guia?'guias':null);overlay()}else{S.as.guia=true;drawer('guias');overlay()}}
 else if(k=='luz'){torch=!torch;apply({torch})}else if(k=='reto'){reto?retoEnd():retoStart()}
 else{S.as[k]=!S.as[k];if(k=='auto'&&S.as.auto)toast('Dispara solo cuando el encuadre quede exacto');if(k=='nivel')$('horizon').hidden=true;if(k=='fc'&&S.as.fc)toast('Verde: gris medio. Rosa: piel clara. Rojo: quemado')}persist();tools()};
addEventListener('devicemotion',e=>{const a=e.accelerationIncludingGravity,h=$('horizon');if(!S.as.nivel||!a||a.x==null||Math.hypot(a.x,a.y)<3.5){h.hidden=true;return}
 let d=Math.atan2(a.x,a.y)*180/Math.PI;d-=Math.round(d/90)*90;h.hidden=false;h.firstChild.style.transform=`rotate(${d.toFixed(1)}deg)`;h.classList.toggle('ok',Math.abs(d)<1)});

/* ---------- composición en vivo ---------- */
const NM={sujeto:'el sujeto',horizonte:'el horizonte',vertical:'una línea vertical',fuga:'el punto de fuga'};
const markSvg=(g,m,e,W,H)=>{const q=e.s>=92?'#25d07a':'#ff9a3c',X=g.m=='horizonte'?W/2:m[0]*W,Y=g.m=='vertical'?H/2:m[1]*H,tx=g.m=='horizonte'?X:e.q[0]*W,ty=g.m=='vertical'?Y:e.q[1]*H,c=(a,b)=>`<path d="M${X-18} ${Y-9}v-9h9M${X+9} ${Y-18}h9v9M${X+18} ${Y+9}v9h-9M${X-9} ${Y+18}h-9v-9" fill="none" stroke="${a}" stroke-width="${b}"/>`;
 return(g.m=='horizonte'?`<path d="M0 ${Y}H${W}" stroke="${q}" stroke-width="2"/>`:g.m=='vertical'?`<path d="M${X} 0V${H}" stroke="${q}" stroke-width="2"/>`:'')+`<path d="M${X} ${Y}L${tx} ${ty}" stroke="${q}" stroke-width="2.5"/>`+c('#0008',5)+c(q,2.5)};
let lastS=null,hold=0,armed=true;
const overlay=()=>{const f=$('frame'),W=f.clientWidth,H=f.clientHeight,g=G[S.g],ov=$('ov');ov.setAttribute('viewBox',`0 0 ${W||1} ${H||1}`);let h=S.as.guia&&!reto?svgG(geo(g,S.o,FA),W,H,5.5):'',t=g.n,s='',sc='';lastS=null;
 if(reto){t=`Reto ${reto.i+1} de ${reto.q.length}: ${g.n}`;s=g.s}
 else if(!S.as.guia){$('msg').style.visibility='hidden';ov.innerHTML='';return}
 else if(mark){const e=evalua(S.g,S.o,FA,mark);h+=markSvg(g,mark,e,W,H);sc=lastS=e.s;const k=front?-1:1,dx=(e.q[0]-mark[0])*k,dy=e.q[1]-mark[1],a=g.m!='horizonte'&&Math.abs(dx)>.025?(dx>0?'a la izquierda':'a la derecha'):'',b=g.m!='vertical'&&Math.abs(dy)>.025?(dy>0?'hacia arriba':'hacia abajo'):'';s=e.s>=92?'Encuadre exacto':a||b?'Mueve la cámara '+[a,b].filter(Boolean).join(' y '):'Casi'}
 else s=lost?`Se perdió. Toca otra vez ${NM[g.m]}`:`Toca ${NM[g.m]} para seguirlo`.replace('vertical para seguirlo','vertical para seguirla');
 $('msg').style.visibility='';$('mT').textContent=t;$('mS').textContent=s;$('score').textContent=sc;app.classList.toggle('hit',sc!==''&&sc>=92);ov.innerHTML=h};

/* ---------- ciclo de dibujo ---------- */
const sm=document.createElement('canvas'),sx=sm.getContext('2d',{willReadFrequently:true});let tA=0,tH=0,aidOn=false,lastV=-1;
const hist=d=>{const x=$('hist').getContext('2d'),b=[0,1,2].map(()=>new Float32Array(55));for(let i=0;i<d.length;i+=8)for(let c=0;c<3;c++)b[c][Math.min(54,d[i+c]*55>>8)]++;const M=Math.max(...b.map(a=>Math.max(...a.slice(1,54))),20);x.clearRect(0,0,220,92);x.globalCompositeOperation='lighter';
 b.forEach((a,c)=>{x.fillStyle=['#e0453a','#2fae5c','#3f78e8'][c];x.beginPath();x.moveTo(0,92);a.forEach((v,i)=>x.lineTo(i/54*220,92-Math.min(1,Math.sqrt(v/M))*84));x.lineTo(220,92);x.fill()});x.globalCompositeOperation='source-over'};
const loop=t=>{requestAnimationFrame(loop);if(!track||!out||video.readyState<2||!$('start').hidden)return;if(!rec&&(!$('lib').hidden||!$('view').hidden||!$('end').hidden))return;
 if(video.currentTime!=lastV){lastV=video.currentTime;const f=$('frame'),r=Math.min(2,devicePixelRatio||1),W=f.clientWidth,H=f.clientHeight;if(!W)return;const cr=crop(),L=look();
 const w=rec?rec.w:Math.round(W*r),h=rec?rec.h:Math.round(H*r);out.draw(video,w,h,cr,L);
 const need=S.as.pk||S.as.zb||S.as.fc;if(need&&aid)aid.draw(video,Math.round(W*r),Math.round(H*r),cr,L,S.as);else if(aidOn)aid?.clear();aidOn=need;
 if(t-tA>45){tA=t;const k=FA>=1?[176,Math.round(176/FA)]:[Math.round(176*FA),176];if(sm.width!=k[0]||sm.height!=k[1]){sm.width=k[0];sm.height=k[1]}sx.drawImage($('out'),0,0,...k);const d=sx.getImageData(0,0,...k).data;
  if(seg.on||seg.want){const g=new Uint8Array(k[0]*k[1]);for(let i=0,j=0;j<g.length;i+=4,j++)g[j]=(d[i]*77+d[i+1]*150+d[i+2]*29)>>8;const m=seg.step(g,...k);if(m=='perdido'){mark=null;lost=true}else if(m){mark=m;lost=false}overlay();autoShot(t)}
  if(t-tH>140){tH=t;hist(d)}}}
 vu();if(rec){const s=(performance.now()-rec.t0)/1000,p=v=>String(v|0).padStart(2,'0');$('tc').textContent=`${p(s/3600)}:${p(s/60%60)}:${p(s%60)}:${p(s%1*S.fps)}`}};
const autoShot=t=>{if(S.modo!='foto'||!S.as.auto||reto)return;if(lastS>=92){if(!hold)hold=t;if(armed&&t-hold>600){armed=false;shoot()}}else{hold=0;if(lastS!==null&&lastS<75)armed=true}};
const status=async()=>{const s=track?.getSettings?.()||{},w=s.width||video.videoWidth,h=s.height||video.videoHeight;$('fmt').textContent=S.modo=='foto'?`${es(w*h/1e6)} MP`:`${Math.max(w,h)}×${Math.min(w,h)}`;
 try{const e=await navigator.storage.estimate();$('stor').textContent=es((e.quota-e.usage)/1e9,0)+' GB libres'}catch{$('stor').textContent=''}};

/* ---------- gestos ---------- */
const st=$('stage'),pt=new Map();let mvd=0,pd=0,p0=null;
st.onpointerdown=e=>{st.setPointerCapture(e.pointerId);pt.set(e.pointerId,[e.clientX,e.clientY]);if(pt.size==1){mvd=0;p0=[e.clientX,e.clientY]}pd=0};
st.onpointermove=e=>{const p=pt.get(e.pointerId);if(!p)return;mvd=Math.max(mvd,Math.hypot(e.clientX-p0[0],e.clientY-p0[1]));pt.set(e.pointerId,[e.clientX,e.clientY]);if(pt.size==2){const[a,b]=[...pt.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pd){setZ(S.z*d/pd);zw?.sync()}pd=d;mvd=999}};
st.onpointerup=e=>{if(!pt.delete(e.pointerId))return;pd=0;if(pt.size||mvd==999)return;const dy=e.clientY-p0[1];if(mvd<10){if(open_){drawer(null);return}if(reto||!S.as.guia)return;const r=$('frame').getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;if(x>0&&x<1&&y>0&&y<1){seg.set(x,y);armed=true;hold=0}}
 else if(Math.abs(dy)>60&&Math.abs(dy)>Math.abs(e.clientX-p0[0])*1.5){app.classList.toggle('clean');drawer(null)}};
st.onpointercancel=e=>{pt.delete(e.pointerId);pd=0};
st.addEventListener('wheel',e=>{setZ(S.z*Math.exp(-e.deltaY*.0015));zw?.sync()},{passive:true});
for(const g of['gesturestart','gesturechange'])document.addEventListener(g,e=>e.preventDefault());
addEventListener('resize',()=>{layout();if(open_)drawer(open_);if(!$('view').hidden)vLayout()});new ResizeObserver(()=>layout()).observe($('top'));

/* ---------- captura ---------- */
const thumb=c=>{const t=document.createElement('canvas'),k=Math.min(c.width,c.height);t.width=t.height=240;t.getContext('2d').drawImage(c,(c.width-k)/2,(c.height-k)/2,k,k,0,0,240,240);return t.toDataURL('image/jpeg',.75)};
const setThumb=()=>{$('media').style.backgroundImage=medios.all[0]?`url(${medios.all[0].th})`:''};
const keep=async x=>{const ok=await medios.put(x);setThumb();status();if(!ok)toast('Sin espacio en el navegador. Guárdala en Fotos antes de cerrar')};
let shooting=false;
async function shoot(){if(shooting||!track||!out)return;shooting=true;try{const cr=crop();let w=video.videoWidth*cr[2],h=video.videoHeight*cr[3];const k=Math.min(1,out.max/Math.max(w,h));w=Math.round(w*k);h=Math.round(h*k);
 out.draw(video,w,h,cr,look());const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage($('out'),0,0);lastV=-1;
 const f=$('flash');f.classList.remove('go');void f.offsetWidth;f.classList.add('go');
 const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.95));if(!b)throw 0;const x={id:Date.now(),t:'foto',blob:b,w,h,th:thumb(c),g:S.g,o:S.o,FA,mark:reto?null:mark,s:reto?null:lastS};c.width=0;await keep(x);if(reto)view(x)}catch{toast('No se pudo tomar la foto')}shooting=false}
const recStart=()=>{const s=track.getSettings?.()||{};if(!window.MediaRecorder)return toast('Este navegador no graba video');
 const a=video.videoWidth/video.videoHeight,W=video.videoWidth*Math.min(1,FA/a),H=video.videoHeight*Math.min(1,a/FA),ev=v=>Math.round(v/2)*2,w=ev(W),h=ev(H),type=['video/mp4;codecs=avc1.640033,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
 const au=stream.getAudioTracks(),opt={videoBitsPerSecond:Math.max(w,h)>2500?50e6:Math.max(w,h)>1500?24e6:12e6};if(type)opt.mimeType=type;
 const R={w,h,chunks:[],FA,g:S.g,o:S.o,mark,s:lastS};out.draw(video,w,h,crop(),look());let m;
 try{m=new MediaRecorder(new MediaStream([...$('out').captureStream(S.fps).getVideoTracks(),...au]),opt)}catch{try{m=new MediaRecorder(stream);R.raw=true}catch{return toast('No se pudo iniciar la grabación')}}
 m.ondataavailable=e=>e.data.size&&R.chunks.push(e.data);
 m.onerror=()=>{toast('La grabación se interrumpió');recStop()};
 m.onstop=async()=>{const b=new Blob(R.chunks,{type:(m.mimeType||'video/mp4').split(';')[0]});rec=null;app.classList.remove('rec');$('rec').setAttribute('aria-label','Grabar');$('tc').textContent='00:00:00:00';requestAnimationFrame(layout);if(!b.size)return toast('El video quedó vacío. Intenta de nuevo');
  await keep({id:Date.now(),t:'video',blob:b,w:R.raw?video.videoWidth:w,h:R.raw?video.videoHeight:h,th:R.th,g:R.g,o:R.o,FA:R.raw?video.videoWidth/video.videoHeight:R.FA,mark:R.mark,s:R.s,dur:R.dur})};
 R.th=thumb($('out'));R.m=m;R.t0=performance.now();drawer(null);rec=R;m.start(1000);app.classList.add('rec');$('rec').setAttribute('aria-label','Detener')};
const recStop=()=>{if(!rec||rec.end)return;rec.end=true;rec.dur=(performance.now()-rec.t0)/1000;if(rec.m.state!='inactive')rec.m.stop()};
$('rec').onclick=()=>{ac();if(S.modo=='foto')shoot();else if(rec)recStop();else if(track)recStart()};
$('mode').onclick=async e=>{const m=e.target.closest('button')?.dataset.m;if(!m||m==S.modo||rec||busy)return;S.modo=m;if(reto)retoEnd();if(m=='video'&&S.ratio=='4:3')S.ratio='16:9';else if(m=='foto'&&S.ratio=='16:9')S.ratio='4:3';modeUI();persist();open_=null;$('drawer').hidden=true;await restart()};
const modeUI=()=>{app.classList.toggle('foto',S.modo=='foto');app.classList.toggle('video',S.modo=='video');$('mode').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m==S.modo));$('rec').setAttribute('aria-label',S.modo=='foto'?'Disparar':'Grabar');$('tc').style.visibility=S.modo=='foto'?'hidden':''};

/* ---------- medios ---------- */
let cur=null,url=null,showG=true;
const dur=s=>`${s/60|0}:${String(Math.round(s%60)).padStart(2,'0')}`;
const lib=()=>{$('lib').hidden=false;const a=medios.all;$('lN').textContent=a.length?`${a.length} ${a.length==1?'archivo':'archivos'}`:'';$('grid').innerHTML=a.length?a.map(m=>`<button data-id="${m.id}" style="background-image:url(${m.th})" aria-label="${m.t}">${m.t=='video'?`<span>▶ ${dur(m.dur||0)}</span>`:m.s!=null?`<span>${m.s}</span>`:''}</button>`).join(''):'<p>Aquí aparecen tus fotos y videos. Pásalos a Fotos para conservarlos: el navegador puede borrar lo que lleve tiempo sin abrirse.</p>'};
$('media').onclick=()=>{drawer(null);lib()};$('lBack').onclick=()=>$('lib').hidden=true;
$('grid').onclick=e=>{const b=e.target.closest('button');if(b)view(medios.all.find(m=>m.id==b.dataset.id))};
const vLayout=()=>{const s=$('vStage'),W=s.clientWidth,H=s.clientHeight,a=cur.w/cur.h,w=Math.min(W,H*a),h=w/a;Object.assign($('vFrame').style,{width:w+'px',height:h+'px',left:(W-w)/2+'px',top:(H-h)/2+'px'});vDraw()};
const vDraw=()=>{const W=$('vFrame').clientWidth,H=$('vFrame').clientHeight,g=G[cur.g],on=showG||!!reto,foto=cur.t=='foto';$('vOv').setAttribute('viewBox',`0 0 ${W} ${H}`);let h=on?svgG(geo(g,cur.o,cur.FA),W,H,5.5):'';
 if(foto&&cur.mark){const e=evalua(cur.g,cur.o,cur.FA,cur.mark);cur.s=e.s;if(on)h+=markSvg(g,cur.mark,e,W,H);$('vS').textContent=e.s>=92?'Encuadre exacto':e.s>=70?'Muy cerca':e.s>=40?'Va por buen camino':'Lejos de la guía'}else $('vS').textContent=foto?`Toca ${NM[g.m]} para puntuar`:`${cur.w}×${cur.h}`;
 $('vT').textContent=g.n;$('vScore').textContent=foto&&cur.s!=null?cur.s:'';$('vOv').innerHTML=h;$('vG').setAttribute('aria-pressed',on)};
const view=m=>{cur=m;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(m.blob);const v=m.t=='video';$('vImg').hidden=v;$('vVid').hidden=!v;if(v)$('vVid').src=url;else $('vImg').src=url;showG=!v;$('vBack').textContent=reto?'Repetir':'Medios';$('vSave').textContent=reto?(reto.i+1<reto.q.length?'Siguiente':'Ver resultado'):'Guardar en Fotos';$('vG').hidden=$('vDel').hidden=!!reto;$('vDel').textContent='Eliminar';$('view').hidden=false;vLayout()};
const vClose=()=>{$('view').hidden=true;$('vVid').pause();$('vVid').removeAttribute('src');$('vVid').load()};
$('vFrame').onclick=e=>{if(cur.t!='foto')return;const r=$('vFrame').getBoundingClientRect();cur.mark=[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];vDraw();medios.put(cur)};
$('vBack').onclick=()=>{vClose();if(!reto)lib()};
$('vG').onclick=()=>{showG=!showG;vDraw()};
$('vDel').onclick=async()=>{if($('vDel').textContent=='Eliminar'){$('vDel').textContent='¿Seguro?';setTimeout(()=>$('vDel').textContent='Eliminar',2500);return}await medios.del(cur.id);setThumb();vClose();lib()};
$('vSave').onclick=async()=>{if(reto){if(!cur.mark)return toast(`Primero toca ${NM[G[cur.g].m]}`);reto.r.push([G[cur.g].n,cur.s]);reto.i++;vClose();if(reto.i<reto.q.length){S.g=reto.q[reto.i];S.o=0;overlay()}else retoDone();return}
 const ext=cur.t=='foto'?'jpg':/mp4/.test(cur.blob.type)?'mp4':'webm',f=new File([cur.blob],`encuadre-${cur.id}.${ext}`,{type:cur.blob.type});
 if(navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]})}catch(e){if(e.name!='AbortError')toast('No se pudo abrir el menú de guardar')}return}
 const a=document.createElement('a');a.href=url;a.download=f.name;a.click()};

/* ---------- reto ---------- */
const retoStart=()=>{const a=G.map((_,i)=>i).filter(i=>!G[i].f);for(let i=a.length-1;i;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}reto={q:a.slice(0,5),i:0,r:[],g:S.g,o:S.o};seg.stop();mark=null;S.g=reto.q[0];S.o=0;drawer(null);overlay();toast('Compón a ojo. La guía aparece después de disparar')};
const retoEnd=()=>{S.g=reto.g;S.o=reto.o;reto=null;tools();overlay()};
const retoDone=()=>{const r=reto.r,m=Math.round(r.reduce((a,b)=>a+b[1],0)/r.length),w=[...r].sort((a,b)=>a[1]-b[1])[0];retoEnd();$('endS').textContent=m;$('endT').textContent=w[1]>=92?'Los cinco encuadres quedaron exactos.':`Para practicar más: ${w[0].toLowerCase()}.`;$('endL').innerHTML=r.map(x=>`<div class="res"><span>${x[0]}</span><b>${x[1]}</b></div>`).join('');$('end').hidden=false};
$('endX').onclick=()=>$('end').hidden=true;$('endA').onclick=()=>{$('end').hidden=true;retoStart()};

/* ---------- arranque ---------- */
modeUI();cells();tools();layout();medios.init().then(setThumb);navigator.storage?.persist?.().catch(()=>{});
if(!out){$('open').disabled=true;$('startE').textContent='Este navegador tiene desactivado WebGL. Abre la página en Safari actualizado.'}
requestAnimationFrame(loop);
if('serviceWorker'in navigator&&location.protocol=='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});

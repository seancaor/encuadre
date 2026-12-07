// Fotos y videos guardados en el teléfono (IndexedDB).
let db=null;const mem=[];
const open=()=>new Promise((ok,no)=>{const r=indexedDB.open('encuadre',1);r.onupgradeneeded=()=>r.result.createObjectStore('m',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=(m,f)=>new Promise((ok,no)=>{const t=db.transaction('m',m),q=f(t.objectStore('m'));t.oncomplete=()=>ok(q?.result);t.onerror=t.onabort=()=>no(t.error)});
export const medios={
 async init(){try{db=await open();mem.push(...(await tx('readonly',s=>s.getAll())).sort((a,b)=>b.id-a.id))}catch{db=null}return mem},
 all:mem,
 async put(x){const i=mem.findIndex(m=>m.id==x.id);if(i<0)mem.unshift(x);else mem[i]=x;if(!db)return false;try{await tx('readwrite',s=>s.put(x));return true}catch{return false}},
 async del(id){const i=mem.findIndex(m=>m.id==id);if(i>=0)mem.splice(i,1);if(db)try{await tx('readwrite',s=>s.delete(id))}catch{}}};

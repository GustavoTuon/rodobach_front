const prefix=user=>'rodobach:road:'+user.id+':'+user.expenseProfile+':';
const onlineError=e=>!navigator.onLine || e.cause instanceof TypeError || [502,503,504].includes(e.status) || e.name==='TimeoutError';
export async function cached(user,key,load){
  if(!user?.id || user.admin)return load();
  const name=prefix(user)+key;
  try {
    const data=await load();
    try{localStorage.setItem(name,JSON.stringify({data,time:Date.now()}));}catch{ /* storage disabled */ }
    return data;
  }catch(e){
    if(onlineError(e)){
      const item=JSON.parse(localStorage.getItem(name)||'null');
      if(item&&Date.now()-item.time<24*3600000)return {...item.data,offlineAt:item.time};
    }else localStorage.removeItem(name);
    throw e;
  }
}
export function offlineDriver(user,token){
  if(!user || navigator.onLine || user.admin || user.mustChangePassword || !['motorista','terceiro'].includes(user.expenseProfile))return false;
  try{
    const claims=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
    return claims.id===user.id && claims.exp*1000>Date.now() && !!localStorage.getItem(prefix(user)+'trips');
  }catch{return false;}
}
export function forgetRoutes(user){
  if(!user?.id)return;
  for(const key of Object.keys(localStorage))if(key.startsWith(prefix(user)))localStorage.removeItem(key);
}
let db;
function queue(){
  if(!db)db=new Promise((resolve,reject)=>{
    const req=indexedDB.open('rodobach-road',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('outbox',{keyPath:'id'});
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>resolve(req.result);
  });
  return db;
}
async function operation(method,arg){
  const database=await queue();
  return new Promise((resolve,reject)=>{
    const tx=database.transaction('outbox',method==='getAll'?'readonly':'readwrite');
    const store=tx.objectStore('outbox');
    const request=method==='getAll'?store.getAll():store[method](arg);
    tx.oncomplete=()=>resolve(request.result);
    tx.onabort=()=>reject(tx.error);
  });
}
export async function pending(user){
  if(!globalThis.indexedDB)return [];
  return (await operation('getAll')).filter(item=>item.owner===prefix(user)).sort((a,b)=>a.time-b.time);
}
export async function discard(id){await operation('delete',id);window.dispatchEvent(new Event('portal:queue'));}
const send=item=>item.type==='expense'?window.RB_API.createPlantao(item.body):window.RB_API.registrarParada(item.trip,item.body);
export async function submit(user,type,trip,body){
  const item={id:body.id||body.requestId,type,trip,body,owner:prefix(user),time:Date.now()};
  if(navigator.onLine){
    try{return await send(item);}catch(e){if(!onlineError(e))throw e;}
  }
  await operation('put',item);
  window.dispatchEvent(new Event('portal:queue'));
  return {queued:true};
}
const running=new Map();
export function flush(user){
  const owner=prefix(user);
  if(running.has(owner))return running.get(owner);
  const task=(async()=>{
    let sent=0;
    for(const item of await pending(user)){
      const current=window.RB_AUTH.getUser();
      if(!navigator.onLine || !current || prefix(current)!==owner)break;
      try{await send(item);await operation('delete',item.id);sent++;}
      catch(e){
        if(onlineError(e)||!window.RB_AUTH.getToken())break;
        await operation('put',{...item,error:e.message});
      }
    }
    return sent;
  })().finally(()=>running.delete(owner));
  running.set(owner,task);
  return task;
}

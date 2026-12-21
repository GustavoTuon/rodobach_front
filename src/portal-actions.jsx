import React,{useState,useEffect} from 'react';
import {pending,flush,discard,submit} from './portal-sync.js';
import {prepareReceipt} from './driver-expense-wizard.jsx';
import './portal-actions.css';

const labels={cheguei:'Cheguei',descarga:'Em descarga',problema:'Informar problema',concluida:'Concluída',canhoto:'Canhoto'};
const locationOnce=()=>new Promise(resolve=>{
  if(!navigator.geolocation)return resolve(null);
  const timer=setTimeout(()=>resolve(null),3500);
  const finish=value=>{clearTimeout(timer);resolve(value);};
  navigator.geolocation.getCurrentPosition(({coords})=>finish({latitude:coords.latitude,longitude:coords.longitude}),()=>finish(null),{timeout:3000,maximumAge:60000});
});

export function RoadUpdates({items,setItems,user,trips,trip,expenses,refresh,paused,offlineAt}){
  const [error,setError]=useState(''),[install,setInstall]=useState(null),[syncing,setSyncing]=useState(false);
  const [alerts,setAlerts]=useState([]);
  const [online,setOnline]=useState(navigator.onLine);
  useEffect(()=>{
    if(!user.id)return;
    const key='portal:changes:'+user.id;
    try{
      const previous=JSON.parse(localStorage.getItem(key)||'{}');
      const messages=[];
      for(const t of trips){
        if(!previous[t.id])messages.push('Nova viagem · '+t.numero);
        else if(previous[t.id]!==t.revisao)messages.push('Viagem atualizada · '+t.numero);
      }
      if(!offlineAt&&trips.length){
        localStorage.setItem(key,JSON.stringify(Object.fromEntries(trips.map(t=>[t.id,t.revisao]))));
        if(messages.length)setAlerts(list=>[...new Set([...messages,...list])].slice(0,10));
      }
    }catch{ /* Private browsing */ }
  },[trips,user.id,offlineAt]);
  useEffect(()=>{
    if(!trip||offlineAt)return;
    const key='portal:route:'+user.id+':'+trip.id;
    try{
      const prior=JSON.parse(localStorage.getItem(key)||'null');
      const route={stops:trip.paradasPortal?.map(s=>s.chave)||[],order:trip.itinerario,loading:trip.previsaoCarregamento,delivery:trip.previsao};
      const added=trip.paradasPortal?.some(s=>s.tipo==='coleta'&&!prior?.stops.includes(s.chave));
      if(prior&&JSON.stringify(route)!==JSON.stringify(prior))setAlerts(list=>[(added?'Nova coleta':'Roteiro alterado')+' · '+trip.numero,...list].slice(0,10));
      localStorage.setItem(key,JSON.stringify(route));
    }catch{ /* Storage unavailable */ }
  },[trip,user.id,offlineAt]);
  async function sync(){
    setSyncing(true);setError('');
    try{const sent=await flush(user);setItems(await pending(user));if(sent)refresh();}
    catch{setError('Não foi possível acessar os envios salvos neste aparelho.');}
    finally{setSyncing(false);}
  }
  useEffect(()=>{
    if(!user.id)return;
    function changed(){pending(user).then(setItems).catch(()=>setError('Armazenamento local indisponível.'));}
    function connect(){setOnline(true);if(!paused){sync();refresh();}}
    function disconnect(){setOnline(false);}
    function prompt(e){e.preventDefault();setInstall(e);}
    if(!paused)sync();
    const timer=setInterval(()=>{if(navigator.onLine&&!document.hidden&&!paused)sync();},60000);
    const events={'portal:queue':changed,online:connect,offline:disconnect,beforeinstallprompt:prompt};
    for(const [key,fn] of Object.entries(events))window.addEventListener(key,fn);
    return()=>{clearInterval(timer);for(const [key,fn] of Object.entries(events))window.removeEventListener(key,fn);};
  },[user.id,paused]);
  useEffect(()=>{
    if(!navigator.serviceWorker||!user.id)return;
    navigator.serviceWorker.register('/road-sw.js').then(()=>navigator.serviceWorker.ready).then(reg=>{
      reg.active?.postMessage({type:'road-cache',urls:performance.getEntriesByType('resource').map(r=>r.name)});
    }).catch(()=>setError('Não foi possível preparar a abertura sem internet.'));
  },[user.id]);
  const reminders=expenses.filter(d=>d.devolucao).map(d=>'Corrigir '+d.tipo+' · '+d.devolucao);
  for(const s of trip?.paradasPortal||[])for(const d of s.documentos){
    if(d.envio?.revisao==='devolvido')reminders.push('Reenviar foto do CT-e '+d.numero+' · '+d.envio.motivo);
    else if(!d.envio&&(s.entregue||s.evento?.situacao==='concluida'))reminders.push('Falta canhoto · CT-e '+d.numero);
  }
  return <>
    {install&&<button className="btn" onClick={async()=>{await install.prompt();setInstall(null);}}>Instalar no celular</button>}
    {(!online||offlineAt)&&<p className="mv-notice" role="status">Sem conexão{offlineAt?' · Dados de '+new Date(offlineAt).toLocaleString('pt-BR'):''}. Os envios ficam neste aparelho até a sincronização.</p>}
    {error&&<p role="alert">{error}</p>}
    {!!items.length&&<div className="mv-notice"><b>{items.length} envio(s) no aparelho</b>
      {items.map(i=><p key={i.id}>{i.body.service||labels[i.body.situacao]} · {i.error||'Aguardando conexão'}
        {i.error&&<button className="btn" onClick={()=>{if(confirm('Descartar este envio do aparelho?'))discard(i.id);}}>Descartar</button>}</p>)}
      <button className="btn" disabled={!online||syncing} onClick={sync}>Sincronizar</button></div>}
    {!!(alerts.length+reminders.length)&&<details className="road-alerts" open={!!reminders.length}><summary>Avisos ({alerts.length+reminders.length})</summary>
      {[...reminders,...alerts].map((a,i)=><p key={i}>{a}</p>)}{!!alerts.length&&<button className="btn" onClick={()=>setAlerts([])}>Marcar atualizações como lidas</button>}</details>}
  </>;
}

export function StopActions({items,info,user,tripId,onChange,preview}){
  const [busy,setBusy]=useState(false),[issue,setIssue]=useState(false),[note,setNote]=useState(''),[error,setError]=useState('');
  const [confirming,setConfirming]=useState(false);

  if(!info)return null;
  const waiting=items.filter(i=>i.type==='stop'&&i.trip===tripId&&i.body.chave===info.chave&&!i.error);
  const queued=waiting.map(i=>i.body.documentoId).filter(Boolean);
  const local=waiting.filter(i=>!i.body.documentoId).at(-1)?.body.situacao;
  const status=local||info.evento?.situacao;
  const done=status==='concluida'||info.entregue;
  const disabled=busy||preview||user.readOnly;
  async function send(situacao,doc,file){
    if(disabled||doc&&!file)return;
    setBusy(true);setError('');
    try{
      const body={id:crypto.randomUUID(),chave:info.chave,situacao,instante:new Date().toISOString()};
      if(doc){body.documentoId=doc.id;body.foto=await prepareReceipt(file);}
      else {if(situacao==='problema')body.relato=note.trim();body.gps=await locationOnce();}
      const result=await submit(user,'stop',tripId,body);

      setIssue(false);setConfirming(false);setNote('');
      if(!result.queued)onChange();
    }catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  return <div className="road-stop">
    <strong>{done?'✓ Concluída':status==='problema'?'Problema informado':labels[status]||'Aguardando chegada'}</strong>
    {local&&<small>Confirmação aguardando envio</small>}
    {!local&&info.evento&&<small>{new Date(info.evento.instante).toLocaleString('pt-BR')} · {info.evento.relato}</small>}
    {!done&&<div className="road-buttons">
      {(!status||status==='problema')&&<button disabled={disabled} onClick={()=>send('cheguei')}>Cheguei</button>}
      {info.tipo==='entrega'&&status!=='descarga'&&<button disabled={disabled} onClick={()=>send('descarga')}>Em descarga</button>}
      <button className="road-done" disabled={disabled} onClick={()=>setConfirming(true)}>{info.tipo==='coleta'?'Concluir coleta':'Concluir entrega'}</button>
      <button disabled={disabled} onClick={()=>setIssue(!issue)}>Informar problema</button>
    </div>}
    {confirming&&!done&&<div className="mv-notice">Confirmar a conclusão desta parada?<div className="road-buttons"><button disabled={disabled} onClick={()=>setConfirming(false)}>Cancelar</button><button disabled={disabled} onClick={()=>send('concluida')}>Confirmar</button></div></div>}
    {issue&&!done&&<label>O que aconteceu?<textarea maxLength={500} value={note} onChange={e=>setNote(e.target.value)}/><button className="btn" disabled={disabled||!note.trim()} onClick={()=>send('problema')}>Enviar relato</button></label>}
    {info.tipo==='entrega'&&done&&!info.documentos.length&&<small>Aguardando vínculo do CT-e para anexar o canhoto.</small>}
    {info.documentos.map(doc=><div key={doc.id} className="road-proof">
      <b>CT-e {doc.numero} · Série {doc.serie||'—'}</b>
      {doc.envio&&doc.envio.revisao!=='devolvido'?<span>{doc.envio.revisao==='aceito'?'Foto aceita':'Foto em conferência'}</span>:queued.includes(doc.id)?<span>Foto aguardando envio</span>:<>
        {doc.envio?.motivo&&<p>Nova foto solicitada · {doc.envio.motivo}</p>}
        <label>Fotografar ou anexar canhoto<input disabled={disabled} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{send('canhoto',doc,e.target.files[0]);e.target.value='';}}/></label></>}
    </div>)}
    {busy&&<small role="status">Registrando…</small>}{error&&<p role="alert">{error}</p>}
  </div>;
}

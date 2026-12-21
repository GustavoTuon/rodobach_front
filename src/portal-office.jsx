import React,{useEffect,useState} from 'react';
import './portal-office.css';

const names={cheguei:'No local',descarga:'Em descarga',concluida:'Concluída',problema:'Problema'};
const time=s=>new Date(s).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
function Panel({title,fetcher,children}){
  const [open,setOpen]=useState(false),[rows,setRows]=useState(null),[error,setError]=useState(''),[revision,reload]=useState(0);
  useEffect(()=>{
    if(!open)return;
    let active=true,busy=false;
    async function refresh(){
      if(busy||document.hidden)return;
      busy=true;
      try{const data=await fetcher();if(active){setRows(data);setError('');}}
      catch(e){if(active)setError(e.message);}finally{busy=false;}
    }
    refresh();const timer=setInterval(refresh,60000);
    return()=>{active=false;clearInterval(timer);};
  },[open,revision,fetcher]);
  return <section className="road-panel"><button type="button" aria-expanded={open} onClick={()=>setOpen(!open)}>{title}<span>{open?'−':'+'}</span></button>
    {open && <div><button className="btn" onClick={()=>reload(n=>n+1)}>Atualizar</button>
      {error && <p role="alert">{error}</p>}
      {rows?children(rows,()=>reload(n=>n+1)):!error&&<p>Consultando…</p>}</div>}</section>;
}
function Board({rows}){
  const [query,setQuery]=useState(''),[problems,setProblems]=useState(false);
  const filtered=rows.filter(r=>[r.numero,r.motorista,r.login,r.placa].join(' ').toLowerCase().includes(query.trim().toLowerCase())&&(!problems||r.paradas.some(p=>p.evento?.situacao==='problema')));
  return <><div className="road-tools"><input type="search" placeholder="Placa, motorista ou viagem" aria-label="Filtrar viagens" value={query} onChange={e=>setQuery(e.target.value)}/>
    <label><input type="checkbox" checked={problems} onChange={e=>setProblems(e.target.checked)}/> Com problemas</label><small>{filtered.length} viagens ativas</small></div>
    {filtered.map(r=>{
      const events=r.paradas.filter(p=>p.evento).sort((a,b)=>Number(b.evento.ordem)-Number(a.evento.ordem));
      const last=events.find(p=>p.evento.situacao==='problema')||events[0];
      return <details key={r.id}><summary><strong>{r.placa} · {r.motorista||r.login||'Sem motorista'}</strong><span>{r.numero}</span><span>{r.concluidas}/{r.total} entregas</span>
        <b className={last?.evento.situacao==='problema'?'road-warn':''}>{r.total&&r.concluidas===r.total?'Entregas concluídas':names[last?.evento.situacao]||'Sem atualização'}</b></summary>
        {r.local&&<p>Última posição da frota · {r.local.municipio} / {r.local.uf} · {time(r.local.data_hora)}</p>}
        {r.paradas.map((p,i)=><p key={i}>{p.tipo==='coleta'?'Coleta':'Entrega'} · {p.cliente} · {p.cidade}/{p.uf} · <b>{p.entregue?'Entregue no ERP':names[p.evento?.situacao]||'Aguardando'}</b>
          {p.evento&&<> · {time(p.evento.instante)} {p.evento.relato} {p.evento.latitude!=null&&<a href={'https://maps.google.com/?q='+p.evento.latitude+','+p.evento.longitude} target="_blank" rel="noreferrer">Local informado ↗</a>}</>}</p>)}
      </details>;
    })}</>;
}
export function DriverBoard(){return <Panel title="Acompanhar motoristas" fetcher={window.RB_API?.painelMotoristas}>{rows=><Board rows={rows}/>}</Panel>;}

function Photo({row,reload,onFind}){
  const [photo,setPhoto]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function review(status){
    const reason=status==='devolvido'?window.prompt('Informe o motivo para o motorista'):'';
    if(status==='devolvido'&&!reason?.trim())return;
    setBusy(true);
    try{await window.RB_API.revisarFoto(row.id,status,reason);reload();}
    catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <details onToggle={async e=>{if(!e.currentTarget.open||photo)return;try{setPhoto((await window.RB_API.fotoPortal(row.id)).foto);}catch(e){setError(e.message);}}}>
    <summary><strong>{row.placa} · {row.viagem_numero}</strong><span>CT-e {row.documento.numero} · Série {row.documento.serie||'—'} · Empresa {row.documento.empresa||'—'}</span><span>{time(row.ocorrido_em)}</span><b>{row.revisao==='aceito'?'Foto aceita':row.revisao==='devolvido'?'Devolvido':'Para conferir'}</b></summary>
    <p>Enviado por {row.usuario_login} {row.motivo}</p>
    {error&&<p role="alert">{error}</p>}
    {photo&&<img src={photo} alt={'Canhoto do CT-e '+row.documento.numero}/>}
    <div className="road-tools">{!row.revisao&&photo&&<><button className="btn primary" disabled={busy} onClick={()=>review('aceito')}>Aceitar foto</button><button className="btn" disabled={busy} onClick={()=>review('devolvido')}>Pedir nova foto</button></>}
    <button className="btn" onClick={()=>onFind(row.documento.numero)}>Localizar notas do CT-e</button></div>
  </details>;
}
export function ProofInbox({onFind}){
  const [all,setAll]=useState(false);
  return <Panel title="Fotos enviadas pelos motoristas" fetcher={window.RB_API?.fotosPortal}>{(rows,reload)=><>
    <p>Confira a imagem e localize as notas para dar baixa. Aceitar a foto mantém a baixa da nota pendente.</p>
    <label><input type="checkbox" checked={all} onChange={e=>setAll(e.target.checked)}/> Mostrar também as já analisadas</label>
    <p>{rows.filter(r=>!r.revisao).length} para conferir</p>
    {rows.filter(r=>all||!r.revisao).map(row=><Photo key={row.id} row={row} reload={reload} onFind={onFind}/>)}</>}</Panel>;
}

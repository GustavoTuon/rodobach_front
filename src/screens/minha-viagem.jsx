import {RoadUpdates,StopActions} from '../portal-actions.jsx';
import {cached} from '../portal-sync.js';
import React, { useEffect, useRef, useState } from 'react';
import { buildItinerary } from '../carga-itinerary.js';
import './minha-viagem.css';

const money = n => Number(n).toLocaleString('pt-BR', {style:'currency',currency:'BRL'});
import DriverExpenseWizard from '../driver-expense-wizard.jsx';
import { MaintenanceDialog, FleetSelect, sanitizeAmount } from '../maintenance-demo.jsx';
const normalize = plate => (plate || '').toUpperCase().replace(/[^A-Z0-9]/g,'');
const dateLabel = date => date ? String(date).slice(0,10).split('-').reverse().join('/') : 'A definir';
export default function MinhaViagem({ user, onLogout }) {
  const [trips,setTrips]=useState([]),[selected,setSelected]=useState(''),[detail,setDetail]=useState(null);
  const [loading,setLoading]=useState(true),[detailLoading,setDetailLoading]=useState(false),[error,setError]=useState(''),[revision,setRevision]=useState(0);
  const [tab,setTab]=useState('itinerario'),[preview,setPreview]=useState('motorista'),[users,setUsers]=useState([]),[assignment,setAssignment]=useState(''),[saving,setSaving]=useState(false),[notice,setNotice]=useState('');
  const [access,setAccess]=useState(null),[expenses,setExpenses]=useState([]),[wizard,setWizard]=useState(null),[syncFailed,setSyncFailed]=useState(false);
  const [items,setItems]=useState([]);
  const [offlineAt,setOfflineAt]=useState(null);
  const refresh=()=>setRevision(n=>n+1);
  const admin=user?.admin===true;
  const driver=admin?preview==='motorista':user?.expenseProfile==='motorista';
  useEffect(()=>{
    if(wizard || admin) return;
    const refresh=()=>{if(!document.hidden)setRevision(n=>n+1);};
    const timer=setInterval(refresh,120000);
    document.addEventListener('visibilitychange',refresh);
    return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',refresh);};
  },[wizard,admin]);
  useEffect(()=>{
    let active=true;setLoading(true);setError('');
    Promise.all([cached(user,'trips',()=>window.RB_API.minhasViagens()),admin?window.RB_API.usuariosMinhaViagem():Promise.resolve({usuarios:[]})]).then(([data,accounts])=>{
      if(!active)return;setOfflineAt(data.offlineAt);setAccess(data.access);
      if(!admin && data.access?.plate && !data.offlineAt && user.id && window.RB_API.listPlantaoUnloadingTrips){
        cached(user,'erp-'+data.access.plate,()=>window.RB_API.listPlantaoUnloadingTrips(data.access.plate,{number:''})).catch(()=>{});
      }
      setExpenses(data.despesas || []);setSyncFailed(data.syncFailed);setTrips(data.viagens);setUsers(accounts.usuarios);
      setSelected(current=>data.viagens.some(t=>t.id===current)?current:data.viagens[0]?.id||'');
    }).catch(error=>{if(active){setTrips([]);setAccess(null);setExpenses([]);setSelected('');setError(error.message);}}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[admin,revision]);
  useEffect(()=>{
    let active=true;setDetail(null);setDetailLoading(false);
    setAssignment(String(trips.find(t=>t.id===selected)?.usuarioId||''));
    if(!selected)return;
    setDetailLoading(true);
    cached(user,'route-'+selected,()=>window.RB_API.minhaViagem(selected)).then(data=>{if(active){setDetail(data);if(data.offlineAt)setOfflineAt(data.offlineAt);}}).catch(error=>{if(active)setError(error.message);}).finally(()=>{if(active)setDetailLoading(false);});
    return()=>{active=false;};
  },[selected,trips]);
  async function assign() {
    setSaving(true);setError('');setNotice('');
    try {await window.RB_API.vincularMinhaViagem(selected,assignment?Number(assignment):null);setNotice('Acesso à viagem atualizado.');setRevision(n=>n+1);}catch(error){setError(error.message);}finally{setSaving(false);}
  }
  const trip=detail?.viagem;
  const stops=trip?buildItinerary(trip.cargas,trip.itinerario):[];
  const plate=admin ? normalize(trip?.placa) : access?.plate;
  return <>
    {wizard && <div className="mp-app mp-embedded mv-modal"><DriverExpenseWizard portal={wizard} record={wizard.record}
      user={{...user,expenseProfile:'motorista'}} fleet={[wizard.plate]} Dialog={MaintenanceDialog} FleetSelect={FleetSelect}
      sanitizeAmount={sanitizeAmount} onClose={()=>setWizard(null)} onSaved={result=>{setNotice(result?.queued?'Despesa salva no aparelho.':'Despesa enviada para conferência.');setRevision(n=>n+1);}} /></div>}
    <div className="mv-page">
    {onLogout && <div className="mv-toolbar"><b>Rodobach</b><button className="btn" onClick={onLogout}>Sair</button></div>}
    {!admin && <RoadUpdates items={items} setItems={setItems} user={user} trips={trips} trip={trip} expenses={expenses} refresh={refresh} paused={!!wizard} offlineAt={offlineAt}/>}
    {syncFailed && <p role="status" className="mv-notice">Não foi possível confirmar as últimas entregas no ERP. O roteiro pode estar desatualizado.</p>}
    <header className="mv-heading"><div><span className="mv-eyebrow">NA ESTRADA</span><h1>Minha viagem</h1><p>{admin?'Confira a experiência e libere o acesso à viagem.':`Olá, ${user?.login || 'motorista'}. Seu roteiro está aqui.`}</p></div><button className="btn" disabled={loading||saving} onClick={()=>{setNotice('');setRevision(n=>n+1);}}>Atualizar</button></header>
    {error && <div role="alert" className="mv-error">{error} <button className="btn" onClick={()=>setRevision(n=>n+1)}>Tentar novamente</button></div>}
    {notice && <p className="mv-notice" role="status">{notice}</p>}
    {admin && <section className="mv-admin"><div><span className="mv-eyebrow">ÁREA DO ADMINISTRADOR</span><h2>Teste e liberação de acesso</h2><p>A frota usa a placa da telemetria. Para terceiros, autorize a placa pela viagem ativa. A prévia não grava despesas.</p></div><label>Visualizar como<select value={preview} onChange={e=>{setPreview(e.target.value);setTab('itinerario');}}><option value="motorista">Motorista da frota</option><option value="terceiro">Terceiro</option></select></label></section>}
    {loading ? <div className="mv-empty" role="status">Consultando viagens…</div> : !trips.length && !error && tab==="itinerario" ? <div className="mv-empty"><span>↗</span><h2>Nenhuma viagem vinculada</h2><p>{access?.message && !access.plate ? access.message : "As viagens ativas da sua placa aparecerão aqui."}</p></div> : (admin || trips.length>1) && trips.length>0 && <label className="mv-trip-select">{admin?'Selecione a viagem para testar':'Sua viagem ativa'}<select value={selected} onChange={e=>{setError("");setTab("itinerario");setSelected(e.target.value);setNotice('');}}>{trips.map(t=><option key={t.id} value={t.id}>{t.numero} · {t.placa || 'Sem placa'}{admin?` · ${t.motorista || 'Sem motorista'}`:''}</option>)}</select></label>}
    {admin && selected && trips.find(t=>t.id===selected)?.tipo==="TERCEIRO" && !loading && <section className="mv-assignment"><label>Terceiro autorizado nesta placa enquanto a viagem estiver ativa<select value={assignment} disabled={saving} onChange={e=>setAssignment(e.target.value)}><option value="">Sem acesso liberado</option>{users.filter(u=>u.perfil==="terceiro").map(u=><option key={u.id} value={u.id}>{u.login} · {u.perfil==='terceiro'?'Terceiro':'Frota'}</option>)}</select></label><button className="btn" disabled={saving||detailLoading} onClick={assign}>{saving?'Salvando…':'Salvar vínculo'}</button></section>}
    {detailLoading && <p role="status">Carregando itinerário…</p>}
    {trip && !loading && <>
      <section className="mv-trip-card"><div className="mv-trip-top"><span className="mv-status"><i/>{trip.situacao==='em_transito'?'Em trânsito':'Aguardando CT-e'}</span><b className="mv-plate">{trip.placa || 'Sem placa'}</b></div><h2>{trip.numero}</h2><p>{trip.motorista || 'Motorista não informado'}</p><div className="mv-trip-stats"><span><small>Data da viagem</small><strong>{dateLabel(trip.data)}</strong></span><span><small>Paradas no roteiro</small><strong>{stops.length}</strong></span><span><small>Cargas</small><strong>{trip.cargas.length}</strong></span></div></section>
    </>}
    {admin && <a className="mv-admin-link" href={'/manutencao-plantao'+(plate?'?placa='+encodeURIComponent(plate):'')}>Consultar e corrigir despesas {plate && '· '+plate} ↗</a>}
    {driver && !loading && <nav className="mv-tabs" aria-label="Informações da viagem"><button aria-pressed={tab==='itinerario'} onClick={()=>setTab('itinerario')}>Itinerário</button>{driver && <button aria-pressed={tab==='despesas'} onClick={()=>setTab('despesas')}>Custos</button>}</nav>}
      {trip && !loading && tab==='itinerario' && <section className="mv-route"><div className="mv-section-title"><div><h2>Seu caminho</h2><p>Coletas e entregas na sequência planejada.</p></div><span>{stops.length} paradas</span></div>
        {trip.previsaoCarregamento && <p className="mv-notice">Coleta prevista: {new Date(trip.previsaoCarregamento).toLocaleString('pt-BR')}</p>}{trip.previsao && <p className="mv-notice">Entrega prevista: {new Date(trip.previsao).toLocaleString('pt-BR')}</p>}
        {!stops.length && <p className="mv-empty">O itinerário ainda não foi informado pela operação.</p>}
        <ol className="mv-stops">{stops.map((stop,index)=>{
          const mapQuery=[stop.endereco,stop.cidade,stop.uf,'Brasil'].filter(Boolean).join(', ');
          const [loadId,position]=stop.id.split('-parada-');
          const note=trip.cargas.find(c=>String(c.id)===loadId)?.paradas?.[position]?.observacoes;
          const info=trip.paradasPortal?.find(s=>s.id===stop.id);
          return <li key={trip.id+':'+(info?.chave||stop.id)}><span className="mv-stop-number">{index+1}</span><article><div className="mv-stop-top"><span className={`mv-stop-type ${stop.tipo}`}>{stop.tipo==='coleta'?'Coleta':'Entrega'}</span><small>{stop.carga}</small></div><h3>{stop.cliente || 'Local a confirmar'}</h3><p>{[stop.cidade,stop.uf].filter(Boolean).join(' / ') || 'Cidade não informada'}</p>{stop.endereco && <p className="mv-address">{stop.endereco}</p>}<div className="mv-cargo-info">{stop.material && <span>{stop.material}</span>}<span>{stop.volumes==null?'Volumes a confirmar':`${stop.volumes} volumes`}</span>{stop.nf && <span>NF {stop.nf}</span>}</div>{note && <p className="mv-notice">{note}</p>}{stop.cidade && <a className="mv-map" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`} target="_blank" rel="noopener noreferrer">{stop.endereco?'Abrir endereço no mapa':'Ver cidade no mapa'} <span aria-hidden="true">↗</span></a>}<StopActions items={items} info={info} user={user} tripId={trip.id} onChange={refresh} preview={admin}/></article></li>;
        })}</ol>
      </section>}
    {driver && !loading && tab==='despesas' && <section className="mv-expenses">
      <h2>Custos {plate && '· '+plate}</h2>
      {admin && <p>Prévia da frota. O envio está desativado.</p>}
      {!plate && <p className="mv-notice">{access?.message || 'Aguardando confirmação da placa.'}</p>}
      {user.readOnly && <p>Acesso somente para consulta.</p>}
      <div className="mv-cost-actions">{['Abastecimento','Manutenção'].map((category,index)=>
        <button key={category} disabled={!plate || user.readOnly || detailLoading || (selected && !trip)}
          onClick={()=>setWizard({category,plate,tripId:trip?.id,preview:admin})}>
          <svg viewBox="0 0 24 24" width="26" height="26" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" aria-hidden="true">
            <path d={index?'M15 4a5 5 0 0 0-6 6L3 16a3 3 0 0 0 5 5l6-6a5 5 0 0 0 6-6l-3 3-4-4 3-4Z':'M3 21h12M5 21V4h8v17M5 11h8M13 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V8l-4-4M18 6v4h3'}/>
          </svg>{category}<span aria-hidden="true">+</span>
        </button>)}</div>
      {!admin && <div className="mv-expense-history"><h2>Meus últimos lançamentos</h2>{!expenses.length ? <p>Nenhuma despesa nesta placa.</p>:expenses.map(d=><article key={d.id}><div><strong>{d.tipo}</strong><span>{money(d.valor)}</span></div><p>{d.fornecedor || d.observacao}</p>{d.devolucao&&<div className="mv-notice">Correção solicitada · {d.devolucao}
        <button className="btn" disabled={user.readOnly||!!offlineAt} onClick={async()=>{
          try{const {records}=await window.RB_API.listPlantao();const record=records.find(r=>r.id===d.id&&r.plate===plate);
            if(!record)throw new Error('Atualize a lista de despesas.');
            setWizard({record,plate,category:d.tipo});
          }catch(e){setError(e.message);}
        }}>Corrigir despesa</button></div>}<small>{dateLabel(d.data)} · {d.conferidoEm?'Conferida':'Aguardando conferência'}{d.pago?' · Paga':''}</small></article>)}</div>}
    </section>}
  </div></>;
}
window.MinhaViagem=MinhaViagem;

import React, {useState,useEffect} from 'react';
import './maintenance-products.css';
const km=value=>Number(value).toLocaleString('pt-BR')+' km';
const date=value=>String(value).slice(0,10).split('-').reverse().join('/');
function ProductRow({item,api,onConfirmed}) {
  const [planId,setPlanId]=useState(''),[checked,setChecked]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const plan=item.planos.find(plan=>String(plan.id)===planId);
  async function confirm() {
    setBusy(true);setError('');
    try {
      await api.confirmMaintenanceProduct({chave:item.chave,fingerprint:item.fingerprint,data:item.data,automacaoId:planId||null,confirmarTroca:checked});
      await onConfirmed();
    }catch(err){setError(err.message);}finally{setBusy(false);}
  }
  return <article className="mpr-item">
    <header><div><strong>{item.placa} · {item.componente}</strong><p>Produto {item.codigo} · quantidade {item.quantidade} · OS {item.numero} / {item.serie} · empresa {item.empresa}</p></div><span>{date(item.data)} · {item.km?km(item.km):'Sem KM'}</span></header>
    {item.confirmado ? <p role="status">{item.alterado?'OS alterada após a confirmação. Confira o histórico antes de qualquer correção.':`Já confirmado · registro ${item.confirmado.registro_id}`}</p> : item.problema ? <p role="status" className="mpr-pending">Pendente: {item.problema}</p> : <>
      <label>Destino do lançamento<select value={planId} disabled={busy} onChange={event=>{setPlanId(event.target.value);setChecked(false);}}><option value="">Somente histórico — não alterar vencimento</option>{item.planos.map(plan=><option key={plan.id} value={plan.id}>{plan.titulo} · intervalo {km(plan.intervalo_km)}</option>)}</select></label>
      {plan ? <p>Próximo vencimento: <strong>{km(plan.km_proximo_envio)}</strong> → <strong>{km(Number(item.km)+Number(plan.intervalo_km))}</strong>. Somente este plano será atualizado.</p> : <p>{item.planos.length?'Escolha um plano para recalcular o próximo vencimento, ou registre apenas no histórico.':'Nenhum plano correspondente cadastrado. O item pode ser registrado no histórico; cadastre um plano com intervalo para controlar os próximos alertas.'}</p>}
      <label className="mpr-check"><input type="checkbox" checked={checked} disabled={busy} onChange={event=>setChecked(event.target.checked)}/>Conferi a OS, a placa e o KM: houve substituição efetiva{plan?' e ela conclui a manutenção do plano escolhido':''}. Óleo lançado apenas para completar não é troca.</label>
      <button className="btn primary" disabled={!checked||busy} onClick={confirm}>{busy?'Registrando…':plan?'Confirmar troca e atualizar plano':'Confirmar somente no histórico'}</button>
    </>}
    {error&&<p role="alert">{error}</p>}
  </article>;
}
export default function MaintenanceProducts({api,onConfirmed}) {
  const [inicio,setInicio]=useState(''),[fim,setFim]=useState(''),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  async function load(event) {
    event?.preventDefault();setBusy(true);setError('');setResult(null);
    try {const data=await api.listMaintenanceProducts({...(inicio?{inicio}:{}),...(fim?{fim}:{})});setResult(data);}catch(err){setError(err.message);}finally{setBusy(false);}
  }
  useEffect(()=>{let active=true;setBusy(true);api.listMaintenanceProducts({}).then(data=>{if(active)setResult(data);}).catch(err=>{if(active)setError(err.message);}).finally(()=>{if(active)setBusy(false);});return()=>{active=false;};},[api]);
  async function confirmed(){await load();await onConfirmed?.();}
  return <section className="card mpr-panel" aria-label="Conferência da OS externa">
    <h2>Lançamentos detectados na OS externa</h2>
    <p>Conferência dos 11 produtos dos cinco Volkswagen cadastrados. A consulta não altera o KM nem envia mensagens. Cada troca precisa ser confirmada nesta primeira etapa.</p>
    <form className="mpr-search" onSubmit={load}><label>Início<input type="date" value={inicio} onChange={event=>setInicio(event.target.value)}/></label><label>Fim<input type="date" value={fim} onChange={event=>setFim(event.target.value)}/></label><button className="btn" disabled={busy}>Consultar lançamentos</button></form>
    {busy&&<p role="status">Consultando OS externas…</p>}{error&&<p role="alert">{error}</p>}
    {result&&<><p>{date(result.inicio)} a {date(result.fim)} · {result.items.length} itens. Lançamentos antigos também exigem conferência; não são aplicados automaticamente.</p>{result.temMais&&<p role="status">Há mais de 500 itens. Reduza o período para conferir todos.</p>}{!result.items.length&&<p>Nenhum produto mapeado encontrado no período.</p>}{result.items.map(item=><ProductRow key={item.chave+item.fingerprint} item={item} api={api} onConfirmed={confirmed}/>)}</>}
  </section>;
}

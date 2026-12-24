import React,{Fragment,useState} from 'react';
import {authorKey,authorLabel,filterReimbursementReview,reviewCells,reviewContext,reviewMoney,reviewPeriod,reviewState,reviewPayment,matchesReviewStatus,reviewTotal,reimbursementReviewText,printReimbursementReview,downloadReimbursementReview} from './reimbursement-review-model.js';
import {reimbursementOf} from './expense-report.js';
import './reimbursement-review.css';

const empty={dateFrom:'',dateTo:'',query:'',plate:'',author:'',service:'',customer:'',collection:'',status:'unpaid'};
const stages=[['unpaid','Falta pagar'],['pending','Reembolso pendente'],['received','Reembolso recebido'],['all','Todas as despesas']];
const collections=[['','Todos pendentes'],['a_cobrar','Falta cobrar'],['cobrado','Aguardando pagamento do cliente']];
function ReportRow({row,selected,onSelect,loading}) {
  const [open,setOpen]=useState(false);
  const cells=reviewCells(row),state=reviewState(row),payment=reviewPayment(row),refund=reimbursementOf(row);
  const label=state.key==='verify'?'Precisa conferir':state.key==='received'?'Recebido':refund.status==='a_cobrar'?'Falta cobrar':state.key==='none'?'Sem reembolso':'Aguardando cliente';
  return <Fragment><tr className={`rr-data-row ${selected?'':'rr-excluded'}`}>
    <td className="rr-check"><input type="checkbox" aria-label={`Incluir despesa ${row.id}`} disabled={loading} checked={selected} onChange={onSelect}/></td>
    <td className="rr-date">{cells[0]}</td><td className="rr-plate">{cells[1]}</td>
    <td className="rr-description"><strong>{cells[2]}</strong><span>{cells[4]}</span>{(!row.supplier||(!refund.customer&&state.key!=='none'))&&<small className="rr-missing">{!row.supplier?'Fornecedor não informado':'Cliente não informado'}</small>}</td>
    <td className="rr-author"><span className="rr-mobile-label">Lançado por </span>{cells[3]}</td><td className="rr-amount">{cells[5]}</td>
    <td className="rr-payment"><span className="rr-mobile-label">Pagamento </span><span className={`rr-status payment-${payment.key}`}>{payment.key==='unknown'?'Não informado':payment.label}</span></td>
    <td className="rr-state"><span className="rr-mobile-label">Reembolso </span><span className={`rr-status ${state.key}`}>{label}</span></td>
    <td className="rr-expand"><button type="button" aria-label={`Detalhes da despesa ${row.id}`} aria-expanded={open} aria-controls={`rr-detail-${row.id}`} onClick={()=>setOpen(value=>!value)}><span aria-hidden="true">{open?'−':'+'}</span></button></td>
  </tr>{open&&<tr className="rr-detail-row" id={`rr-detail-${row.id}`}><td colSpan={9}><dl>
    <div><dt>Cliente do reembolso</dt><dd>{cells[6]}</dd></div><div><dt>CT-e / documento de cobrança</dt><dd>{cells[7]}</dd></div><div><dt>Situação do reembolso</dt><dd>{cells[8]}</dd></div><div><dt>Pagamento da despesa</dt><dd>{payment.label}</dd></div>
    {row.note&&<div><dt>Descrição da despesa</dt><dd>{row.note}</dd></div>}{refund.note&&<div><dt>Observação do reembolso</dt><dd>{refund.note}</dd></div>}
  </dl><small>Desmarcar a despesa altera apenas esta lista. O lançamento original permanece igual.</small></td></tr>}</Fragment>;
}

export default function ReimbursementReview({records,initialFilters={},checkedAt,warning,loading=false,error='',onRefresh,Dialog,onClose,onDownload=downloadReimbursementReview,onPrint=printReimbursementReview}) {
  const [filters,setFilters]=useState({...empty,status:initialFilters.status || 'unpaid',dateFrom:initialFilters.dateFrom || '',dateTo:initialFilters.dateTo || ''});
  const [period,setPeriod]=useState(initialFilters.dateFrom || initialFilters.dateTo?'custom':'all');
  const [excluded,setExcluded]=useState(new Set());
  const [message,setMessage]=useState('');
  const [showText,setShowText]=useState(false);
  const [more,setMore]=useState(false);
  const authors=[...new Map(records.map(row=>[authorKey(row),{key:authorKey(row),label:authorLabel(row)}])).values()].sort((a,b)=>a.label.localeCompare(b.label,'pt-BR'));
  const services=[...new Set(records.map(row=>row.service).filter(Boolean))].sort();
  const customers=[...new Set(records.map(row=>reimbursementOf(row).customer).filter(Boolean))].sort();
  const invalid=Boolean(filters.dateFrom && filters.dateTo && filters.dateFrom>filters.dateTo);
  const scoped=invalid?[]:filterReimbursementReview(records,{...filters,status:'all'});
  const counts=Object.fromEntries(stages.map(([key])=>[key,scoped.filter(row=>matchesReviewStatus(row,key)).length]));
  const unconfirmed=scoped.filter(row=>reviewState(row).key==='verify').length;
  const rows=scoped.filter(row=>matchesReviewStatus(row,filters.status,filters.collection));
  const selected=rows.filter(row=>!excluded.has(row.id));
  const context=reviewContext(filters,authors),text=reimbursementReviewText(selected,context,checkedAt);
  const canShare=selected.length>0&&!loading&&!error;
  const extraCount=[filters.plate,filters.service,filters.customer].filter(Boolean).length;
  const update=(key,value)=>{setFilters(current=>({...current,[key]:value,...(key==='status'?{collection:''}:{})}));setMessage('');};
  function choosePeriod(value){setPeriod(value);setMessage('');if(value!=='custom')setFilters(current=>({...current,...reviewPeriod(value)}));}
  const toggle=id=>setExcluded(current=>{const next=new Set(current);if(next.has(id))next.delete(id);else next.add(id);return next;});
  function selectAll(value){setExcluded(current=>{const next=new Set(current);rows.forEach(row=>value?next.delete(row.id):next.add(row.id));return next;});}
  function clear(){setFilters({...empty});setPeriod('all');setExcluded(new Set());setMessage('');}
  async function copy(){if(!canShare)return;try{await navigator.clipboard.writeText(text);setMessage('Lista copiada. Cole na conversa com a equipe.');}catch{setShowText(true);setMessage('Selecione o texto abaixo e copie para enviar.');}}
  function exportRows(action){if(!canShare)return;try{action();setMessage('');}catch(failure){setMessage(failure.message || 'Não foi possível gerar o relatório.');}}
  const updated=checkedAt?new Date(checkedAt).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):null;
  return <Dialog onClose={onClose} saving={false} step="reimbursement-review"><section className="rr-report">
    <header className="rr-heading"><div><p className="mp-eyebrow">CONFERIR E COMPARTILHAR</p><h2 id="mp-edit-title" data-step-title tabIndex={-1}>Relatório de despesas</h2><p>Acompanhe o que falta pagar e o que falta receber do cliente.</p></div><button type="button" className="mp-close" aria-label="Fechar relatório de despesas" onClick={onClose}>×</button></header>
    <div className="rr-body">
      <div className="rr-filters">
        <label>Lançado por<select value={filters.author} onChange={event=>update('author',event.target.value)}><option value="">Todos</option>{authors.map(author=><option key={author.key} value={author.key}>{author.label}</option>)}</select></label>
        <label>Período<select value={period} onChange={event=>choosePeriod(event.target.value)}><option value="all">Todo o período</option><option value="month">Este mês</option><option value="previous">Mês passado</option><option value="custom">Personalizado</option></select></label>
        <label className="rr-search">Buscar despesas<input type="search" placeholder="Placa, fornecedor, despesa ou CT-e" value={filters.query} onChange={event=>update('query',event.target.value)}/></label>
      </div>
      {period==='custom'&&<div className="rr-custom-dates"><label>Data inicial<input type="date" value={filters.dateFrom} onChange={event=>update('dateFrom',event.target.value)}/></label><label>Data final<input type="date" value={filters.dateTo} onChange={event=>update('dateTo',event.target.value)}/></label></div>}
      <div className="rr-tools"><div><button type="button" className="rr-text-button" aria-expanded={more} onClick={()=>setMore(value=>!value)}>Mais filtros{extraCount?` (${extraCount})`:''} <span aria-hidden="true">{more?'−':'+'}</span></button>{Object.entries(filters).some(([key,value])=>value&&!['status','collection'].includes(key))&&<button type="button" className="rr-text-button" onClick={clear}>Limpar filtros</button>}</div><div className="rr-refresh"><small>{loading?'Consultando dados…':error?'Falha na atualização':updated?`Atualizado em ${updated}`:'Sem confirmação recente do ERP'}</small>{onRefresh&&<button type="button" className="rr-refresh-button" disabled={loading} onClick={()=>{setMessage('');onRefresh();}}>{loading?'Atualizando…':'Atualizar dados'}</button>}</div></div>
      {more&&<div className="rr-extra-filters"><label>Tipo de despesa<select value={filters.service} onChange={event=>update('service',event.target.value)}><option value="">Todos os tipos</option>{services.map(value=><option key={value}>{value}</option>)}</select></label><label>Cliente do reembolso<select value={filters.customer} onChange={event=>update('customer',event.target.value)}><option value="">Todos os clientes</option>{customers.map(value=><option key={value}>{value}</option>)}</select></label><label>Placa<input placeholder="Todas as placas" maxLength={8} value={filters.plate} onChange={event=>update('plate',event.target.value.toUpperCase())}/></label></div>}
      <div className="rr-stages" role="group" aria-label="Filtrar despesas por situação">{stages.map(([key,label])=><button type="button" key={key} className={key} aria-label={`${label} ${counts[key]}`} aria-pressed={filters.status===key} onClick={()=>update('status',key)}><span>{label}</span><b>{counts[key]}</b></button>)}</div>
      {filters.status==='pending'&&<div className="rr-collections" role="group" aria-label="Etapa da cobrança">{collections.map(([key,label])=><button type="button" key={key} aria-pressed={filters.collection===key} onClick={()=>update('collection',key)}>{label} <b>{scoped.filter(row=>matchesReviewStatus(row,'pending',key)).length}</b></button>)}</div>}
      {filters.status==='unpaid'&&<p className="rr-help">Despesas sem pagamento registrado. Quando o pagamento não foi informado, confirme antes de pagar.</p>}
      {unconfirmed>0&&<button type="button" className="rr-text-button rr-verify-link" aria-pressed={filters.status==='verify'} onClick={()=>update('status','verify')}>Ver reembolsos sem confirmação {unconfirmed}</button>}
      {error&&<p className="rr-warning" role="alert">{error} Os dados anteriores foram mantidos. Atualize novamente antes de compartilhar.</p>}
      {warning&&<p className="rr-warning" role="alert">{warning}</p>}
      {filters.status==='verify'&&<p className="rr-help">Estes itens precisam de confirmação ou revisão do vínculo. Não representam recebimento nem dívida confirmados.</p>}
      {invalid&&<p role="alert">A data inicial deve ser anterior ou igual à data final.</p>}
      <div className="rr-selection"><strong>{selected.length} selecionada(s) <span>de {rows.length} despesa(s)</span></strong><span>Desmarque o que não quer enviar.</span></div>
      <div className="rr-table-wrap" aria-busy={loading}><table><caption className="rr-sr-only">Despesas para conferência</caption><thead><tr><th className="rr-check"><input type="checkbox" aria-label="Selecionar todas as despesas visíveis" checked={rows.length>0&&selected.length===rows.length} disabled={!rows.length||loading} ref={node=>{if(node)node.indeterminate=selected.length>0&&selected.length<rows.length;}} onChange={event=>selectAll(event.target.checked)}/></th><th className="rr-date">Data</th><th className="rr-plate">Placa</th><th>Despesa / fornecedor</th><th className="rr-author">Lançado por</th><th className="rr-amount">Valor</th><th className="rr-payment">Pagamento</th><th className="rr-state">Reembolso</th><th className="rr-expand"><span className="rr-sr-only">Detalhes</span></th></tr></thead><tbody>{rows.map(row=><ReportRow key={row.id} row={row} selected={!excluded.has(row.id)} loading={loading} onSelect={()=>toggle(row.id)}/>)}</tbody></table></div>
      {!invalid&&!rows.length&&<div className="rr-empty" role="status"><strong>Nenhuma despesa nesta seleção.</strong><span>{filters.status==='pending'&&unconfirmed?`Há ${unconfirmed} reembolso(s) sem confirmação do ERP.`:'Experimente outro colaborador, período ou situação.'}</span><button type="button" className="rr-text-button" onClick={clear}>Limpar filtros</button></div>}
      <details className="rr-explanation"><summary>Como interpretar esta lista</summary><p>“Lançado por” é o usuário que registrou a despesa. Com CT-e vinculado, o recebimento é consultado no ERP; sem vínculo, a situação é informada manualmente.</p><p>Os valores são das despesas integrais, não o saldo a pagar ou a receber; não descontam recebimentos parciais. Desmarcar um item não altera sua situação financeira.</p></details>
      <button type="button" className="rr-text-button" aria-expanded={showText} onClick={()=>setShowText(value=>!value)}>{showText?'Ocultar prévia da mensagem':'Ver mensagem antes de copiar'}</button>
      {showText&&<textarea className="rr-share-text" aria-label="Lista de despesas para compartilhar" readOnly rows={10} value={text} onFocus={event=>event.target.select()}/>}
      {message&&<p role="status">{message}</p>}
    </div>
    <footer className="rr-footer"><div><small>{selected.length} despesa(s) selecionada(s)</small><strong>{reviewMoney(reviewTotal(selected))}</strong><small>Valor integral das despesas</small></div><div><button type="button" className="rr-secondary" disabled={!canShare} title="Baixar planilha CSV" onClick={()=>exportRows(()=>onDownload(selected))}>Planilha</button><button type="button" className="rr-secondary" disabled={!canShare} title="Abrir impressão para salvar como PDF" onClick={()=>exportRows(()=>onPrint(selected,context,checkedAt))}>PDF para enviar</button><button type="button" className="rr-primary" disabled={!canShare} onClick={copy}>Copiar para WhatsApp <span aria-hidden="true">→</span></button></div></footer>
  </section></Dialog>;
}

import React from 'react';
import {matchesReimbursement} from './expense-report.js';

const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const stages=[
  ['aguardando','Total pendente','A emitir + aguardando pagamento'],
  ['a_cobrar','Falta emitir cobrança','Pendente de cobrança ao cliente'],
  ['cobrado','Aguardando pagamento','Cobrança registrada, sem baixa'],
  ['recebido','Recebido','Reembolsos com baixa registrada'],
];
const checks=[
  ['com_reembolso','Total com reembolso'],
  ['sem_vinculo','Falta vincular CT-e'],
  ['verificar_vinculo','Verificar vínculo no ERP'],
  ['indisponivel','ERP indisponível'],
];

export default function ReimbursementFilters({rows,loading,error=false,selected,onSelect}){
  const totals=Object.fromEntries([...stages,...checks].map(([key])=>[key,{count:0,cents:0}]));
  for(const row of rows){
    for(const key of Object.keys(totals)){
      if(!matchesReimbursement(row,key))continue;
      totals[key].count++;
      totals[key].cents+=Math.round(Number(row.amount)*100);
    }
  }
  const toggle=key=>onSelect(selected===key?'':key);
  return <section className="mp-refunds" aria-label="Indicadores de reembolso">
    <header><h3>Reembolsos de clientes</h3><span>Selecione um cartão para ver as despesas</span></header>
    <div className="mp-refund-stages">
      {stages.map(([key,label,help])=>{
        const {count,cents}=totals[key];
        return <button key={key} className={key} type="button" disabled={loading||Boolean(error)}
          aria-pressed={selected===key} onClick={()=>toggle(key)}>
          <b>{label}<span aria-hidden="true">{selected===key?'✓':'↗'}</span></b>
          <strong>{loading||error?'—':money.format(cents/100)}</strong>
          <span>{loading?'Carregando…':error?'Consulta indisponível':count+(count===1?' despesa':' despesas')}</span>
          <small>{help}</small>
        </button>;
      })}
    </div>
    <div className="mp-refund-checks">
      {checks.map(([key,label],i)=>i>1&&!totals[key].count?null:
        <button key={key} type="button" disabled={loading||Boolean(error)} aria-pressed={selected===key} onClick={()=>toggle(key)}>
          {label} <b>{loading||error?'—':totals[key].count}</b>
        </button>)}
    </div>
    <p>Valores pela despesa integral, sem descontar recebimentos parciais. “Falta vincular CT-e” inclui cobranças manuais, mesmo as já recebidas.</p>
    {!loading&&!error&&!!(totals.verificar_vinculo.count+totals.indisponivel.count)&&
      <p className="mp-refund-warning">Há lançamentos sem confirmação do ERP. Os totais incluem a situação exibida para cada despesa.</p>}
  </section>;
}

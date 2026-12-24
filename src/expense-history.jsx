import {expenseTitle} from './expense-subtype.jsx';
import {supplierLabel} from "./expense-supplier-origin.js";
import {reimbursementOf,reimbursementDisplay} from './expense-report.js';
import React,{useState} from "react";

const money = value => value.toLocaleString("pt-BR", {style:"currency",currency:"BRL"});
const day = row => row.expenseDate || new Date(row.date).toLocaleDateString("en-CA",{timeZone:"America/Sao_Paulo"});
export const isExpenseChecked = record => Boolean(record.checked);
export function expenseTotals(rows) {
  const sums = {total:0,pending:0,checked:0,fuel:0,maintenance:0,other:0,unloading:0};
  for (const row of rows) {
    const cents = Math.round(Number(row.amount) * 100);
    sums.total += cents;
    sums[isExpenseChecked(row) ? "checked" : "pending"] += cents;
    sums[row.service === "Abastecimento" ? "fuel" : row.service === 'Descarga' ? 'unloading' : row.service === "Outros" ? "other" : "maintenance"] += cents;
  }
  return Object.fromEntries(Object.entries(sums).map(([key,value])=>[key,value/100]));
}

export function ExpenseSummary({records}) {
  const sums = expenseTotals(records);
  return <section className="mp-period-summary" aria-label="Resumo do período">
    <h3>Resumo do período</h3><p>{records.length} {records.length === 1 ? "despesa" : "despesas"} · Valores dos filtros selecionados</p>
    <div className="mp-summary-grid">{[["Total registrado","total"],["A conferir","pending"],["Conferido","checked"]].map(([label,key])=>
      <div key={key}><span>{label}</span><strong>{money(sums[key])}</strong></div>)}</div>
    <div className="mp-category-totals">{[["Abastecimento","fuel"],["Manutenção","maintenance"],["Descarga","unloading"],["Outros","other"]].map(([label,key])=>
      <div key={key}><span>{label}</span><b>{money(sums[key])}</b></div>)}</div>
  </section>;
}

// Mount expensive editors only when requested, then retain them to preserve drafts.
function ExpenseDetails({children,renderContent}) {
  const [visited,setVisited]=useState(false);
  return <details className="mp-expense-detail" onToggle={event=>{if(event.currentTarget.open)setVisited(true);}}>
    {children}{visited && renderContent()}
  </details>;
}

export default function ExpenseHistory({records, isDriver, currentPlate, renderRecord, onReview, onUndoReview, onPosting, onPayment, onCorrectAmount, onRepayment, onReimbursement, onReceipt, reviewDisabled=false, expandGroups=false}) {
  const sorted = [...records].sort((a,b)=>day(b).localeCompare(day(a)) || String(b.date).localeCompare(String(a.date)));
  function recordRows(rows) {
    return rows.map(row=><article className="mp-expense-row" key={row.id}>
      <ExpenseDetails renderContent={()=>renderRecord(row)}><summary>
        <span className="mp-expense-date"><time>{day(row).split("-").reverse().join("/")}</time><span>{row.expenseTime?.slice(0,5) || "Data da despesa"}</span></span>
        <span className="mp-expense-description"><strong>{expenseTitle(row)}</strong><span>{supplierLabel(row)}</span><span>Lançado por: {row.author || "Não informado"}</span>
          <span className="mp-expense-evidence">{row.photoKinds?.invoice || row.hasReceipt ? "Nota anexada" : row.receiptReason ? "Ausência de nota justificada" : "Sem comprovante registrado"}</span>
        </span>
        <span className="mp-expense-amount"><b>{money(Number(row.amount))}</b><span className={`mp-status ${isExpenseChecked(row) ? "checked" : ""}`}>{isExpenseChecked(row) ? "Conferido" : "A conferir"}</span>{row.paid && <small>Pago</small>}{row.repayment && <small className={'mp-return-tag '+row.repayment.status}>{row.repayment.status==='open'?'A devolver':'Devolvido'} · {money(row.repayment.amount)}</small>}{reimbursementOf(row).status !== "nao_aplicavel" && <small className={`mp-reimbursement-badge ${reimbursementOf(row).status}`}>{reimbursementDisplay(row)}</small>}</span>
        <span className="mp-expense-toggle"><span className="mp-expense-view">Ver detalhes</span><span className="mp-expense-hide">Fechar detalhes</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg><span className="mp-sr-only"> de {expenseTitle(row)} em {day(row).split("-").reverse().join("/")}</span></span>
      </summary>
      </ExpenseDetails>
      {(onReview || onUndoReview || onPayment || onPosting || onReimbursement || onCorrectAmount || onRepayment) && <div className="mp-row-review">
        <span className={isExpenseChecked(row) ? "mp-review-done" : "mp-review-pending"}>
          {isExpenseChecked(row) ? `Conferido por ${row.checkedBy || "usuário autorizado"}${row.checkedAt ? ` em ${new Date(row.checkedAt).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}` : ""}` : row.paid ? "Pago · conferência pendente" : "Conferência pendente"}
        </span>
        <div>{onPayment && <button type="button" className="mp-review-receipt" disabled={reviewDisabled} onClick={()=>onPayment(row)}>{row.paid ? "Editar pagamento" : "Registrar pagamento"}</button>}
          {onReceipt && row.hasReceipt && <button type="button" className="mp-review-receipt" onClick={()=>onReceipt(row)}>Abrir comprovante</button>}
          {onReimbursement && reimbursementOf(row).status !== "nao_aplicavel" && <button type="button" className="mp-review-receipt" disabled={reviewDisabled} onClick={()=>onReimbursement(row)}>{reimbursementOf(row).document ? "Editar reembolso" : "Lançar reembolso"}</button>}
          {onCorrectAmount && <button type="button" className="mp-review-receipt" disabled={reviewDisabled} onClick={()=>onCorrectAmount(row)}>Corrigir valor</button>}
          {onRepayment && (row.paid || row.repayment) && <button type="button" className="mp-review-receipt" disabled={reviewDisabled} onClick={()=>onRepayment(row)}>
            {row.repayment?.status==='settled'?'Ver baixa':row.repayment?'Baixar pendência':'Registrar pendência'}
          </button>}
          {onPosting && <button type="button" className="mp-review-receipt" disabled={reviewDisabled} onClick={()=>onPosting(row)}>{row.erpDocument ? "Editar vínculo ERP" : "Vincular documento ERP"}</button>}
          {onUndoReview && isExpenseChecked(row) && <button type="button" className="mp-review-receipt" disabled={reviewDisabled} onClick={()=>onUndoReview(row)}>Desfazer conferência</button>}
          {onReview && !isExpenseChecked(row) && <button type="button" className="mp-review-confirm" disabled={reviewDisabled} onClick={()=>onReview(row)}>Marcar como conferido</button>}
        </div>
      </div>}
    </article>);
  }
  function plateGroups(rows) {
    const plates = [...new Set(rows.map(row=>row.plate))].sort();
    return plates.map(plate=>{
      const items=rows.filter(row=>row.plate===plate), sums=expenseTotals(items);
      return <details className="mp-plate-group" key={plate || "without-vehicle"} open={expandGroups || undefined}>
        <summary><span className="mp-group-identity"><strong>{plate || "Sem veículo"}</strong><span>{items.length} {items.length === 1 ? "despesa" : "despesas"}</span></span><span className="mp-group-value">Total no período <b>{money(sums.total)}</b></span><span className={`mp-group-value ${items.some(item=>!isExpenseChecked(item)) ? "has-pending" : "all-checked"}`}>{items.some(item=>!isExpenseChecked(item)) ? "A conferir" : "Tudo conferido"}<b>{items.some(item=>!isExpenseChecked(item)) ? money(sums.pending) : "✓"}</b></span><span className="mp-group-chevron" aria-hidden="true">⌄</span></summary>
        <div className="mp-group-records">{recordRows(items)}</div>
      </details>;
    });
  }
  if (!isDriver) return <div className="mp-plate-groups">{plateGroups(sorted)}</div>;
  const current=sorted.filter(row=>row.plate===currentPlate), previous=sorted.filter(row=>row.plate!==currentPlate);
  const months=[...new Set(current.map(row=>day(row).slice(0,7)))];
  return <div className="mp-plate-groups">
    <h3>{currentPlate ? `Sua placa atual · ${currentPlate}` : "Placa atual não confirmada"}</h3>
    {!current.length && <p className="mp-history-help">Nenhuma despesa da placa atual neste período.</p>}
    {months.map(month=><section className="mp-driver-month" key={month}>
      <h4>{new Date(`${month}-01T12:00:00Z`).toLocaleDateString("pt-BR",{month:"long",year:"numeric",timeZone:"America/Sao_Paulo"})}</h4>
      {recordRows(current.filter(row=>day(row).startsWith(month)))}
    </section>)}
    {previous.length>0 && <details className="mp-previous-plates"><summary>Histórico de outras placas <span>{previous.length} despesa(s)</span></summary>
      {plateGroups(previous)}
    </details>}
  </div>;
}

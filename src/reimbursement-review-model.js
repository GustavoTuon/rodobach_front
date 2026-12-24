import {expenseTitle} from './expense-subtype.jsx';
import {reimbursementOf, reportExpenseDate} from './expense-report.js';
import {normalizeExpenseSearch} from './expense-filters.jsx';

export const reviewMoney=value=>Number(value || 0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export const reviewDate=value=>value ? value.split('-').reverse().join('/') : 'Não informada';
export const authorKey=row=>row.authorId!=null ? `id:${row.authorId}` : row.author ? `login:${row.author}` : 'unknown';
export const authorLabel=row=>row.author?.trim() || 'Não informado';
export function reviewPayment(row) {
  if(row.paid===true)return {key:'paid',label:'Pago'};
  if(row.paid===false)return {key:'unpaid',label:'Não pago'};
  return {key:'unknown',label:'Pagamento não informado'};
}
export function matchesReviewStatus(row,status='unpaid',collection='') {
  if(status==='all')return true;
  if(status==='unpaid')return row.paid!==true;
  return reviewState(row).key===status && (status!=='pending'||!collection||reimbursementOf(row).status===collection);
}
export function reviewState(row) {
  if(row.reimbursementSync?.status==='unavailable')return {key:'verify',label:'Sem confirmação — ERP indisponível'};
  if(row.reimbursementSync?.status==='needs_review')return {key:'verify',label:'Verificar vínculo do CT-e'};
  const refund=reimbursementOf(row);
  const automatic=Boolean(refund.erpDocument);
  if(automatic && row.reimbursementSync?.status!=='verified')return {key:'verify',label:'Sem confirmação atual do ERP'};
  if(refund.status==='recebido')return {key:'received',label:automatic?'Recebido no ERP':'Recebido — informado manualmente'};
  if(refund.status==='a_cobrar')return {key:'pending',label:'Falta emitir cobrança'};
  if(refund.status==='cobrado')return {key:'pending',label:automatic?'Aguardando pagamento no ERP':'Aguardando reembolso — manual'};
  return {key:'none',label:'Sem reembolso previsto'};
}

export function reviewPeriod(preset,now=new Date()) {
  if(!['month','previous'].includes(preset))return {dateFrom:'',dateTo:''};
  const today=now.toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});
  const [year,month]=today.split('-').map(Number);
  if(preset==='month')return {dateFrom:`${today.slice(0,7)}-01`,dateTo:today};
  const end=new Date(Date.UTC(year,month-1,0)).toISOString().slice(0,10);
  return {dateFrom:`${end.slice(0,7)}-01`,dateTo:end};
}
export const reviewStatusLabels={unpaid:'Falta pagar',pending:'Reembolso pendente',verify:'Reembolso sem confirmação',received:'Reembolso recebido',none:'Sem reembolso previsto',all:'Todas as despesas'};
export function filterReimbursementReview(records,filters) {
  const term=normalizeExpenseSearch(filters.plate).replace(/[^a-z0-9]/g,'');
  const query=normalizeExpenseSearch(filters.query);
  return records.filter(row=>{
    const date=reportExpenseDate(row);
    const refund=reimbursementOf(row);
    const searchable=normalizeExpenseSearch([...reviewCells(row),row.note,refund.note,refund.erpDocument?.code].join(' '));
    const matchesQuery=!query || query.split(/\s+/).every(word=>searchable.includes(word)) || normalizeExpenseSearch(row.plate).replace(/[^a-z0-9]/g,'').includes(query.replace(/[ -]/g,''));
    return (!filters.dateFrom || date>=filters.dateFrom) && (!filters.dateTo || date<=filters.dateTo)
      && (!filters.author || authorKey(row)===filters.author)
      && (!term || normalizeExpenseSearch(row.plate).replace(/[^a-z0-9]/g,'').includes(term))
      && (!filters.service || row.service===filters.service)
      && (!filters.customer || refund.customer===filters.customer)
      && matchesQuery
      && matchesReviewStatus(row,filters.status,filters.collection);
  }).sort((a,b)=>reportExpenseDate(a).localeCompare(reportExpenseDate(b)) || String(a.id).localeCompare(String(b.id)));
}

export const reviewTotal=rows=>rows.reduce((sum,row)=>sum+Math.round(Number(row.amount || 0)*100),0)/100;
export const reviewColumns=['Data','Placa','Despesa','Lançado por','Fornecedor / favorecido','Valor da despesa','Cliente do reembolso','CT-e / cobrança','Reembolso','Pagamento da despesa'];
export function reviewCells(row) {
  const refund=reimbursementOf(row),document=refund.erpDocument;
  const documentLabel=document ? `${refund.document || `CT-e ${document.code}`} · Empresa ${document.company} · Série ${document.series}` : refund.document || 'Não informado';
  return [reviewDate(reportExpenseDate(row)),row.plate || 'Sem veículo',expenseTitle(row),authorLabel(row),row.supplier || 'Não informado',reviewMoney(row.amount),refund.customer || 'Não informado',documentLabel,reviewState(row).label,reviewPayment(row).label];
}
export function reviewContext(filters,authors) {
  return [`Período: ${!filters.dateFrom&&!filters.dateTo?'Todo o período':`${filters.dateFrom?reviewDate(filters.dateFrom):'início'} até ${filters.dateTo?reviewDate(filters.dateTo):'hoje'}`}`,`Lançado por: ${authors.find(item=>item.key===filters.author)?.label || 'Todos'}`,`Situação: ${reviewStatusLabels[filters.status] || 'Falta pagar'}`,filters.status==='pending'&&filters.collection&&`Cobrança: ${filters.collection==='a_cobrar'?'Falta cobrar':'Aguardando pagamento do cliente'}`,filters.query&&`Busca: ${filters.query}`,filters.plate&&`Placa: ${filters.plate}`,filters.service&&`Despesa: ${filters.service}`,filters.customer&&`Cliente: ${filters.customer}`].filter(Boolean).join(' · ');
}
const clean=value=>String(value ?? '').replace(/[\r\n]+/g,' ').trim();
export function reimbursementReviewText(rows,context,checkedAt) {
  const lines=['*Relatório de despesas*',clean(context),checkedAt?`Consulta ao ERP: ${new Date(checkedAt).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}`:'Consulta ao ERP: sem data de confirmação.','', 'Por favor, confiram a situação dos itens abaixo:'];
  const groups=new Map();
  rows.forEach(row=>{const key=authorKey(row);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);});
  [...groups.values()].sort((a,b)=>authorLabel(a[0]).localeCompare(authorLabel(b[0]),'pt-BR')).forEach(group=>{
    lines.push('',`*Lançado por: ${clean(authorLabel(group[0]))}*`);
    group.forEach((row,index)=>{
      const values=reviewCells(row).map(clean);
      lines.push(`${index+1}. ${values[0]} · ${values[1]} · ${values[2]}`,`Fornecedor: ${values[4]} · Valor: ${values[5]}`,`Cliente: ${values[6]} · CT-e / cobrança: ${values[7]}`,`Pagamento: ${values[9]} · Reembolso: ${values[8]}`,'');
    });
    lines.push(`Subtotal de ${clean(authorLabel(group[0]))}: ${reviewMoney(reviewTotal(group))} · ${group.length} despesa(s)`);
  });
  lines.push('',`${rows.length} despesa(s) · Valor das despesas: ${reviewMoney(reviewTotal(rows))}`,'Os valores são das despesas integrais, não o saldo a pagar ou a receber; não descontam recebimentos parciais.');
  return lines.join('\n');
}
export function reimbursementReviewCsv(rows) {
  const cell=value=>{
    let text=String(value ?? '');
    if(/^[\s]*[=+@-]/.test(text)||/^[\t\r\n]/.test(text))text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  };
  return '\uFEFF'+[reviewColumns, ...rows.map(row=>reviewCells(row).map((value,index)=>index===5?Number(row.amount || 0).toFixed(2).replace('.',','):value))].map(row=>row.map(cell).join(';')).join('\r\n');
}
export function downloadReimbursementReview(rows) {
  const url=URL.createObjectURL(new Blob([reimbursementReviewCsv(rows)],{type:'text/csv;charset=utf-8;'}));
  const link=document.createElement('a');link.href=url;link.download='relatorio-despesas.csv';
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const escape=value=>String(value ?? '').replace(/[&<>"']/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
export function reimbursementReviewHtml(rows,context,checkedAt) {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório de despesas</title><style>@page{size:A4 landscape;margin:12mm}body{font:12px Arial,sans-serif;color:#182532;margin:24px}h1{font-size:22px}p{line-height:1.5}table{width:100%;border-collapse:collapse}th,td{border:1px solid #cbd5df;padding:8px;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#eef3f7}th:nth-child(1),td:nth-child(1),th:nth-child(2),td:nth-child(2),th:nth-child(6),td:nth-child(6){white-space:nowrap}thead{display:table-header-group}tr{break-inside:avoid}small{color:#526170}footer{margin-top:18px}</style></head><body><h1>Relatório de despesas</h1><p>${escape(context)}</p><p>${escape(checkedAt?`Consulta ao ERP: ${new Date(checkedAt).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}`:'Consulta ao ERP: sem data de confirmação.')}</p><table><thead><tr>${reviewColumns.map(label=>`<th>${escape(label)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${reviewCells(row).map(value=>`<td>${escape(value)}</td>`).join('')}</tr>`).join('')}</tbody></table><footer><strong>${rows.length} despesa(s) · Valor das despesas: ${escape(reviewMoney(reviewTotal(rows)))}</strong><p>Os valores são das despesas integrais, não o saldo a pagar ou a receber; não descontam recebimentos parciais.</p></footer></body></html>`;
}
export function printReimbursementReview(rows,context,checkedAt) {
  const popup=window.open('','_blank');
  if(!popup)throw new Error('O navegador bloqueou a impressão. Permita abrir a janela e tente novamente.');
  popup.opener=null;
  popup.document.write(reimbursementReviewHtml(rows,context,checkedAt));popup.document.close();popup.focus();popup.print();
}

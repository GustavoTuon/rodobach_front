import RepaymentDriver,{Mark} from './repayment-driver.jsx';
import './expense-repayment.css';
import React,{useEffect,useState} from 'react';

const money=value=>Number(value).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const day=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});
const actor=value=>value.login+' · '+new Date(value.at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});

export function RepaymentNotice(){
  const [total,setTotal]=useState(0);
  useEffect(()=>{
    let active=true;
    async function refresh(){
      if(document.hidden)return;
      try{
        const data=await window.RB_API.pendingRepayments();
        if(active)setTotal(data.total);
      }catch{ /* Preserve the count until the next refresh. */ }
    }
    refresh();
    const timer=setInterval(refresh,60000);
    window.addEventListener('focus',refresh);
    return ()=>{active=false;clearInterval(timer);window.removeEventListener('focus',refresh);};
  },[]);
  return total>0?<div className="cte-notifications">
    <a className="btn cte-notifications-trigger" href="/manutencao-plantao?devolucao=open" aria-label={total===1?'1 devolução pendente':total+' devoluções pendentes'}>
      R$ <span>Devoluções</span><b>{total}</b>
    </a>
  </div>:null;
}

export function RepaymentDetails({data}){
  return <div className="mp-return-summary">
    <strong>{data.status==='open'?'Pendente':'Baixada'} · {money(data.amount)} · {data.driver}</strong>
    <span>Pago {money(data.paidAmount)} · Correto {money(data.correctAmount)}</span>
    <span>{data.reason}</span>
    <small>Aberta por {actor(data.openedBy)}</small>
    {data.settledBy&&<>
      <span>Recebido em {data.receivedDate.split('-').reverse().join('/')} · {data.method} {data.note}</span>
      <small>Baixada por {actor(data.settledBy)}</small>
    </>}
  </div>;
}

export default function ExpenseRepayment({record,onSave,onClose,busy}){
  const data=record.repayment;
  const [error,setError]=useState('');
  const [paid,setPaid]=useState(String(record.amount));
  const [correct,setCorrect]=useState('');
  const cents=Math.round(Number(paid)*100)-Math.round(Number(correct)*100);
  const [driver,setDriver]=useState(record.authorProfile==='motorista'?record.author||'':'');
  const [reason,setReason]=useState('');
  const validAmounts=correct!==''&&paid!==''&&Number(correct)>=0&&Number(paid)<=999999.99&&cents>0;
  const steps=[['Motorista',!!driver.trim()],['Valores',validAmounts],['Motivo',reason.trim().length>=5]];
  const settled=data?.status==='settled';
  async function save(event){
    event.preventDefault();
    if(busy||settled)return;
    const form=new FormData(event.currentTarget);
    const body=data?{receivedDate:form.get('receivedDate'),method:form.get('method'),note:form.get('note').trim()}:
      {paidAmount:Number(paid),correctAmount:Number(correct),driver:form.get('driver').trim(),reason:form.get('reason').trim()};
    if(!data&&(!body.driver||body.reason.length<5||cents<=0)){
      setError('Confira o motorista, a diferença positiva e o motivo com pelo menos 5 caracteres.');
      return;
    }
    setError('');
    try{await onSave({...body,version:record.version});onClose();}
    catch(e){setError(e.message||'Falha ao salvar a devolução.');}
  }
  return <form className="rp-form" onSubmit={save}>
    <header className="rp-header">
      <span className="rp-icon"><Mark icon={settled?'check':'back'}/></span>
      <div><small>Devolução de despesa</small>
        <h2 id="mp-edit-title" data-step-title tabIndex={-1}>
          {settled?'Devolução baixada':data?'Baixar pendência':'Registrar pendência'}
        </h2>
      </div>
      <button type="button" aria-label="Fechar janela" disabled={busy} onClick={onClose}><Mark icon="close"/></button>
    </header>
    <div className="rp-body">
      <div className="rp-expense">
        <div><strong>{record.plate||'Sem placa'}</strong> · {record.service}<small>{record.supplier}</small></div>
        <div><small>Despesa</small><strong>{money(record.amount)}</strong></div>
      </div>
      {data?<RepaymentDetails data={data}/>:<>
        <ol className="rp-progress" aria-label="Progresso do preenchimento">
          {steps.map(([title,done],i)=><li key={title} className={done?'complete':''}>
            <span aria-label={done?'Concluído':undefined}>{done?<Mark icon="check"/>:i+1}</span>{title}
          </li>)}
        </ol>
        <RepaymentDriver value={driver} onChange={setDriver} plate={record.plate}/>
        <div className="rp-values">
          <label>Valor pago (R$)<input type="number" inputMode="decimal" min="0.01" max="999999.99" step="0.01" required value={paid} onChange={e=>setPaid(e.target.value)}/></label>
          <label>Valor correto (R$)<input type="number" inputMode="decimal" min="0" max="999999.99" step="0.01" placeholder="0,00" required value={correct} onChange={e=>setCorrect(e.target.value)}/></label>
        </div>
        <div className={'rp-total'+(validAmounts?' ready':'')} aria-live="polite">
          <Mark icon="wallet"/>Valor a devolver
          <strong>{validAmounts?money(cents/100):correct!==''&&paid!==''?'Confira os valores':'—'}</strong>
        </div>
        <div className="rp-reason">
          <label htmlFor="rp-note">Motivo</label>
          <div>{['Valor pago acima do correto','Pagamento duplicado','Saldo de adiantamento'].map(text=>
            <button type="button" key={text} aria-pressed={text===reason} onClick={()=>setReason(text)}>{text}</button>)}</div>
          <textarea id="rp-note" name="reason" required minLength={5} maxLength={500} value={reason}
            onChange={e=>setReason(e.target.value)} placeholder="Ou descreva o motivo…"/>
        </div>
        <small>O lançamento e o pagamento original permanecem inalterados.</small>
      </>}
      {data&&!settled&&<>
        <label>Data do recebimento<input name="receivedDate" type="date" required min={record.paymentDate||undefined} defaultValue={day()} max={day()}/></label>
        <label>Forma de devolução<select name="method" required defaultValue=""><option value="">Selecione</option>
          {['PIX','Transferência','Dinheiro','Outro'].map(method=><option key={method}>{method}</option>)}
        </select></label>
        <label>Observação (opcional)<input name="note" maxLength={500}/></label>
        <small>Confirme a baixa somente após receber o valor integral.</small>
      </>}
      {error&&<p role="alert">{error}</p>}
    </div>
    <footer>
      <button type="button" disabled={busy} onClick={onClose}>{settled?'Fechar':'Cancelar'}</button>
      {!settled&&<button type="submit" disabled={busy||(!data&&steps.some(([,done])=>!done))}>
        {busy?'Salvando…':data?'Confirmar recebimento de '+money(data.amount):'Registrar pendência'}
        <Mark icon={data?'check':'arrow'}/>
      </button>}
    </footer>
  </form>;
}

import React,{useId} from 'react';
import './expense-subtype.css';

export const expenseSubtypes = {
  'Manutenção': ['Borracharia', 'Mecânica', 'Elétrica'],
  Outros: ['Agenciamento de carga', 'ICMS', 'Estacionamento', 'Pedágio'],
};

export function expenseTitle(record) {
  const service = record.service || '';
  if (['Borracharia', 'Mecânica', 'Elétrica'].includes(service)) return `Manutenção — ${service}`;
  const detail = record.subtype || (['Outros', 'Manutenção'].includes(service) ? record.note?.trim().replace(/\s+/g, ' ') : '');
  return detail ? `${service} — ${detail}` : service;
}

export default function ExpenseSubtype({service, value, onChange, disabled}) {
  const groupId=useId();
  const options = expenseSubtypes[service];
  if (!options) return null;
  if(service==='Outros')return <fieldset className="expense-subtypes" disabled={disabled}>
    <legend>Qual é o tipo de despesa?</legend>
    <p>Escolha uma opção ou descreva outra despesa.</p>
    <div className="expense-subtypes-options">{[...options,''].map(option=><label key={option} className={`expense-subtype-option ${option?'':'expense-subtype-custom'}`}>
      <input type="radio" name={groupId} value={option} checked={(value || '')===option} onChange={()=>onChange(option)}/>
      <span className="expense-subtype-content"><span className="expense-subtype-mark" aria-hidden="true">{(value || '')===option?'✓':''}</span><span>{option || 'Outra despesa'}{!option&&<small>Descrever com suas palavras</small>}</span></span>
    </label>)}</div>
  </fieldset>;
  return <label>Detalhamento da despesa
    <select value={value} onChange={event => onChange(event.target.value)} disabled={disabled}>
      <option value="">Outro — descrever</option>
      {options.map(option => <option key={option} value={option}>{option}</option>)}
    </select>
  </label>;
}

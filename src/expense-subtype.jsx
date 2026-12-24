import React from 'react';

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
  const options = expenseSubtypes[service];
  if (!options) return null;
  return <label>Detalhamento da despesa
    <select value={value} onChange={event => onChange(event.target.value)} disabled={disabled}>
      <option value="">Outro — descrever</option>
      {options.map(option => <option key={option} value={option}>{option}</option>)}
    </select>
  </label>;
}

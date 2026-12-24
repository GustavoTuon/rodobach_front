// @vitest-environment jsdom
import React from 'react';
import {afterEach, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import Wizard from './driver-expense-wizard.jsx';
import {expenseTitle} from './expense-subtype.jsx';
import {expenseCsv} from './expense-report.js';
import {matchesExpenseSearch} from './expense-filters.jsx';
import {sanitizeAmount} from './maintenance-demo.jsx';
import {expenseDraftKey, readExpenseDraft} from './expense-draft.js';
import ExpenseHistory from './expense-history.jsx';

afterEach(()=>{cleanup();localStorage.clear();});
const user={id:'subtypes'};
const Dialog=({children})=><div>{children}</div>;
const FleetSelect=()=>null;
const next=()=>fireEvent.click(screen.getByRole('button',{name:'Próximo passo'}));
const mount=props=>render(<Wizard user={user} fleet={[]} Dialog={Dialog} FleetSelect={FleetSelect} sanitizeAmount={sanitizeAmount} onSaved={()=>{}} {...props}/>);

it('envia subtipo padronizado sem exigir observação e mantém na revisão',async()=>{
  const create=vi.fn(async body=>({record:{id:'saved',...body}}));
  window.RB_API={createPlantao:create};
  localStorage.setItem(expenseDraftKey(user,'expense'),JSON.stringify({version:null,data:{category:'Outros',subtype:'ICMS',withoutVehicle:true,date:'2026-01-01',amount:'25,00',supplier:'Fornecedor',documentType:'sem_documento',receiptReason:'Pagamento sem nota fiscal'}}));
  mount();
  expect(screen.getByLabelText('Detalhamento da despesa').value).toBe('ICMS');
  for(let i=0;i<5;i++)next();
  expect(screen.getByText('Outros — ICMS · Sem veículo')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Enviar para conferência'}));
  await waitFor(()=>expect(create).toHaveBeenCalledWith(expect.objectContaining({service:'Outros',subtype:'ICMS',note:'',amount:25})));
});

it('recupera subtipo no rascunho, limpa ao trocar categoria e leva manutenção ao fluxo existente',()=>{
  window.RB_API={};
  const maintenance=vi.fn();
  const view=mount({onMaintenance:maintenance});
  fireEvent.click(screen.getByRole('button',{name:/^Outros/}));
  fireEvent.change(screen.getByLabelText('Detalhamento da despesa'),{target:{value:'Estacionamento'}});
  expect(readExpenseDraft(user,'expense').subtype).toBe('Estacionamento');
  view.unmount();mount({onMaintenance:maintenance});
  expect(screen.getByLabelText('Detalhamento da despesa').value).toBe('Estacionamento');
  fireEvent.click(screen.getByRole('button',{name:/^Manutenção/}));
  fireEvent.change(screen.getByLabelText('Detalhamento da despesa'),{target:{value:'Elétrica'}});
  next();expect(maintenance).toHaveBeenCalledWith(expect.objectContaining({subtype:'Elétrica'}));
  fireEvent.click(screen.getByRole('button',{name:/^Abastecimento/}));
  expect(readExpenseDraft(user,'expense').subtype).toBe('');
});

it('edição mantém classificação e opção livre exige descrição',()=>{
  window.RB_API={};
  mount({record:{id:'edit',version:1,service:'Outros',subtype:'ICMS',amount:25,expenseDate:'2026-01-01',supplier:'Fornecedor',documentType:'sem_documento',receiptReason:'Pagamento sem nota fiscal'}});
  expect(screen.getByLabelText('Detalhamento da despesa').value).toBe('ICMS');
  fireEvent.change(screen.getByLabelText('Detalhamento da despesa'),{target:{value:''}});
  for(let i=0;i<5;i++)next();
  expect(screen.getByRole('alert').textContent).toContain('Descreva a despesa');
  fireEvent.change(screen.getByLabelText('Descreva a despesa'),{target:{value:'Lavagem do veículo'}});
  next();expect(screen.getByText('Outros — Lavagem do veículo · Sem veículo')).toBeTruthy();
});

it('títulos, busca e exportação mostram o detalhe e mantêm a descrição antiga',()=>{
  const row={service:'Outros',subtype:'Agenciamento de carga',note:'Pagamento ao fornecedor',amount:20};
  expect(expenseTitle(row)).toBe('Outros — Agenciamento de carga');
  expect(matchesExpenseSearch(row,'agenciamento')).toBe(true);
  expect(expenseCsv([row])).toContain('Outros — Agenciamento de carga');
  expect(expenseTitle({service:'Outros',note:'Estacionamento no pátio'})).toBe('Outros — Estacionamento no pátio');
  expect(expenseTitle({service:'Mecânica'})).toBe('Manutenção — Mecânica');
  expect(expenseTitle({service:'Abastecimento'})).toBe('Abastecimento');
});

it('mostra detalhamento na lista sem abrir os detalhes da despesa',()=>{
  const details=vi.fn(()=>null);
  render(<ExpenseHistory expandGroups records={[{id:'list',service:'Outros',subtype:'Agenciamento de carga',amount:25,supplier:'Fornecedor',expenseDate:'2026-01-01'}]} renderRecord={details}/>);
  expect(screen.getByText('Outros — Agenciamento de carga').tagName).toBe('STRONG');
  expect(details).not.toHaveBeenCalled();
});

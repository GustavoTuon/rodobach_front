// @vitest-environment jsdom
import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import ExpenseRepayment from './expense-repayment.jsx';

afterEach(cleanup);
const record={id:'1',version:2,plate:'ABC1234',amount:350,service:'Manutenção',paid:true};
it('calcula a diferença sem substituir o valor da despesa',async()=>{
  const save=vi.fn(),close=vi.fn();
  render(<ExpenseRepayment record={record} onSave={save} onClose={close}/>);
  const fill=(label,value)=>fireEvent.change(screen.getByLabelText(label),{target:{value}});
  fill('Motorista','Teste');
  fill('Valor correto (R$)','350');
  fill('Motivo','Pago a mais');
  fireEvent.click(screen.getByRole('button',{name:'Registrar pendência'}));
  expect(save).not.toHaveBeenCalled();
  fill('Valor pago (R$)','500.01');
  expect(screen.getByText(/150,01/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Registrar pendência'}));
  await waitFor(()=>expect(close).toHaveBeenCalledOnce());
  expect(save).toHaveBeenCalledWith({version:2,driver:'Teste',paidAmount:500.01,correctAmount:350,reason:'Pago a mais'});
});

it('mantém o modal aberto se a baixa falhar',async()=>{
  const save=vi.fn().mockRejectedValue(new Error('Atualize a lista')),close=vi.fn();
  const repayment={status:'open',amount:150,paidAmount:500,correctAmount:350,openedBy:{login:'admin',at:'2026-01-01'}};
  render(<ExpenseRepayment record={{...record,repayment}} onSave={save} onClose={close}/>);
  fireEvent.change(screen.getByRole('combobox'),{target:{value:'PIX'}});
  fireEvent.click(screen.getByRole('button',{name:/Confirmar recebimento/}));
  expect((await screen.findByRole('alert')).textContent).toContain('Atualize a lista');
  expect(close).not.toHaveBeenCalled();
});


it('sugere o motorista da placa e permite selecionar com o teclado',async()=>{
  const searchRepaymentDrivers=vi.fn().mockResolvedValue([{name:'João Teste',code:'77',linked:true}]);
  const previous=window.RB_API;
  window.RB_API={searchRepaymentDrivers};
  try{
    render(<ExpenseRepayment record={record} onSave={vi.fn()} onClose={vi.fn()}/>);
    const input=screen.getByLabelText('Motorista');
    fireEvent.focus(input);
    expect((await screen.findByRole('option')).textContent).toContain('ABC1234');
    expect(searchRepaymentDrivers).toHaveBeenCalledWith('','ABC1234');
    fireEvent.change(input,{target:{value:'joao'}});
    await screen.findByRole('option');
    expect(searchRepaymentDrivers).toHaveBeenCalledWith('joao','ABC1234');
    fireEvent.keyDown(input,{key:'ArrowDown'});
    fireEvent.keyDown(input,{key:'Enter'});
    expect(input.value).toBe('João Teste');
    expect(screen.queryByRole('option')).toBeNull();
    fireEvent.click(screen.getByText('Pagamento duplicado'));
    expect(screen.getByLabelText('Motivo').value).toBe('Pagamento duplicado');
  }finally{window.RB_API=previous;}
});

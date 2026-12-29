// @vitest-environment jsdom
import React from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import ExpenseReimbursement from './expense-reimbursement.jsx';
import {downloadExpenseReport,matchesReimbursement} from './expense-report.js';
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();vi.useRealTimers();});

it('exige referência e data antes de registrar recebimento e salva somente o reembolso',async()=>{
  const save=vi.fn(async()=>true);
  render(<ExpenseReimbursement record={{unloading:{reimbursement:true,cte:{customerName:'Cliente ERP'}}}} onSave={save}/>);
  fireEvent.click(screen.getByRole('radio',{name:'Reembolso recebido'}));
  fireEvent.click(screen.getByRole('button',{name:'Salvar reembolso'}));
  expect(screen.getByRole('alert').textContent).toContain('documento');expect(save).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('CT-e / orçamento / documento de cobrança'),{target:{value:'CT-e 1/1/123'}});
  fireEvent.change(screen.getByLabelText('Data do recebimento'),{target:{value:'2026-09-30'}});
  fireEvent.click(screen.getByRole('button',{name:'Salvar reembolso'}));
  await waitFor(()=>expect(save).toHaveBeenCalledWith({status:'recebido',customer:'Cliente ERP',document:'CT-e 1/1/123',erpDocument:null,receivedDate:'2026-09-30',note:''}));
});

it('busca documentos pela despesa e preenche documento e cliente pelo teclado',async()=>{
  window.RB_API={listPlantaoReimbursementDocuments:vi.fn(async()=>({ctes:[{company:'2',series:'1',code:'4762',customerName:'Cliente do ERP'}]}))};
  const save=vi.fn();
  render(<ExpenseReimbursement record={{id:'a',plate:'ABC1234',unloading:{reimbursement:true,trip:{company:'1',number:'883'}}}} onSave={save}/>);
  const input=screen.getByRole('combobox',{name:'CT-e / orçamento / documento de cobrança'});
  fireEvent.focus(input);
  await screen.findByRole('option');
  expect(window.RB_API.listPlantaoReimbursementDocuments).toHaveBeenCalledWith('a','','');
  fireEvent.change(input,{target:{value:'4762'}});
  await waitFor(()=>expect(window.RB_API.listPlantaoReimbursementDocuments).toHaveBeenCalledWith('a','4762',''));
  await screen.findByRole('option');
  fireEvent.keyDown(input,{key:'ArrowDown'});
  fireEvent.keyDown(input,{key:'Enter'});
  expect(input.value).toBe('CT-e 4762 · Série 1 · Empresa 2');
  expect(screen.getByLabelText('Cliente do reembolso').value).toBe('Cliente do ERP');
  expect(input.getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(screen.getByRole('button',{name:'Salvar reembolso'}));
  await waitFor(()=>expect(save).toHaveBeenCalledWith(expect.objectContaining({document:'CT-e 4762 · Série 1 · Empresa 2',customer:'Cliente do ERP'})));
});

it('troca documento cancelado por orçamento e salva a nova identidade sem manter recebimento antigo',async()=>{
  window.RB_API={listPlantaoReimbursementDocuments:vi.fn(async()=>({ctes:[{company:'2',series:'O',code:'900',number:'42',type:'Orçamento',customerName:'Cliente orçamento'}]}))};
  const save=vi.fn(async()=>true);
  render(<ExpenseReimbursement record={{id:'replace',plate:'LXG1J87',reimbursementSync:{status:'needs_review'},reimbursement:{status:'recebido',customer:'Anterior',document:'CT-e 5039',erpDocument:{company:'2',series:'1',code:'5039'},receivedDate:'2026-12-20',note:''}}} onSave={save}/>);
  fireEvent.focus(screen.getByRole('combobox'));
  fireEvent.click(await screen.findByRole('option'));
  expect(screen.getByRole('combobox').value).toBe('Orçamento 900 · Série O · Empresa 2');
  expect(screen.getByText('Vínculo ainda não salvo')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Salvar reembolso'}));
  await waitFor(()=>expect(save).toHaveBeenCalledWith(expect.objectContaining({status:'cobrado',customer:'Cliente orçamento',document:'Orçamento 900 · Série O · Empresa 2',erpDocument:{company:'2',series:'O',code:'900'},receivedDate:null})));
});

it('permite repetir a consulta ao ERP após falha',async()=>{
  window.RB_API={listPlantaoReimbursementDocuments:vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ctes:[]})};
  render(<ExpenseReimbursement record={{id:'b',plate:'ABC1234',unloading:{reimbursement:true,trip:{company:'1',number:'883'}}}} onSave={vi.fn()}/>);
  fireEvent.focus(screen.getByRole('combobox'));
  fireEvent.click(await screen.findByRole('button',{name:'Tentar novamente'}));
  await screen.findByText('Nenhum CT-e ou orçamento encontrado para esta placa e período.');
  expect(window.RB_API.listPlantaoReimbursementDocuments).toHaveBeenCalledTimes(2);
});

it('mostra falha no formulário e preserva os dados para tentar novamente',async()=>{
  const save=vi.fn().mockResolvedValueOnce(false).mockRejectedValueOnce(new Error('Conexão indisponível')).mockResolvedValueOnce(true);
  render(<ExpenseReimbursement record={{id:'retry',reimbursement:{status:'a_cobrar',customer:'Cliente',document:'CT-e 7',note:'Teste',receivedDate:null}}} onSave={save}/>);
  const button=screen.getByRole('button',{name:'Salvar reembolso'});
  fireEvent.click(button);
  expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível salvar');
  fireEvent.click(button);
  expect((await screen.findByRole('alert')).textContent).toContain('Conexão indisponível');
  expect(screen.getByLabelText('CT-e / orçamento / documento de cobrança').value).toBe('CT-e 7');
  fireEvent.click(button);
  await waitFor(()=>expect(screen.queryByRole('alert')).toBeNull());
  expect(save).toHaveBeenCalledTimes(3);
});

it('prepara o download CSV e libera a URL após o clique',()=>{
  vi.useFakeTimers();
  const create=vi.fn(()=> 'blob:report'),revoke=vi.fn();
  vi.stubGlobal('URL',{createObjectURL:create,revokeObjectURL:revoke});
  let filename;
  vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(function(){filename=this.download;});
  downloadExpenseReport([{id:'1',amount:20,plate:'ABC1234'}]);
  expect(filename).toBe('despesas-filtradas.csv');
  expect(create.mock.calls[0][0].type).toBe('text/csv;charset=utf-8;');
  expect(document.querySelector('a')).toBeNull();
  vi.runAllTimers();expect(revoke).toHaveBeenCalledWith('blob:report');
});

it('explica as etapas e permite descartar alterações sem gravar',()=>{
  const save=vi.fn();
  render(<ExpenseReimbursement record={{id:'discard'}} onSave={save}/>);
  expect(screen.getByText('Nenhuma alteração pendente')).toBeTruthy();
  fireEvent.click(screen.getByRole('radio',{name:'Reembolso a cobrar'}));
  fireEvent.change(screen.getByLabelText('Cliente do reembolso'),{target:{value:'Cliente teste'}});
  expect(screen.getByText('Alterações ainda não salvas')).toBeTruthy();
  expect(screen.getByText('A cobrança ainda precisa ser enviada.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Descartar alterações'}));
  expect(screen.getByRole('radio',{name:'Sem reembolso'}).checked).toBe(true);
  expect(screen.queryByLabelText('Cliente do reembolso')).toBeNull();
  expect(save).not.toHaveBeenCalled();
});

it('bloqueia envios duplicados e edição enquanto salva e anuncia sucesso',async()=>{
  let resolve;
  const save=vi.fn(()=>new Promise(done=>{resolve=done;}));
  render(<ExpenseReimbursement record={{id:'pending'}} onSave={save}/>);
  const button=screen.getByRole('button',{name:'Salvar reembolso'});
  fireEvent.click(button);fireEvent.click(button);
  expect(save).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button',{name:'Salvando…'}).disabled).toBe(true);
  expect(screen.getByRole('radio',{name:'Reembolso recebido'}).closest('fieldset').disabled).toBe(true);
  resolve(true);
  await screen.findByText('Reembolso salvo.');
  expect(screen.getByRole('button',{name:'Salvar reembolso'}).disabled).toBe(false);
});

it('exige cliente e impede recebimento com data futura',async()=>{
  const save=vi.fn();
  render(<ExpenseReimbursement record={{id:'validation'}} onSave={save}/>);
  fireEvent.click(screen.getByRole('radio',{name:'Reembolso recebido'}));
  fireEvent.click(screen.getByRole('button',{name:'Salvar reembolso'}));
  expect(screen.getByRole('alert').textContent).toContain('cliente');
  fireEvent.change(screen.getByLabelText('Cliente do reembolso'),{target:{value:'Cliente'}});
  fireEvent.change(screen.getByLabelText('CT-e / orçamento / documento de cobrança'),{target:{value:'CT-e 123'}});
  fireEvent.change(screen.getByLabelText('Data do recebimento'),{target:{value:'2099-01-01'}});
  fireEvent.click(screen.getByRole('button',{name:'Salvar reembolso'}));
  expect(screen.getByRole('alert').textContent).toContain('sem data futura');
  expect(save).not.toHaveBeenCalled();
});

it('filtra todos os reembolsos independentemente do pagamento da despesa',()=>{
  expect(matchesReimbursement({paid:true,reimbursement:{status:'a_cobrar'}},'com_reembolso')).toBe(true);
  expect(matchesReimbursement({paid:false,reimbursement:{status:'recebido'}},'com_reembolso')).toBe(true);
  expect(matchesReimbursement({paid:true},'com_reembolso')).toBe(false);
  expect(matchesReimbursement({paid:true,reimbursement:{status:'a_cobrar'}},'recebido')).toBe(false);
});

it('documento vinculado usa recebimento do ERP sem controle manual',()=>{
 const record={id:'linked',reimbursementSync:{status:'verified',checkedAt:'2026-12-25T12:00:00Z'},reimbursement:{status:'recebido',customer:'Cliente',document:'CT-e 123',erpDocument:{company:'2',series:'1',code:'123'},receivedDate:'2026-11-23',note:''}};
 render(<ExpenseReimbursement record={record} onSave={vi.fn()}/>);
 expect(screen.queryByRole('radio',{name:'Reembolso recebido'})).toBeNull();
 expect(screen.queryByLabelText('Data do recebimento')).toBeNull();
 expect(screen.getByText(/Recebido no ERP em 23\/11\/2026/)).toBeTruthy();
});

it('busca numero e serie e salva a identidade da opcao selecionada',async()=>{
 const docs=['1','2'].map(series=>({company:'2',series,code:series==='1'?'100':'200',number:'4762',customerName:'Cliente ERP'}));
 window.RB_API={listPlantaoReimbursementDocuments:vi.fn(async(_id,_number,series)=>({ctes:series?docs.filter(d=>d.series===series):docs}))};
 const save=vi.fn();
 render(<ExpenseReimbursement record={{id:'a',plate:'ABC1234',unloading:{reimbursement:true}}} onSave={save}/>);
 const input=screen.getByRole('combobox');
 fireEvent.change(input,{target:{value:'4762'}});
 await waitFor(()=>expect(screen.getAllByRole('option')).toHaveLength(2));
 fireEvent.change(screen.getByPlaceholderText('Todas as séries'),{target:{value:'2'}});
 await waitFor(()=>expect(window.RB_API.listPlantaoReimbursementDocuments).toHaveBeenLastCalledWith('a','4762','2'));
 await waitFor(()=>expect(screen.getAllByRole('option')).toHaveLength(1));
 fireEvent.focus(input);
 fireEvent.keyDown(input,{key:'ArrowDown'});fireEvent.keyDown(input,{key:'Enter'});
 fireEvent.click(screen.getByRole('button',{name:'Salvar reembolso'}));
 await waitFor(()=>expect(save).toHaveBeenCalledWith(expect.objectContaining({erpDocument:{company:'2',series:'2',code:'200'}})));
});

it('explica status automático, consulta sem salvar e atualiza o resultado recebido',async()=>{
 const record={id:'auto',paid:true,reimbursementSync:{status:'verified',checkedAt:'2026-12-25T12:00:00Z'},reimbursement:{status:'cobrado',customer:'Cliente teste',document:'CT-e 5039',erpDocument:{company:'2',series:'1',code:'5039'},receivedDate:null,note:''}};
 const save=vi.fn(),refresh=vi.fn();
 const view=render(<ExpenseReimbursement record={record} onSave={save} onRefresh={refresh}/>);
 expect(screen.getByText('Status automático pelo ERP')).toBeTruthy();
 expect(screen.getByText('Aguardando reembolso')).toBeTruthy();
 expect(screen.getByText(/não pode ser alterada manualmente/)).toBeTruthy();
 expect(screen.getByText(/O pagamento da despesa já foi registrado/)).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Atualizar situação'}));
 await waitFor(()=>expect(refresh).toHaveBeenCalledWith('auto'));
 expect(save).not.toHaveBeenCalled();
 view.rerender(<ExpenseReimbursement record={{...record,reimbursement:{...record.reimbursement,status:'recebido',receivedDate:'2026-12-24'}}} onSave={save} onRefresh={refresh}/>);
 expect(screen.getByText('Reembolso recebido')).toBeTruthy();
 expect(screen.getByText('Recebido no ERP em 24/12/2026.')).toBeTruthy();
 fireEvent.change(screen.getByLabelText('Observações do reembolso'),{target:{value:'Conferir comprovante'}});
 expect(screen.getByRole('button',{name:'Atualizar situação'}).disabled).toBe(true);
 expect(screen.getByText('Salve ou descarte as alterações antes de atualizar a situação.')).toBeTruthy();
});
it('não confirma recebimento com ERP indisponível e permite repetir consulta que falhou',async()=>{
 const record={id:'offline',reimbursementSync:{status:'unavailable'},reimbursement:{status:'recebido',customer:'Cliente',document:'CT-e 1',erpDocument:{company:'2',series:'1',code:'1'},receivedDate:'2026-12-01',note:''}};
 const refresh=vi.fn().mockRejectedValueOnce(new Error('Falha de rede')).mockResolvedValueOnce(record);
 const view=render(<ExpenseReimbursement record={record} onRefresh={refresh} onSave={vi.fn()}/>);
 expect(screen.getByText('Recebimento não confirmado')).toBeTruthy();
 expect(screen.queryByText('Reembolso recebido')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Atualizar situação'}));
 expect((await screen.findByRole('alert')).textContent).toBe('Falha de rede');
 fireEvent.click(screen.getByRole('button',{name:'Atualizar situação'}));
 await waitFor(()=>expect(refresh).toHaveBeenCalledTimes(2));
 view.rerender(<ExpenseReimbursement record={{...record,reimbursementSync:{status:'needs_review'}}} onSave={vi.fn()}/>);
 expect(screen.getByText('Confira o vínculo do documento')).toBeTruthy();
});

// @vitest-environment jsdom
import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import ExpensePosting from './expense-posting.jsx';
afterEach(cleanup);
const dieselDoc={number:'1011',company:'2',series:'1',installment:'1',supplierCode:'7'};
it('salva a nota de diesel em aberto e permite concluir depois com a nota de Arla',async()=>{
 const diesel={...dieselDoc,amount:3480.24};
 const arla={...dieselDoc,number:'1012',amount:78.56};
 const save=vi.fn().mockResolvedValue(true),close=vi.fn();
 const record={amount:3558.80,plate:'RYP7D29',paid:true};
 window.RB_API={searchPlantaoErpDocuments:vi.fn().mockResolvedValue({documents:[diesel,arla]})};
 const first=render(<ExpensePosting record={record} onSave={save} onClose={close}/>);
 fireEvent.click(screen.getByText('Buscar documentos'));
 fireEvent.click(await screen.findByText('Documento 1011 · Empresa 2 · Série 1 · Parcela 1'));
 fireEvent.click(screen.getByText('Salvar lançamento'));
 expect(screen.getByText(/Faltam R\$\s*78,56/)).toBeTruthy();


 await waitFor(()=>expect(close).toHaveBeenCalledOnce());
 expect(save).toHaveBeenCalledWith(record,'posted',false,{erpDocuments:[dieselDoc]});
 first.unmount();
 render(<ExpensePosting record={{...record,posted:false,erpDocuments:[diesel]}} onSave={save} onClose={close}/>);
 fireEvent.click(screen.getByText('Buscar documentos'));
 fireEvent.click(await screen.findByText('Documento 1012 · Empresa 2 · Série 1 · Parcela 1'));
 fireEvent.click(screen.getByText('Salvar lançamento'));
 expect(save).toHaveBeenLastCalledWith(expect.anything(),'posted',true,{erpDocuments:[dieselDoc,{...dieselDoc,number:'1012'}]});
});
it.each([99.99,100,100.01,99.98,100.02,131.44])('sugere conclusão sem bloquear o salvamento para total %s',amount=>{
 const save=vi.fn().mockResolvedValue(true);
 render(<ExpensePosting record={{amount:100,erpDocuments:[{...dieselDoc,amount}]}} onSave={save} onClose={vi.fn()}/>);
 expect(screen.getByLabelText('Lançamento concluído no ERP').checked).toBe(amount>=99.99);
 if(amount===131.44)expect(screen.getByText(/excede a despesa/).textContent).toContain('31,44');
 fireEvent.click(screen.getByText('Salvar lançamento'));
 expect(save).toHaveBeenCalledWith(expect.anything(),'posted',amount>=99.99,{erpDocuments:[dieselDoc]});
});
it.each([90,110])('respeita a escolha manual para total %s',amount=>{
 const save=vi.fn().mockResolvedValue(true);
 render(<ExpensePosting record={{amount:100,erpDocuments:[{...dieselDoc,amount}]}} onSave={save} onClose={vi.fn()}/>);
 fireEvent.click(screen.getByLabelText('Lançamento concluído no ERP'));
 fireEvent.click(screen.getByText('Salvar lançamento'));
 expect(save).toHaveBeenCalledWith(expect.anything(),'posted',amount<100,{erpDocuments:[dieselDoc]});
});
it('adiciona diesel e Arla em buscas distintas, soma, impede duplicação e permite remover',async()=>{
 const diesel={number:'100',company:'2',series:'1',installment:'1',supplierCode:'7',amount:2400};
 const arla={...diesel,number:'101',amount:254.59};
 window.RB_API={searchPlantaoErpDocuments:vi.fn().mockResolvedValueOnce({documents:[diesel]}).mockResolvedValue({documents:[arla]})};
 const save=vi.fn().mockResolvedValue(true);
 render(<ExpensePosting record={{plate:'RAA8G18',amount:2654.59}} onSave={save} onClose={vi.fn()}/>);
 fireEvent.click(screen.getByRole('button',{name:'Buscar documentos'}));
 fireEvent.click(await screen.findByRole('button',{name:/Documento 100/}));
 expect(screen.queryByRole('button',{name:/Documento 100/})).toBeNull();
 expect(screen.getByText(/Faltam/).textContent).toContain('254,59');
 fireEvent.change(screen.getByLabelText('Buscar no financeiro'),{target:{value:'101'}});
 fireEvent.click(screen.getByRole('button',{name:'Buscar documentos'}));
 fireEvent.click(await screen.findByRole('button',{name:/Documento 101/}));
 expect(screen.getByText('Total confere com a despesa.')).toBeTruthy();
 expect(screen.getByLabelText('Documentos vinculados').textContent).toContain('Documento 101');
 fireEvent.click(screen.getByRole('button',{name:/Remover documento 101/}));
 expect(screen.getByLabelText('Lançamento concluído no ERP').checked).toBe(false);
 fireEvent.click(screen.getByText('Buscar documentos'));
 fireEvent.click(await screen.findByRole('button',{name:/Documento 101/}));
 fireEvent.click(screen.getByRole('button',{name:'Salvar lançamento'}));
 await waitFor(()=>expect(save).toHaveBeenCalledWith(expect.anything(),'posted',true,{erpDocuments:[
  {company:'2',series:'1',number:'100',installment:'1',supplierCode:'7'},
  {company:'2',series:'1',number:'101',installment:'1',supplierCode:'7'},
 ]}));
});
it('preserva referências antigas sem inventar valor ou identidade e reabre múltiplos vínculos',async()=>{
 const save=vi.fn().mockResolvedValue(true);
 const documents=[{legacy:true,number:'OLD'},{number:'100',company:'2',series:'1',installment:'1',supplierCode:'7',amount:100}];
 render(<ExpensePosting record={{amount:200,erpDocuments:documents}} onSave={save} onClose={vi.fn()}/>);
 expect(screen.getByText(/Há referência antiga sem valor/)).toBeTruthy();
 expect(screen.getByLabelText('Documentos vinculados').textContent).toContain('Documento 100');
 fireEvent.click(screen.getByRole('button',{name:'Salvar lançamento'}));
 await waitFor(()=>expect(save).toHaveBeenCalledWith(expect.anything(),'posted',false,{erpDocuments:[{legacy:true,number:'OLD'},{number:'100',company:'2',series:'1',installment:'1',supplierCode:'7'}]}));
});
it('informa a origem da placa e alerta divergências nos resultados',async()=>{
  window.RB_API={searchPlantaoErpDocuments:vi.fn().mockResolvedValue({documents:[
    {number:'527864',plate:'RAA8G18',amount:2654.59,plateSource:'invoice'},
    {number:'527865',plate:'RAA8G18',amount:100,plateSource:'financial',plateConflict:true,financialPlate:'RAA8G18',invoicePlate:'BBB1C23'},
  ]})};
  render(<ExpensePosting record={{plate:'RAA8G18',amount:2654.59}} onSave={vi.fn()} onClose={vi.fn()}/>);
  fireEvent.click(screen.getByRole('button',{name:'Buscar documentos'}));
  expect(await screen.findByText('Placa identificada na nota de entrada')).toBeTruthy();
  expect(screen.getByRole('status').textContent).toContain('Financeiro: RAA8G18; nota de entrada: BBB1C23');
  fireEvent.click(screen.getByRole('button',{name:/Documento 527864/}));
  expect(screen.getByLabelText('Documentos vinculados').textContent).toContain('Documento 527864');
});
it('busca o documento financeiro e salva sem alterar pagamento ou conferência',async()=>{
  window.RB_API={searchPlantaoErpDocuments:vi.fn().mockResolvedValue({documents:[{number:'123',company:'1',series:'A',installment:'1',supplierCode:'7',supplier:'Oficina',amount:100}]})};
  const save=vi.fn().mockResolvedValue(true),close=vi.fn();
  const record={id:'expense',version:2,plate:'ABC1234',amount:100,document:'NF-9',paid:true,checked:false};
  render(<ExpensePosting record={record} onSave={save} onClose={close}/>);
  fireEvent.click(screen.getByRole('button',{name:'Buscar documentos'}));
  fireEvent.click(await screen.findByRole('button',{name:/Documento 123/}));
  expect(screen.getByLabelText('Documentos vinculados').textContent).toContain('Documento 123');
  expect(screen.getByLabelText('Lançamento concluído no ERP').checked).toBe(true);
  expect(window.RB_API.searchPlantaoErpDocuments).toHaveBeenCalledWith({q:'NF-9',plate:'ABC1234',series:''});
  fireEvent.click(screen.getByRole('button',{name:'Salvar lançamento'}));
  await waitFor(()=>expect(close).toHaveBeenCalled());
  expect(save).toHaveBeenCalledWith(record,'posted',true,{erpDocuments:[{number:'123',company:'1',series:'A',installment:'1',supplierCode:'7'}]});
});
it('preserva vínculo existente e mantém diálogo aberto quando salvar falha',async()=>{
  const close=vi.fn();
  render(<ExpensePosting record={{amount:10,erpDocument:'456'}} onSave={vi.fn().mockResolvedValue(false)} onClose={close}/>);
  fireEvent.click(screen.getByRole('button',{name:'Salvar lançamento'}));
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.getByLabelText('Documentos vinculados').textContent).toContain('Documento 456');
  expect(close).not.toHaveBeenCalled();
});

it('busca somente pela placa com serie opcional e descarta resposta de filtros antigos',async()=>{
 let resolve;
 window.RB_API={searchPlantaoErpDocuments:vi.fn().mockImplementationOnce(()=>new Promise(done=>{resolve=done;})).mockResolvedValue({documents:[]})};
 render(<ExpensePosting record={{plate:'ABC1234',amount:10}} onSave={vi.fn()} onClose={vi.fn()}/>);
 fireEvent.click(screen.getByRole('button',{name:'Buscar documentos'}));
 expect(window.RB_API.searchPlantaoErpDocuments).toHaveBeenCalledWith({q:'',plate:'ABC1234',series:''});
 fireEvent.change(screen.getByLabelText('Série — opcional'),{target:{value:'A'}});
 resolve({documents:[{number:'ANTIGO'}]});
 fireEvent.click(screen.getByRole('button',{name:'Buscar documentos'}));
 await screen.findByText(/Nenhum documento encontrado para esta placa/);
 expect(screen.queryByRole('button',{name:/Documento ANTIGO/})).toBeNull();
 expect(window.RB_API.searchPlantaoErpDocuments).toHaveBeenLastCalledWith({q:'',plate:'ABC1234',series:'A'});
});


it('mostra a origem do rateio e soma apenas a parte da placa',async()=>{
  const doc={company:'1',number:'7',series:'S',supplierCode:'407',installment:'1',plate:'RAA8G18',
    amount:650,documentAmount:1000,plateSource:'allocation',allocationCenters:'340'};
  window.RB_API={searchPlantaoErpDocuments:vi.fn().mockResolvedValue({documents:[doc]})};
  render(<ExpensePosting record={{plate:'RAA8G18',amount:650}} onSave={vi.fn()} onClose={vi.fn()}/>);
  fireEvent.click(screen.getByRole('button',{name:'Buscar documentos'}));
  const label=await screen.findByText(/Placa identificada pelo rateio financeiro/);
  expect(label.textContent).toContain('340');
  expect(label.textContent).toContain('1.000,00');
  fireEvent.click(screen.getByRole('button',{name:/Documento 7/}));
  expect(screen.getByText('Total confere com a despesa.')).toBeTruthy();
  expect(screen.getAllByText(/Placa identificada pelo rateio financeiro/)).toHaveLength(1);
});

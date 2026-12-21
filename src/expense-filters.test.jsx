// @vitest-environment jsdom
import React,{useState} from 'react';
import {it,expect,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import ExpenseFilters,{matchesExpenseFlag,matchesExpenseSearch} from './expense-filters.jsx';
import {filterReportRecords} from './expense-report-dialog.jsx';
afterEach(cleanup);
it('atalhos combinam pendencias sem acumular e limpar campo preserva as demais escolhas',()=>{
 render(<Harness/>);
 fireEvent.change(screen.getByLabelText('Buscar despesas'),{target:{value:'ABC'}});
 fireEvent.click(screen.getByRole('button',{name:'Hoje',exact:true}));
 fireEvent.click(screen.getByText('Mais filtros'));
 fireEvent.click(screen.getByRole('button',{name:'Pagas, falta lançar',exact:true}));
 expect(screen.getByLabelText('Pagamento da despesa').value).toBe('true');
 expect(screen.getByLabelText('Lançamento').value).toBe('pending');
 expect(screen.getByRole('status').textContent).toContain('1 despesa');
 fireEvent.click(screen.getByRole('button',{name:'Pagas, falta reembolso',exact:true}));
 expect(screen.getByLabelText('Lançamento').value).toBe('');
 expect(screen.getByLabelText('Reembolso').value).toBe('aguardando');
 fireEvent.click(screen.getByRole('button',{name:'Limpar Pagamento da despesa',exact:true}));
 expect(screen.getByLabelText('Pagamento da despesa').value).toBe('');
 expect(screen.getByLabelText('Reembolso').value).toBe('aguardando');
 expect(screen.getByLabelText('Buscar despesas').value).toBe('ABC');
 expect(screen.getByLabelText('De').value).toBe('2026-11-23');
 fireEvent.click(screen.getByRole('button',{name:'Falta conferir',exact:true}));
 expect(screen.getByLabelText('Reembolso').value).toBe('');
 expect(screen.getByLabelText('Conferência').value).toBe('unchecked');
});
it('limpa opcoes adicionais preservando busca e periodo e explica pagamento',()=>{
 render(<Harness/>);
 fireEvent.change(screen.getByLabelText('Buscar despesas'),{target:{value:'ABC'}});
 fireEvent.click(screen.getByRole('button',{name:'Hoje',exact:true}));
 fireEvent.click(screen.getByText('Mais filtros'));
 fireEvent.change(screen.getByLabelText('Pagamento da despesa'),{target:{value:'pending'}});
 fireEvent.change(screen.getByLabelText('Conferência'),{target:{value:'checked'}});
 expect(screen.getByText('2 ativos')).toBeTruthy();
 const payment=screen.getByLabelText('Pagamento da despesa');
 expect(document.getElementById(payment.getAttribute('aria-describedby')).textContent).toContain('sem pagamento informado');
 fireEvent.click(screen.getByRole('button',{name:'Limpar opções adicionais'}));
 expect(payment.value).toBe('');expect(screen.getByLabelText('Conferência').value).toBe('all');
 expect(screen.getByLabelText('Buscar despesas').value).toBe('ABC');expect(screen.getByLabelText('De').value).toBe('2026-11-23');
 expect(screen.getByRole('button',{name:'Limpar opções adicionais'}).disabled).toBe(true);
});
const rows=[{id:1,plate:'ABC1D23',supplier:'Oficina São José',amount:180,paid:true,posted:false,checked:false,erpDocument:'NF-987',expenseDate:'2026-11-23'},{id:2,plate:'DEF4G56',amount:40,paid:false,posted:false,checked:true,expenseDate:'2026-11-22'},{id:3,plate:'ABC1D23',amount:20,paid:true,posted:true,checked:true,expenseDate:'2026-11-23'}];
const empty={text:'',dateFrom:'',dateTo:'',paid:'',posted:'',status:'all',trip:'',source:'',reimbursement:''};
function Harness(){const [v,set]=useState(empty);return <ExpenseFilters values={v} onChange={(key,value)=>set(x=>({...x,[key]:value}))} onClear={()=>set(empty)} trips={[]} manager today={()=>'2026-11-23'} records={filterReportRecords(rows,v)} cardRecords={filterReportRecords(rows,{...v,paid:"",posted:"",status:"all",reimbursement:""})}/>;}
it('combina situacoes, mostra totais e remove filtros individualmente',()=>{
 render(<Harness/>);
 fireEvent.change(screen.getByLabelText('Pagamento da despesa'),{target:{value:'true'}});
 fireEvent.change(screen.getByLabelText('Lançamento'),{target:{value:'pending'}});
 fireEvent.change(screen.getByLabelText('Conferência'),{target:{value:'unchecked'}});
 expect(screen.getByRole('status').textContent.replace(/\s/g,' ')).toContain('1 despesa · 1 veículo · R$ 180,00');
 expect(screen.getByLabelText('Pagamento da despesa').value).toBe('true');
 fireEvent.click(screen.getByRole('button',{name:'Remover filtro Pagamento: Pago'}));
 expect(screen.getByLabelText('Pagamento da despesa').value).toBe('');expect(screen.getByLabelText('Lançamento').value).toBe('pending');
 fireEvent.click(screen.getByRole('button',{name:'Limpar tudo'}));
 expect(screen.getByLabelText('Conferência').value).toBe('all');expect(screen.queryByRole('button',{name:'Limpar tudo'})).toBeNull();
 expect(screen.getByRole('status').textContent.replace(/\s/g,' ')).toContain('3 despesas · 2 veículos · R$ 240,00');
});
it('busca placa com separador, fornecedor sem acento e documento ERP',()=>{
 for(const query of ['ABC-1D23','sao jose','nf-987'])expect(matchesExpenseSearch(rows[0],query)).toBe(true);
 expect(matchesExpenseSearch(rows[0],'xyz')).toBe(false);
 expect(matchesExpenseFlag(null,'pending')).toBe(true);expect(matchesExpenseFlag(null,'false')).toBe(false);
 expect(filterReportRecords(rows,{text:'nf-987',paid:'true',posted:'pending',status:'unchecked'}).map(r=>r.id)).toEqual([1]);
});
it('atalhos usam datas inclusivas e remover periodo preserva outras escolhas',()=>{
 render(<Harness/>);
 fireEvent.change(screen.getByLabelText('Pagamento da despesa'),{target:{value:'true'}});
 fireEvent.click(screen.getByRole('button',{name:'Últimos 7 dias'}));
 expect(screen.getByLabelText('De').value).toBe('2026-11-17');expect(screen.getByLabelText('Até').value).toBe('2026-11-23');
 fireEvent.click(screen.getByRole('button',{name:/Remover filtro Período/}));expect(screen.getByLabelText('De').value).toBe('');expect(screen.getByLabelText('Pagamento da despesa').value).toBe('true');
 fireEvent.click(screen.getByRole('button',{name:'Hoje'}));expect(screen.getByLabelText('De').value).toBe('2026-11-23');
 fireEvent.click(screen.getByRole('button',{name:'Mês atual'}));expect(screen.getByLabelText('De').value).toBe('2026-11-01');
 fireEvent.click(screen.getByRole('button',{name:'Todo o período'}));expect(screen.getByLabelText('Até').value).toBe('');
});

it('cartoes trocam a pendencia sem acumular filtros e preservam busca e periodo',()=>{
 render(<Harness/>);
 fireEvent.change(screen.getByLabelText('Buscar despesas'),{target:{value:'ABC'}});
 fireEvent.click(screen.getByRole('button',{name:'Hoje',exact:true}));
 const all=screen.getByRole('button',{name:'Todas',exact:true});
 expect(all.textContent).toContain('2');
 fireEvent.click(screen.getByRole('button',{name:'Falta pagar',exact:true}));
 expect(screen.getByRole('status').textContent).toContain('0 despesas');
 fireEvent.click(screen.getByRole('button',{name:'Falta lan\u00e7ar no ERP',exact:true}));
 expect(screen.getByRole('status').textContent).toContain('1 despesa');
 expect(screen.getByLabelText('Pagamento da despesa').value).toBe('');
 expect(all.textContent).toContain('2');
 fireEvent.click(all);expect(screen.getByRole('status').textContent).toContain('2 despesas');
 expect(screen.getByLabelText('Buscar despesas').value).toBe('ABC');expect(screen.getByLabelText('De').value).toBe('2026-11-23');
});
it('falta vincular inclui referencia manual mesmo cobrada ou recebida',()=>{
 const data=['a_cobrar','cobrado','recebido','nao_aplicavel'].map((status,i)=>({...rows[0],id:i,amount:100,reimbursement:{status}}));
 function View(){const [v,set]=useState(empty);return <ExpenseFilters values={v} onChange={(key,value)=>set(x=>({...x,[key]:value}))} onClear={()=>set(empty)} trips={[]} manager today={()=>'2026-11-23'} records={filterReportRecords(data,v)} cardRecords={data}/>;}
 render(<View/>);const card=screen.getByRole('button',{name:/Falta vincular CT-e/});
 expect(card.textContent).toContain('3');fireEvent.click(card);
 expect(screen.getByRole('status').textContent).toContain('3 despesas');expect(card.getAttribute('aria-pressed')).toBe('true');
});

it('viagem fica ao lado de veiculo e combina sem placa com sem viagem',()=>{
 const data=[{...rows[0],id:'no-vehicle',plate:'',trip:null},{...rows[0],id:'no-trip',trip:null},{...rows[1],id:'trip',trip:{company:'1',number:'880'}}];
 function View(){const [v,set]=useState({...empty,vehicle:''});return <ExpenseFilters values={v} onChange={(key,value)=>set(x=>({...x,[key]:value}))} onClear={()=>set(empty)} trips={[["1:880",{company:'1',number:'880'}]]} manager today={()=>'2026-11-25'} records={filterReportRecords(data,v)} cardRecords={data}/>;}
 const {container}=render(<View/>);
 expect(container.querySelector('.mp-period-filters .mp-trip-filter')).toBeTruthy();
 fireEvent.change(screen.getByLabelText('Ve\u00edculo'),{target:{value:'without'}});
 fireEvent.click(screen.getByLabelText('Filtrar por viagem'));
 fireEvent.click(screen.getByRole('button',{name:'Sem viagem vinculada',exact:true}));
 expect(screen.getByRole('status').textContent).toContain('1 despesa');
 fireEvent.change(screen.getByLabelText('Pagamento da despesa'),{target:{value:'pending'}});
 fireEvent.click(screen.getByRole('button',{name:'Limpar op\u00e7\u00f5es adicionais'}));
 expect(screen.getByLabelText('Ve\u00edculo').value).toBe('without');
 expect(screen.getByLabelText('Filtrar por viagem').textContent).toContain('Sem viagem vinculada');
 fireEvent.click(screen.getByRole('button',{name:'Limpar tudo'}));
 expect(screen.getByRole('status').textContent).toContain('3 despesas');
});


it('busca exata compara campos inteiros e distingue CT-e de outros documentos no relatório e na lista',()=>{
 const data=[
  {id:1,unloading:{cte:{number:'123',code:'444'}}},
  {id:2,reimbursement:{document:'CT-e 1234 · Série S · Empresa 1',erpDocument:{code:'777'}}},
  {id:3,document:'123'},
  {id:4,unloading:{cte:{code:'123',series:'OC'}}}
 ];
 const ids=(text,searchMode='exact')=>filterReportRecords(data,{text,searchMode}).map(r=>r.id);
 expect(ids('123')).toEqual([1,3,4]);
 expect(ids('CT-e 123')).toEqual([1]);
 expect(ids('cte 123','contains')).toEqual([1,2]);
 expect(ids('CT-e 1234')).toEqual([2]);
 expect(ids('777')).toEqual([2]);
 expect(ids('444')).toEqual([1]);
 expect(matchesExpenseSearch(rows[0],'abc-1d23','exact')).toBe(true);
 expect(matchesExpenseSearch(rows[0],'sao jose','exact')).toBe(false);
 expect(matchesExpenseSearch(rows[0],'oficina sao jose','exact')).toBe(true);
});
it('total pendente soma apenas a emitir e cobrado e permite consultar cada etapa',()=>{
 const data=['a_cobrar','cobrado','recebido','nao_aplicavel'].map((status,i)=>({...rows[0],id:i,amount:[90.01,110.02,75,50][i],reimbursement:{status}}));
 const change=()=>{};
 render(<ExpenseFilters values={empty} onChange={change} trips={[]} records={data} manager/>);
 for(const [name,amount] of [[/Total pendente/,'200,03'],[/Falta emitir cobrança/,'90,01'],[/Aguardando pagamento/,'110,02'],[/^Recebido/,'75,00']]){
   expect(screen.getByRole('button',{name}).textContent).toContain(amount);
 }
 expect(filterReportRecords(data,{reimbursement:'aguardando'}).map(r=>r.id)).toEqual([0,1]);
});

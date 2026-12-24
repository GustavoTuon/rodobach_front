// @vitest-environment jsdom
import React from 'react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {savingsActions,savingsDraft,simulateSavings} from './cost-savings-model.js';
import {CostSavings} from './cost-savings.jsx';

beforeEach(()=>{localStorage.clear();window.RB_AUTH={getUser:()=>({id:1})};});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
const row=(id,valor,extra={})=>({id,valor,placa:'ABC1234',tipoCusto:'Manutencao',descricao:'Freios',data:'2026-11-01',...extra});
const props={rows:[row('a',1200),row('b',300)],previous:[row('old',1000)],period:{startDate:'2026-11-01',endDate:'2026-11-27'},prior:{startDate:'2026-10-01',endDate:'2026-10-27'},onOpen:vi.fn()};
const maintenance={...savingsDraft(),reference:'5000',actual:'4500',rate:'10'};

it('compares one equivalent service and applies percentage and cap',()=>{
 expect(simulateSavings(maintenance)).toMatchObject({ready:true,savings:500,commission:50,reviewable:false});
 expect(simulateSavings({...maintenance,cap:'25'}).commission).toBe(25);
 expect(simulateSavings({...maintenance,cap:'0'}).commission).toBe(0);
 expect(simulateSavings({...maintenance,actual:'5500'})).toMatchObject({savings:-500,commission:0});
});
it('normalizes fuel by distance and holds the same price for both costs',()=>{
 const draft={...savingsDraft(),kind:'fuel',km:'10000',litersPer100:'40',liters:'3800',price:'6',rate:'10'};
 expect(simulateSavings(draft)).toMatchObject({expected:24000,actual:22800,savings:1200,litersSaved:200,commission:120});
 expect(simulateSavings({...draft,km:'5000',liters:'1900'}).commission).toBe(60);
 expect(simulateSavings({...draft,liters:'4100'}).commission).toBe(0);
 for(const value of ['', '0','-1','Infinity'])expect(simulateSavings({...draft,liters:value}).ready).toBe(false);
});
it('blocks incomplete, invalid and excessive amounts instead of inventing savings',()=>{
 for(const change of [{actual:''},{actual:'0'},{reference:'NaN'},{rate:'101'},{rate:'-1'},{cap:'-1'},{actual:'1e99'}])expect(simulateSavings({...maintenance,...change}).ready).toBe(false);
 expect(simulateSavings({...maintenance,owner:'Ana',evidence:'OS 123, referencia aprovada',comparable:true,complete:true,quality:true}).reviewable).toBe(true);
});
it('distinguishes investigation signals without treating missing previous costs as zero efficiency',()=>{
 const actions=savingsActions([row('a',1200),row('b',300),row('c',500,{placa:''}),row('d',400,{placa:'DEF4567',tipoCusto:'Abastecimento'}),row('bad',NaN)],props.previous);
 expect(actions.find(a=>a.plate==='ABC1234')).toMatchObject({type:'repeat',current:1500,previous:1000,difference:500});
 expect(actions.find(a=>a.plate==='')).toMatchObject({type:'missing'});
 expect(actions.find(a=>a.plate==='DEF4567')).toMatchObject({type:'review',previous:0});
 expect(savingsActions([],props.previous)).toEqual([]);
});
it('does not mistake two lines from the same payable for repeat service',()=>{
 const rows=[row('pagar:2:A:123:1:7:1:1',100),row('pagar:2:A:123:2:7:1:1',100)];
 expect(savingsActions(rows,[])[0]).toMatchObject({documents:1,type:'review',current:200});
});
it('tracks an action locally, opens evidence and does not label completion as commission approval',async()=>{
 const open=vi.fn();render(<CostSavings {...props} onOpen={open}/>);
 fireEvent.click(screen.getByText('Ver lançamentos de ABC1234'));expect(open).toHaveBeenCalledWith('ABC1234');
 fireEvent.change(screen.getByLabelText('Responsável'),{target:{value:'Adriana'}});
 fireEvent.change(screen.getByLabelText('Situação da ação'),{target:{value:'working'}});
 await waitFor(()=>expect(JSON.parse(localStorage.getItem(localStorage.key(0))).tasks[JSON.stringify(['ABC1234','Manutenção'])]).toMatchObject({owner:'Adriana',stage:'working'}));
 expect(screen.getByText(/Concluir esta ação não gera/)).toBeTruthy();
 cleanup();render(<CostSavings {...props}/>);expect(screen.getByLabelText('Responsável').value).toBe('Adriana');
});
it('resets manual confirmation when a scenario changes or a draft is reopened',async()=>{
 const {rerender}=render(<CostSavings {...props}/>);
 const input=(label,value)=>fireEvent.change(screen.getByLabelText(label),{target:{value}});
 input('Orçamento comparável aprovado (R$)','5000');input('Custo final completo (R$)','4500');input('Participação simulada (%)','10');input('Quem realizou a economia','Ana');input('Identificação e evidências','OS 123');
 for(const checkbox of screen.getAllByRole('checkbox'))fireEvent.click(checkbox);
 expect(screen.getByText('Pronta para revisão humana')).toBeTruthy();
 input('Custo final completo (R$)','4600');expect(screen.queryByText('Pronta para revisão humana')).toBeNull();
 for(const checkbox of screen.getAllByRole('checkbox'))expect(checkbox.checked).toBe(false);
 rerender(<CostSavings {...props} unavailable/>);expect(screen.getByText('Base indisponível')).toBeTruthy();
 cleanup();render(<CostSavings {...props}/>);expect(screen.getByLabelText('Custo final completo (R$)').value).toBe('4600');
 for(const checkbox of screen.getAllByRole('checkbox'))expect(checkbox.checked).toBe(false);
});
it('does not leak action drafts across users or periods',()=>{
 const {rerender}=render(<CostSavings {...props}/>);
 fireEvent.change(screen.getByLabelText('Responsável'),{target:{value:'Ana'}});
 window.RB_AUTH={getUser:()=>({id:2})};rerender(<CostSavings {...props}/>);
 expect(screen.getByLabelText('Responsável').value).toBe('');
});

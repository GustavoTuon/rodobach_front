// @vitest-environment jsdom
import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {CargasPeriodFilter,cargasPeriodRange} from './cargas-period-filter.jsx';
afterEach(()=>{cleanup();vi.restoreAllMocks();});
it('presets cross month and year boundaries with seven inclusive days',()=>{
 expect(cargasPeriodRange('week','2026-01-03')).toEqual({dateFrom:'2025-12-28',dateTo:'2026-01-03'});
 expect(cargasPeriodRange('month','2026-11-30')).toEqual({dateFrom:'2026-11-01',dateTo:'2026-11-30'});
 expect(cargasPeriodRange('all')).toEqual({dateFrom:'',dateTo:''});
});
it('shows invalid range and offers to clear status without changing period',()=>{
 const all=vi.fn();render(<CargasPeriodFilter value={{dateFrom:'2026-11-28',dateTo:'2026-11-20'}} onChange={()=>{}} kind="cargas" statusFiltered onAllStatuses={all}/>);
 expect(screen.getByRole('alert')).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Consultar todas as situações'}));expect(all).toHaveBeenCalledOnce();
});
it('filters through the API, retains dates between tabs and clears dates independently',async()=>{
 window.React=React;window.Icon=()=>null;
 const list=vi.fn(async()=>({items:[],total:0,totalPages:1})),trips=vi.fn(async()=>({items:[],total:0,totalPages:1}));
 window.RB_API={listCargasV2:list,listViagensV2:trips,getCargasViagensV2Resumo:async()=>({}),getCargasViagensV2Filtros:async()=>({responsaveis:[]})};
 await import('./cargas-viagens-v2.jsx');const Screen=window.CargasViagensV2;render(<Screen user={{admin:true}}/>);
 await waitFor(()=>expect(list).toHaveBeenCalled());
 fireEvent.change(screen.getByLabelText('Data inicial'),{target:{value:'2026-11-20'}});fireEvent.change(screen.getByLabelText('Data final'),{target:{value:'2026-11-28'}});
 await waitFor(()=>expect(list).toHaveBeenLastCalledWith(expect.objectContaining({page:1,dateFrom:'2026-11-20',dateTo:'2026-11-28'})));
 fireEvent.click(screen.getByRole('button',{name:'Consultar todas as situações'}));await waitFor(()=>expect(list).toHaveBeenLastCalledWith(expect.objectContaining({status:'',dateFrom:'2026-11-20'})));
 fireEvent.click(screen.getByRole('button',{name:/^Viagens 0/}));await waitFor(()=>expect(trips).toHaveBeenLastCalledWith(expect.objectContaining({dateFrom:'2026-11-20',dateTo:'2026-11-28'})));
 fireEvent.click(screen.getByRole('button',{name:'Todo o período'}));await waitFor(()=>expect(trips).toHaveBeenLastCalledWith(expect.objectContaining({dateFrom:'',dateTo:''})));
});

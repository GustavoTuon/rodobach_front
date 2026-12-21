// @vitest-environment jsdom
import React from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
afterEach(()=>{cleanup();localStorage.clear();vi.restoreAllMocks();});
it('returns to the selected tab after remount and isolates users',async()=>{
 window.React=React;window.Icon=()=>null;
 const trips=vi.fn(async()=>({items:[],total:0,totalPages:1}));
 window.RB_API={listCargasV2:vi.fn(async()=>({items:[],total:0,totalPages:1})),listViagensV2:trips,getCargasViagensV2Resumo:vi.fn(async()=>({})),getCargasViagensV2Filtros:vi.fn(async()=>({}))};
 await import('./cargas-viagens-v2.jsx');const Screen=window.CargasViagensV2;
 const view=render(<Screen user={{id:'navigation-a'}}/>);
 fireEvent.click(screen.getByRole('button',{name:/^Viagens \d/}));
 await waitFor(()=>expect(trips).toHaveBeenCalled());
 view.unmount();trips.mockClear();
 const returned=render(<Screen user={{id:'navigation-a'}}/>);
 expect(screen.getByRole('button',{name:/^Viagens \d/}).className).toBe('active');
 await waitFor(()=>expect(trips).toHaveBeenCalledWith(expect.objectContaining({status:''})));
 returned.unmount();
 const other=render(<Screen user={{id:'navigation-b'}}/>);
 expect(screen.getByRole('button',{name:/^Cargas \d/}).className).toBe('active');
 other.unmount();
 render(<Screen user={{id:'navigation-a'}}/>);
 fireEvent.click(screen.getByRole('button',{name:/^Cargas \d/}));
 expect(localStorage.getItem('rb:cargas-viagens:tab:navigation-a')).toBe('cargas');
});
it('opens safely when browser storage is blocked',async()=>{
 window.React=React;window.Icon=()=>null;
 vi.spyOn(Storage.prototype,'getItem').mockImplementation(()=>{throw new Error('blocked');});
 vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw new Error('blocked');});
 await import('./cargas-viagens-v2.jsx');const Screen=window.CargasViagensV2;
 render(<Screen user={{id:'blocked'}}/>);
 expect(screen.getByRole('button',{name:/^Cargas \d/}).className).toBe('active');
});
it('opens the trip from the notification and filters pending trips',async()=>{
 window.React=React;window.Icon=()=>null;
 const trips=vi.fn(async()=>({items:[],total:0,totalPages:1}));
 window.RB_API={listCargasV2:vi.fn(async()=>({items:[],total:0,totalPages:1})),listViagensV2:trips,getCargasViagensV2Resumo:vi.fn(async()=>({})),getCargasViagensV2Filtros:vi.fn(async()=>({})),getViagemV2:vi.fn(async()=>{throw new Error('Viagem indisponível');})};
 await import('./cargas-viagens-v2.jsx');const Screen=window.CargasViagensV2;
 render(<Screen user={{id:'notification-user'}} cteRequest={{id:'42',revision:1}}/>);
 await waitFor(()=>expect(window.RB_API.getViagemV2).toHaveBeenCalledWith('42'));
 await waitFor(()=>expect(trips).toHaveBeenCalledWith(expect.objectContaining({status:'aguardando_cte',dateFrom:'',dateTo:''})));
 expect(screen.getByRole('button',{name:/^Viagens \d/}).className).toBe('active');
});

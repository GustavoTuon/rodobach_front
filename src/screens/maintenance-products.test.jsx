// @vitest-environment jsdom
import React from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import MaintenanceProducts from './maintenance-products.jsx';
afterEach(cleanup);
const item={chave:'os-item',fingerprint:'version',data:'2026-11-20',numero:10,serie:'S',empresa:1,placa:'RAA8G18',codigo:1969,componente:'Filtro de combustível',quantidade:1,km:382287,planos:[{id:67,titulo:'Intermediária',intervalo_km:20000,km_proximo_envio:378966}]};
it('exige confirmação explícita, mostra próximo KM e envia somente o plano escolhido',async()=>{
 const api={listMaintenanceProducts:vi.fn(async()=>({inicio:item.data,fim:item.data,items:[item]})),confirmMaintenanceProduct:vi.fn(async()=>({}))};
 const onConfirmed=vi.fn();render(<MaintenanceProducts api={api} onConfirmed={onConfirmed}/>);
 const select=await screen.findByLabelText('Destino do lançamento');
 expect(screen.getByRole('button',{name:'Confirmar somente no histórico'}).disabled).toBe(true);
 fireEvent.change(select,{target:{value:'67'}});
 expect(screen.getByText('402.287 km')).toBeTruthy();
 const button=screen.getByRole('button',{name:'Confirmar troca e atualizar plano'});expect(button.disabled).toBe(true);
 fireEvent.click(screen.getByRole('checkbox'));fireEvent.click(button);
 await waitFor(()=>expect(api.confirmMaintenanceProduct).toHaveBeenCalledWith({chave:'os-item',fingerprint:'version',data:item.data,automacaoId:'67',confirmarTroca:true}));
 await waitFor(()=>expect(onConfirmed).toHaveBeenCalledOnce());
});
it('bloqueia lançamento sem KM e apresenta erro da consulta sem inventar resultados',async()=>{
 const api={listMaintenanceProducts:vi.fn().mockResolvedValueOnce({inicio:item.data,fim:item.data,items:[{...item,problema:'KM ausente'}]}).mockRejectedValueOnce(new Error('ERP indisponível'))};
 render(<MaintenanceProducts api={api}/>);await screen.findByText('Pendente: KM ausente');
 expect(screen.queryByRole('checkbox')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Consultar lançamentos'}));
 expect((await screen.findByRole('alert')).textContent).toContain('ERP indisponível');
 expect(screen.queryByText('Pendente: KM ausente')).toBeNull();
});
it('não permite reconfirmar um item já importado ou alterado depois da confirmação',async()=>{
 const api={listMaintenanceProducts:vi.fn(async()=>({inicio:item.data,fim:item.data,items:[{...item,confirmado:{registro_id:1},alterado:true}]}))};
 render(<MaintenanceProducts api={api}/>);await screen.findByText(/OS alterada após/);expect(screen.queryByRole('checkbox')).toBeNull();
});

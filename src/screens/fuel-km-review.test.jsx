// @vitest-environment jsdom
import React from 'react';
import {afterEach,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {FuelKmReview} from './fuel-km-review.jsx';
afterEach(cleanup);
const period={startDate:'2026-11-01',endDate:'2026-11-30'};
const data={dias:2,diasComparaveis:1,semReferencia:1,veiculosComAlerta:1,regressoes:1,semKm:0,alertas:[{placa:'ABC1D23',data:'2026-11-02',menorKm:300,maiorKm:2000,diferenca:-700,regressao:true,semKm:0,registros:[{id:'42',empresa:'2',data:'2026-11-02',odometro:300,postoNome:'Posto Atual'}],anterior:{data:'2026-10-31',maiorKm:1000,registros:[{id:'10',empresa:'1',data:'2026-10-31',odometro:1000,postoNome:'Posto Anterior'}]}}]};
it('shows date boundary, both records and searchable alerts without implying confirmed errors',()=>{
 render(<FuelKmReview data={data} period={period}/>);
 expect(screen.getByText('Hodômetro regrediu entre dias')).toBeTruthy();
 expect(screen.getByText('Dia anterior · 31/10/2026')).toBeTruthy();
 fireEvent.click(screen.getByText('Ver abastecimentos para conferir'));
 expect(screen.getByText('Abast. 42 · Empresa 2')).toBeTruthy();
 expect(screen.getByText('Abast. 10 · Empresa 1')).toBeTruthy();
 fireEvent.change(screen.getByLabelText('Buscar placa'),{target:{value:'ZZZ9999'}});
 expect(screen.getByText('Nenhum alerta para a placa pesquisada.')).toBeTruthy();
});
it('distinguishes unavailable audit, empty selection and no alerts',()=>{
 const view=render(<FuelKmReview period={period}/>);
 expect(screen.getByRole('status').textContent).toContain('não está disponível');
 view.rerender(<FuelKmReview data={{...data,dias:0,alertas:[]}} period={period}/>);
 expect(screen.getByRole('status').textContent).toContain('Nenhum abastecimento');
 view.rerender(<FuelKmReview data={{...data,alertas:[]}} period={period}/>);
 expect(screen.getByRole('status').textContent).toContain('Nenhuma regressão');
});

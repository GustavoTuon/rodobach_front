// @vitest-environment jsdom
import React from 'react';
import {afterEach,it,expect,vi} from 'vitest';
import {cleanup,render,screen,fireEvent,waitFor} from '@testing-library/react';
import CargaHistoricoValores from './carga-historico-valores.jsx';
afterEach(()=>{cleanup();vi.restoreAllMocks();});
const carga={valor:'120',criadoPor:'ana',atualizadoPor:'bia',criadoEm:'2026-12-20T12:00:00Z',atualizadoEm:'2026-12-29T12:00:00Z'};
it('mostra antes/depois, autor e registros anteriores sem confundir última atualização com valor',async()=>{
  const get=vi.fn().mockResolvedValueOnce({carga,items:[{id:'2',valorAnterior:'100',valorNovo:'120',usuario:'bia',data:'2026-12-29T12:00:00Z'}],next:'2'})
    .mockResolvedValueOnce({carga,items:[{id:'1',valorAnterior:null,valorNovo:'100',usuario:'ana',data:'2026-12-20T12:00:00Z'}],next:null});
  window.RB_API={getCargaHistoricoValores:get};
  render(<CargaHistoricoValores id={10}/>);
  await screen.findByRole('table');
  expect(screen.getByText(/não comprova alteração de valor/)).toBeTruthy();
  expect(screen.getByRole('table').textContent).toContain('bia');
  expect(screen.getByRole('table').textContent).toContain('100,00');
  fireEvent.click(screen.getByRole('button',{name:'Carregar anteriores'}));
  await screen.findByText('Cadastro inicial');
  expect(get).toHaveBeenLastCalledWith(10,'2');
  expect(screen.getAllByRole('row')).toHaveLength(3);
});
it('falha de consulta permite tentar novamente e não afirma inexistência de alterações',async()=>{
  const get=vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({carga,items:[],next:null});
  window.RB_API={getCargaHistoricoValores:get};
  render(<CargaHistoricoValores id={10}/>);
  await screen.findByRole('alert');
  expect(screen.queryByText(/Nenhuma alteração/)).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Tentar novamente'}));
  await waitFor(()=>expect(screen.queryByRole('alert')).toBeNull());
  expect(await screen.findByText(/Nenhuma alteração de valor registrada/)).toBeTruthy();
});

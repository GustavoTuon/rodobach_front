// @vitest-environment jsdom
import React from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import MinhaViagem from './minha-viagem.jsx';
import {getNavForUser,getCurrentScreen} from '../permissions.js';
afterEach(()=>{cleanup();vi.restoreAllMocks();});
const trip={id:'12',numero:'V-12',placa:'ABC1D23',situacao:'em_transito',cargas:[{id:'1',codigo:'C-1',cliente:'Coleta A',clienteFinal:'Entrega B',origem:'Curitiba',ufOrigem:'PR',destino:'Joinville',ufDestino:'SC',paradas:[]}],itinerario:[{id:'1-entrega'},{id:'1-coleta'}]};
function api(){window.RB_API={minhasViagens:vi.fn(async()=>({viagens:[trip],access:{plate:'ABC1D23'}})),minhaViagem:vi.fn(async()=>({viagem:trip,podeLancar:true,despesas:[]})),usuariosMinhaViagem:vi.fn(async()=>({usuarios:[]})),createPlantao:vi.fn(async()=>({id:'1'}))};}
it('terceiro vê apenas itinerário na ordem planejada',async()=>{
  api();render(<MinhaViagem user={{expenseProfile:'terceiro'}}/>);
  await screen.findByText('Seu caminho');
  expect(screen.queryByRole('button',{name:'Custos'})).toBeNull();
  const stops=screen.getAllByRole('listitem');expect(stops[0].textContent).toContain('Entrega B');expect(stops[1].textContent).toContain('Coleta A');
  expect(screen.getAllByRole('link')[0].href).toContain('Joinville');
});
it('motorista abre despesas e administrador alterna a prévia sem gravar',async()=>{
  api();const view=render(<MinhaViagem user={{expenseProfile:'motorista'}}/>);
  fireEvent.click(await screen.findByRole('button',{name:'Custos'}));expect(await screen.findByText('Abastecimento')).toBeTruthy();view.unmount();
  render(<MinhaViagem user={{admin:true}}/>);fireEvent.click(await screen.findByRole('button',{name:'Custos'}));
  expect((await screen.findByRole('link',{name:/corrigir despesas.*ABC1D23/})).getAttribute('href')).toBe('/manutencao-plantao?placa=ABC1D23');
  fireEvent.change(screen.getByLabelText('Visualizar como'),{target:{value:'terceiro'}});
  expect(screen.queryByRole('button',{name:'Custos'})).toBeNull();expect(window.RB_API.createPlantao).not.toHaveBeenCalled();
});
it('permite somente os dois custos da placa mesmo sem roteiro ativo',async()=>{
  api(); window.RB_API.minhasViagens.mockResolvedValue({viagens:[],access:{plate:'ABC1D23'}});
  render(<MinhaViagem user={{expenseProfile:'motorista'}}/>);
  fireEvent.click(await screen.findByRole('button',{name:'Custos'}));
  expect(screen.getByText('Custos · ABC1D23')).toBeTruthy();
  for(const name of ['Manutenção','Abastecimento'])expect(screen.getByRole('button',{name}).disabled).toBe(false);
  expect(screen.queryByText('Descarga')).toBeNull();
});
it('perfis de estrada entram em Minha viagem mesmo com permissões antigas',()=>{
  const nav=[{id:'diretoria'},{id:'minha-viagem'},{id:'manutencao-plantao',href:'/manutencao-plantao'}];
  for(const expenseProfile of ['motorista','terceiro']){
    const visible=getNavForUser(nav,{expenseProfile,admin:true});expect(visible).toEqual([{id:'minha-viagem'}]);expect(getCurrentScreen(visible,'diretoria')).toBe('minha-viagem');
  }
});

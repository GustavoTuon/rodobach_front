// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QuoteHistoryGrid, filterHistory, sortHistory, historyValue } from './quote-history-grid.jsx';
afterEach(cleanup);
it('filtra as duas UFs no servidor preservando a busca por cidade', () => {
  const onPagingChange = vi.fn();
  const paging = { page: 3, pageSize: 25, filters: { origem: 'Içara', ufOrigem: 'SC' }, sort: { field: 'data', direction: 'desc' } };
  render(<QuoteHistoryGrid fretes={[]} paging={paging} onPagingChange={onPagingChange}/>);
  fireEvent.click(screen.getByLabelText('UF destino'));
  fireEvent.click(screen.getByText('Desmarcar todas'));
  fireEvent.click(screen.getByLabelText('GO'));
  fireEvent.click(screen.getByLabelText('SP'));
  fireEvent.click(screen.getByText('Aplicar'));
  expect(onPagingChange).toHaveBeenLastCalledWith({ filters: { origem: 'Içara', ufOrigem: 'SC', ufDestino: ['GO', 'SP'] }, page: 1 });
  fireEvent.click(screen.getByLabelText('UF origem'));
  fireEvent.click(screen.getByText('Limpar filtro desta coluna'));
  expect(onPagingChange).toHaveBeenLastCalledWith({ filters: { origem: 'Içara' }, page: 1 });
});
it('oculta motorista por padrão e calcula valor por tonelada com peso em kg', () => {
  render(<QuoteHistoryGrid fretes={[{ id: 1, valor: 5000, peso: 20000 }, { id: 2, valor: 100, peso: 0 }]}/>);
  expect(screen.queryByRole('columnheader', { name: /Motorista/ })).toBeNull();
  expect(screen.getByRole('columnheader', { name: /Valor por tonelada/ })).toBeTruthy();
  expect(screen.getByText(/250,00/)).toBeTruthy();
  expect(historyValue({ valor: 5000, peso: 20000 }, 'valorTonelada')).toBe('250');
  expect(historyValue({ valor: 100, peso: 0 }, 'valorTonelada')).toBe('');
  fireEvent.click(screen.getByText('Colunas', {selector:'summary'}));
  fireEvent.click(screen.getByLabelText('Motorista (R$)'));
  expect(screen.getByRole('columnheader', {name:/Motorista/})).toBeTruthy();
  fireEvent.click(screen.getByText('Restaurar padrão'));
  expect(screen.queryByRole('columnheader', {name:/Motorista/})).toBeNull();
});
it('solicita páginas e filtros globais ao servidor', async () => {
  window.RB_API = { consultarCotacaoFretesV2: vi.fn(async ({ optionsSearch }) => ({ options: optionsSearch === 'Içara' ? ['IÇARA/SC'] : ['SANGÃO/SC'], hasMore: false })) };
  const onPagingChange = vi.fn();
  const paging = { page: 2, pageSize: 25, hasMore: true, filters: {}, sort: { field: 'data', direction: 'desc' } };
  const { rerender } = render(<QuoteHistoryGrid fretes={[]} paging={paging} onPagingChange={onPagingChange} />);
  fireEvent.click(screen.getByRole('button', { name: 'Próxima' }));
  expect(onPagingChange).toHaveBeenLastCalledWith({ page: 3 });
  fireEvent.change(screen.getByLabelText('Linhas por página'), { target: { value: '50' } });
  expect(onPagingChange).toHaveBeenLastCalledWith({ pageSize: 50, page: 1 });
  fireEvent.click(screen.getByRole('button', { name: 'Filtrar Origem' }));
  fireEvent.change(screen.getByRole('searchbox', { name: 'Pesquisar em Origem' }), { target: { value: 'Içara' } });
  fireEvent.click(await screen.findByLabelText('IÇARA/SC'));
  fireEvent.change(screen.getByRole('searchbox', { name: 'Pesquisar em Origem' }), { target: { value: 'sangao' } });
  fireEvent.click(await screen.findByLabelText('SANGÃO/SC'));
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
  expect(onPagingChange).toHaveBeenLastCalledWith({ filters: { origem: ['IÇARA/SC', 'SANGÃO/SC'] }, page: 1 });
  expect(window.RB_API.consultarCotacaoFretesV2).toHaveBeenLastCalledWith(expect.objectContaining({ optionsField: 'origem', optionsSearch: 'sangao' }));
  rerender(<QuoteHistoryGrid fretes={[]} paging={{ ...paging, hasMore: false }} onPagingChange={onPagingChange} />);
  expect(screen.getByRole('button', { name: 'Próxima' }).disabled).toBe(true);
});
const rows = [
  { id: 1, data: '2026-09-01', origem: 'IÇARA/SC', destino: 'GOIÂNIA/GO', material: 'Peças', valor: 900, peso: 300, placa: 'ABC1D23' },
  { id: 2, data: '2025-10-05', origem: 'IÇARA/SC', destino: 'ANÁPOLIS/GO', material: 'Motor', valor: 12000, peso: 500, placa: 'ABC1D23' },
  { id: 3, data: '2026-09-12', origem: 'SANGÃO/SC', destino: 'GOIÂNIA/GO', material: 'Peças', valor: 100, peso: 100, placa: 'DEF4G56' },
];
it('combines column selections and sorts numbers and ISO dates correctly', () => {
  expect(filterHistory(rows, { origem: ['IÇARA/SC'], destino: ['GOIÂNIA/GO'] }).map(row => row.id)).toEqual([1]);
  expect(sortHistory(rows, 'valor', 'asc').map(row => row.id)).toEqual([3, 1, 2]);
  expect(sortHistory(rows, 'data', 'desc').map(row => row.id)).toEqual([3, 1, 2]);
});
it('applies checkbox filters, updates aggregates, and keeps headers available when no rows match', () => {
  render(<QuoteHistoryGrid fretes={rows} />);
  fireEvent.click(screen.getByRole('button', { name: 'Filtrar Origem' }));
  let menu = screen.getByRole('dialog', { name: 'Filtrar Origem' });
  fireEvent.click(within(menu).getByLabelText('SANGÃO/SC'));
  fireEvent.click(within(menu).getByText('Aplicar'));
  expect(screen.getByText('2 de 3 fretes')).toBeTruthy();
  expect(screen.getByText(/Média exibida:/).textContent).toContain('6.450,00');
  fireEvent.click(screen.getByRole('button', { name: 'Filtrar Origem' }));
  menu = screen.getByRole('dialog', { name: 'Filtrar Origem' });
  fireEvent.click(within(menu).getByLabelText('IÇARA/SC'));
  fireEvent.click(within(menu).getByText('Aplicar'));
  expect(screen.getByText('0 de 3 fretes')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Filtrar Origem' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
  expect(screen.getByText('3 de 3 fretes')).toBeTruthy();
});
it('searches accents and cancels uncommitted selections', () => {
  render(<QuoteHistoryGrid fretes={rows} />);
  fireEvent.click(screen.getByRole('button', { name: 'Filtrar Origem' }));
  const menu = screen.getByRole('dialog', { name: 'Filtrar Origem' });
  fireEvent.change(within(menu).getByRole('searchbox'), { target: { value: 'icara' } });
  expect(within(menu).getByLabelText('IÇARA/SC')).toBeTruthy();
  expect(within(menu).queryByLabelText('SANGÃO/SC')).toBeNull();
  fireEvent.click(within(menu).getByLabelText('IÇARA/SC'));
  fireEvent.click(within(menu).getByText('Cancelar'));
  expect(screen.getByText('3 de 3 fretes')).toBeTruthy();
});

it('soma seleção entre páginas sem confundir com o total filtrado e permite limpar', () => {
  const paging = { page: 1, pageSize: 25, filters: {}, sort: { field: 'data', direction: 'desc' } };
  const props = { paging, onPagingChange: vi.fn(), totalFiltrado: { quantidade: 3, total: 13000 } };
  const { rerender } = render(<QuoteHistoryGrid {...props} fretes={[rows[0]]} />);
  fireEvent.click(screen.getByLabelText('Selecionar frete 1'));
  expect(screen.getByLabelText('Total selecionado').textContent).toContain('900,00');
  expect(screen.getByLabelText('Total filtrado').textContent).toContain('13.000,00');
  rerender(<QuoteHistoryGrid {...props} paging={{ ...paging, page: 2 }} fretes={[rows[1], rows[2]]} />);
  fireEvent.click(screen.getByLabelText('Selecionar esta página'));
  expect(screen.getByLabelText('Total selecionado').textContent).toContain('13.000,00');
  expect(screen.getByLabelText('Total selecionado').textContent).toContain('1 fora desta página');
  fireEvent.click(screen.getByLabelText('Selecionar esta página'));
  expect(screen.getByLabelText('Total selecionado').textContent).toContain('900,00');
  rerender(<QuoteHistoryGrid {...props} fretes={[rows[0]]} />);
  expect(screen.getByLabelText('Selecionar frete 1').checked).toBe(true);
  fireEvent.click(screen.getByText('Limpar seleção'));
  expect(screen.getByLabelText('Total selecionado').textContent).toContain('0 fretes selecionados');
});
it('aplica intervalo preservando os filtros e valida datas invertidas', () => {
  const onPagingChange = vi.fn();
  const filters = { placa: ['ABC1D23'], origem: ['IÇARA/SC'] };
  render(<QuoteHistoryGrid fretes={[]} paging={{page:3, pageSize:25, filters, sort:{field:'data',direction:'desc'}}} onPagingChange={onPagingChange} />);
  fireEvent.change(screen.getByLabelText('Data inicial'), { target: { value: '2026-11-10' } });
  fireEvent.change(screen.getByLabelText('Data final'), { target: { value: '2026-11-25' } });
  fireEvent.click(screen.getByText('Buscar fretes'));
  expect(onPagingChange).toHaveBeenLastCalledWith({inicio:'2026-11-10',fim:'2026-11-25',filters,page:1});
  fireEvent.change(screen.getByLabelText('Data final'), { target: { value: '2026-11-01' } });
  fireEvent.click(screen.getByText('Buscar fretes'));
  expect(screen.getByRole('alert').textContent).toContain('posterior');
  expect(onPagingChange).toHaveBeenCalledTimes(1);
});
it('não mostra valores transitórios como totais definitivos durante carregamento', () => {
  render(<QuoteHistoryGrid fretes={rows} loading totalFiltrado={{quantidade:3,total:13000}} paging={{page:1,pageSize:25,filters:{},sort:{field:'data',direction:'desc'}}} onPagingChange={()=>{}} />);
  expect(screen.getByLabelText('Total filtrado').textContent).not.toContain('13.000');
  expect(screen.getByLabelText('Selecionar esta página').disabled).toBe(true);
});

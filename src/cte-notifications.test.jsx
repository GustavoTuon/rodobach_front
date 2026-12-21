// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import CteNotifications from './cte-notifications.jsx';
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
it('keeps viewed pending trips and removes them after resolution refresh', async () => {
  const get = vi.fn().mockResolvedValue({ total: 1, items: [{ id: '42', numero: '1234', placa: 'ABC1D23', clientes: 'Cliente X', cargasPendentes: 2, criadoEm: new Date().toISOString() }] });
  window.RB_API = { getPendenciasCte: get };
  const onOpen = vi.fn();
  render(<CteNotifications onOpen={onOpen} />);
  const bell = await screen.findByRole('button', { name: 'Pendências de CT-e: 1 viagens' });
  fireEvent.click(bell);
  fireEvent.click(await screen.findByRole('button', { name: /Viagem 1234/ }));
  expect(onOpen).toHaveBeenCalledWith('42');
  expect(bell.textContent).toContain('1');
  get.mockResolvedValue({ total: 0, items: [] });
  await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  fireEvent(window, new Event('rodobach:cte-changed'));
  await screen.findByRole('button', { name: 'Pendências de CT-e: 0 viagens' });
});
it('reports errors without pretending the queue is empty and supports retry', async () => {
  window.RB_API = { getPendenciasCte: vi.fn().mockRejectedValue(new Error('offline')) };
  render(<CteNotifications onOpen={vi.fn()} />);
  fireEvent.click(await screen.findByRole('button', { name: /falha ao atualizar/ }));
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.queryByText(/Tudo em dia/)).toBeNull();
  window.RB_API.getPendenciasCte.mockResolvedValue({ total: 0, items: [] });
  fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
  expect(await screen.findByText(/Tudo em dia/)).toBeTruthy();
});

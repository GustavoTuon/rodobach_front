// @vitest-environment jsdom
import React from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import ChangePassword from './change-password.jsx';
import DriverImport from './driver-import.jsx';
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('confirma senha antes de enviar e entrega a sessão atualizada',async()=>{
  const changed={user:{mustChangePassword:false}};
  const changePassword=vi.fn().mockResolvedValue(changed),onComplete=vi.fn();
  vi.stubGlobal('RB_AUTH',{changePassword});
  render(<ChangePassword onComplete={onComplete} onLogout={()=>{}}/>);
  fireEvent.change(screen.getByLabelText('Senha inicial'),{target:{value:'Inicial123!'}});
  fireEvent.change(screen.getByLabelText('Nova senha'),{target:{value:'NovaSenha123!'}});
  fireEvent.change(screen.getByLabelText('Confirme a nova senha'),{target:{value:'Diferente123!'}});
  fireEvent.click(screen.getByText('Salvar senha e continuar'));
  expect(changePassword).not.toHaveBeenCalled();
  expect(screen.getByRole('alert').textContent).toContain('não conferem');
  fireEvent.change(screen.getByLabelText('Confirme a nova senha'),{target:{value:'NovaSenha123!'}});
  fireEvent.click(screen.getByText('Salvar senha e continuar'));
  await waitFor(()=>expect(onComplete).toHaveBeenCalledWith(changed));
});
it('importa apenas a seleção e exibe login sem expor senha no resultado',async()=>{
  const importDrivers=vi.fn().mockResolvedValue({created:[{id:'2',nome:'Maria Souza',login:'maria.souza'}],skipped:[]});
  vi.stubGlobal('RB_API',{
    listMotoristasTelemetria:vi.fn().mockResolvedValue({motoristas:[{id:'1',nome:'João Silva'},{id:'2',nome:'Maria Souza',plate:'ABC1234'}]}),
    listUsuarios:vi.fn().mockResolvedValue({usuarios:[{telemetria_motorista_id:'1'}]}),importDrivers,
  });
  render(<DriverImport onImported={()=>{}}/>);
  fireEvent.click(screen.getByText('Consultar motoristas para importar'));
  fireEvent.click(await screen.findByRole('checkbox'));
  expect(screen.queryByText(/João Silva/)).toBeNull();
  fireEvent.change(screen.getByLabelText('Senha inicial para os selecionados'),{target:{value:'Inicial123!'}});
  fireEvent.click(screen.getByText('Criar acesso para 1 motorista(s)'));
  await screen.findByText('maria.souza');
  expect(importDrivers).toHaveBeenCalledWith({driverIds:['2'],initialPassword:'Inicial123!'});
  expect(screen.queryByDisplayValue('Inicial123!')).toBeNull();
});

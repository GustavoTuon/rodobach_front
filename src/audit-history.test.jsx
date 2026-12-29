// @vitest-environment jsdom
import React from 'react';
import {afterEach,it,expect,vi} from 'vitest';
import {cleanup,render,screen,fireEvent} from '@testing-library/react';
import OperationHistory,{auditChanges,AuditEntries} from './audit-history.jsx';
afterEach(()=>{cleanup();vi.restoreAllMocks();});
it('identifica apenas campos alterados inclusive pagamento e reembolso',()=>{
 const before={valor:'100.00',revisao:1,fornecedor:'Fornecedor',reembolso:{status:'cobrado',customer:'Cliente'},pago:false};
 const after={...before,valor:'120.00',revisao:2,pago:true,reembolso:{...before.reembolso,status:'recebido'}};
 expect(auditChanges(before,after).map(c=>c.key)).toEqual(['valor','reembolso.status','pago']);
 render(<AuditEntries items={[{evento:'edit',usuario_login:'adriana',ocorrido_em:'2026-12-29T15:00:00Z',antes:before,depois:after}]}/>);
 expect(screen.getByText('adriana')).toBeTruthy();expect(screen.getByText(/12:00:00/)).toBeTruthy();
 expect(screen.getByText('R$ 100,00',{exact:false})).toBeTruthy();
 expect(screen.getByRole('columnheader',{name:'Antes'})).toBeTruthy();
 expect(screen.getByRole('columnheader',{name:'Depois'})).toBeTruthy();
 expect(screen.queryByText('revisao')).toBeNull();
});
it('mostra cadastro e exclusão preservando os dados e o autor',()=>{
 render(<AuditEntries items={[{evento:'delete',usuario_login:'ana',ocorrido_em:'2026-12-29T15:00:00Z',antes:{placa_veiculo:'ABC1234',motorista:'José'},depois:null}]}/>);
 expect(screen.getByText('Exclusão')).toBeTruthy();expect(screen.getByText('ABC1234')).toBeTruthy();
 expect(screen.getAllByText('Não informado')).toHaveLength(2);
});
it('consulta auditoria e permite repetir falha sem simular histórico vazio',async()=>{
 window.RB_API={operationHistory:vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({history:[],next:null})};
 render(<OperationHistory entity="viagem" id={15}/>);
 await screen.findByRole('alert');expect(screen.queryByText(/Nenhuma alteração/)).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Tentar novamente'}));
 await screen.findByText(/Nenhuma alteração registrada/);
 expect(window.RB_API.operationHistory).toHaveBeenCalledWith('viagem',15);
});

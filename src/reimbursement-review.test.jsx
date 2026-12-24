// @vitest-environment jsdom
import React from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import ReimbursementReview from './reimbursement-review.jsx';
import {authorKey,filterReimbursementReview,reviewState,reimbursementReviewCsv,reimbursementReviewHtml,printReimbursementReview,reviewPeriod,reimbursementReviewText} from './reimbursement-review-model.js';

afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});
const base={plate:'ABC1234',service:'Outros',subtype:'ICMS',supplier:'Fornecedor',amount:100.25,expenseDate:'2026-12-01'};
const doc={company:'2',series:'1',code:'123'};
const records=[
 {...base,id:'fernando',author:'Fernando',authorId:1,reimbursement:{status:'a_cobrar',customer:'Cliente A'}},
 {...base,id:'mauricio',author:'Maurício',authorId:2,amount:50,expenseDate:'2026-12-02',reimbursement:{status:'cobrado',customer:'Cliente B',document:'CT-e 123',erpDocument:doc},reimbursementSync:{status:'verified'}},
 {...base,id:'received',author:'Fernando',authorId:1,reimbursement:{status:'recebido',document:'CT-e 123',erpDocument:doc},reimbursementSync:{status:'verified'}},
 {...base,id:'uncertain',author:'Fernando',authorId:1,reimbursement:{status:'recebido',document:'CT-e 123',erpDocument:doc},reimbursementSync:{status:'unavailable'}},
 {...base,id:'none',author:'Maurício',authorId:2,reimbursement:{status:'nao_aplicavel'}},
];
const Dialog=({children})=><div role="dialog">{children}</div>;
const mount=props=>render(<ReimbursementReview records={records} Dialog={Dialog} onClose={()=>{}} {...props} initialFilters={{status:'pending',...props?.initialFilters}}/>);

it('separa recebidos e mantém recebimento antigo sem confirmação na lista de conferência',()=>{
 expect(filterReimbursementReview(records,{status:'pending'}).map(row=>row.id)).toEqual(['fernando','mauricio']);
 expect(filterReimbursementReview(records,{status:'verify'}).map(row=>row.id)).toEqual(['uncertain']);
 expect(filterReimbursementReview(records,{status:'received'}).map(row=>row.id)).toEqual(['received']);
 expect(reviewState({...records[2],reimbursementSync:undefined}).key).toBe('verify');
 expect(reviewState({...records[2],reimbursementSync:{status:'needs_review'}}).key).toBe('verify');
 expect(reviewState({...base,reimbursement:{status:'recebido'}})).toMatchObject({key:'received',label:'Recebido — informado manualmente'});
});

it('filtra autor real do lançamento, período e placa sem confundir com fornecedor',()=>{
 expect(filterReimbursementReview(records,{status:'pending',author:authorKey(records[1]),plate:'ABC-1234',dateFrom:'2026-12-02',dateTo:'2026-12-02'})).toEqual([records[1]]);
 expect(filterReimbursementReview(records,{status:'pending',author:'Fornecedor'})).toEqual([]);
 expect(filterReimbursementReview([{...base,id:'old',reimbursement:{status:'a_cobrar'}}],{status:'pending',author:'unknown'})).toHaveLength(1);
});

it('retira itens só da seleção e exporta exatamente o que ficou visível e marcado',()=>{
 const download=vi.fn(),print=vi.fn();const before=JSON.stringify(records);
 mount({onDownload:download,onPrint:print});
 expect(screen.getByRole('button',{name:'Ver reembolsos sem confirmação 1'})).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Todas as despesas 5'}));
 fireEvent.click(screen.getByRole('checkbox',{name:'Incluir despesa uncertain'}));
 fireEvent.click(screen.getByRole('checkbox',{name:'Incluir despesa received'}));
 fireEvent.change(screen.getByLabelText('Lançado por'),{target:{value:'id:1'}});
 expect(screen.getByRole('checkbox',{name:'Incluir despesa fernando'}).checked).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Planilha'}));
 expect(download).toHaveBeenCalledWith([records[0]]);
 fireEvent.click(screen.getByRole('button',{name:'PDF para enviar'}));
 expect(print).toHaveBeenCalledWith([records[0]],expect.stringContaining('Fernando'),undefined);
 expect(JSON.stringify(records)).toBe(before);
});

it('copia lista legível com quem lançou, tipo, valor, documento e situação',async()=>{
 const copy=vi.fn(async()=>{});vi.stubGlobal('navigator',{clipboard:{writeText:copy}});
 mount();
 fireEvent.change(screen.getByLabelText('Lançado por'),{target:{value:'id:2'}});
 fireEvent.click(screen.getByRole('button',{name:'Copiar para WhatsApp'}));
 await screen.findByText('Lista copiada. Cole na conversa com a equipe.');
 const text=copy.mock.calls[0][0];
 for(const term of ['Maurício','Outros — ICMS','Fornecedor','CT-e 123','Empresa 2','Série 1','Aguardando pagamento no ERP','não o saldo a pagar ou a receber'])expect(text).toContain(term);
 expect(text).not.toContain('Fernando');
});

it('permite cópia manual quando clipboard está indisponível e bloqueia lista vazia',async()=>{
 vi.stubGlobal('navigator',{clipboard:{writeText:vi.fn(async()=>{throw new Error('blocked');})}});
 mount();fireEvent.click(screen.getByRole('button',{name:'Ver reembolsos sem confirmação 1'}));fireEvent.click(screen.getByRole('button',{name:'Copiar para WhatsApp'}));
 const text=await screen.findByLabelText('Lista de despesas para compartilhar');
 expect(text.value).toContain('Sem confirmação — ERP indisponível');
 fireEvent.click(screen.getByRole('checkbox',{name:'Selecionar todas as despesas visíveis'}));
 expect(screen.getByRole('button',{name:'Copiar para WhatsApp'}).disabled).toBe(true);
 expect(screen.getByRole('button',{name:'Planilha'}).disabled).toBe(true);
});

it('bloqueia datas invertidas e informa ausência de despesas',()=>{
 mount({initialFilters:{dateFrom:'2026-12-20',dateTo:'2026-12-01'}});
 expect(screen.getByRole('alert').textContent).toContain('data inicial');
 expect(screen.getByRole('button',{name:'Planilha'}).disabled).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Limpar filtros'}));
 fireEvent.change(screen.getByRole('searchbox'),{target:{value:'ZZZ9999'}});
 expect(screen.getByText('Nenhuma despesa nesta seleção.')).toBeTruthy();
});

it('impressão e CSV preservam situação incerta e escapam conteúdo fornecido pelos usuários',()=>{
 const row={...records[3],supplier:'<script>alert(1)</script>',author:'=SUM(A1)'};
 const html=reimbursementReviewHtml([row],'<b>Contexto</b>');
 expect(html).toContain('&lt;script&gt;');expect(html).not.toContain('<script>');expect(html).toContain('&lt;b&gt;Contexto&lt;/b&gt;');
 expect(html).toContain('Sem confirmação — ERP indisponível');
 const csv=reimbursementReviewCsv([row]);expect(csv).toContain('"\'=SUM(A1)"');expect(csv).toContain('"100,25"');expect(csv).toContain('Sem confirmação — ERP indisponível');
 expect(csv).not.toContain('Reembolso recebido');
});

it('impressão abre somente a seleção e informa bloqueio de janela',()=>{
 const popup={document:{write:vi.fn(),close:vi.fn()},focus:vi.fn(),print:vi.fn()};
 const open=vi.spyOn(window,'open').mockReturnValue(popup);
 printReimbursementReview([records[0]],'Conferência');
 expect(popup.print).toHaveBeenCalledOnce();expect(popup.document.write.mock.calls[0][0]).toContain('Fernando');
 expect(popup.document.write.mock.calls[0][0]).not.toContain('Maurício');
 open.mockReturnValue(null);expect(()=>printReimbursementReview([], '')).toThrow('bloqueou');
});

it('atalhos de período respeitam virada de ano e calendário de São Paulo',()=>{
 expect(reviewPeriod('previous',new Date('2027-01-10T12:00:00Z'))).toEqual({dateFrom:'2026-12-01',dateTo:'2026-12-31'});
 expect(reviewPeriod('month',new Date('2027-01-01T01:00:00Z'))).toEqual({dateFrom:'2026-12-01',dateTo:'2026-12-31'});
 expect(reviewPeriod('previous',new Date('2024-03-10T12:00:00Z'))).toEqual({dateFrom:'2024-02-01',dateTo:'2024-02-29'});
 expect(reviewPeriod('all')).toEqual({dateFrom:'',dateTo:''});
});

it('busca unificada encontra placa formatada, fornecedor, tipo e CT-e em todas as situações',()=>{
 for(const query of ['ABC-1234','Fornecedor','icms'])expect(filterReimbursementReview(records,{status:'all',query})).toHaveLength(5);
 expect(filterReimbursementReview(records,{status:'all',query:'CT-e 123'}).map(row=>row.id).sort()).toEqual(['mauricio','received','uncertain']);
 expect(filterReimbursementReview(records,{status:'all',query:'inexistente'})).toEqual([]);
 expect(filterReimbursementReview(records,{status:'all',customer:'Cliente B'})).toEqual([records[1]]);
});

it('começa com todo o período, mostra detalhes sob demanda e conta situações por colaborador',()=>{
 mount();expect(screen.getByLabelText('Período').value).toBe('all');
 expect(screen.queryByLabelText('Data inicial')).toBeNull();
 expect(screen.queryByText('CT-e 123 · Empresa 2 · Série 1')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Detalhes da despesa mauricio'}));
 expect(screen.getByText('CT-e 123 · Empresa 2 · Série 1')).toBeTruthy();
 fireEvent.change(screen.getByLabelText('Lançado por'),{target:{value:'id:1'}});
 expect(screen.getByRole('button',{name:'Reembolso pendente 1'})).toBeTruthy();
 expect(screen.getByRole('button',{name:'Ver reembolsos sem confirmação 1'})).toBeTruthy();
 expect(screen.getByRole('button',{name:'Reembolso recebido 1'})).toBeTruthy();
 fireEvent.change(screen.getByLabelText('Período'),{target:{value:'custom'}});
 expect(screen.getByLabelText('Data inicial')).toBeTruthy();
});

it('atualização mantém filtros e seleção e bloqueia compartilhamento durante consulta ou erro',()=>{
 const refresh=vi.fn(),download=vi.fn();
 const view=mount({onRefresh:refresh,onDownload:download});
 fireEvent.change(screen.getByLabelText('Lançado por'),{target:{value:'id:1'}});
 fireEvent.click(screen.getByRole('checkbox',{name:'Incluir despesa fernando'}));
 fireEvent.click(screen.getByRole('button',{name:'Atualizar dados'}));expect(refresh).toHaveBeenCalledOnce();
 view.rerender(<ReimbursementReview records={records} loading onRefresh={refresh} onDownload={download} Dialog={Dialog}/>);
 expect(screen.getByRole('button',{name:'Atualizando…'}).disabled).toBe(true);
 expect(screen.getByLabelText('Lançado por').value).toBe('id:1');
 expect(screen.getByRole('checkbox',{name:'Incluir despesa fernando'}).checked).toBe(false);
 expect(screen.getByRole('button',{name:'Planilha'}).disabled).toBe(true);
 view.rerender(<ReimbursementReview records={records} error="Falha de rede" onRefresh={refresh} Dialog={Dialog}/>);
 expect(screen.getByRole('alert').textContent).toContain('dados anteriores foram mantidos');
 fireEvent.click(screen.getByRole('checkbox',{name:'Incluir despesa fernando'}));
 expect(screen.getByRole('button',{name:'Copiar para WhatsApp'}).disabled).toBe(true);
 view.rerender(<ReimbursementReview records={records} onRefresh={refresh} Dialog={Dialog}/>);
 expect(screen.getByRole('button',{name:'Copiar para WhatsApp'}).disabled).toBe(false);
});

it('mensagem agrupa por autor com subtotal e mantém o detalhe da cobrança',()=>{
 const text=reimbursementReviewText([records[1],records[0],{...records[0],id:'second',amount:50}],'Todo o período');
 expect(text.match(/\*Lançado por: Fernando\*/g)).toHaveLength(1);
 expect(text.indexOf('*Lançado por: Fernando*')).toBeLessThan(text.indexOf('*Lançado por: Maurício*'));
 expect(text).toMatch(/Subtotal de Fernando: R\$\s150,25/);
 expect(text).toMatch(/Valor das despesas: R\$\s200,25/);
 expect(text).toContain('CT-e 123 · Empresa 2 · Série 1');
});

it('separa pagamento da despesa do recebimento do cliente, inclusive dados desconhecidos',()=>{
 const mixed=[{...records[0],paid:true},{...records[1],paid:false},{...records[2],paid:false},{...records[3],paid:null},{...records[4],paid:undefined}];
 expect(filterReimbursementReview(mixed,{status:'unpaid'}).map(row=>row.id).sort()).toEqual(['mauricio','none','received','uncertain']);
 expect(filterReimbursementReview(mixed,{status:'pending'}).map(row=>row.id)).toEqual(['fernando','mauricio']);
 expect(filterReimbursementReview(mixed,{status:'received'}).map(row=>row.id)).toEqual(['received']);
 const text=reimbursementReviewText([mixed[0]],'');
 expect(text).toContain('Pagamento: Pago · Reembolso: Falta emitir cobrança');
 expect(reimbursementReviewCsv([mixed[2]])).toContain('"Recebido no ERP";"Não pago"');
 expect(reimbursementReviewHtml([mixed[3]],'')).toContain('Pagamento não informado');
 render(<ReimbursementReview records={mixed} Dialog={Dialog} onClose={()=>{}}/>);
 expect(screen.getByRole('button',{name:'Falta pagar 4'}).getAttribute('aria-pressed')).toBe('true');
 expect(screen.queryByRole('checkbox',{name:'Incluir despesa fernando'})).toBeNull();
 expect(screen.getAllByText('Não informado').length).toBeGreaterThan(0);
 fireEvent.click(screen.getByRole('button',{name:'Reembolso pendente 2'}));
 fireEvent.click(screen.getByRole('button',{name:'Falta cobrar 1'}));
 expect(screen.getByRole('checkbox',{name:'Incluir despesa fernando'})).toBeTruthy();
 expect(screen.queryByRole('checkbox',{name:'Incluir despesa mauricio'})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Aguardando pagamento do cliente 1'}));
 expect(screen.getByRole('checkbox',{name:'Incluir despesa mauricio'})).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Ver mensagem antes de copiar'}));
 expect(screen.getByLabelText('Lista de despesas para compartilhar').value).toContain('Cobrança: Aguardando pagamento do cliente');
 fireEvent.click(screen.getByRole('button',{name:'Todas as despesas 5'}));
 expect(screen.getAllByRole('checkbox')).toHaveLength(6);
 fireEvent.click(screen.getByRole('button',{name:'Reembolso pendente 2'}));
 expect(screen.getByRole('button',{name:'Todos pendentes 2'}).getAttribute('aria-pressed')).toBe('true');
});
it('não inclui cobrança sem confirmação nos atalhos de reembolso pendente',()=>{
 const uncertain={...records[1],reimbursementSync:{status:'unavailable'}};
 expect(filterReimbursementReview([uncertain],{status:'pending',collection:'cobrado'})).toEqual([]);
});

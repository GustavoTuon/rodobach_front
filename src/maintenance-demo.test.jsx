// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import MaintenanceDemo, { sanitizeAmount } from "./maintenance-demo.jsx";
const KEY = "rodobach-maintenance-demo-v2";
it('abre auditoria geral das despesas com autor e campos alterados',async()=>{
 await ready();
 fireEvent.click(screen.getByRole('button',{name:'Fechar lançamento'}));
 window.RB_API.operationHistory=vi.fn(async()=>({history:[{id:'1',registro_id:'expense',entidade:'despesa',evento:'edit',usuario_login:'adriana',ocorrido_em:'2026-12-29T15:00:00Z',antes:{placa:'ABC1234',valor:100},depois:{placa:'ABC1234',valor:120}}],next:null}));
 fireEvent.click(screen.getByRole('button',{name:'Auditoria de despesas'}));
 const dialog=within(screen.getByRole('dialog'));
 await dialog.findByText('adriana');
 expect(dialog.getByRole('columnheader',{name:'Antes'})).toBeTruthy();
 expect(dialog.getByRole('columnheader',{name:'Depois'})).toBeTruthy();
 expect(window.RB_API.operationHistory).toHaveBeenCalledWith('despesa',undefined);
 fireEvent.click(dialog.getByRole('button',{name:'Fechar auditoria'}));
 expect(screen.queryByRole('dialog')).toBeNull();
});
it('atualiza reembolsos dentro do relatório mantendo busca, autor e seleção',async()=>{
 const row={id:'review-refresh',version:1,plate:'ABC1234',amount:100,service:'Outros',note:'ICMS',supplier:'Fornecedor',author:'Fernando',authorId:99,expenseDate:'2026-01-01',date:'2026-01-01T12:00:00Z',reimbursement:{status:'a_cobrar',customer:'Cliente'}};
 let finishRefresh;
 window.RB_API.listPlantao.mockResolvedValueOnce({records:[row]}).mockImplementationOnce(()=>new Promise(resolve=>{finishRefresh=resolve;}));
 render(<MaintenanceDemo/>);
 const open=await screen.findByRole('button',{name:'Relatório de despesas'});
 await waitFor(()=>expect(open.disabled).toBe(false));fireEvent.click(open);
 const dialog=within(screen.getByRole('dialog'));
 expect(dialog.getByLabelText('Período').value).toBe('all');
 fireEvent.change(dialog.getByLabelText('Lançado por'),{target:{value:'id:99'}});
 fireEvent.change(dialog.getByRole('searchbox'),{target:{value:'ICMS'}});
 fireEvent.click(dialog.getByRole('checkbox',{name:'Incluir despesa review-refresh'}));
 fireEvent.click(dialog.getByRole('button',{name:'Atualizar dados'}));
 await waitFor(()=>expect(window.RB_API.listPlantao).toHaveBeenCalledTimes(2));
 expect(dialog.getByRole('checkbox',{name:'Incluir despesa review-refresh'}).checked).toBe(false);
 await act(async()=>finishRefresh({records:[{...row,amount:120}],reimbursementCheckedAt:'2026-12-23T20:00:00Z'}));
 expect(dialog.getByLabelText('Lançado por').value).toBe('id:99');
 expect(dialog.getByRole('searchbox').value).toBe('ICMS');
 expect(dialog.getByRole('checkbox',{name:'Incluir despesa review-refresh'}).checked).toBe(false);
 expect(dialog.getByText(/120,00/)).toBeTruthy();
 window.RB_API.listPlantao.mockRejectedValueOnce(new Error('Falha de rede'));
 fireEvent.click(dialog.getByRole('button',{name:'Atualizar dados'}));
 await waitFor(()=>expect(dialog.getByRole('alert').textContent).toContain('Falha de rede'));
 expect(dialog.getByRole('checkbox',{name:'Incluir despesa review-refresh'})).toBeTruthy();
 expect(dialog.getByRole('button',{name:'Planilha'}).disabled).toBe(true);
});
it('indicadores de reembolso filtram na mesma lista sem navegar ou alterar pagamentos',async()=>{
 const rows=['a_cobrar','cobrado','recebido','nao_aplicavel'].map((status,i)=>({id:`re-${i}`,version:1,plate:'ABC1234',amount:100,service:'Mecânica',supplier:'Oficina',date:'2026-11-24T12:00:00Z',expenseDate:'2026-11-24',paid:true,checked:true,reimbursement:{status,customer:'Cliente teste',document:'DOC-1',receivedDate:status==='recebido'?'2026-11-23':null,note:''}}));
 window.RB_API.listPlantao.mockResolvedValue({records:rows});
 window.RB_API.updatePlantaoControl=vi.fn();
 render(<MaintenanceDemo/>);
 const total=await screen.findByRole('button',{name:/Total com reembolso/});
 await waitFor(()=>expect(total.textContent).toContain('3'));
 expect(screen.getAllByRole('article')).toHaveLength(4);
 fireEvent.click(total);
 expect(screen.getAllByRole('article')).toHaveLength(3);
 fireEvent.click(screen.getByRole('button',{name:/Pendente de cobran/}));
 expect(screen.getAllByRole('article')).toHaveLength(1);
 fireEvent.click(screen.getByRole('button',{name:/Pendente de cobran/}));
 expect(screen.getAllByRole('article')).toHaveLength(4);
 expect(window.RB_API.updatePlantaoControl).not.toHaveBeenCalled();
 expect(screen.queryByRole('button',{name:'Registrar recebimento',exact:true})).toBeNull();
});
it("usuário de lançamento informa reembolso ao criar manutenção",async()=>{
 window.RB_AUTH.me.mockResolvedValue({user:{id:42,login:'colaborador',permissions:{'manutencao-plantao':true}}});
 await ready();await details();
 fireEvent.click(screen.getByRole('button',{name:'Sim, haverá reembolso'}));
 await finish();
 expect(window.RB_API.createPlantao).toHaveBeenCalledWith(expect.objectContaining({reimbursementExpected:true}));
 await openForm();await details();
 expect(screen.getByRole('button',{name:'Não haverá reembolso'}).getAttribute('aria-pressed')).toBe('true');
});
it('vincula pneu na borracharia, salva identidade e limpa ao trocar de placa',async()=>{
 const tire={code:'123',company:'2',plate:'ABC1234',positionName:'Dianteiro direito',brand:'Marca'};
 window.RB_API.listPlantaoTires.mockResolvedValue({tires:[tire]});
 await ready();await details();
 fireEvent.click(await screen.findByRole('button',{name:/NÚMERO DO PNEU.*123/}));
 expect(screen.getByText('✓ Pneu 123 vinculado')).toBeTruthy();
 await finish();
 expect(window.RB_API.createPlantao).toHaveBeenCalledWith(expect.objectContaining({tire:{code:'123',company:'2'},tireFireNumber:'123'}));
 await openForm();await details();
 fireEvent.click(await screen.findByRole('button',{name:/NÚMERO DO PNEU.*123/}));
 fireEvent.click(screen.getByRole('button',{name:'Voltar',exact:true}));
 fireEvent.change(screen.getByLabelText('Placa do veículo'),{target:{value:'DEF4G56'}});
 window.RB_API.listPlantaoTires.mockResolvedValue({tires:[]});
 fireEvent.click(screen.getByRole('button',{name:'Continuar',exact:true}));
 await screen.findByText(/Nenhum pneu cadastrado/);
 expect(screen.queryByText('✓ Pneu 123 vinculado')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Não encontrei o pneu / informar número'}));
 expect(screen.getByLabelText('Número de fogo do pneu — opcional').value).toBe('');
});
it.each(['manutencao-plantao','pagamento-despesas','lancamento-despesas','reembolso-despesas'])("permissão isolada %s mantém status visíveis e libera apenas sua ação",async key=>{
 localStorage.setItem(KEY,JSON.stringify([{id:'isolated',authorId:99,plate:'ABC1234',amount:100,service:'Borracharia',date:new Date().toISOString(),version:1,paid:true,posted:true,checked:true}]));
 window.RB_AUTH.me.mockResolvedValue({user:{id:42,login:'isolated',permissions:{[key]:true}}});
 render(<MaintenanceDemo/>);
 const row=await screen.findByRole('article');
 await openExpenseDetails();
 expect(row.textContent).toContain('Pago');expect(row.textContent).toContain('Lançado');expect(row.textContent).toContain('Conferido');
 expect(screen.queryAllByRole('button',{name:/Editar pagamento/})).toHaveLength(key==='pagamento-despesas'?2:0);
 expect(Boolean(screen.queryByRole('button',{name:'Vincular documento ERP'}))).toBe(key==='lancamento-despesas');
 expect(Boolean(screen.queryByRole('button',{name:'Salvar reembolso'}))).toBe(key==='reembolso-despesas');
 expect(screen.queryByRole('button',{name:'Marcar como conferido'})).toBeNull();
 expect(screen.queryByRole('button',{name:'Editar',exact:true})).toBeNull();
});
it("salva PIX na manutenção e oferece resumo após concluir", async () => {
  await ready();
  await details();
  fireEvent.change(screen.getByLabelText("Fornecedor — obrigatório"),{target:{value:"Oficina Teste"}});
  fireEvent.click(screen.getByLabelText("Sem documento fiscal",{exact:true}));
  fireEvent.change(screen.getByLabelText("Justificativa sem nota"),{target:{value:"Fornecedor não emitiu a nota."}});
  fireEvent.click(screen.getByRole("button",{name:"Continuar",exact:true}));
  expect(screen.queryByLabelText("Informar dados para pagamento via PIX")).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:"Registrar manutenção"}));
  expect(screen.getByRole("alert").textContent).toContain("titular");
  expect(window.RB_API.createPlantao).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Nome do titular da conta"),{target:{value:" Titular Teste "}});
  fireEvent.change(screen.getByLabelText("Chave PIX"),{target:{value:"   "}});
  fireEvent.click(screen.getByRole("button",{name:"Registrar manutenção"}));
  expect(window.RB_API.createPlantao).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Chave PIX"),{target:{value:" teste@example.com "}});
  fireEvent.click(screen.getByRole("button",{name:"Voltar",exact:true}));
  fireEvent.click(screen.getByRole("button",{name:"Continuar",exact:true}));
  expect(screen.getByLabelText("Chave PIX").value).toBe(" teste@example.com ");
  fireEvent.click(screen.getByRole("button",{name:"Registrar manutenção"}));
  await within(screen.getByRole("dialog")).findByRole("button",{name:"Copiar resumo para WhatsApp"});
  expect(window.RB_API.createPlantao).toHaveBeenCalledWith(expect.objectContaining({paymentDetails:{holderName:"Titular Teste",pixKey:"teste@example.com"}}));
  expect(within(screen.getByRole("dialog")).getByLabelText("Resumo para enviar no WhatsApp").value).toContain("Titular: Titular Teste");
});
it("motorista recebe a placa da telemetria preenchida e bloqueada", async () => {
  window.RB_AUTH.me.mockResolvedValue({user: {id:42, login:"motorista", expenseProfile:"motorista", permissions:{"manutencao-plantao":true}}});
  window.RB_API.listVeiculosPlantao.mockResolvedValue({veiculos:[{placa:"ABC1234"}],access:{profile:"motorista",plate:"ABC1234",driverName:"Motorista teste",status:"ready",observedAt:new Date().toISOString(),message:"Placa vinculada automaticamente pela telemetria."}});
  render(<MaintenanceDemo />);
  await screen.findByText("Motorista teste");
  fireEvent.click(screen.getByRole("button",{name:"Registrar despesa"}));
  fireEvent.click(screen.getByRole("button",{name:/Abastecimento/}));
  fireEvent.change(screen.getByLabelText("Horário da nota"),{target:{value:"00:00:00"}});
  fireEvent.click(screen.getByRole("button",{name:"Próximo passo"}));
  expect(screen.getByLabelText("Placa do veículo").value).toBe("ABC1234");
  expect(screen.getByLabelText("Placa do veículo").disabled).toBe(true);
});
it("motorista sem identificação não consegue iniciar lançamento", async () => {
  window.RB_AUTH.me.mockResolvedValue({user: {id:42, login:"motorista", expenseProfile:"motorista", permissions:{"manutencao-plantao":true}}});
  window.RB_API.listVeiculosPlantao.mockResolvedValue({veiculos:[],access:{profile:"motorista",status:"unavailable",message:"Sem vínculo confirmado."}});
  render(<MaintenanceDemo />);
  await screen.findByText("Sem vínculo confirmado.");
  expect(screen.getByRole("button",{name:"Registrar despesa"}).disabled).toBe(true);
  expect(screen.getByRole("button",{name:"Atualizar vínculo"})).toBeTruthy();
});
it("reúne despesas antigas e de motorista inclusive pelo acesso antigo", async () => {
  const base = {plate: "ABC1234", author: "maria", authorId: 42, date: new Date().toISOString(), checked: false, version: 1};
  localStorage.setItem(KEY, JSON.stringify([
    {...base, id: "legacy", service: "Borracharia", amount: 100},
    {...base, id: "driver", source: "motorista", service: "Outros", note: "Estacionamento", amount: 50},
  ]));
  render(<MaintenanceDemo initialView="motorist" />);
  await waitFor(() => expect(screen.getAllByRole("article")).toHaveLength(2));
  expect(screen.queryByRole("button", {name: "Colaborador", exact: true})).toBeNull();
  expect(screen.queryByRole("button", {name: "Motorista", exact: true})).toBeNull();
  expect(window.RB_API.listPlantao).toHaveBeenCalledWith(false);
  expect(screen.getAllByRole("article")).toHaveLength(2);
  await waitFor(() => expect(window.RB_API.listPlantao).toHaveBeenCalledWith(false));
  await waitFor(() => expect(screen.getAllByRole("article")).toHaveLength(2));
  await waitFor(() => expect(screen.getAllByRole("article")).toHaveLength(2));
});
it("filtra o histórico sem usar a placa do formulário", async () => {
  await ready();
  await submit("ABC1234");
  await submit("DEF4G56");
  expect(screen.getAllByRole("article")).toHaveLength(2);
  fireEvent.click(screen.getByText("Mais filtros"));
  fireEvent.change(screen.getByLabelText("Buscar despesas"), {
    target: { value: "ABC" },
  });
  expect(screen.getAllByRole("article")).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Limpar tudo" }));
  expect(screen.getAllByRole("article")).toHaveLength(2);
});
it("acesso antigo abre tela única sem liberar conferência a quem só registra", async () => {
  window.RB_AUTH.me.mockResolvedValue({
    user: {
      id: 42,
      login: "maria",
      permissions: { "manutencao-plantao": true },
    },
  });
  await ready();
  expect(screen.queryByRole("button", { name: "Conferência" })).toBeNull();
  expect(window.RB_API.listPlantao).toHaveBeenCalledWith(false);
  expect(window.RB_API.listPlantao).not.toHaveBeenCalledWith(true);
  cleanup();
  window.RB_API.listPlantao.mockClear();
  render(<MaintenanceDemo initialView="manager" />);
  await waitFor(()=>expect(window.RB_API.listPlantao).toHaveBeenCalledWith(false));
  expect(screen.queryByRole("button", {name:"Marcar como conferido"})).toBeNull();
});
it("permite somente conferência sem liberar novos lançamentos", async () => {
  window.RB_AUTH.me.mockResolvedValue({
    user: {
      id: 42,
      login: "maria",
      permissions: { "conferencia-manutencao": true },
    },
  });
  render(<MaintenanceDemo />);
  await screen.findByText("Lançamentos da frota");
  expect(screen.queryByRole("button", { name: "Despesas da frota" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Nova manutenção" })).toBeNull();
  expect(window.RB_API.listPlantao).toHaveBeenCalledWith(false);
});
it("seleciona fornecedor do sistema e salva nome, código e empresa no histórico", async () => {
  await ready();
  await details();
  fireEvent.change(screen.getByLabelText("Fornecedor — obrigatório"), {
    target: { value: "Oficina" },
  });
  fireEvent.click(
    await screen.findByRole("option", { name: /Oficina Central/ }),
  );
  await submit();
  expect(JSON.parse(localStorage.getItem(KEY))[0]).toMatchObject({
    supplier: "Oficina Central",
    supplierCode: 10,
    supplierCompany: 1,
  });
  expect(screen.getAllByText("Oficina Central (Cadastrado pelo ERP)").length).toBeGreaterThan(0);
});
it("permite fornecedor digitado quando a consulta falha e remove vínculo ao editar", async () => {
  await ready();
  await details();
  fireEvent.change(screen.getByLabelText("Fornecedor — obrigatório"), {
    target: { value: "Oficina" },
  });
  fireEvent.click(
    await screen.findByRole("option", { name: /Oficina Central/ }),
  );
  window.RB_API.searchFornecedoresManutencao.mockRejectedValue(
    new Error("offline"),
  );
  fireEvent.change(screen.getByLabelText("Fornecedor — obrigatório"), {
    target: { value: "Borracharia da estrada" },
  });
  await screen.findByText(
    "Não foi possível consultar. Você pode digitar o nome.",
  );
  fireEvent.click(
    screen.getByRole("button", { name: /Usar.*Borracharia da estrada/ }),
  );
  await submit();
  expect(JSON.parse(localStorage.getItem(KEY))[0]).toMatchObject({
    supplier: "Borracharia da estrada",
    supplierCode: null,
    supplierCompany: null,
  });
});
it("limita o valor a números e duas casas decimais", () => {
  expect(sanitizeAmount("abc!@#")).toBe("");
  expect(sanitizeAmount("R$ 1.250,90")).toBe("1250,90");
  expect(sanitizeAmount("12,3456")).toBe("12,34");
  expect(sanitizeAmount("12.50")).toBe("12,50");
});
it("preserva o progresso ao fechar e retomar, e permite voltar antes de registrar", async () => {
  await ready();
  await details();
  fireEvent.change(screen.getByLabelText("Fornecedor — obrigatório"), {
    target: { value: "Oficina da estrada" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Fechar lançamento" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  await openForm();
  expect(
    screen.getByRole("heading", { name: "O que foi feito?" }),
  ).toBeTruthy();
  expect(screen.getByLabelText("Fornecedor — obrigatório").value).toBe("Oficina da estrada");
  fireEvent.click(screen.getByLabelText("Sem documento fiscal",{exact:true}));
  fireEvent.change(screen.getByLabelText("Justificativa sem nota"), {target:{value:"Fornecedor nao emitiu a nota."}});
  fireEvent.click(
    screen.getByRole("button", { name: "Continuar", exact: true }),
  );
  expect(
    screen.getByRole("heading", { name: "Tudo pronto para registrar?" }),
  ).toBeTruthy();
  expect(window.RB_API.createPlantao).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Voltar", exact: true }));
  fireEvent.click(screen.getByRole("button", { name: "Voltar", exact: true }));
  expect(screen.getByLabelText("Valor da despesa").value).toBe("1250,90");
  await finish();
  expect(window.RB_API.createPlantao).toHaveBeenCalledTimes(1);
});
it("volta ao tipo e à placa sem perder o preenchimento da manutenção", async () => {
  await ready();
  await details();
  fireEvent.change(screen.getByLabelText("Fornecedor — obrigatório"),{target:{value:"Oficina teste"}});
  fireEvent.click(screen.getByRole("button",{name:"Voltar para Veículo e valor"}));
  expect(screen.getByLabelText("Valor da despesa").value).toBe("1250,90");
  fireEvent.click(screen.getByRole("button",{name:"Voltar ao tipo"}));
  expect(screen.getByRole("button",{name:/Borracharia, mecânica, elétrica/})).toBeTruthy();
  await openForm();
  expect(screen.getByLabelText("Placa do veículo").value).toBe("ABC1234");
  expect(screen.getByLabelText("Valor da despesa").value).toBe("1250,90");
  fireEvent.change(screen.getByLabelText("Placa do veículo"),{target:{value:"DEF4G56"}});
  fireEvent.click(screen.getByRole("button",{name:"Continuar",exact:true}));
  expect(screen.getByLabelText("Fornecedor — obrigatório").value).toBe("Oficina teste");
  expect(window.RB_API.createPlantao).not.toHaveBeenCalled();
});
it("bloqueia data futura na primeira etapa e mantém o modal aberto", async () => {
  await ready();
  fireEvent.change(screen.getByLabelText("Placa do veículo"), {
    target: { value: "ABC1234" },
  });
  fireEvent.change(screen.getByLabelText("Valor da despesa"), {
    target: { value: "200" },
  });
  fireEvent.change(screen.getByLabelText("Data da despesa"), {
    target: { value: "2099-01-01" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Continuar", exact: true }),
  );
  expect(screen.getByRole("alert").textContent).toContain("sem data futura");
  expect(
    screen.getByRole("heading", { name: "Vamos começar pelo básico" }),
  ).toBeTruthy();
  expect(window.RB_API.createPlantao).not.toHaveBeenCalled();
});
it("pede comprovante nos detalhes antes de abrir a revisão da manutenção",async()=>{
 await ready();await details();
 fireEvent.change(screen.getByLabelText("Fornecedor — obrigatório"),{target:{value:"Oficina Teste"}});
 fireEvent.click(screen.getByLabelText("Sem documento fiscal",{exact:true}));
 fireEvent.click(screen.getByRole("button",{name:"Continuar",exact:true}));
 expect(screen.getByRole("alert").textContent).toContain("justifique");
 expect(screen.getByRole("heading",{name:"O que foi feito?"})).toBeTruthy();
 fireEvent.change(screen.getByLabelText("Justificativa sem nota"),{target:{value:"Fornecedor nao emitiu comprovante."}});
 fireEvent.click(screen.getByRole("button",{name:"Continuar",exact:true}));
 expect(screen.getByRole("heading",{name:"Tudo pronto para registrar?"})).toBeTruthy();
 expect(screen.getByText("Fornecedor nao emitiu comprovante.",{selector:"dd"})).toBeTruthy();
 expect(window.RB_API.createPlantao).not.toHaveBeenCalled();
});
it("comprovante atrasado não substitui a foto de outra despesa",async()=>{
 let resolveFirst;
 const base={plate:"ABC1234",amount:100,service:"Borracharia",author:"maria",authorId:42,date:new Date().toISOString(),checked:false,version:1,photoKinds:{invoice:true},hasReceipt:true};
 localStorage.setItem(KEY,JSON.stringify([{...base,id:"first"},{...base,id:"second",amount:200}]));
 window.RB_API.receiptPlantao=vi.fn().mockImplementationOnce(()=>new Promise(resolve=>{resolveFirst=resolve;})).mockResolvedValueOnce({photos:{invoice:"data:image/png;base64,second"}});
 render(<MaintenanceDemo/>);await screen.findByRole("button",{name:"Todo o período"});
 fireEvent.click(screen.getByRole("button",{name:"Todo o período"}));
  await openExpenseDetails();
 const buttons=await screen.findAllByRole("button",{name:"Ver comprovante"});
 fireEvent.click(buttons[0]);fireEvent.click(screen.getByRole("button",{name:"Fechar comprovante"}));fireEvent.click(buttons[1]);
 expect((await screen.findByAltText("Foto do comprovante da despesa")).getAttribute("src")).toBe("data:image/png;base64,second");
 await act(async()=>{resolveFirst({photos:{invoice:"data:image/png;base64,first"}});});
 await waitFor(()=>expect(screen.getByAltText("Foto do comprovante da despesa").getAttribute("src")).toBe("data:image/png;base64,second"));
});
it("seleciona placas pelo teclado, fecha com Escape e mostra busca vazia", async () => {
  await ready();
  const input = screen.getByRole("combobox", { name: /Placa/ });
  fireEvent.focus(input);
  fireEvent.keyDown(input, { key: "ArrowDown" });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(input.value).toBe("ABC1234");
  expect(input.getAttribute("aria-expanded")).toBe("false");
  fireEvent.change(input, { target: { value: "ZZZ" } });
  expect(screen.getByText("Nenhuma placa encontrada.")).toBeTruthy();
  fireEvent.keyDown(input, { key: "Escape" });
  expect(screen.queryByRole("listbox")).toBeNull();
});
it("remove letras no campo de valor e formata ao sair", async () => {
  await ready();
  const input = screen.getByLabelText("Valor da despesa");
  fireEvent.change(input, { target: { value: "abc180xyz,509" } });
  expect(input.value).toBe("180,50");
  fireEvent.change(input, { target: { value: "180" } });
  fireEvent.blur(input);
  expect(input.value).toBe("180,00");
});
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
  localStorage.clear();
  window.RB_AUTH = {
    getToken: vi.fn(() => "test-token"),
    me: vi.fn().mockResolvedValue({
      user: {
        id: 42,
        login: "maria",
        permissions: {
          "manutencao-plantao": true,
          "conferencia-manutencao": true,
          "pagamento-despesas": true,
          "lancamento-despesas": true,
          "reembolso-despesas": true,
        },
      },
    }),
  };
  window.RB_API = {
    listPlantaoTires:vi.fn().mockResolvedValue({tires:[]}),
    listPlantaoUnloadingTrips:vi.fn().mockResolvedValue({trips:[]}),
    listPlantaoPaymentMethods: vi.fn(async () => ({methods:[{code:"1",company:"1",name:"DEPÓSITO - INTER"}]})),
    getPlantaoOdometer: vi.fn().mockResolvedValue({odometer:125430.7,source:"telemetria",date:new Date().toISOString()}),
    listPlantao: vi.fn(async () => ({
      records: JSON.parse(localStorage.getItem(KEY) || "[]"),
    })),
    createPlantao: vi.fn(async (body) => {
      const record = {
        ...body,
        id: crypto.randomUUID(),
        author: "maria",
        authorProfile: "colaborador",
        authorId: 42,
        date: new Date().toISOString(),
        checked: false,
        version: 1,
      };
      localStorage.setItem(
        KEY,
        JSON.stringify([
          record,
          ...JSON.parse(localStorage.getItem(KEY) || "[]"),
        ]),
      );
      return { record };
    }),
    checkPlantao: vi.fn(async (id, _version, changes = {}) => {
      const records = JSON.parse(localStorage.getItem(KEY) || "[]");
      const record = { ...records.find((r) => r.id === id), ...changes, checked: changes.checked !== false };
      localStorage.setItem(
        KEY,
        JSON.stringify(records.map((r) => (r.id === id ? record : r))),
      );
      return { record };
    }),
    searchFornecedoresManutencao: vi.fn().mockResolvedValue({
      fornecedores: [{ codigo: 10, empresa: 1, nome: "Oficina Central" }],
    }),
    listVeiculosPlantao: vi.fn().mockResolvedValue({
      veiculos: [
        { placa: "ABC-1234" },
        { placa: "DEF4G56" },
        { placa: "ABC1234" },
      ],
    }),
  };
  window.LoginScreen = () => <div>Entrar no sistema</div>;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  delete window.RB_AUTH;
  delete window.RB_API;
  delete window.LoginScreen;
});
async function openExpenseDetails() {
  const rows=await screen.findAllByRole('article');
  for(const row of rows){
    const group=row.closest('.mp-plate-group');
    if(group&&!group.open)fireEvent.click(group.querySelector('summary'));
    const detail=row.querySelector('.mp-expense-detail');
    if(!detail.open)fireEvent.click(detail.querySelector('summary'));
    await within(row).findByRole('heading',{name:'Dados da despesa'});
  }
}
async function openForm() {
  if (!screen.queryByRole("dialog"))
    fireEvent.click(
      screen.getAllByRole("button", {
        name: "Registrar despesa",
      })[0],
    );
  if (screen.queryByRole("button", {name: /Borracharia, mecânica, elétrica/})) {
    fireEvent.click(screen.getByRole("button", {name: /Borracharia, mecânica, elétrica/}));
    fireEvent.click(screen.getByRole("button", {name: "Próximo passo"}));
  }
  await waitFor(() =>
    expect(screen.getByLabelText("Placa do veículo").disabled).toBe(false),
  );
}
async function ready() {
  render(<MaintenanceDemo />);
  await screen.findByRole("heading", { name: "Cada despesa, um registro completo." });
  fireEvent.click(screen.getByRole("button", {name:"Todo o período"}));
  await openForm();
}
async function details() {
  fireEvent.change(screen.getByLabelText("Placa do veículo"), {
    target: { value: "ABC1234" },
  });
  fireEvent.change(screen.getByLabelText("Valor da despesa"), {
    target: { value: "1250,90" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Continuar", exact: true }),
  );
}
async function finish() {
  if (!screen.getByLabelText("Fornecedor — obrigatório").value) fireEvent.change(screen.getByLabelText("Fornecedor — obrigatório"),{target:{value:"Oficina Teste"}});
  fireEvent.click(screen.getByLabelText("Sem documento fiscal",{exact:true}));
  fireEvent.click(screen.getByLabelText("Sem documento fiscal",{exact:true}));
  fireEvent.change(screen.getByLabelText("Justificativa sem nota"), {target:{value:"Fornecedor nao emitiu a nota."}});
  for (
    let i = 0;
    i < 2 && screen.queryByRole("button", { name: "Continuar", exact: true });
    i++
  ) {
    fireEvent.click(
      screen.getByRole("button", { name: "Continuar", exact: true }),
    );
    if (screen.queryByRole("alert")) return;
  }
  fireEvent.change(screen.getByLabelText("Nome do titular da conta"),{target:{value:"Titular Teste"}});
  fireEvent.change(screen.getByLabelText("Chave PIX"),{target:{value:"teste@example.com"}});
  fireEvent.click(
    screen.getByRole("button", {
      name: /Registrar manutenção|Salvar alterações/,
    }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("button", { name: "Salvando…" })).toBeNull(),
  );
  if (screen.queryByRole("button", { name: "Ver lançamentos" }))
    fireEvent.click(screen.getByRole("button", { name: "Ver lançamentos" }));
}
async function submit(plate = "ABC1234", amount = "1.250,90") {
  await openForm();
  for (
    let i = 0;
    i < 2 && screen.queryByRole("button", { name: "Voltar", exact: true });
    i++
  )
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar", exact: true }),
    );
  fireEvent.change(screen.getByLabelText("Placa do veículo"), {
    target: { value: plate },
  });
  fireEvent.change(screen.getByLabelText("Valor da despesa"), {
    target: { value: amount },
  });
  await finish();
}
it("carrega e filtra a frota, registra o usuário autenticado e mantém o histórico", async () => {
  await ready();
  expect(screen.getByLabelText("Quem está lançando?").value).toBe("maria");
  expect(screen.getByLabelText("Quem está lançando?").readOnly).toBe(true);
  fireEvent.focus(screen.getByRole("combobox", { name: /Placa/ }));
  expect(within(screen.getByRole("listbox", { name: "Placas da frota" })).getAllByRole("option")).toHaveLength(2);
  fireEvent.change(screen.getByLabelText("Placa do veículo"), {
    target: { value: "abc" },
  });
  expect(within(screen.getByRole("listbox", { name: "Placas da frota" })).getAllByRole("option")).toHaveLength(1);
  await submit();
  expect(JSON.parse(localStorage.getItem(KEY))[0]).toMatchObject({
    plate: "ABC1234",
    amount: 1250.9,
    author: "maria",
    authorId: 42,
    checked: false,
  });
  cleanup();
  await ready();
  fireEvent.change(screen.getByLabelText("Placa do veículo"), {
    target: { value: "DEF4G56" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Fechar lançamento" }));
  expect(screen.getAllByRole("article")).toHaveLength(1);
});
it("bloqueia placas fora da frota, valor inválido e falhas ao salvar", async () => {
  await ready();
  await submit("XYZ1234");
  expect(screen.getByRole("alert").textContent).toContain(
    "cadastrada na frota",
  );
  expect(localStorage.getItem(KEY)).toBeNull();
  await submit("ABC1234", "0");
  expect(screen.getByRole("alert").textContent).toContain("Informe um valor");
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("Nao foi possivel salvar");
  });
  await submit();
  expect(screen.getByRole("alert").textContent).toContain(
    "Nao foi possivel salvar",
  );
});
it("permite conferir registros pendentes", async () => {
  await ready();
  await submit();
  fireEvent.change(screen.getByLabelText('Pagamento da despesa'),{target:{value:'pending'}});
  fireEvent.click(
    await screen.findByRole("button", { name: "Marcar como conferido", exact: true }),
  );
  expect(window.RB_API.checkPlantao).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Salvar e conferir'}));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Marcar como conferido", exact: true })).toBeNull());
  expect(screen.getAllByRole("article")).toHaveLength(1);
  fireEvent.change(screen.getByLabelText('Pagamento da despesa'),{target:{value:''}});
  fireEvent.change(screen.getByLabelText('Lançamento'),{target:{value:'pending'}});
  expect(screen.getAllByRole("article")).toHaveLength(1);
});
it("pede login sem sessão e não consulta a frota", async () => {
  window.RB_AUTH.getToken.mockReturnValue(null);
  render(<MaintenanceDemo />);
  expect(await screen.findByText("Entrar no sistema")).toBeTruthy();
  expect(window.RB_API.listVeiculosPlantao).not.toHaveBeenCalled();
});
it("exibe erro de frota e permite tentar novamente", async () => {
  window.RB_API.listVeiculosPlantao.mockRejectedValueOnce(
    new Error("Sem acesso à frota"),
  );
  render(<MaintenanceDemo />);
  fireEvent.click(
    (await screen.findAllByRole("button", { name: "Registrar despesa" }))[0],
  );
  fireEvent.click(screen.getByRole("button", {name: /Borracharia, mecânica, elétrica/}));
  fireEvent.click(screen.getByRole("button", {name: "Próximo passo"}));
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Continuar", exact: true }).disabled,
  ).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
  await waitFor(() =>
    expect(screen.getByLabelText("Placa do veículo").disabled).toBe(false),
  );
});
it("não usa identidade em cache quando a sessão não pode ser validada", async () => {
  window.RB_AUTH.me.mockRejectedValue(new Error("Sessão indisponível"));
  render(<MaintenanceDemo />);
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Sessão indisponível",
  );
  expect(window.RB_API.listVeiculosPlantao).not.toHaveBeenCalled();
});

it("mostra placa, data e comprovante e salva edição com controle de versão", async () => {
  await ready();
  fireEvent.change(screen.getByLabelText("Data da despesa"), {
    target: { value: "2026-09-30" },
  });
  fireEvent.change(screen.getByLabelText(/Número da nota \/ comprovante/), {
    target: { value: "NF-321" },
  });
  await submit();
  await openExpenseDetails();
  expect(screen.getByRole("article").textContent).toContain("ABC1234");
  expect(screen.getByText("30/09/2026", {selector:"time"})).toBeTruthy();
  expect(screen.getByText("NF-321")).toBeTruthy();
  const record = JSON.parse(localStorage.getItem(KEY))[0];
  window.RB_API.updatePlantao = vi.fn(async (_id, body) => ({
    record: { ...record, ...body, version: 2 },
  }));
  fireEvent.click(screen.getByRole("button", { name: "Editar", exact: true }));
  expect(screen.getByLabelText("Data da despesa").value).toBe("2026-09-30");
  fireEvent.change(screen.getByLabelText("Valor da despesa"), {
    target: { value: "250,00" },
  });
  await finish();
  await screen.findByText(
    "Lançamento atualizado. A alteração ficou registrada no histórico.",
  );
  expect(window.RB_API.updatePlantao).toHaveBeenCalledWith(
    record.id,
    expect.objectContaining({ amount: 250, version: 1, document: "NF-321" }),
    false,
  );
  expect(screen.getAllByRole("article")).toHaveLength(1);
});
it("exclusão exige motivo, permite cancelar e preserva registro em caso de falha", async () => {
  await ready();
  await submit();
  window.RB_API.deletePlantao = vi
    .fn()
    .mockRejectedValueOnce(new Error("Falha ao excluir"))
    .mockResolvedValue({ ok: true });
  await openExpenseDetails();
  fireEvent.click(screen.getByRole("button", { name: "Excluir", exact: true }));
  expect(
    screen.getByRole("button", { name: "Confirmar exclusão" }).disabled,
  ).toBe(true);
  fireEvent.click(
    screen.getByRole("button", { name: "Cancelar", exact: true }),
  );
  expect(window.RB_API.deletePlantao).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Excluir", exact: true }));
  fireEvent.change(screen.getByLabelText("Motivo da exclusão"), {
    target: { value: "Lançamento duplicado" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));
  await screen.findByText("Falha ao excluir");
  expect(screen.getAllByRole("article")).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));
  await waitFor(() => expect(screen.queryByRole("article")).toBeNull());
});
it("conferente consulta status e confere sem editar ou controlar pagamentos", async () => {
  localStorage.setItem(KEY,JSON.stringify([{id:"test",authorId:99,plate:"ABC1234",amount:200,service:"Borracharia",date:new Date().toISOString(),version:1,paid:true,posted:true}]));
  window.RB_AUTH.me.mockResolvedValue({user:{id:43,login:"duda",permissions:{"conferencia-manutencao":true}}});
  render(<MaintenanceDemo/>);
  await screen.findByRole("article");
  await openExpenseDetails();
  expect(screen.getByLabelText("Conferência").value).toBe("unchecked");
  expect(screen.getByRole("article").textContent).toContain("Pago");
  expect(screen.getByRole("article").textContent).toContain("Lançado");
  expect(screen.queryByRole("button",{name:"Editar",exact:true})).toBeNull();
  expect(screen.queryByRole("button",{name:/Registrar despesa|Editar pagamento|Salvar reembolso/})).toBeNull();
  expect(screen.queryByLabelText("Lançado — ABC1234")).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:"Marcar como conferido"}));
  expect(window.RB_API.checkPlantao).not.toHaveBeenCalled();
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Cancelar'}));
  expect(window.RB_API.checkPlantao).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Marcar como conferido'}));
  window.RB_API.searchPlantaoErpDocuments=vi.fn().mockResolvedValue({documents:[{number:'123',company:'1',series:'A',installment:'1',supplierCode:'7',plate:'ABC1234',amount:100}]});
  fireEvent.click(screen.getByRole('button',{name:'Buscar documentos'}));
  fireEvent.click(await screen.findByRole('button',{name:/Documento 123/}));
  fireEvent.click(screen.getByRole('button',{name:'Salvar e conferir'}));
  await waitFor(()=>expect(window.RB_API.checkPlantao).toHaveBeenCalledWith("test",1,{posted:false,erpDocuments:[{number:'123',company:'1',series:'A',installment:'1',supplierCode:'7'}]}));
  await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());
  fireEvent.change(screen.getByLabelText('Conferência'),{target:{value:'checked'}});
  fireEvent.click(screen.getByRole('button',{name:'Desfazer conferência'}));
  fireEvent.click(screen.getByRole('button',{name:'Confirmar reversão'}));
  await waitFor(()=>expect(window.RB_API.checkPlantao).toHaveBeenCalledWith("test",1,{checked:false}));
});
it("filtra por data e comprovante e mantém o formulário se duplicidade for rejeitada", async () => {
  await ready();
  fireEvent.change(screen.getByLabelText("Data da despesa"), {
    target: { value: "2026-09-30" },
  });
  await submit();
  fireEvent.click(screen.getByText("Mais filtros"));
  fireEvent.change(screen.getByLabelText("De"), {
    target: { value: "2026-10-01" },
  });
  expect(screen.queryByRole("article")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Limpar tudo" }));
  expect(screen.getAllByRole("article")).toHaveLength(1);
  window.RB_API.createPlantao.mockRejectedValueOnce(
    new Error("Possível duplicidade"),
  );
  await submit();
  expect(screen.getByRole("alert").textContent).toContain(
    "Possível duplicidade",
  );
  expect(
    within(screen.getByRole("dialog")).getByLabelText("Valor da despesa").value,
  ).not.toBe("");
  expect(screen.getAllByRole("article")).toHaveLength(1);
});

it("controles autorizados ficam na própria despesa", async () => {
  await ready();
  expect(screen.getByAltText("Rodobach Transportes Rodoviários")).toBeTruthy();
  await details();
  expect(screen.queryByLabelText("Pago")).toBeNull();
  expect(screen.queryByLabelText("Lançado")).toBeNull();
  await finish();
  const record = JSON.parse(localStorage.getItem(KEY))[0];
  expect(record).not.toHaveProperty("paid");
  expect(record).not.toHaveProperty("posted");
  expect(screen.queryByLabelText("Pago — ABC1234")).toBeNull();
  fireEvent.click(screen.getByText("Mais filtros"));
  expect(screen.getByLabelText("Pagamento da despesa")).toBeTruthy();
  await screen.findByRole('button', {name:'Vincular documento ERP'});
  window.RB_API.updatePlantaoControl = vi.fn(async (_id, body) => ({ record: { ...record, ...body, erpDocument: body.erpDocuments?.map(item=>item.number).join(", ") || record.erpDocument, paid: false, version: 2 } }));
  fireEvent.click(screen.getByRole('button', {name:'Vincular documento ERP'}));
  const dialog = screen.getByRole('dialog');
  window.RB_API.searchPlantaoErpDocuments=vi.fn().mockResolvedValue({documents:[{number:'123',company:'1',series:'A',installment:'1',supplierCode:'7',plate:'ABC1234',amount:100}]});
  fireEvent.click(screen.getByRole('button',{name:'Buscar documentos'}));
  fireEvent.click(await screen.findByRole('button',{name:/Documento 123/}));
  expect(within(dialog).getByLabelText('Lançamento concluído no ERP').checked).toBe(false);
  expect(window.RB_API.updatePlantaoControl).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole('button', {name:'Salvar lançamento'}));
  await waitFor(() => expect(window.RB_API.updatePlantaoControl).toHaveBeenCalledWith(record.id, { version: 1, posted: false, erpDocuments: [{number:'123',company:'1',series:'A',installment:'1',supplierCode:'7'}] }, false));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByRole('button', {name:'Editar vínculo ERP'})).toBeTruthy();
  await openExpenseDetails();
  expect(screen.getAllByText('Documento financeiro: 123').length).toBeGreaterThan(0);
  fireEvent.change(screen.getByLabelText("Pagamento da despesa"), { target: { value: "true" } });
  expect(screen.queryByRole("article")).toBeNull();
  fireEvent.change(screen.getByLabelText("Pagamento da despesa"), {target:{value:""}});
  await screen.findByRole("article");
  expect(screen.getByLabelText("Pagamento da despesa")).toBeTruthy();
});

it("registra reembolso recebido no detalhe da aba pagamentos", async () => {
  await ready();
  await submit();
  await openExpenseDetails();
  expect(screen.getByRole('button', {name:'Salvar reembolso'})).toBeTruthy();
  const status = await screen.findByRole('radio', {name:'Reembolso recebido'});
  const record = JSON.parse(localStorage.getItem(KEY))[0];
  window.RB_API.updatePlantaoControl = vi.fn(async (_id, body) => ({record:{...record,...body,version:2}}));
  fireEvent.click(status);
  fireEvent.change(screen.getByLabelText('Cliente do reembolso'), {target:{value:'Cliente teste'}});
  fireEvent.change(screen.getByLabelText('CT-e / orçamento / documento de cobrança'), {target:{value:'CT-e 123'}});
  fireEvent.change(screen.getByLabelText('Data do recebimento'), {target:{value:'2026-09-30'}});
  fireEvent.click(screen.getByRole('button', {name:'Salvar reembolso'}));
  await waitFor(() => expect(window.RB_API.updatePlantaoControl).toHaveBeenCalledWith(record.id, {
    version:1,reimbursement:{status:'recebido',customer:'Cliente teste',document:'CT-e 123',erpDocument:null,receivedDate:'2026-09-30',note:''},
  }, false));
  await within(screen.getByRole('article')).findByText('Reembolsado');
  expect(screen.getByRole('radio', {name:'Reembolso recebido'}).checked).toBe(true);
});

it("permite tentar novamente quando o cadastro de formas de pagamento falha", async () => {
  await ready();
  await submit();
  window.RB_API.listPlantaoPaymentMethods.mockRejectedValueOnce(new Error("indisponível"));
  await openExpenseDetails();
  fireEvent.click(await screen.findByRole("button", {name:"Registrar pagamento — ABC1234"}));
  await screen.findByText("Não foi possível carregar as formas de pagamento.");
  expect(screen.getByRole("button", {name:"Salvar pagamento"}).disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", {name:"Tentar carregar novamente"}));
  await waitFor(()=>expect(screen.getByRole('button',{name:/Forma de pagamento Selecione/}).disabled).toBe(false));
  fireEvent.click(screen.getByRole('button',{name:/Forma de pagamento Selecione/}));
  await screen.findByRole("option", {name:"DEPÓSITO - INTER"});
  expect(screen.getByRole("button", {name:"Salvar pagamento"}).disabled).toBe(true);
});

it("registra a data no modal, mantém o formulário em falha e permite corrigir o pagamento", async () => {
  await ready();
  await submit();
  await openExpenseDetails();
  fireEvent.click(await screen.findByRole("button", { name: "Registrar pagamento — ABC1234" }));
  fireEvent.change(screen.getByLabelText("Data do pagamento"), { target: { value: "2026-09-30" } });
  await waitFor(()=>expect(screen.getByRole('button',{name:/Forma de pagamento Selecione/}).disabled).toBe(false));
  fireEvent.click(screen.getByRole('button',{name:/Forma de pagamento Selecione/}));
  await screen.findByRole("option", {name:"DEPÓSITO - INTER"});
  fireEvent.change(screen.getByRole('combobox',{name:'Buscar forma de pagamento'}),{target:{value:'deposito'}});
  fireEvent.keyDown(screen.getByRole('combobox',{name:'Buscar forma de pagamento'}),{key:'Enter'});
  let record = JSON.parse(localStorage.getItem(KEY))[0];
  window.RB_API.updatePlantaoControl = vi.fn().mockRejectedValueOnce(new Error("Falha ao salvar pagamento")).mockImplementation(async (_id, body) => {
    record = { ...record, ...body, paid: Boolean(body.paymentDate), version: record.version + 1 };
    return { record };
  });
  fireEvent.click(screen.getByRole("button", { name: "Salvar pagamento" }));
  expect(await screen.findByText("Falha ao salvar pagamento")).toBeTruthy();
  expect(screen.getByLabelText("Data do pagamento").value).toBe("2026-09-30");
  fireEvent.click(screen.getByRole("button", { name: "Salvar pagamento" }));
  await screen.findByText("Pago em 30/09/2026");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(window.RB_API.updatePlantaoControl).toHaveBeenLastCalledWith(record.id, { version: 1, paymentDate: "2026-09-30", paymentMethod:{code:"1",company:"1"} }, false);
  fireEvent.click(screen.getByRole("button", { name: "Editar pagamento — ABC1234" }));
  expect(screen.getByLabelText("Data do pagamento").value).toBe("2026-09-30");
  fireEvent.click(screen.getByRole("button", { name: "Remover registro de pagamento" }));
  await screen.findByRole("button", { name: "Registrar pagamento — ABC1234" });
  expect(window.RB_API.updatePlantaoControl).toHaveBeenLastCalledWith(record.id, { version: 2, paymentDate: null }, false);
});

it("motorista registra abastecimento com km antes dos valores em sete etapas e a conferência recebe os detalhes", async () => {
  window.RB_API.listPlantaoUnloadingTrips=vi.fn(async()=>({trips:[{company:'1',number:'880'}]}));
  render(<MaintenanceDemo />);
  fireEvent.click(await screen.findByRole("button", {name:"Registrar despesa"}));
  fireEvent.click(screen.getByRole("button", {name:/Abastecimento/}));
  fireEvent.change(screen.getByLabelText("Horário da nota"), {target:{value:"00:00:00"}});
  fireEvent.click(screen.getByRole("button", {name:"Próximo passo"}));
  await waitFor(() => expect(screen.getByLabelText("Placa do veículo").disabled).toBe(false));
  fireEvent.change(screen.getByLabelText("Placa do veículo"), {target:{value:"ABC1234"}});
  fireEvent.click(screen.getByRole("button",{name:/Selecionar viagem/}));fireEvent.click(await screen.findByRole('button',{name:/Viagem 880/}));
  fireEvent.click(screen.getByRole("button", {name:"Próximo passo"}));
  expect(screen.queryByLabelText("Valor total da despesa (R$)")).toBeNull();
  await waitFor(()=>expect(screen.getByLabelText("Hodômetro (km)").value).toBe("125430,7"));
  expect(screen.getByLabelText("Hodômetro (km)").readOnly).toBe(true);
  fireEvent.click(screen.getByRole("button", {name:"Próximo passo"}));
  expect(screen.queryByLabelText("Hodômetro (km)")).toBeNull();
  expect(screen.queryByLabelText("Posto — opcional")).toBeNull();
  expect(screen.getByLabelText("Litros abastecidos").getAttribute("inputmode")).toBe("decimal");
  fireEvent.change(screen.getByLabelText("Valor total da despesa (R$)"), {target:{value:"1200,00"}});
  fireEvent.click(screen.getByRole("button", {name:"Próximo passo"}));
  expect(screen.getByRole("alert").textContent).toContain("litros");
  fireEvent.change(screen.getByLabelText("Litros abastecidos"), {target:{value:"200.500"}});
  fireEvent.click(screen.getByLabelText("Adicionar ARLA neste abastecimento"));
  fireEvent.click(screen.getByRole("button", {name:"Próximo passo"}));
  expect(screen.getByRole("alert").textContent).toContain("ARLA");
  fireEvent.change(screen.getByLabelText("Litros de ARLA"), {target:{value:"20.5"}});
  fireEvent.change(screen.getByLabelText("Valor do ARLA (R$)"), {target:{value:"80.50"}});

  fireEvent.click(screen.getByRole("button", {name:"Próximo passo"}));
  fireEvent.change(screen.getByLabelText("Posto / fornecedor — obrigatório"), {target:{value:"Posto Teste"}});
  fireEvent.click(screen.getByRole("button", {name:"Próximo passo"}));
  expect(screen.getByLabelText("Foto da nota ou comprovante — opcional")).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Sem documento fiscal",{exact:true}));
  fireEvent.change(screen.getByLabelText("Justificativa sem nota"),{target:{value:"Fornecedor nao emitiu a nota."}});
  fireEvent.click(screen.getByRole("button", {name:"Próximo passo"}));
  window.RB_API.createPlantao.mockRejectedValueOnce(new Error("Sem conexão"));
  fireEvent.click(screen.getByRole("button", {name:"Enviar para conferência"}));
  await screen.findByText("Sem conexão");
  fireEvent.click(screen.getByRole("button", {name:"Enviar para conferência"}));
  await screen.findByText("Despesa enviada!");
  const record=JSON.parse(localStorage.getItem(KEY))[0];
  expect(record).toMatchObject({source:"motorista",service:"Abastecimento",liters:200.5,odometer:125430.7,amount:1200,supplier:"Posto Teste",arlaLiters:20.5,arlaAmount:80.5});
  expect(record).not.toHaveProperty("paid");
  fireEvent.click(screen.getByRole("button", {name:"Ver minhas despesas"}));
  await openExpenseDetails();
  expect(screen.getByRole("article").textContent).toContain("200,5 L");
  expect(screen.getByRole("article").textContent).toContain("20,5 L");
  expect((await screen.findByRole("article")).textContent).toContain("Colaborador");
  fireEvent.click(screen.getByRole("button", {name:"Editar",exact:true}));
  fireEvent.click(screen.getByRole("button", {name:"Próximo passo"}));
  fireEvent.click(screen.getByRole("button", {name:"Próximo passo"}));
  await waitFor(()=>expect(screen.getByLabelText("Hodômetro (km)").value).toBe("125430,7"));
  fireEvent.click(screen.getByRole("button", {name:"Próximo passo"}));
  expect(screen.getByLabelText("Litros abastecidos").value).toBe("200,5");
  expect(screen.getByLabelText("Litros de ARLA").value).toBe("20,5");
});

it('abre o reembolso diretamente na lista e permite filtrar despesas com reembolso',async()=>{
 localStorage.setItem(KEY,JSON.stringify([{id:'reimbursement-action',plate:'ABC1234',amount:100,service:'Descarga',date:new Date().toISOString(),version:1,paid:true,reimbursement:{status:'a_cobrar',customer:'Cliente',document:'',receivedDate:null,note:''}}]));
 window.RB_AUTH.me.mockResolvedValue({user:{id:42,login:'staff',permissions:{'reembolso-despesas':true}}});
 render(<MaintenanceDemo/>);
 const button=await screen.findByRole('button',{name:'Lançar reembolso'});
 fireEvent.change(screen.getByLabelText('Reembolso'),{target:{value:'aguardando'}});
 expect(screen.getAllByRole('article')).toHaveLength(1);
 fireEvent.click(button);
 const dialog=screen.getByRole('dialog');
 expect(within(dialog).getByRole('heading',{name:'Lançar reembolso'})).toBeTruthy();
 expect(within(dialog).getByLabelText('Cliente do reembolso').value).toBe('Cliente');
 fireEvent.click(within(dialog).getByRole('button',{name:'Fechar'}));
 expect(screen.queryByRole('dialog')).toBeNull();
});

it('manutencao sem veiculo salva vazia, permite editar e filtra sem contar como placa',async()=>{
 await ready();
 await details();
 fireEvent.click(screen.getByRole('button',{name:'Outros',exact:true}));
 fireEvent.click(screen.getByRole('button',{name:'Voltar',exact:true}));
 fireEvent.click(screen.getByRole('checkbox',{name:/Despesa sem ve\u00edculo vinculado/}));
 expect(screen.queryByLabelText('Placa do ve\u00edculo')).toBeNull();
 fireEvent.change(screen.getByLabelText('Valor da despesa'),{target:{value:'200,00'}});
 fireEvent.click(screen.getByRole('button',{name:'Continuar',exact:true}));
 expect(screen.queryByRole('button',{name:/Selecionar viagem/})).toBeNull();
 expect(screen.queryByText(/Pneus vinculados/)).toBeNull();
 fireEvent.change(screen.getByLabelText('Descrição da despesa'),{target:{value:'Material de escritório'}});
 await finish();
 expect(window.RB_API.createPlantao).toHaveBeenCalledWith(expect.objectContaining({plate:'',withoutVehicle:true,trip:null,tire:null,tireFireNumber:''}));
 fireEvent.change(screen.getByLabelText('Ve\u00edculo'),{target:{value:'without'}});
 expect(screen.getAllByRole('article')).toHaveLength(1);
 expect(screen.getByText(/0 ve\u00edculos/)).toBeTruthy();
 fireEvent.change(screen.getByLabelText('Ve\u00edculo'),{target:{value:'with'}});
 expect(screen.queryByRole('article')).toBeNull();
 fireEvent.change(screen.getByLabelText('Ve\u00edculo'),{target:{value:'without'}});
  await openExpenseDetails();
 fireEvent.click(screen.getByRole('button',{name:'Editar',exact:true}));
 expect(screen.getByRole('checkbox',{name:/Despesa sem ve\u00edculo vinculado/}).checked).toBe(true);
 fireEvent.click(screen.getByRole('checkbox',{name:/Despesa sem ve\u00edculo vinculado/}));
 expect(screen.getByLabelText('Placa do ve\u00edculo').value).toBe('');
 fireEvent.click(screen.getByRole('button',{name:'Continuar',exact:true}));
 expect(screen.getByRole('alert').textContent).toContain('placa cadastrada');
});

it('encerra carregamento em falha de consulta e recupera os indicadores ao tentar novamente',async()=>{
 window.RB_API.listPlantao.mockRejectedValueOnce(new Error('Falha ao consultar despesas')).mockResolvedValueOnce({records:[]});
 render(<MaintenanceDemo/>);
 await screen.findByText('Falha ao consultar despesas');
 expect(screen.queryByText('Carregando lançamentos…')).toBeNull();
 expect(screen.queryAllByText('Carregando…')).toHaveLength(0);
 const cards=within(screen.getByRole('region',{name:'Filtros das despesas'}));
 expect(cards.getAllByText('Consulta indisponível')).toHaveLength(7);
 expect(cards.getByRole('button',{name:'Todas',exact:true}).disabled).toBe(true);
 expect(cards.queryByRole('status')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Tentar novamente'}));
 await waitFor(()=>expect(cards.getByRole('button',{name:'Todas',exact:true}).disabled).toBe(false));
 expect(screen.queryByText('Falha ao consultar despesas')).toBeNull();
 expect(cards.queryAllByText('Consulta indisponível')).toHaveLength(0);
 expect(cards.getByRole('status').textContent).toContain('0 despesas');
});

it('atualiza situação automática no modal e na lista sem gravar reembolso',async()=>{
 const row={id:'auto-refresh',version:1,plate:'ABC1234',amount:100,service:'Descarga',supplier:'Fornecedor',date:'2026-12-01T12:00:00Z',expenseDate:'2026-12-01',paid:true,reimbursementSync:{status:'verified',checkedAt:'2026-12-25T12:00:00Z'},reimbursement:{status:'cobrado',customer:'Cliente',document:'CT-e 5039',erpDocument:{company:'2',series:'1',code:'5039'},note:'',receivedDate:null}};
 window.RB_API.listPlantao.mockResolvedValueOnce({records:[row]}).mockResolvedValueOnce({records:[{...row,reimbursement:{...row.reimbursement,status:'recebido',receivedDate:'2026-12-24'}}]});
 window.RB_API.updatePlantaoControl=vi.fn();
 render(<MaintenanceDemo/>);
 fireEvent.click((await screen.findByText('ABC1234',{}, {timeout:10000})).closest('summary'));
 fireEvent.click(await screen.findByRole('button',{name:'Editar reembolso'}));
 const dialog=within(screen.getByRole('dialog'));
 expect(dialog.getByText('Aguardando reembolso')).toBeTruthy();
 fireEvent.click(dialog.getByRole('button',{name:'Atualizar situação'}));
 await dialog.findByText('Reembolso recebido');
 expect(window.RB_API.listPlantao).toHaveBeenCalledTimes(2);
 expect(window.RB_API.updatePlantaoControl).not.toHaveBeenCalled();
 expect(dialog.getByText('Nenhuma alteração pendente')).toBeTruthy();
});

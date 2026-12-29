import {forgetRoutes} from './portal-sync.js';
import { trackLoadingActivity } from "./loading-activity.js";
import { fetchWithTimeout } from "./http.js";
const LOCAL_API_BASE = import.meta.env.DEV ? "/api" : "http://localhost:3333/api";
const PRODUCTION_API_BASE =
  "https://rodobach-rodobach-back-consultoria.eupgpd.easypanel.host/api";

const API_BASE =
  window.RB_API_BASE ||
  import.meta.env.VITE_API_BASE_URL ||
  (["localhost", "127.0.0.1"].includes(window.location.hostname)
    ? LOCAL_API_BASE
    : PRODUCTION_API_BASE);
window.RB_API_BASE_URL = API_BASE;

const TOKEN_KEY = "rodobach_token";
const USER_KEY = "rodobach_user";

function buildQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, value);
    }
  });
  const text = search.toString();
  return text ? `?${text}` : "";
}

const apiRequest = (path, options = {}) => trackLoadingActivity(() => requestData(path, options));

async function requestData(path, options = {}) {
  const token = localStorage.getItem(TOKEN_KEY);

  let response;
  try {
    response = await fetchWithTimeout(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error("Não foi possível conectar ao servidor. Verifique sua conexão e tente atualizar. Se persistir, o serviço pode estar indisponível.", { cause: error });
    }
    throw error;
  }

  if ([502, 503, 504].includes(response.status)) {
    throw Object.assign(new Error("O servidor está temporariamente indisponível. Tente atualizar em alguns instantes."), { status: response.status });
  }

  if (response.status === 401) {
    forgetRoutes(window.RB_AUTH?.getUser());
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    window.dispatchEvent(new Event("rodobach:unauthorized"));
    throw new Error("Sessão expirada. Faça login novamente.");
  }

  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const detail = data?.detail ? ` — ${data.detail}` : "";
    const message = data?.error || `Erro HTTP ${response.status}`;
    if (response.status === 404 && /rota n[aã]o encontrada/i.test(message)) {
      throw new Error(
        "Nao foi possivel carregar este modulo. Verifique se o backend esta atualizado e acessivel.",
      );
    }
    throw Object.assign(new Error(message + detail), { status: response.status });
  }

  return data;
}

// ── Autenticação ──────────────────────────────────────────────────────────────
window.RB_AUTH = {
  getToken: () => localStorage.getItem(TOKEN_KEY),

  getUser: () => {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || "null");
    } catch {
      return null;
    }
  },

  login: (login, senha) => trackLoadingActivity(async () => {
    const response = await fetchWithTimeout(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ login, senha }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(result?.error || `Erro ${response.status}`);
    }
    localStorage.setItem(TOKEN_KEY, result.token);
    localStorage.setItem(USER_KEY, JSON.stringify(result.user));
    return result;
  }),

  logout: () => {
    forgetRoutes(window.RB_AUTH?.getUser());
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },

  changePassword: async (currentPassword,newPassword) => {
    const result=await apiRequest("/auth/change-password",{method:"POST",body:JSON.stringify({currentPassword,newPassword})});
    localStorage.setItem(TOKEN_KEY,result.token);
    localStorage.setItem(USER_KEY,JSON.stringify(result.user));
    return result;
  },
  me: () => apiRequest("/auth/me"),
};

// ── API ───────────────────────────────────────────────────────────────────────
window.RB_API = {
  importDrivers: payload => apiRequest("/usuarios/importar-motoristas",{method:"POST",body:JSON.stringify(payload)}),
  listDriverAdvances: () => apiRequest('/viagens/adiantamentos-motoristas'),
  listColaboradores: (filters={}) => apiRequest(`/frota/colaboradores${buildQuery(filters)}`),
  getColaborador: codigo => apiRequest(`/frota/colaboradores/${encodeURIComponent(codigo)}`),
  saveColaboradorRegistro: (codigo,body) => apiRequest(`/frota/colaboradores/${encodeURIComponent(codigo)}/registros/${encodeURIComponent(body.id)}`,{method:'PUT',body:JSON.stringify(body)}),
  getColaboradorAnexo: (codigo,id,index) => apiRequest(`/frota/colaboradores/${encodeURIComponent(codigo)}/registros/${encodeURIComponent(id)}/anexos/${index}`),
  consultarNcmRateio: (filters = {}) =>
    apiRequest(`/cte/ncm-rateio${buildQuery(filters)}`),
  consultarNfeIbrap: (nota, serie) =>
    apiRequest(`/cte/esaf${buildQuery({ nota, serie })}`),
  listCanhotos: (filters = {}) => apiRequest(`/canhotos${buildQuery(filters)}`),
  baixarCanhotos: (payload) =>
    apiRequest("/canhotos/baixa", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  estornarCanhoto: (payload) =>
    apiRequest("/canhotos/baixa", {
      method: "DELETE",
      body: JSON.stringify(payload),
    }),
  estornarCanhotosLote: (documentos) =>
    apiRequest("/canhotos/baixa/lote", {
      method: "DELETE",
      body: JSON.stringify({ documentos }),
    }),
  listMotoristasFolgas: (filters = {}) =>
    apiRequest(`/motoristas/folgas${buildQuery(filters)}`),
  getJornadaMacros: (filters = {}) =>
    apiRequest(`/motoristas/jornada-macros${buildQuery(filters)}`),
  registrarSaidaMotorista: (payload) =>
    apiRequest("/motoristas/folgas/saidas", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  registrarRetornoMotorista: (id, payload) =>
    apiRequest(
      `/motoristas/folgas/jornadas/${encodeURIComponent(id)}/retorno`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      },
    ),
  registrarMovimentoFolga: (payload) =>
    apiRequest("/motoristas/folgas/movimentos", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  // ── Tabela ANTT ──────────────────────────────────────────────────────────
  listAntt: () => apiRequest("/frete/antt"),
  getAnttStatus: () => apiRequest("/frete/antt/status"),

  // ── Diárias ──────────────────────────────────────────────────────────────
  // ── Frete ─────────────────────────────────────────────────────────────────
  calcularFrete: (payload) =>
    apiRequest("/frete/calcular", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  searchCidades: (search = "") =>
    apiRequest(`/localidades/cidades${buildQuery({ search })}`),

  // ── Viagens ───────────────────────────────────────────────────────────────
  listViagens: (filters = {}) => apiRequest(`/viagens${buildQuery(filters)}`),

  listOpcoes: (q = "") => apiRequest(`/viagens/opcoes${buildQuery({ q })}`),
  searchViagemPlacas: (q = "") =>
    apiRequest(`/viagens/opcoes/placas${buildQuery({ q })}`),
  searchViagemMotoristas: (q = "") =>
    apiRequest(`/viagens/opcoes/motoristas${buildQuery({ q })}`),
  searchViagemClientes: (q = "") =>
    apiRequest(`/viagens/opcoes/clientes${buildQuery({ q })}`),
  listCargaResponsaveis: () => apiRequest("/cargas-viagens-v2/responsaveis"),
  listItineraryExtras: () => apiRequest('/cargas-viagens-v2/volumes-extras'),
  saveItineraryExtra: description => apiRequest('/cargas-viagens-v2/volumes-extras', {method:'POST',body:JSON.stringify({description})}),
  searchViagemVendedores: (q = "") =>
    apiRequest(`/viagens/opcoes/vendedores${buildQuery({ q })}`),
  searchViagemDocumentos: (q = "") =>
    apiRequest(`/viagens/documentos-financeiros${buildQuery(typeof q === "object" ? q : { q })}`),

  createViagem: (payload) =>
    apiRequest("/viagens", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateViagem: (id, payload) =>
    apiRequest(`/viagens/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  deleteViagem: (id) =>
    apiRequest(`/viagens/${id}`, {
      method: "DELETE",
    }),
  updateViagemAprovacao: (id, payload) =>
    apiRequest(`/viagens/${id}/aprovacao`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getViagemAuditoria: (id) => apiRequest(`/viagens/${id}/auditoria`),
  listConsultaViagens: (filters = {}) => apiRequest(`/financeiro/consulta-viagens${buildQuery(filters)}`),
  listControleViagens: (filters = {}) => apiRequest(`/financeiro/controle-viagens${buildQuery(filters)}`),
  getControleViagem: id => apiRequest(`/financeiro/controle-viagens/${encodeURIComponent(id)}`),
  saveControleViagem: data => apiRequest(`/financeiro/controle-viagens${data.id ? `/${encodeURIComponent(data.id)}` : ''}`, {method:data.id?'PUT':'POST',body:JSON.stringify(data)}),
  importControleViagem: data => apiRequest('/financeiro/controle-viagens/importar',{method:'POST',body:JSON.stringify(data)}),
  calculateControleDiarias: data => apiRequest('/financeiro/controle-viagens/diarias/calcular',{method:'POST',body:JSON.stringify(data)}),
  getControleParametrosDiarias: () => apiRequest('/financeiro/controle-viagens/diarias/parametros'),
  saveControleParametrosDiarias: data => apiRequest('/financeiro/controle-viagens/diarias/parametros',{method:'PUT',body:JSON.stringify(data)}),
  searchControleDocumentos: params => apiRequest(`/financeiro/controle-viagens/documentos${buildQuery(params)}`),
  getConsultaViagem: (empresa,numero) => apiRequest(`/financeiro/consulta-viagens/${encodeURIComponent(empresa)}/${encodeURIComponent(numero)}`),
  getConsultaViagemIndicadores: (empresa,numero,params = {}) => apiRequest(`/financeiro/consulta-viagens/${encodeURIComponent(empresa)}/${encodeURIComponent(numero)}/indicadores${buildQuery(params)}`),

  getPrevisoesV2: () => apiRequest("/cargas-viagens-v2/alertas"),
  reportNaoCarregadasV2: () => apiRequest("/cargas-viagens-v2/nao-carregadas"),
  markNaoCarregadaV2: (id,payload) => apiRequest(`/cargas-viagens-v2/cargas/${id}/nao-carregada`,{method:"POST",body:JSON.stringify(payload)}),
  getCargasViagensV2Resumo: () => apiRequest("/cargas-viagens-v2/resumo"),
  getPendenciasCte: () => requestData("/cargas-viagens-v2/pendencias-cte"),
  contasPortal: () => apiRequest('/cargas-viagens-v2/contas-portal'),
  painelMotoristas: () => requestData('/cargas-viagens-v2/painel-motoristas'),
  registrarParada: (id,event) => requestData(`/minha-viagem/${id}/eventos`,{method:'POST',body:JSON.stringify(event)}),
  fotosPortal: () => apiRequest('/canhotos/portal'),
  fotoPortal: id => apiRequest('/canhotos/portal/'+id),
  revisarFoto: (id,revisao,motivo) => apiRequest('/canhotos/portal/'+id,{method:'PUT',body:JSON.stringify({revisao,motivo})}),
  devolverDespesa: (id,version,reason) => apiRequest('/manutencao-plantao/conferencia/'+id+'/devolver',{method:'PATCH',body:JSON.stringify({version,reason})}),
  minhasViagens: () => apiRequest('/minha-viagem'),
  minhaViagem: id => apiRequest(`/minha-viagem/${id}`),
  usuariosMinhaViagem: () => apiRequest('/minha-viagem/usuarios'),
  vincularMinhaViagem: (id, usuarioId) => apiRequest(`/minha-viagem/${id}/vinculo`, {method:'PUT',body:JSON.stringify({usuarioId})}),
  getCargasViagensV2Filtros: () => apiRequest("/cargas-viagens-v2/filtros"),
  listCargasV2: (filters = {}) =>
    apiRequest(`/cargas-viagens-v2/cargas${buildQuery(filters)}`),
  getCargaV2: (id) => apiRequest(`/cargas-viagens-v2/cargas/${id}`),
  operationHistory: (entity,id,before) => apiRequest(`${entity==='despesa'?'/manutencao-plantao/auditoria':`/cargas-viagens-v2/${entity==='viagem'?'viagens':'cargas'}/${id?`${id}/`:''}historico`}${before?`?before=${encodeURIComponent(before)}`:''}`),
  getCargaHistoricoValores: (id,before) => apiRequest(`/cargas-viagens-v2/cargas/${id}/historico-valores${before?`?before=${encodeURIComponent(before)}`:''}`),
  createCargaV2: (payload) =>
    apiRequest("/cargas-viagens-v2/cargas", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateCargaV2: (id, payload) =>
    apiRequest(`/cargas-viagens-v2/cargas/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  deleteCargaV2: (id) =>
    apiRequest(`/cargas-viagens-v2/cargas/${id}`, { method: "DELETE" }),
  updateCargaAprovacaoV2: (id, payload) =>
    apiRequest(`/cargas-viagens-v2/cargas/${id}/aprovacao`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listViagensV2: (filters = {}) =>
    apiRequest(`/cargas-viagens-v2/viagens${buildQuery(filters)}`),
  getViagemV2: (id) => apiRequest(`/cargas-viagens-v2/viagens/${id}`),
  saveViagemItinerario: (id, itinerario) => apiRequest(`/cargas-viagens-v2/viagens/${id}/itinerario`, {method:'PUT',body:JSON.stringify({itinerario})}),
  searchViagemDocumentosErp: (id, filters) => apiRequest(`/cargas-viagens-v2/viagens/${id}/documentos-erp${buildQuery(filters)}`),
  saveViagemDocumentoErp: (id, documento) => apiRequest(`/cargas-viagens-v2/viagens/${id}/documento-erp`, { method: "PUT", body: JSON.stringify({documento}) }),
  reservarNumeroViagemV2: () => apiRequest("/cargas-viagens-v2/viagens/numero", { method: "POST" }),
  createViagemV2: (payload) =>
    apiRequest("/cargas-viagens-v2/viagens", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateViagemV2: (id, payload) =>
    apiRequest(`/cargas-viagens-v2/viagens/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  deleteViagemV2: (id) =>
    apiRequest(`/cargas-viagens-v2/viagens/${id}`, { method: "DELETE" }),
  saveCargaDocumentosV2: (id, documentos, bonificacao) =>
    apiRequest(`/cargas-viagens-v2/cargas/${id}/documentos`, {
      method: "PUT",
      body: JSON.stringify({ documentos, bonificacao }),
    }),

  // ── Financeiro ────────────────────────────────────────────────────────────
  calcularPrecoCargaV2: (payload) =>
    apiRequest("/cargas-viagens-v2/gestao/preco", { method: "POST", body: JSON.stringify(payload) }),
  consultarCotacaoFretesV2: (payload) =>
    apiRequest("/cargas-viagens-v2/gestao/cotacao", { method: "POST", body: JSON.stringify(payload) }),

  getAnaliseFrota: (filters = {}) =>
    apiRequest(`/frota/analise${buildQuery(filters || {})}`),
  getAnaliseAbastecimentos: (filters = {}) =>
    apiRequest(`/frota/abastecimentos${buildQuery(filters || {})}`),
  listAbastecimentoAcordos: (filters = {}) =>
    apiRequest(`/abastecimentos/acordos${buildQuery(filters || {})}`),
  saveAbastecimentoAcordo: (payload) =>
    apiRequest(
      payload?.id
        ? `/abastecimentos/acordos/${encodeURIComponent(payload.id)}`
        : "/abastecimentos/acordos",
      {
        method: payload?.id ? "PUT" : "POST",
        body: JSON.stringify(payload),
      },
    ),
  deleteAbastecimentoAcordo: (id) =>
    apiRequest(`/abastecimentos/acordos/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  listPostosAbastecimento: (q = "") =>
    apiRequest(`/abastecimentos/acordos/postos${buildQuery({ q })}`),
  listGruposClientes: () =>
    apiRequest("/abastecimentos/acordos/grupos-clientes"),
  getDivergenciasAbastecimento: (filters = {}) =>
    apiRequest(
      `/abastecimentos/acordos/divergencias${buildQuery(filters || {})}`,
    ),
  getStatusCargaFrota: (filters = {}) =>
    apiRequest(`/frota/status-carga${buildQuery(filters || {})}`),
  getFleetRevenue: (month,options={}) => apiRequest(`/financeiro/painel-faturamento${buildQuery({month,...options})}`),
  listNotes: (q,plate) => apiRequest(`/notas${buildQuery({q,...(plate!==undefined?{plate}: {})})}`),
  getNote: id => apiRequest(`/notas/${encodeURIComponent(id)}`),
  saveNote: note => apiRequest(`/notas/${encodeURIComponent(note.id)}`,{method:'PUT',body:JSON.stringify(note)}),
  deleteNote: (id,version) => apiRequest(`/notas/${encodeURIComponent(id)}`,{method:'DELETE',body:JSON.stringify({version})}),
  noteFleet: () => apiRequest('/notas/frota'),
  noteTasks: () => apiRequest('/notas/tarefas'),
  createNoteTask: body => apiRequest('/notas/tarefas',{method:'POST',body:JSON.stringify(body)}),
  updateNoteTask: (task,changes) => apiRequest(`/notas/tarefas/${encodeURIComponent(task.id)}/${encodeURIComponent(task.plate)}`,{method:'PATCH',body:JSON.stringify({...changes,version:task.version})}),
  deleteNoteTask: task => apiRequest(`/notas/tarefas/${encodeURIComponent(task.id)}/${encodeURIComponent(task.plate)}`,{method:'DELETE',body:JSON.stringify({version:task.version})}),
  notePlates: () => apiRequest('/notas/placas'),
  getPainelTv: () => apiRequest('/frota/painel-tv'),
  getPainelCargaHistorico: placa => apiRequest(`/frota/painel-tv/confirmacoes${buildQuery({placa})}`),
  savePainelCarga: body => apiRequest('/frota/painel-tv/confirmacoes', {method:'POST',body:JSON.stringify(body)}),
  cancelPainelCarga: id => apiRequest(`/frota/painel-tv/confirmacoes/${encodeURIComponent(id)}`, {method:'DELETE'}),
  getOciosidadeFrota: (filters = {}) =>
    apiRequest(`/frota/ociosidade${buildQuery(filters || {})}`),
  getParadasOciosidade: (filters) => apiRequest(`/frota/ociosidade/paradas${buildQuery(filters)}`),
  saveConferenciaOciosidade: (body) => apiRequest("/frota/ociosidade/confirmacoes", { method: "POST", body: JSON.stringify(body) }),
  removeConferenciaOciosidade: (id) => apiRequest(`/frota/ociosidade/confirmacoes/${encodeURIComponent(id)}`, { method: "DELETE" }),
  listMultasFrota: (filters = {}) =>
    apiRequest(`/frota/multas${buildQuery(filters || {})}`),
  saveControleMultaFrota: (empresa, codigo, payload) =>
    apiRequest(
      `/frota/multas/${encodeURIComponent(empresa)}/${encodeURIComponent(codigo)}/controle`,
      { method: "PUT", body: JSON.stringify(payload) },
    ),
  getAuditoriaMultaFrota: (empresa, codigo) =>
    apiRequest(
      `/frota/multas/${encodeURIComponent(empresa)}/${encodeURIComponent(codigo)}/auditoria`,
    ),
  getCustoRastreabilidade: (id) => apiRequest(`/financeiro/custos-veiculos/rastreabilidade${buildQuery({id})}`),
  getCostOperations: (filters = {}) => requestData(`/financeiro/custos-veiculos/evolucao${buildQuery({...filters, operationsOnly:true})}`),
  getEvolucaoCustosDistance: (filters = {}) => requestData(`/financeiro/custos-veiculos/evolucao${buildQuery({...filters, distanceOnly:true})}`),
  getEvolucaoCustos: (filters = {}) => apiRequest(`/financeiro/custos-veiculos/evolucao${buildQuery(filters)}`),
  getCustosVeiculos: (filters = {}) =>
    apiRequest(`/financeiro/custos-veiculos${buildQuery(filters || {})}`),
  getResultadoVeiculos: (filters = {}) =>
    apiRequest(
      `/financeiro/custos-veiculos/resultado${buildQuery(filters || {})}`,
    ),
  getAuditoriaCustosVeiculos: (filters = {}) =>
    apiRequest(
      `/financeiro/custos-veiculos/auditoria${buildQuery(filters || {})}`,
    ),
  getCustosVeiculosFiltros: () =>
    apiRequest("/financeiro/custos-veiculos/filtros"),
  getCustosVeiculoDetalhe: (placa, filters = {}) =>
    apiRequest(
      `/financeiro/custos-veiculos/${encodeURIComponent(placa)}${buildQuery(filters || {})}`,
    ),
  getManutencoesVeiculos: (filters = {}) =>
    apiRequest(`/financeiro/manutencoes-veiculos${buildQuery(filters || {})}`),
  getManutencoesVeiculosFiltros: () =>
    apiRequest("/financeiro/manutencoes-veiculos/filtros"),
  getManutencaoVeiculoDetalhe: (placa, filters = {}) =>
    apiRequest(
      `/financeiro/manutencoes-veiculos/${encodeURIComponent(placa)}${buildQuery(filters || {})}`,
    ),
  getDreEmpresarial: (filters) => {
    const params = typeof filters === "object" ? filters : { period: filters };
    return apiRequest(`/financeiro/dre-empresarial${buildQuery(params)}`);
  },
  getFluxoCaixa: (filters = {}) =>
    apiRequest(`/financeiro/fluxo-caixa${buildQuery(filters || {})}`),
  getDespesasFuturas: (filters = {}) =>
    apiRequest(`/financeiro/despesas-futuras${buildQuery(filters || {})}`),
  getDreLancamentoDetalhe: (detailKey = {}) =>
    apiRequest(
      `/financeiro/dre-empresarial/lancamento-detalhe${buildQuery(detailKey)}`,
    ),
  getTrafegusDashboard: () => apiRequest("/trafegus/dashboard"),
  refreshTrafegus: () => apiRequest("/trafegus/atualizar", { method: "POST" }),
  getTrafegusGoogleRoute: (smId) =>
    apiRequest(`/trafegus/sms/${encodeURIComponent(smId)}/rota-google`),
  getOportunidadesRetorno: () => apiRequest("/oportunidades-retorno"),
  importOportunidadesClientes: (payload) =>
    apiRequest("/oportunidades-retorno/importar", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  analyzeOportunidadesRetorno: (payload) =>
    apiRequest("/oportunidades-retorno/analisar", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  sendOportunidadesN8n: (payload) =>
    apiRequest("/oportunidades-retorno/enviar-n8n", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  sendOportunidadeCliente: (payload) =>
    apiRequest("/oportunidades-retorno/enviar-cliente", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  sendOportunidadesSelecionados: (payload) =>
    apiRequest("/oportunidades-retorno/enviar-selecionados", {
      method: "POST",
      body: JSON.stringify(payload),
      timeoutMs: 600000,
    }),
  downloadOportunidadesModelo: () => trackLoadingActivity(async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    const response = await fetchWithTimeout(
      `${API_BASE}/oportunidades-retorno/modelo.xlsx`,
      {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      },
    );
    if (!response.ok)
      throw new Error("Nao foi possivel baixar o modelo da planilha.");
    return response.blob();
  }),
  getAnaliseClientes: (filters) => {
    const params = typeof filters === "object" ? filters : { period: filters };
    return apiRequest(`/financeiro/analise-clientes${buildQuery(params)}`);
  },
  getClienteCarteira: (filters = {}) => apiRequest(`/financeiro/analise-clientes/carteira${buildQuery(filters)}`),
  getEmbarquesClientes: (filters = {}) =>
    apiRequest(`/financeiro/embarques-clientes${buildQuery(filters)}`),
  getRentabilidadeClientes: (filters = {}) =>
    apiRequest(`/clientes/rentabilidade${buildQuery(filters || {})}`),
  getClienteMargem: (filters = {}) => apiRequest(`/clientes/rentabilidade/analise${buildQuery(filters)}`),
  getLucroViagens: (filters = {}) =>
    apiRequest(`/financeiro/lucro-viagens${buildQuery(filters || {})}`),
  getResultadoFretes: (filters = {}) =>
    apiRequest(`/financeiro/resultado-fretes${buildQuery(filters || {})}`),
  getFaturamentoDiario: (filters = {}) =>
    apiRequest(`/financeiro/faturamento-diario${buildQuery(filters || {})}`),
  getFaturamentoMensalComparativo: (filters = {}) =>
    apiRequest(
      `/financeiro/faturamento-mensal-comparativo${buildQuery(filters || {})}`,
    ),

  // ── Manutenção ────────────────────────────────────────────────────────────
  listVeiculosManutencao: () => apiRequest("/manutencao/veiculos"),
  getPlantaoLocation: plate => apiRequest(`/manutencao-plantao/placas/${encodeURIComponent(plate)}/localizacao`),
  getPlantaoOdometer: (plate, date, time) => apiRequest(`/manutencao-plantao/placas/${encodeURIComponent(plate)}/hodometro${buildQuery({date,time})}`),
  listVeiculosPlantao: () => apiRequest("/manutencao-plantao/placas"),
  searchPlantaoErpDocuments: ({q='',plate,series=''}) => apiRequest(`/manutencao-plantao/documentos-erp?${new URLSearchParams({q,plate,series})}`),
  listPlantao: (conference = false) => apiRequest(`/manutencao-plantao/${conference ? "conferencia" : "lancamentos"}`),
  checkPlantaoDuplicates: (body) => apiRequest("/manutencao-plantao/duplicidades", {method:"POST",body:JSON.stringify(body)}),
  createPlantao: (body) => apiRequest("/manutencao-plantao/lancamentos", {method:"POST",body:JSON.stringify(body)}),
  listPlantaoPaymentMethods: () => apiRequest('/manutencao-plantao/formas-pagamento'),
  listPlantaoTires: plate => apiRequest(`/manutencao-plantao/placas/${encodeURIComponent(plate)}/pneus`),
  listPlantaoReimbursementDocuments: (id, number = "", series = "") => apiRequest(`/manutencao-plantao/reembolsos/${encodeURIComponent(id)}/documentos?${new URLSearchParams({number,series})}`),
  listPlantaoUnloadingTrips: (plate, params = {}) => apiRequest(`/manutencao-plantao/placas/${encodeURIComponent(plate)}/descarga-viagens?${new URLSearchParams(params)}`),
  updatePlantaoControl: (id, body, conference = false) => apiRequest(`/manutencao-plantao/${conference ? "conferencia" : "lancamentos"}/${encodeURIComponent(id)}/controle`, {method:"PATCH",body:JSON.stringify(body)}),
  updatePlantao: (id, body, conference = false) => apiRequest(`/manutencao-plantao/${conference ? "conferencia" : "lancamentos"}/${encodeURIComponent(id)}`, {method:"PUT",body:JSON.stringify(body)}),
  deletePlantao: (id, body, conference = false) => apiRequest(`/manutencao-plantao/${conference ? "conferencia" : "lancamentos"}/${encodeURIComponent(id)}`, {method:"DELETE",body:JSON.stringify(body)}),
  receiptPlantao: (id, conference = false) => apiRequest(`/manutencao-plantao/${conference ? "conferencia" : "lancamentos"}/${encodeURIComponent(id)}/comprovante`),
  searchRepaymentDrivers: (q,plate) => apiRequest('/manutencao-plantao/motoristas-devolucao'+buildQuery({q,plate})),
  pendingRepayments: () => apiRequest('/manutencao-plantao/pendencias-devolucao'),
  saveRepayment: (id,body,settle) => apiRequest('/manutencao-plantao/lancamentos/'+encodeURIComponent(id)+'/pendencia'+(settle?'/baixa':''),{method:settle?'PATCH':'POST',body:JSON.stringify(body)}),
  correctPlantaoAmount: (id, body) => apiRequest(`/manutencao-plantao/lancamentos/${encodeURIComponent(id)}/corrigir-valor`, {method:"PATCH",body:JSON.stringify(body)}),
  historyPlantao: (id, conference = false) => apiRequest(`/manutencao-plantao/${conference ? "conferencia" : "lancamentos"}/${encodeURIComponent(id)}/historico`),
  checkPlantao: (id, version, changes = {}) => apiRequest(`/manutencao-plantao/conferencia/${encodeURIComponent(id)}`, {method:"PATCH",body:JSON.stringify({version,...changes})}),
  searchFornecedoresManutencao: (q = "") => apiRequest(`/manutencao/fornecedores${buildQuery({ q })}`),
  listComponentesPosicao: (placa) =>
    apiRequest(`/manutencao/componentes-posicao${buildQuery({ placa })}`),
  consultaComponentesPosicao: (filters = {}) =>
    apiRequest(
      `/manutencao/componentes-posicao/consulta${buildQuery(filters)}`,
    ),
  getOpcoesComponentesPosicao: () =>
    apiRequest("/manutencao/componentes-posicao/opcoes"),
  createComponentePosicao: (payload) =>
    apiRequest("/manutencao/componentes-posicao", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createComponentesPosicaoLote: (payload) =>
    apiRequest("/manutencao/componentes-posicao/lote", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateComponentePosicao: (id, payload) =>
    apiRequest(`/manutencao/componentes-posicao/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  cancelComponentesPosicao: (payload) =>
    apiRequest("/manutencao/componentes-posicao/cancelar", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listContatosManutencao: () => apiRequest("/manutencao/contatos"),
  createContatoManutencao: (payload) =>
    apiRequest("/manutencao/contatos", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listManutencaoAuditoria: (filters = {}) => apiRequest(`/manutencao/auditoria?${new URLSearchParams(filters)}`),
  listMaintenanceProducts: (filters = {}) => apiRequest(`/manutencao/produtos-erp?${new URLSearchParams(filters)}`),
  confirmMaintenanceProduct: payload => apiRequest('/manutencao/produtos-erp/confirmar', {method:'POST', body:JSON.stringify(payload)}),
  listManutencao: () => apiRequest("/manutencao"),
  listRegistrosManutencao: (placa = "") =>
    apiRequest(`/manutencao/registros${buildQuery(placa ? { placa } : {})}`),
  createRegistroManutencao: (payload) =>
    apiRequest("/manutencao/registros", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createManutencao: (payload) =>
    apiRequest("/manutencao", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateManutencao: (id, payload) =>
    apiRequest(`/manutencao/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  deleteManutencao: (id) =>
    apiRequest(`/manutencao/${id}`, { method: "DELETE" }),

  // ── WhatsApp / Evolution API ──────────────────────────────────────────────
  whatsappStatus: () => apiRequest("/whatsapp/status"),
  whatsappConnect: () => apiRequest("/whatsapp/connect", { method: "POST" }),

  // ── Gerenciamento de usuários (admin) ─────────────────────────────────────
  listAutomacoesN8n: () => apiRequest("/automacoes/n8n"),
  getAutomacaoN8n: (id) =>
    apiRequest(`/automacoes/n8n/${encodeURIComponent(id)}`),
  ativarAutomacaoN8n: (id) =>
    apiRequest(`/automacoes/n8n/${encodeURIComponent(id)}/ativar`, {
      method: "POST",
    }),
  desativarAutomacaoN8n: (id) =>
    apiRequest(`/automacoes/n8n/${encodeURIComponent(id)}/desativar`, {
      method: "POST",
    }),
  executarNovamenteAutomacaoN8n: (id) =>
    apiRequest(`/automacoes/n8n/${encodeURIComponent(id)}/executar-novamente`, {
      method: "POST",
    }),
  getAutomacaoVencimentoClientes: () =>
    apiRequest("/automacoes/vencimento-clientes"),
  ativarAutomacaoVencimentoClientes: () =>
    apiRequest("/automacoes/vencimento-clientes/ativar", { method: "POST" }),
  desativarAutomacaoVencimentoClientes: () =>
    apiRequest("/automacoes/vencimento-clientes/desativar", { method: "POST" }),

  listUsuarios: () => apiRequest("/usuarios"),
  listMotoristasTelemetria: () => apiRequest("/usuarios/motoristas-telemetria"),
  createUsuario: (payload) =>
    apiRequest("/usuarios", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateUsuario: (id, payload) =>
    apiRequest(`/usuarios/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  deleteUsuario: (id) => apiRequest(`/usuarios/${id}`, { method: "DELETE" }),
  // ── Pneus ─────────────────────────────────────────────────────────────────
  searchPneusVeiculos: (q = "") =>
    apiRequest(`/pneus/veiculos${buildQuery({ q })}`),

  getEstadoPneus: (veiculo) =>
    apiRequest(`/pneus/veiculo/${encodeURIComponent(veiculo)}`),

  getOdometroPneusVeiculo: (veiculo) =>
    apiRequest(`/pneus/veiculo/${encodeURIComponent(veiculo)}/odometro`),

  getPneusEstoque: () => apiRequest("/pneus/estoque"),

  getHistoricoPneus: (filters = {}) =>
    apiRequest(`/pneus/historico${buildQuery(filters)}`),

  registrarMovimentacaoPneu: (payload) =>
    apiRequest("/pneus/movimentar", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

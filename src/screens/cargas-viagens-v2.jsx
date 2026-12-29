import OperationHistory from '../audit-history.jsx';
import CargaHistoricoValores from '../carga-historico-valores.jsx';
import { DriverBoard } from '../portal-office.jsx';
import {CargasPeriodFilter} from './cargas-period-filter.jsx';
import { ForecastFields, ForecastBadge, ForecastDashboard, ForecastHistory, NotLoadedForm, NotLoadedReportButton } from "../cargas-acompanhamento.jsx";
import { sameCargaDocumento } from "../carga-documentos.js";
import { createPortal } from 'react-dom';
import { buildItinerary, serializeItinerary, itineraryHtml, formatVolumes, volumesSummary } from '../carga-itinerary.js';
import './cargas-viagens-cte.css';
import { QuoteHistoryGrid } from './quote-history-grid.jsx';
const { useEffect, useState, useRef } = React;

const CV2_STATUS = {
  nao_carregada: {label:"Não carregada",tone:"neutral"},
  aguardando_viagem: { label: "Somente carga", tone: "neutral" },
  aguardando_cte: { label: "Aguardando CT-e", tone: "warning" },
  em_transito: { label: "Em trânsito", tone: "blue" },
  entregue: { label: "Entregue", tone: "delivered" },
  cancelado: { label: "Cancelado", tone: "danger" },
  faltando_dados: { label: "Faltando dados", tone: "warning" },
};

const CV2_FINANCIAL = {
  bonificacao: { label: "Bonificação", tone: "bonus" },
  sem_cte: { label: "Sem CT-e", tone: "neutral" },
  sem_titulo: { label: "Sem faturamento", tone: "neutral" },
  em_aberto: { label: "Em aberto", tone: "open" },
  parcial: { label: "Pagamento parcial", tone: "partial" },
  quitado: { label: "Quitado", tone: "paid" },
  revisar: { label: "Revisar financeiro", tone: "danger" },
  cancelado: { label: "Cancelado", tone: "neutral" },
  indisponivel: { label: "Financeiro indisponível", tone: "neutral" },
};

const cv2IsTransportDocument = doc => ["CTE", "ORCAMENTO"].includes(String(doc.tipo || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z]/g, ""));

const CV2_TODAY = () => new Date().toISOString().slice(0, 10);
const cv2Money = (value) => Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const cv2ClientName = (item) => String(item.razaoSocial || "").trim() || item.nome || "";
function Cv2ClientOption({item}) {
  return <><strong>{cv2ClientName(item)}</strong><span>{[item.fantasia, item.documento, item.cidade, item.uf].filter(Boolean).join(" · ")}</span></>;
}
const cv2Weight = (value) => `${Number(value || 0).toLocaleString("pt-BR")} kg`;
const cv2Date = (value) => value ? new Date(`${String(value).slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR") : "—";
const cv2Error = (error) => [502,503,504].includes(error?.status)
  ? 'O servidor está temporariamente indisponível. Não foi possível confirmar o salvamento. Suas alterações continuam nesta janela; confira o registro antes de tentar novamente.'
  : error?.message || "Não foi possível concluir a operação.";
const cv2StoredArray = (key, fallback) => {
  try { const value = JSON.parse(window.localStorage.getItem(key)); return Array.isArray(value) ? value : fallback; }
  catch { return fallback; }
};
const emptyCarga = () => ({
  data: CV2_TODAY(), cliente: "", clienteFinal: "", tomadorServico: "", vendedor: "", responsavel: null,
  origem: "", ufOrigem: "", destino: "", ufDestino: "", material: "", peso: "", volumes: "",
  valorCliente: "", condicaoPagamento: "", observacoes: "", paradas: [], calculoPreco: {},
});

const emptyViagem = () => ({
  numero: "", data: CV2_TODAY(), placa: "", tipoPropriedade: "", motorista: "", km: "",
  numeroMotorista: "", cnh: "", antt: "", contaDeposito: "", chavePix: "",
  valorMotorista: "", rotaMapsUrl: "", observacoes: "", cargaIds: [], docs: {},
});

const emptyCargaFilters = () => ({ empresa: "", origem: "", ufOrigem: "", destino: "", ufDestino: "", material: "" });

function Cv2Status({ value, detail = "", vehicleLinked = false }) {
  const status = CV2_STATUS[value] || { label: value || "Sem status", tone: "neutral" };
  return <div className="cv2-status-stack">{vehicleLinked && value === "aguardando_cte" && <span className="cv2-status linked"><i />Veículo vinculado</span>}<span className={`cv2-status ${status.tone}`}><i />{status.label}</span>{detail && <small>{detail}</small>}</div>;
}

function Cv2FinancialStatus({ value }) {
  const financial = value || {};
  const status = CV2_FINANCIAL[financial.status] || CV2_FINANCIAL.sem_cte;
  const detail = financial.quitacaoHistorica ? "Quita??o hist?rica ? planilha" : financial.status === "quitado" && financial.valorTotal > 0
    ? `${cv2Money(financial.valorTotal)} recebido`
    : financial.valorAberto > 0
      ? `${cv2Money(financial.valorAberto)} em aberto`
      : financial.titulos > 0
        ? `${financial.titulos} título(s)`
        : "";
  return <div className="cv2-status-stack"><span className={`cv2-status finance ${status.tone}`}><i />{status.label}</span>{detail && <small>{detail}</small>}</div>;
}

function Cv2TripBilling({ financeiro }) {
  if (financeiro?.status === 'bonificacao') return <section className="cv2-billing"><div className="cv2-billing-head"><div><h3>Frete bonificado</h3><p>As cargas desta viagem estão marcadas como bonificação, sem CT-e ou faturamento vinculado.</p></div><Cv2FinancialStatus value={financeiro}/></div></section>;
  const parcelas = financeiro?.parcelas || [];
  const total = Number(financeiro?.valorTotal || 0);
  const aberto = Number(financeiro?.valorAberto || 0);
  const recebido = Math.max(0, total - aberto);
  const progress = total > 0 ? Math.min(100, Math.max(0, (recebido / total) * 100)) : 0;
  return <section className="cv2-billing">
    <div className="cv2-billing-head"><div><h3>Faturas e parcelas</h3><p>Valores recebidos e vencimentos vinculados aos CT-es desta viagem.</p></div><Cv2FinancialStatus value={financeiro} /></div>
    {!parcelas.length ? <div className="cv2-billing-empty"><b>Nenhuma parcela localizada.</b><span>Ela aparecerá aqui quando o CT-e gerar um título no financeiro.</span></div> : <>
      <div className="cv2-billing-summary"><div><span>Faturado</span><b>{cv2Money(total)}</b></div><div><span>Recebido</span><b className="received">{cv2Money(recebido)}</b></div><div><span>Saldo em aberto</span><b className={aberto > 0 ? "open" : "received"}>{cv2Money(aberto)}</b></div><div><span>Progresso</span><b>{progress.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%</b><div className="cv2-progress"><i style={{ width: `${progress}%` }} /></div></div></div>
      <div className="cv2-installments"><table><thead><tr><th>Fatura / parcela</th><th>Emissão</th><th>Vencimento</th><th>Valor</th><th>Recebido</th><th>Saldo</th><th>Situação</th></tr></thead><tbody>{parcelas.map((parcela) => {
        const overdue = parcela.status === "em_aberto" && parcela.vencimento && parcela.vencimento < CV2_TODAY();
        const status = overdue ? { label: "Vencida", tone: "danger" } : (CV2_FINANCIAL[parcela.status] || CV2_FINANCIAL.revisar);
        return <tr key={parcela.id}><td><strong>{parcela.documento || `${parcela.serie}-${parcela.duplicata}`}</strong><small>Parcela {parcela.parcela || "—"}</small></td><td>{cv2Date(parcela.emissao)}</td><td><strong>{cv2Date(parcela.vencimento)}</strong>{parcela.dataRecebimento && <small>Baixa em {cv2Date(parcela.dataRecebimento)}</small>}</td><td>{cv2Money(parcela.valorTotal)}</td><td>{cv2Money(parcela.valorRecebido)}</td><td>{cv2Money(parcela.valorAberto)}</td><td><span className={`cv2-status ${status.tone}`}><i />{status.label}</span></td></tr>;
      })}</tbody></table></div>
    </>}
  </section>;
}

function Cv2Modal({ title, subtitle, onClose, children, wide = false, className = "", portal = false }) {
  const content = (
    <div className="cv2-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className={`cv2-modal ${wide ? "wide" : ""} ${className}`} role="dialog" aria-modal="true">
        <header><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button className="cv2-icon-btn" onClick={onClose} aria-label="Fechar">×</button></header>
        {children}
      </section>
    </div>
  );
  return portal ? createPortal(content, document.body) : content;
}

function Cv2Field({ label, required, hint, children, className = "" }) {
  return <label className={`cv2-field ${className}`}><span>{label}{required && <b> *</b>}</span>{children}{hint && <small>{hint}</small>}</label>;
}

export function Cv2QuoteModal({ onClose }) {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [paging, setPaging] = useState({ page: 1, pageSize: 25, filters: {}, sort: { field: "data", direction: "desc" } });
  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setResult(null);
    window.RB_API.consultarCotacaoFretesV2({ meses: "24", includeSummary: true, ...paging })
      .then(data => { if (active) setResult(data); })
      .catch(err => { if (active) setError(cv2Error(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt, paging]);
  return <Cv2Modal wide className="cv2-quote-modal" title="Histórico para cotação" onClose={onClose}>
    <div className="cv2-modal-body cv2-quote-body">
      {loading && <div role="status" className="cv2-quote-loading">Carregando histórico de fretes...</div>}
      {error && <div role="alert" className="cv2-alert error">{error} <button type="button" className="btn" onClick={() => setAttempt(value => value + 1)}>Tentar novamente</button></div>}
      <QuoteHistoryGrid totalFiltrado={result?.totalFiltrado} fretes={result?.fretes || []} loading={loading || Boolean(error)} paging={{ ...paging, hasMore: Boolean(result?.hasMore) }} onPagingChange={update => setPaging(current => ({ ...current, ...update }))} />
    </div>
  </Cv2Modal>;
}

function Cv2Autocomplete({ label, hint, value, onChange, onSelect, search, placeholder, renderOption, required, disabled = false, allowCustom = true }) {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    const q = String(value || "").trim();
    let active = true;
    if (disabled || !open || q.length < 2) { setItems([]); setLoading(false); return; }
    setItems([]); setLoading(true);
    const timer = setTimeout(() => {
      search(q).then((result) => { if (active) setItems(Array.isArray(result) ? result : []); })
        .catch(() => { if (active) setItems([]); })
        .finally(() => { if (active) setLoading(false); });
    }, 220);
    return () => { active = false; clearTimeout(timer); };
  }, [value, open, disabled]);
  return (
    <Cv2Field label={label} hint={hint} required={required} className="cv2-autocomplete-field">
      <div className="cv2-autocomplete">
        <input aria-label={label} disabled={disabled} value={value || ""} placeholder={placeholder} autoComplete="off" required={required} onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
            if (event.key === "Enter" && allowCustom && String(value || "").trim()) {
              event.preventDefault(); setOpen(false);
            }
          }}
          onChange={(event) => { onChange(event.target.value); setOpen(true); }} />
        {!disabled && open && String(value || "").trim().length >= 2 && (
          <div className="cv2-suggestions">
            {loading && <div className="cv2-suggestion-empty">Buscando...</div>}
            {!loading && !items.length && <div className="cv2-suggestion-empty">Nenhum resultado. Você pode manter o texto digitado.</div>}
            {!loading && items.map((item, index) => (
              <button type="button" key={`${item.codigo || item.placa || item.label}-${index}`} onMouseDown={(event) => event.preventDefault()}
                onClick={() => { onSelect(item); setOpen(false); }}>{renderOption(item)}</button>
            ))}
          </div>
        )}
      </div>
    </Cv2Field>
  );
}

function cv2DuplicateCarga(source) {
  const copy = emptyCarga();
  for (const key of Object.keys(copy)) {
    if (source[key] != null) copy[key] = source[key];
  }
  copy.paradas = (source.paradas || []).map(({ tipo, cidade, uf, cliente, endereco, nf, observacoes, volumes }) =>
    ({ tipo, cidade, uf, cliente, endereco, nf, observacoes, volumes }));
  copy.calculoPreco = {};
  return copy;
}

export function Cv2CargaForm({ initial, duplicateFrom, user, onClose, onSaved }) {
  const [responsaveis, setResponsaveis] = useState([]);
  const [responsaveisError, setResponsaveisError] = useState("");
  useEffect(() => { let active=true; window.RB_API.listCargaResponsaveis().then(items=>{if(active)setResponsaveis(items);}).catch(error=>{if(active)setResponsaveisError(cv2Error(error));}); return ()=>{active=false;}; }, []);
  const [form, setForm] = useState(() => duplicateFrom ? cv2DuplicateCarga(duplicateFrom) : initial
    ? { ...emptyCarga(), ...initial }
    : emptyCarga());
  const [saving, setSaving] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [pricing, setPricing] = useState(initial?.calculoPreco?.custoEstimado !== undefined ? initial.calculoPreco : null);
  const [error, setError] = useState("");
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const [stopKeys, setStopKeys] = useState(() => form.paradas.map((_, index) => index));
  const nextStopKey = useRef(form.paradas.length);
  const addStop = () => {
    const key = nextStopKey.current++;
    setStopKeys(current => [...current, key]);
    setForm(current => ({ ...current, paradas: [...current.paradas, { tipo: "entrega", cidade: "", uf: "", cliente: "", endereco: "", nf: "", observacoes: "" }] }));
  };
  const editStop = (index, key, value) => setForm(current => ({ ...current,
    paradas: current.paradas.map((item, itemIndex) => itemIndex === index ? { ...item, ...(typeof key === "function" ? key(item) : { [key]: value }) } : item),
  }));
  const removeStop = (index) => {
    setStopKeys(current => current.filter((_, itemIndex) => itemIndex !== index));
    setForm(current => ({ ...current, paradas: current.paradas.filter((_, itemIndex) => itemIndex !== index) }));
  };
  const calculatePrice = async () => {
    setError(""); setCalculating(true);
    try {
      const result = await window.RB_API.calcularPrecoCargaV2({ ...form, cargaId: initial?.id });
      setPricing(result); set("calculoPreco", result);
    } catch (err) { setError(cv2Error(err)); }
    finally { setCalculating(false); }
  };
  const save = async (event) => {
    event.preventDefault(); if (saving) return; setError(""); setSaving(true);
    try {
      const saved = initial?.id ? await window.RB_API.updateCargaV2(initial.id, form) : await window.RB_API.createCargaV2(form);
      onSaved(saved);
    } catch (err) { setError(cv2Error(err)); }
    finally { setSaving(false); }
  };
  return (
    <Cv2Modal title={duplicateFrom ? `Duplicar carga ${duplicateFrom.codigo}` : initial?.id ? `Editar ${initial.codigo}` : "Cadastrar carga"} subtitle={duplicateFrom ? "Revise os dados e ajuste o endereço antes de cadastrar a nova carga. CT-es, viagem e pagamentos não serão copiados." : "Preencha o que tiver disponível. Você pode salvar e completar os dados depois."} onClose={onClose} wide>
      <form onSubmit={save}>
        <div className="cv2-modal-body">
          {error && <div className="cv2-alert error">{error}</div>}
          <div className="cv2-section-title"><span>1</span><div><b>Clientes e negociação</b><small>Informe onde a carga começa, onde será entregue e quem pagará o frete.</small></div></div>
          <div className="cv2-grid four">
            <Cv2Field label="Data"><input type="date" value={form.data} onChange={(e) => set("data", e.target.value)} /></Cv2Field>
            <Cv2Autocomplete label="Cliente inicial" hint="Onde a carga começa" value={form.cliente} onChange={(value) => set("cliente", value)}
              search={window.RB_API.searchViagemClientes} placeholder="Onde a carga começa"
              onSelect={(item) => setForm((current) => ({ ...current, cliente: cv2ClientName(item), origem: item.cidade || current.origem, ufOrigem: item.uf || current.ufOrigem, condicaoPagamento: item.condicaoPagamento || current.condicaoPagamento, responsavel: item.responsavel || current.responsavel }))}
              renderOption={(item) => <Cv2ClientOption item={item} />} />
            <Cv2Autocomplete label="Cliente final" hint="Onde a carga será entregue" value={form.clienteFinal} onChange={(value) => set("clienteFinal", value)}
              search={window.RB_API.searchViagemClientes} placeholder="Onde a carga será entregue"
              onSelect={(item) => setForm((current) => ({ ...current, clienteFinal: cv2ClientName(item), destino: item.cidade || current.destino, ufDestino: item.uf || current.ufDestino }))}
              renderOption={(item) => <Cv2ClientOption item={item} />} />
            <Cv2Autocomplete label="Tomador do serviço" hint="Quem vai pagar o frete" value={form.tomadorServico} onChange={(value) => set("tomadorServico", value)}
              search={window.RB_API.searchViagemClientes} placeholder="Quem vai pagar o frete"
              onSelect={(item) => setForm((current) => ({ ...current, tomadorServico: cv2ClientName(item), condicaoPagamento: item.condicaoPagamento || current.condicaoPagamento, responsavel: item.responsavel || current.responsavel }))}
              renderOption={(item) => <Cv2ClientOption item={item} />} />
            <Cv2Field label="Responsável" hint="Quem negociou o frete, conforme cadastro do ERP">
              <select aria-label="Responsável" required value={form.responsavel ? `${form.responsavel.empresa}:${form.responsavel.codigo}` : ""}
                onChange={event=>set("responsavel",responsaveis.find(item=>`${item.empresa}:${item.codigo}`===event.target.value) || null)}>
                <option value="">Selecione o responsável</option>
                {form.responsavel && !responsaveis.some(item=>item.codigo===form.responsavel.codigo && item.empresa===form.responsavel.empresa) && <option value={`${form.responsavel.empresa}:${form.responsavel.codigo}`} disabled>{form.responsavel.nome} (indisponível)</option>}
                {responsaveis.map(item=><option key={`${item.empresa}:${item.codigo}`} value={`${item.empresa}:${item.codigo}`}>{item.nome}</option>)}
              </select>
              {responsaveisError && <small role="alert">{responsaveisError}</small>}
            </Cv2Field>
            <Cv2Field label="Condição de pagamento"><input value={form.condicaoPagamento} onChange={(e) => set("condicaoPagamento", e.target.value)} placeholder="Ex.: 30 dias" /></Cv2Field>
            <Cv2Field label="Valor do cliente (R$)"><input type="number" min="0" step="0.01" value={form.valorCliente} onChange={(e) => set("valorCliente", e.target.value)} /></Cv2Field>
          </div>

          <div className="cv2-section-title"><span>2</span><div><b>Rota e mercadoria</b><small>Esses dados alimentarão a consulta de fretes já realizados.</small></div></div>
          <div className="cv2-grid four">
            <Cv2Autocomplete label="Cidade de origem" value={form.origem} onChange={(value) => set("origem", value)}
              search={window.RB_API.searchCidades} placeholder="Selecione ou digite a cidade"
              onSelect={(item) => setForm((current) => ({ ...current, origem: item.nome, ufOrigem: item.uf || current.ufOrigem }))}
              renderOption={(item) => <><strong>{item.nome}</strong><span>{item.uf || "UF não informada"}</span></>} />
            <Cv2Field label="UF origem"><input maxLength="2" value={form.ufOrigem} onChange={(e) => set("ufOrigem", e.target.value.toUpperCase())} /></Cv2Field>
            <Cv2Autocomplete label="Cidade de destino" value={form.destino} onChange={(value) => set("destino", value)}
              search={window.RB_API.searchCidades} placeholder="Selecione ou digite a cidade"
              onSelect={(item) => setForm((current) => ({ ...current, destino: item.nome, ufDestino: item.uf || current.ufDestino }))}
              renderOption={(item) => <><strong>{item.nome}</strong><span>{item.uf || "UF não informada"}</span></>} />
            <Cv2Field label="UF destino"><input maxLength="2" value={form.ufDestino} onChange={(e) => set("ufDestino", e.target.value.toUpperCase())} /></Cv2Field>
            <Cv2Field label="Material"><input value={form.material} onChange={(e) => set("material", e.target.value)} placeholder="Mercadoria transportada" /></Cv2Field>
            <Cv2Field label="Peso (kg)"><input type="number" min="0" step="0.001" value={form.peso} onChange={(e) => set("peso", e.target.value)} /></Cv2Field>
            <Cv2Field label="Quantidade de volumes" hint="Total da carga. Deixe vazio quando ainda não souber."><input aria-label="Quantidade de volumes" type="number" min="0" max="2147483647" step="1" value={form.volumes ?? ""} onChange={e=>set("volumes",e.target.value)} /></Cv2Field>
          </div>
          <div className="cv2-price-box">
            <div className="cv2-stops-head"><div><b>Referência de preço do ERP</b><small>Consulta CT-es, viagens e custos fiscais da mesma rota. Não bloqueia o valor negociado.</small></div><button type="button" className="btn" disabled={calculating || !form.origem || !form.destino} onClick={calculatePrice}>{calculating ? "Consultando ERP..." : "Consultar histórico"}</button></div>
            {pricing && <div className="cv2-price-results"><div><span>Operações no ERP</span><b>{pricing.historico.quantidade} frete(s)</b><small>{pricing.historico.ultimaData ? `Último em ${cv2Date(pricing.historico.ultimaData)}` : "Sem histórico exato"}</small></div><div><span>Receita média</span><b>{pricing.historico.quantidade ? cv2Money(pricing.historico.media) : "—"}</b><small>CT-es emitidos na rota</small></div><div><span>Custo médio real</span><b>{pricing.suficienteParaCusto ? cv2Money(pricing.custoEstimado) : "—"}</b><small>Custos vinculados às viagens no ERP</small></div><div className={pricing.margemEstimada < 0 ? "negative" : "positive"}><span>Preço recomendado</span><b>{pricing.suficienteParaCusto ? cv2Money(pricing.precoSugerido) : "Sem base suficiente"}</b><small>{pricing.suficienteParaCusto ? `Margem neste valor: ${Number(pricing.margemEstimada || 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% · confiança ${pricing.confianca}` : "Não foi encontrado histórico confiável desta rota"}</small></div></div>}
          </div>
          <div className="cv2-stops-head"><div><b>Paradas adicionais</b><small>Opcional: coletas ou entregas intermediárias.</small></div><button type="button" className="btn" onClick={addStop}>+ Adicionar parada</button></div>
          {!!form.paradas.length && <p className="cv2-cte-hint">Distribua os volumes pelas paradas adicionais. O restante fica na coleta e na entrega principais. Se faltar uma quantidade, o itinerário indicará a distribuição pendente.</p>}
          {form.paradas.map((stop, index) => <div className="cv2-stop" key={stopKeys[index]}>
            <select value={stop.tipo} onChange={(e) => editStop(index, "tipo", e.target.value)}><option value="coleta">Coleta</option><option value="entrega">Entrega</option></select>
            <Cv2Autocomplete label={`Cidade da parada ${index + 1}`} value={stop.cidade} placeholder="Cidade"
              search={window.RB_API.searchCidades} onChange={(value) => editStop(index, "cidade", value)}
              onSelect={(item) => editStop(index, () => ({ cidade: item.nome, uf: item.uf || "" }))}
              renderOption={(item) => <><strong>{item.nome}</strong><span>{item.uf || "UF não informada"}</span></>} />
            <input className="uf" maxLength="2" value={stop.uf} onChange={(e) => editStop(index, "uf", e.target.value.toUpperCase())} placeholder="UF" />
            <Cv2Autocomplete label={`Cliente/local da parada ${index + 1}`} value={stop.cliente} placeholder="Cliente/local"
              search={window.RB_API.searchViagemClientes} onChange={(value) => editStop(index, "cliente", value)}
              onSelect={(item) => editStop(index, current => ({ cliente: item.nome, cidade: item.cidade || current.cidade,
                uf: item.uf || current.uf, endereco: item.endereco || current.endereco }))}
              renderOption={(item) => <><strong>{item.nome}</strong><span>{[item.documento, item.cidade, item.uf, item.endereco].filter(Boolean).join(" · ")}</span></>} />
            <input value={stop.endereco} onChange={(e) => editStop(index, "endereco", e.target.value)} placeholder="Endereço" />
            <input value={stop.nf} onChange={(e) => editStop(index, "nf", e.target.value)} placeholder="Nota fiscal" />
            <input aria-label={`Volumes da parada ${index + 1}`} type="number" min="0" max="2147483647" step="1" value={stop.volumes ?? ""} onChange={e=>editStop(index,"volumes",e.target.value)} placeholder="Volumes" />
            <button type="button" className="cv2-icon-btn" aria-label="Remover parada" onClick={() => removeStop(index)}>×</button>
          </div>)}
          <Cv2Field label="Observações"><textarea value={form.observacoes} onChange={(e) => set("observacoes", e.target.value)} rows="3" placeholder="Instruções comerciais ou detalhes da operação" /></Cv2Field>
        </div>
        <footer className="cv2-modal-actions"><button type="button" className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" disabled={saving}>{saving ? "Salvando..." : initial?.id ? "Salvar alterações" : "Cadastrar carga"}</button></footer>
      </form>
    </Cv2Modal>
  );
}

export function Cv2ViagemForm({ initial, initialCargaId, cargas, onClose, onSaved, onCreateCarga }) {
  const [form, setForm] = useState(() => initial
    ? { ...emptyViagem(), ...initial, cargaIds: (initial.cargas || []).map((carga) => carga.id), docs: { ...emptyViagem().docs, ...(initial.docs || {}) } }
    : { ...emptyViagem(), cargaIds: initialCargaId ? [initialCargaId] : [] });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [accounts,setAccounts]=useState([]);
  const [accountError,setAccountError]=useState(false);
  useEffect(()=>{let active=true;
    window.RB_API.contasPortal?.().then(rows=>{if(active)setAccounts(rows);}).catch(()=>{if(active)setAccountError(true);});
    return()=>{active=false;};
  },[]);
  const [numberAttempt, setNumberAttempt] = useState(0);
  const [numberError, setNumberError] = useState("");
  useEffect(() => {
    if (initial?.id) return;
    let active = true;
    setNumberError("");
    window.RB_API.reservarNumeroViagemV2()
      .then(result => { if (active) setForm(current => ({ ...current, numero: result.numero, reservaNumero: result.reservaNumero })); })
      .catch(err => { if (active) setNumberError(cv2Error(err)); });
    return () => { active = false; };
  }, [initial?.id, numberAttempt]);
  const set = (key, value) => setForm((current) => ({ ...current, ...(["placa","motorista","tipoPropriedade"].includes(key)&&current[key]!==value?{portalUserId:null}:{}), [key]: value }));
  const isFrota = String(form.tipoPropriedade).toUpperCase() === "FROTA";
  const chooseVehicle = (item) => setForm((current) => ({ ...current, portalUserId:null, placa: item.placa, tipoPropriedade: item.ownershipType,
    motorista: item.motorista || current.motorista, numeroMotorista: item.numeroMotorista || "", cnh: item.cnh || "",
    antt: item.antt || "", contaDeposito: item.contaDeposito || "", chavePix: item.chavePix || "", valorMotorista: item.ownershipType === "FROTA" ? "" : current.valorMotorista }));
  const chooseDriver = (item) => setForm((current) => ({ ...current, portalUserId:null, motorista: item.nome, numeroMotorista: item.numeroMotorista || "",
    cnh: item.cnh || "", antt: item.antt || current.antt, contaDeposito: item.contaDeposito || "", chavePix: item.chavePix || "" }));
  const toggleCarga = (id) => set("cargaIds", form.cargaIds.includes(id) ? form.cargaIds.filter((item) => item !== id) : [...form.cargaIds, id]);
  const save = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!initial?.id && !form.reservaNumero) return;
    setError(""); setSaving(true);
    try { onSaved(initial?.id ? await window.RB_API.updateViagemV2(initial.id, form) : await window.RB_API.createViagemV2(form)); }
    catch (err) { setError(cv2Error(err)); }
    finally { setSaving(false); }
  };
  return <Cv2Modal title={initial?.id ? `Editar viagem ${initial.numero}` : "Programar veículo"} subtitle="Todos os campos são opcionais. Salve agora e complete os dados quando estiverem disponíveis." onClose={onClose} wide>
    <form onSubmit={save}>
      <div className="cv2-modal-body">
        {error && <div className="cv2-alert error">{error}</div>}
        {numberError && <div role="alert" className="cv2-alert error">{numberError} <button type="button" className="btn" onClick={() => setNumberAttempt(value => value + 1)}>Tentar gerar novamente</button></div>}
        <div className="cv2-section-title"><span>1</span><div><b>Viagem e veículo</b><small>O identificador é gerado automaticamente e não pode ser alterado.</small></div></div>
        <div className="cv2-grid four">
          <Cv2Field label="Identificador da viagem"><input value={form.numero} readOnly aria-readonly="true" placeholder={numberError ? "Número indisponível" : "Gerando número..."} /></Cv2Field>
          <Cv2Field label="Data"><input type="date" value={form.data} onChange={(e) => set("data", e.target.value)} /></Cv2Field>
          <Cv2Autocomplete label="Placa do veículo" value={form.placa} onChange={(value) => set("placa", value.toUpperCase())}
            search={window.RB_API.searchViagemPlacas} onSelect={chooseVehicle} placeholder="Digite a placa"
            renderOption={(item) => <div className="cv2-vehicle-option"><strong>{item.placa}</strong><span>{item.ownershipType === "FROTA" ? "FROTA" : "TERCEIRO"}</span><em>{item.motorista || item.veiculo || "Sem motorista vinculado"}</em></div>} />
          <Cv2Field label="KM previsto"><input type="number" min="0" step="0.1" value={form.km} onChange={(e) => set("km", e.target.value)} /></Cv2Field>
        </div>
        <ForecastFields form={form} set={set} initial={initial} kind="carregamento"/>
        <ForecastFields form={form} set={set} initial={initial} kind="viagem"/>
        {form.tipoPropriedade && <div className={`cv2-alert ${isFrota ? "success" : "info"}`}><b>Veículo {isFrota ? "de frota" : "terceiro"}.</b> {isFrota ? "Motorista contratado: valor do motorista não é necessário." : "Informe os dados e o valor do motorista."}</div>}
        {form.tipoPropriedade && <Cv2Field label="Conta de acesso a Minha viagem">
          <select value={form.portalUserId||''} disabled={accountError} onChange={e=>set('portalUserId',Number(e.target.value)||null)}>
            <option value="">{isFrota?'Automático pela telemetria':'Usar autorização ativa da placa'}</option>
            {accounts.filter(a=>a.perfil===(isFrota?'motorista':'terceiro')).map(a=><option key={a.id} value={a.id}>{a.login}</option>)}
          </select>
          <small>{accountError?'Falha ao consultar contas. Reabra para tentar novamente.':isFrota?'Uma conta selecionada também precisa ter a placa confirmada pela telemetria.':'O terceiro poderá consultar o roteiro desta placa durante a viagem.'}</small>
        </Cv2Field>}
        <div className="cv2-section-title"><span>2</span><div><b>Motorista, ANTT e pagamento</b><small>Ao escolher a placa, os dados cadastrados são preenchidos automaticamente.</small></div></div>
        <div className="cv2-grid three">
          <Cv2Autocomplete label="Motorista" value={form.motorista} onChange={(value) => set("motorista", value)}
            search={window.RB_API.searchViagemMotoristas} onSelect={chooseDriver} placeholder="Nome do motorista"
            renderOption={(item) => <><strong>{item.nome}</strong><span>{[item.cnh && `CNH ${item.cnh}`, item.numeroMotorista].filter(Boolean).join(" · ")}</span></>} />
          <Cv2Field label="Celular / número"><input value={form.numeroMotorista} onChange={(e) => set("numeroMotorista", e.target.value)} /></Cv2Field>
          <Cv2Field label="CNH"><input value={form.cnh} onChange={(e) => set("cnh", e.target.value)} /></Cv2Field>
          <Cv2Field label="ANTT / RNTRC"><input value={form.antt} onChange={(e) => set("antt", e.target.value)} /></Cv2Field>
          <Cv2Field label="Conta para depósito"><input value={form.contaDeposito} onChange={(e) => set("contaDeposito", e.target.value)} /></Cv2Field>
          <Cv2Field label="Chave Pix"><input value={form.chavePix} onChange={(e) => set("chavePix", e.target.value)} /></Cv2Field>
          {!isFrota && <Cv2Field label="Valor do motorista (R$)"><input type="number" min="0" step="0.01" value={form.valorMotorista} onChange={(e) => set("valorMotorista", e.target.value)} /></Cv2Field>}
          <Cv2Field label="Link da rota no Google Maps"><input value={form.rotaMapsUrl} onChange={(e) => set("rotaMapsUrl", e.target.value)} /></Cv2Field>
        </div>
        <div className="cv2-section-title cv2-section-title-action"><span>3</span><div><b>Cargas desta viagem</b><small>Selecione todas as cargas que irão no mesmo veículo.</small></div>{initial?.id && <button type="button" className="btn" onClick={() => onCreateCarga(initial)}>+ Cadastrar carga nesta viagem</button>}</div>
        <div className="cv2-load-picker">
          {!cargas.length && <div className="cv2-empty small"><b>Nenhuma carga aguardando veículo.</b><span>Você pode salvar a viagem e vincular as cargas depois.</span></div>}
          {cargas.map((carga) => <label key={carga.id} className={form.cargaIds.includes(carga.id) ? "selected" : ""}>
            <input type="checkbox" checked={form.cargaIds.includes(carga.id)} onChange={() => toggleCarga(carga.id)} />
            <div><strong>{carga.codigo} · {carga.cliente}</strong><span>{carga.origem}/{carga.ufOrigem} → {carga.destino}/{carga.ufDestino}</span></div>
            <em>{cv2Weight(carga.peso)} · {cv2Money(carga.valorCliente)}</em>
          </label>)}
        </div>
        <details className="cv2-details"><summary>Controle de documentos recebidos</summary><div className="cv2-checks">
          {[['placas','Placas do veículo'],['antt','ANTT / RNTRC'],['cnh','CNH do motorista'],['consultaMotorista','Consulta do motorista'],['contaDeposito','Conta depósito'],['chavePix','Chave Pix'],['comprovanteResidencia','Comprovante de residência'],['numeroMotorista','Número do motorista']].map(([key,label]) =>
            <label key={key}><input type="checkbox" checked={Boolean(form.docs[key])} onChange={(e) => set("docs", { ...form.docs, [key]: e.target.checked })} />{label}</label>)}
        </div></details>
        <Cv2Field label="Observações"><textarea rows="3" value={form.observacoes} onChange={(e) => set("observacoes", e.target.value)} /></Cv2Field>
      </div>
      <footer className="cv2-modal-actions"><span>{form.cargaIds.length} carga(s) selecionada(s)</span><div><button type="button" className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" disabled={saving || (!initial?.id && !form.reservaNumero)}>{saving ? "Salvando..." : initial?.id ? "Salvar alterações" : "Criar viagem"}</button></div></footer>
    </form>
  </Cv2Modal>;
}

export function Cv2CteModal({ carga, onClose, onSaved }) {
  const [batch, setBatch] = useState(false);
  const [placa, setPlaca] = useState(carga.placa || "");
  const [data, setData] = useState("");
  const [selected, setSelected] = useState([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const same = (a, b) => sameCargaDocumento({ ...a, tipo: a.tipo || "CT-e" }, { ...b, tipo: b.tipo || "CT-e" });
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);
  const searchVersion = useRef(0);
  useEffect(() => () => { searchVersion.current += 1; }, []);
  const [documents, setDocuments] = useState(carga.documentos || []);
  const [bonificacao, setBonificacao] = useState(carga.bonificacao === true);
  const bonusChanged = bonificacao !== (carga.bonificacao === true);
  const bonusConflict = documents.some(cv2IsTransportDocument) || selected.some(cv2IsTransportDocument);
  const removedDocuments = (carga.documentos || []).filter(doc => !documents.includes(doc));
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const resetSearch = () => {
    searchVersion.current += 1; setLoading(false); setResults([]); setSearched(false);
    setSelected([]); setPage(0); setHasMore(false); setError("");
  };
  const search = async (more = false) => {
    if (loading || saving) return;
    if (!batch && (!query.trim() || !/\d/.test(query))) { setError("Informe o número ou a chave do documento."); return; }
    if (batch && (!/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(placa.toUpperCase().replace(/[-\s]/g, "")) || !data)) { setError("Informe a placa completa e a data de emissão."); return; }
    const version = ++searchVersion.current;
    setLoading(true); setError("");
    if (!more) { setResults([]); setSelected([]); setSearched(false); setHasMore(false); }
    try {
      const response = await window.RB_API.searchViagemDocumentos(batch ? { placa, data, page: more ? page + 1 : 1 } : query.trim());
      if (version === searchVersion.current) {
        const items = batch ? response.items : response;
        setResults(current => more ? [...current, ...items.filter(item => !current.some(existing => same(existing, item)))] : items);
        setPage(batch ? response.page : 0); setHasMore(batch && response.hasMore); setSearched(true);
      }
    } catch (err) { if (version === searchVersion.current) setError(cv2Error(err)); }
    finally { if (version === searchVersion.current) setLoading(false); }
  };
  const mergeDocuments = (current, items) => {
    const merged = [...current];
    for (const item of items) {
    const next = [{ tipo: item.tipo || "CT-e", numero: item.numero, chave: item.chave, empresa: item.empresa, serie: item.serie, observacoes: item.observacoes }];
    (item.notasDocumentos || []).forEach((nota) => next.push({ tipo: "NF-e", numero: String(nota.numero || ""), chave: nota.chave || "", observacoes: `Vinculada ao ${item.tipo || "CT-e"} ${item.numero}` }));
      for (const doc of next) {
        const exists = merged.some(existing => sameCargaDocumento(existing, doc));
        if (!exists) merged.push(doc);
      }
    }
    return merged;
  };
  const select = (item) => {
    if (saving || loading) return;
    setDocuments(current => mergeDocuments(current, [item]));
    setResults([]); setQuery(""); setSearched(false);
  };
  const save = async () => {
    if (saving || loading) return;
    setSaving(true); setError("");
    try {
      const docs = mergeDocuments(documents, selected);
      onSaved(await (bonificacao || carga.bonificacao
        ? window.RB_API.saveCargaDocumentosV2(carga.id, docs, bonificacao)
        : window.RB_API.saveCargaDocumentosV2(carga.id, docs)));
    }
    catch (err) { setError(cv2Error(err)); }
    finally { setSaving(false); }
  };
  return <Cv2Modal className="cv2-cte-modal" title={`Gerenciar CT-es · ${carga.codigo}`} subtitle={`${carga.cliente} · ${carga.origem}/${carga.ufOrigem} → ${carga.destino}/${carga.ufDestino}`} onClose={() => { if (!saving) onClose(); }}>
    <div className="cv2-modal-body">
      {error && <div className="cv2-alert error">{error}</div>}
      <section className={`cv2-bonus-option ${bonificacao ? 'selected' : ''}`}>
        <div><strong>Frete bonificado</strong><p>{bonificacao ? 'Esta carga será identificada como bonificação, sem exigir CT-e ou orçamento.' : 'Não haverá documento para este frete? Marque como bonificação.'}</p></div>
        <button type="button" className="btn" aria-pressed={bonificacao} disabled={saving || loading || (!bonificacao && bonusConflict)} onClick={()=>{resetSearch();setBonificacao(value=>!value);}}>{bonificacao ? '✓ Bonificação marcada' : 'Marcar bonificação'}</button>
        {bonusConflict && <small>Para marcar como bonificação, desvincule os CT-es e orçamentos e limpe a seleção da pesquisa.</small>}
      </section>
      {!bonificacao && <>
      <div className="cv2-cte-modes" aria-label="Forma de pesquisa">
        <button type="button" className="btn" aria-pressed={!batch} disabled={saving} onClick={() => { resetSearch(); setBatch(false); }}>Número / chave</button>
        <button type="button" className="btn" aria-pressed={batch} disabled={saving} onClick={() => { resetSearch(); setBatch(true); }}>Placa e data</button>
      </div>
      <section className="cv2-cte-search-panel">
      <div className="cv2-cte-heading"><strong>{batch ? "Encontre os documentos da viagem" : "Localize um documento"}</strong><p>{batch ? "Busque pela placa do veículo e pelo dia de emissão no ERP." : "Informe o número ou a chave para adicionar um CT-e ou orçamento."}</p></div>
      {batch ? <div className="cv2-cte-filters">
        <Cv2Autocomplete label="Placa" value={placa} disabled={saving} placeholder="Digite a placa"
          search={window.RB_API.searchViagemPlacas}
          onChange={value => { resetSearch(); setPlaca(value.toUpperCase()); }}
          onSelect={item => { resetSearch(); setPlaca(item.placa); }}
          renderOption={item => <div className="cv2-vehicle-option"><strong>{item.placa}</strong><span>{item.ownershipType === "FROTA" ? "FROTA" : "TERCEIRO"}</span><em>{item.motorista || item.veiculo || "Sem motorista vinculado"}</em></div>} />
        <Cv2Field label="Data de emissão"><input aria-label="Data de emissão" type="date" value={data} disabled={saving} onChange={e => { resetSearch(); setData(e.target.value); }} /></Cv2Field>
        <button type="button" className="btn primary" disabled={loading || saving} onClick={() => search()}>{loading ? "Buscando..." : "Pesquisar"}</button>
      </div> : <Cv2Field label="Número ou chave do CT-e / orçamento no ERP">
        <div className="cv2-search-row"><input value={query} disabled={saving} onChange={(e) => { resetSearch(); setQuery(e.target.value); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); search(); } }} placeholder="Ex.: 4030" /><button type="button" className="btn primary" onClick={() => search()} disabled={loading || saving}>{loading ? "Buscando..." : "Pesquisar"}</button></div>
      </Cv2Field>}
      <p className="cv2-cte-hint">As NF-es entram automaticamente. Os documentos já vinculados serão mantidos.</p>
      </section>
      {searched && !loading && !results.length && <div role="status" className="cv2-alert info">Nenhum documento ativo encontrado. Confira {batch ? "a placa e a data de emissão" : "o número ou a chave"} no ERP.</div>}
      {batch && !!results.length && <div className="cv2-cte-selection-actions">
        <button type="button" className="btn" disabled={saving || loading} onClick={() => setSelected(results.filter(item => !documents.some(doc => same(doc, item))))}>Selecionar todos os resultados carregados</button>
        <button type="button" className="btn" disabled={saving || loading} onClick={() => setSelected([])}>Limpar seleção</button>
      </div>}
      {batch && <p className="cv2-cte-count" role="status">{selected.length} selecionado(s) para vincular · {results.length} resultado(s) carregado(s)</p>}
      <div className="cv2-cte-results">
      {results.map((item) => <button type="button" className="cv2-cte-result" role={batch ? "checkbox" : undefined} aria-checked={batch ? selected.some(doc => same(doc, item)) || documents.some(doc => same(doc, item)) : undefined} disabled={saving || loading || (batch && documents.some(doc => same(doc, item)))} key={`${item.tipo}-${item.empresa}-${item.serie}-${item.numero}`} onClick={() => batch ? setSelected(current => current.some(doc => same(doc, item)) ? current.filter(doc => !same(doc, item)) : [...current, item]) : select(item)}>
        {batch && <span aria-hidden="true">{documents.some(doc => same(doc, item)) ? "Já vinculado" : selected.some(doc => same(doc, item)) ? "☑" : "☐"}</span>}
        <div><strong>{item.tipo || "CT-e"} {item.numero}{item.serie ? ` · Série ${item.serie}` : ""}{item.empresa ? ` · Empresa ${item.empresa}` : ""}</strong><span>Tomador: {item.cliente || "Não informado"}{item.emissao ? ` · Emissão ${cv2Date(item.emissao)}` : ""}</span></div><div><span>{item.placa || "Sem placa"}</span><b>{(item.notas || []).length} NF-e</b></div>
      </button>)}
      </div>
      {hasMore && <button type="button" className="btn" disabled={loading || saving} onClick={() => search(true)}>{loading ? "Buscando..." : "Carregar mais resultados"}</button>}
      </>}
      <div className="cv2-doc-list"><b>Documentos da carga · {documents.filter(cv2IsTransportDocument).length} CT-e(s) / orçamento(s)</b>
        {!documents.length && <span className="cv2-cte-empty">{bonificacao ? 'Frete bonificado · sem documento' : 'Nenhum documento selecionado.'}<small>{bonificacao ? 'Salve para aplicar a bonificação à carga e atualizar a situação da viagem.' : 'Pesquise acima para adicionar os documentos desta carga.'}</small></span>}
        {documents.map((doc, index) => <div key={`${doc.tipo}-${doc.numero}-${index}`}><span className="cv2-doc-type">{doc.tipo}</span><strong>{doc.numero || "Sem número"}{doc.serie ? ` · Série ${doc.serie}` : ""}{doc.empresa ? ` · Empresa ${doc.empresa}` : ""}</strong><small>{doc.chave ? `Chave ${doc.chave}` : doc.observacoes}</small><button type="button" disabled={saving} aria-label={`Desvincular ${doc.tipo} ${doc.numero}${doc.serie ? ` série ${doc.serie}` : ""}${doc.empresa ? ` empresa ${doc.empresa}` : ""}`} onClick={() => setDocuments(current => current.filter((_, i) => i !== index))}>Desvincular</button></div>)}
      </div>
      {!!removedDocuments.length && <div className="cv2-alert info" role="status"><b>Vínculos que serão removidos ao salvar:</b> {removedDocuments.map(doc => `${doc.tipo} ${doc.numero || "sem número"}`).join(', ')}.<p>A carga e a viagem serão mantidas. Os documentos e títulos no ERP não serão alterados. As NF-es permanecem vinculadas até que você as remova individualmente.</p><button type="button" className="btn" disabled={saving} onClick={() => setDocuments(current => [...current, ...removedDocuments])}>Desfazer remoções</button></div>}
    </div>
    <footer className="cv2-modal-actions"><button type="button" className="btn" disabled={saving} onClick={onClose}>Cancelar</button><button type="button" className="btn primary" onClick={save} disabled={saving || loading || (bonificacao && bonusConflict) || (!bonificacao && !bonusChanged && !documents.length && !removedDocuments.length && !selected.length)}>{saving ? "Salvando..." : bonificacao ? "Salvar bonificação" : bonusChanged || removedDocuments.length ? "Salvar alterações" : "Vincular documentos"}</button></footer>
  </Cv2Modal>;
}

export function Cv2DeleteModal({ type, item, onClose, onDeleted }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const isTrip = type === "viagem";
  const remove = async () => {
    if (saving) return;
    setSaving(true); setError("");
    try {
      if (isTrip) await window.RB_API.deleteViagemV2(item.id);
      else await window.RB_API.deleteCargaV2(item.id);
      onDeleted();
    } catch (err) { setError(cv2Error(err)); }
    finally { setSaving(false); }
  };
  return <Cv2Modal title={`Excluir ${isTrip ? "viagem" : "carga"}`} subtitle={isTrip ? item.numero : item.codigo} onClose={onClose}>
    <div className="cv2-modal-body">
      {error && <div className="cv2-alert error">{error}</div>}
      <div className="cv2-delete-message"><b>Tem certeza que deseja excluir?</b>
        <p>{isTrip
          ? "As cargas vinculadas voltarão para Somente carga e poderão ser programadas novamente."
          : "A carga e seus documentos serão removidos desta nova tela. Cargas vinculadas precisam ter a viagem excluída primeiro."}</p>
      </div>
    </div>
    <footer className="cv2-modal-actions"><button className="btn" onClick={onClose}>Cancelar</button><button className="btn danger" onClick={remove} disabled={saving}>{saving ? "Excluindo..." : "Sim, excluir"}</button></footer>
  </Cv2Modal>;
}

const cv2Escape = (value) => String(value ?? "—").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char]));
const cv2Route = (item) => `${[item.origem, item.ufOrigem].filter(Boolean).join("/") || "—"} → ${[item.destino, item.ufDestino].filter(Boolean).join("/") || "—"}`;
const cv2PrintCell = (label, value, detail = "") => `<div class="cell"><span>${cv2Escape(label)}</span><b>${cv2Escape(value || "—")}</b>${detail ? `<small>${cv2Escape(detail)}</small>` : ""}</div>`;
const cv2CteNumbers = (carga) => carga.bonificacao ? "Bonificação" : (carga.documentos || [])
  .filter(cv2IsTransportDocument)
  .map((doc) => `${doc.tipo === "Orçamento" ? "Orç. " : ""}${String(doc.numero || "").trim()}`)
  .filter(Boolean)
  .join(", ");

const cv2ErpLabel = doc => doc?.tipo === "viagem_frota" ? "Viagem frota" : "Carta frete";
function cv2PrintSheet({ title, code, route, metrics = [], sections = [], rows = [], rowsTitle = "Cargas vinculadas", notes = "", manualDocument = false, documentoErp = null, signatures = true }) {
  const metricHtml = metrics.map((item) => cv2PrintCell(item.label, item.value)).join("");
  const sectionHtml = sections.map((section) => `<section><h2>${cv2Escape(section.title)}</h2><div class="data-grid">${section.items.map((item) => cv2PrintCell(item.label, item.value, item.detail)).join("")}</div></section>`).join("");
  const tableHtml = rows.length ? `<section class="loads-section"><h2>${cv2Escape(rowsTitle)}</h2><table><colgroup><col class="col-load"><col class="col-client"><col class="col-delivery"><col class="col-payer"><col class="col-cte"><col class="col-weight"><col class="col-value"></colgroup><thead><tr><th scope="col">Carga</th><th scope="col">Cliente (coleta)</th><th scope="col">Entrega</th><th scope="col">Tomador</th><th scope="col">CT-e</th><th scope="col">Peso / vol.</th><th scope="col">Valor</th></tr></thead><tbody>${rows.map((carga) => { const cte = cv2CteNumbers(carga); return `<tr><td><b>${cv2Escape(carga.codigo)}</b></td><td><b>${cv2Escape(carga.cliente || "—")}</b><small>${cv2Escape([carga.origem, carga.ufOrigem].filter(Boolean).join("/") || "—")}</small></td><td><b>${cv2Escape(carga.clienteFinal || "—")}</b><small>${cv2Escape([carga.destino, carga.ufDestino].filter(Boolean).join("/") || "—")}</small></td><td>${cv2Escape(carga.tomadorServico || "—")}</td><td class="cte-cell">${cte ? cv2Escape(cte) : '<span class="manual-entry">&nbsp;</span>'}</td><td class="weight-cell"><b>${cv2Escape(cv2Weight(carga.peso))}</b>${String(carga.material || "").trim() ? `<small class="load-material">${cv2Escape(carga.material)}</small>` : ""}${Number(carga.volumes) > 0 ? `<small class="load-volumes">Vol.: ${cv2Escape(formatVolumes(carga.volumes))}</small>` : ""}</td><td>${cv2Escape(cv2Money(carga.valorCliente))}</td></tr>`; }).join("")}</tbody></table></section>` : "";
  return `<main class="sheet"><header class="head"><div class="brand"><div class="logo">RODO<br>BACH</div><div><span class="eyebrow">${cv2Escape(title)}</span><div class="route">${cv2Escape(route)}</div></div></div><div class="code"><span class="eyebrow">NÚMERO</span><b>${cv2Escape(code)}</b></div>${manualDocument ? `<div class="code document"><span class="eyebrow">DOCUMENTO</span>${documentoErp ? `<b>${documentoErp.tipo === "viagem_frota" ? "V" : "C"}-${cv2Escape(documentoErp.numero)}</b>` : '<b>&nbsp;</b>'}</div>` : ""}</header><div class="metrics">${metricHtml}</div><div class="warning">TODA DOCUMENTAÇÃO DEVE SER LEGÍVEL · CONFERIR ANTES DE ENCAMINHAR PARA FATURAMENTO</div>${sectionHtml}${tableHtml}${notes ? `<section><h2>Observações</h2><p class="notes">${cv2Escape(notes)}</p></section>` : ""}${signatures ? '<div class="sign"><div>Responsável pela programação</div><div>Motorista</div></div>' : ""}</main>`;
}

function cv2OpenPrint(options, target) {
  const documents = Array.isArray(options) ? options : [options];
  const title = documents.length > 1 ? `Cargas (${documents.length})` : documents[0].title;
  const popup = target || window.open("", "_blank", "width=980,height=760");
  if (!popup) {
    window.alert("O navegador bloqueou a janela de impressão. Permita pop-ups para este site e tente novamente.");
    return;
  }
  popup.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${cv2Escape(title)}</title><style>
    *{box-sizing:border-box}body{margin:0;background:#eef1f5;color:#111827;font:11px Arial,sans-serif}.toolbar{position:sticky;top:0;display:flex;justify-content:flex-end;gap:8px;padding:10px 18px;background:#111827}.toolbar button{border:0;border-radius:5px;padding:9px 14px;cursor:pointer}.toolbar .primary{background:#1e3a8a;color:white}.sheet{width:190mm;min-height:270mm;margin:18px auto;background:#fff;border:1px solid #d1d5db}.head{display:flex;align-items:stretch;border-bottom:2px solid #111827}.brand{display:flex;align-items:center;gap:12px;flex:1;padding:11px 14px}.logo{display:grid;place-items:center;width:44px;height:44px;border-radius:4px;background:#1e3a8a;color:#fff;font-size:9px;font-weight:900;line-height:1.15;text-align:center}.eyebrow,.cell span{display:block;color:#6b7280;font-size:8px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}.route{margin-top:3px;font-size:14px;font-weight:700}.code{display:grid;place-items:center;min-width:88px;padding:10px 12px;border-left:2px solid #111827;text-align:center}.code b{display:block;margin-top:4px;font-size:13px}.code.document{min-width:105px;max-width:145px;overflow-wrap:anywhere}.code.document small{font-size:8px;color:#4b5563;margin-top:4px}.code.document b{min-width:78px;min-height:18px;border-bottom:1px solid #9ca3af}.metrics,.data-grid{display:grid;grid-template-columns:repeat(4,1fr)}.metrics{border-bottom:1px solid #d1d5db}.cell{min-width:0;overflow-wrap:anywhere;min-height:50px;padding:9px 12px;border-right:1px solid #e5e7eb;border-bottom:1px solid #e5e7eb}.cell b{display:block;margin-top:4px;font-size:11.5px;line-height:1.35}.warning{padding:5px 12px;border-bottom:1px solid #d1d5db;background:#f9fafb;text-align:center;font-size:8px;font-weight:700;letter-spacing:.04em}section{padding:12px 14px 0}section h2{margin:0;padding-bottom:6px;border-bottom:1px solid #d1d5db;font-size:9px;letter-spacing:.06em;text-transform:uppercase}.data-grid{margin-top:7px}.data-grid .cell:nth-child(4n){border-right:0}table{width:100%;table-layout:fixed;border-collapse:collapse;margin-top:7px}.col-load{width:9%}.col-client{width:22%}.col-delivery{width:22%}.col-payer{width:20%}.col-cte{width:7%}.col-weight{width:10%}.col-value{width:10%}th,td{padding:8px 4px;border-bottom:1px solid #e5e7eb;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{font-size:7.5px;text-transform:uppercase;color:#4b5563}td{font-size:9px}.cell small{display:block;margin-top:4px;color:#6b7280;line-height:1.35}td small{display:block;margin-top:3px;color:#6b7280}.weight-cell b{font-size:9px}.weight-cell .load-material{font-size:8px;line-height:1.35;color:#374151}.weight-cell .load-volumes{font-size:8px;line-height:1.3}.cte-cell .manual-entry{display:block;min-height:14px;border-bottom:1px solid #9ca3af}.notes{min-height:38px;white-space:pre-wrap}.sign{display:grid;grid-template-columns:1fr 1fr;gap:55px;margin:55px 22px 20px}.sign div{padding-top:6px;border-top:1px solid #4b5563;text-align:center;font-size:9px}
    @page{size:A4 portrait;margin:8mm}@media print{body{background:#fff}.toolbar{display:none}.sheet{width:100%;min-height:0;margin:0;border:0}section{break-inside:avoid}.loads-section{break-inside:auto}thead{display:table-header-group}tr{break-inside:avoid}.sheet + .sheet{break-before:page;page-break-before:always}}
  </style></head><body><div class="toolbar"><button id="close-print">Fechar</button><button class="primary" id="print-document">Imprimir</button></div>${documents.map(cv2PrintSheet).join("")}</body></html>`);
  popup.document.close();
  popup.document.getElementById("close-print")?.addEventListener("click", () => popup.close());
  popup.document.getElementById("print-document")?.addEventListener("click", () => popup.print());
}

function cv2LoadPrintData(carga) {
  return {
    title: "Romaneio de carga", code: carga.codigo, route: cv2Route(carga), rows: [carga], rowsTitle: "Dados da carga", notes: carga.observacoes, documentoErp: carga.documentoErp, manualDocument: true, signatures: false,
    metrics: [
      { label: "Data", value: cv2Date(carga.data) }, { label: "Valor da carga", value: cv2Money(carga.valorCliente) },
      { label: Number(carga.volumes) > 0 ? "Peso / volumes" : "Peso", value: `${cv2Weight(carga.peso)}${Number(carga.volumes) > 0 ? ` / ${formatVolumes(carga.volumes)} vol.` : ""}` }, { label: "Valor por tonelada", value: `${cv2Money(carga.valorTon)}/ton` },
    ],
    sections: [{ title: "Dados comerciais e operacionais", items: [
      { label: "Cliente (coleta)", value: carga.cliente, detail: [carga.origem, carga.ufOrigem].filter(Boolean).join("/") },
      { label: "Entrega", value: carga.clienteFinal, detail: [carga.destino, carga.ufDestino].filter(Boolean).join("/") },
      { label: "Tomador", value: carga.tomadorServico }, { label: "Material", value: carga.material },
      { label: "Condição de pagamento", value: carga.condicaoPagamento }, { label: "Responsável", value: carga.responsavel?.nome || "Não informado" },
      { label: "Viagem", value: carga.numeroViagem }, { label: "Placa / motorista", value: [carga.placa, carga.motorista].filter(Boolean).join(" · ") },
    ]}, ...(carga.paradas || []).map((stop, index) => ({ title: `Parada ${index + 1} · ${stop.tipo === "coleta" ? "Coleta" : "Entrega"}`, items: [
      { label: "Cliente/local", value: stop.cliente }, { label: "Cidade / UF", value: [stop.cidade, stop.uf].filter(Boolean).join("/") },
      { label: "Endereço", value: stop.endereco }, { label: "Nota fiscal", value: stop.nf }, { label: "Volumes", value: formatVolumes(stop.volumes) },
      { label: "Observações", value: stop.observacoes },
    ] }))],
  };
}

function cv2PrintLoad(carga) { cv2OpenPrint(cv2LoadPrintData(carga)); }

export function Cv2PrintLoadsButton({ ids = [], viagemId, children = "Imprimir cargas", disabled = false }) {
  const [printing, setPrinting] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);
  const print = async () => {
    if (busy.current) return;
    // Open during the click, before fetching, so browsers allow the preview.
    const popup = window.open("", "_blank", "width=980,height=760");
    if (!popup) { setError("O navegador bloqueou a impressão. Permita pop-ups e tente novamente."); return; }
    busy.current = true; setPrinting(true); setError("");
    popup.document.write('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Preparando impressão</title><body><p role="status">Carregando as cargas para impressão…</p></body></html>');
    popup.document.close();
    try {
      const selected = viagemId ? (await window.RB_API.getViagemV2(viagemId)).cargas.map(carga => carga.id) : ids;
      const uniqueIds = [...new Set(selected)];
      if (!uniqueIds.length) throw new Error("Nenhuma carga disponível para impressão.");
      const loads = new Array(uniqueIds.length);
      let cursor = 0;
      let failure;
      await Promise.all(Array.from({ length: Math.min(4, uniqueIds.length) }, async () => {
        while (cursor < uniqueIds.length && !failure) {
          const index = cursor++;
          try { loads[index] = await window.RB_API.getCargaV2(uniqueIds[index]); }
          catch (err) { failure = err; }
        }
      }));
      if (failure) throw failure;
      if (popup.closed) return;
      popup.document.open?.();
      cv2OpenPrint(loads.map(cv2LoadPrintData), popup);
    } catch (err) {
      const message = `Não foi possível preparar todas as cargas. ${cv2Error(err)} Tente novamente.`;
      setError(message);
      if (!popup.closed) {
        popup.document.open?.();
        popup.document.write(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Impressão não concluída</title><body><p>${cv2Escape(message)}</p><p>Feche esta janela e tente novamente na tela de cargas.</p></body></html>`);
        popup.document.close();
      }
    } finally { busy.current = false; setPrinting(false); }
  };
  return <><button type="button" className="btn" disabled={disabled || printing || (!viagemId && !ids.length)} onClick={print}>{printing ? "Preparando impressão…" : children}</button>{error && <span className="cv2-print-error" role="alert">{error}</span>}</>;
}

function cv2PrintTrip(viagem) {
  const cargas = viagem.cargas || [];
  const volumes = volumesSummary(cargas);
  cv2OpenPrint({
    title: "Romaneio de viagem", code: viagem.numero, route: cargas.length ? cv2Route(cargas[0]) : "Rota não definida", rows: cargas, notes: viagem.observacoes, documentoErp: viagem.documentoErp, manualDocument: true, signatures: false,
    metrics: [
      { label: "Data", value: cv2Date(viagem.data) }, { label: "Valor das cargas", value: cv2Money(cargas.reduce((sum, carga) => sum + carga.valorCliente, 0)) },
      { label: volumes.total > 0 ? "Peso / volumes totais" : "Peso total", value: `${cv2Weight(cargas.reduce((sum, carga) => sum + carga.peso, 0))}${volumes.total > 0 ? ` / ${volumes.text} vol.` : ""}` }, { label: "KM da viagem", value: viagem.km ? `${Number(viagem.km).toLocaleString("pt-BR")} km` : "—" },
    ],
    sections: [{ title: "Motorista e pagamento", items: [
      { label: "Motorista", value: viagem.motorista }, { label: "Placa do veículo", value: viagem.placa },
      { label: "Celular", value: viagem.numeroMotorista }, { label: "CNH", value: viagem.cnh },
      { label: "ANTT / RNTRC", value: viagem.antt }, { label: "Valor motorista", value: cv2Money(viagem.valorMotorista) },
      { label: "Conta depósito", value: viagem.contaDeposito }, { label: "Chave PIX", value: viagem.chavePix },
    ]}],
  });
}

export function Cv2ItineraryButton({ viagemId, disabled=false }) {
  const [open,setOpen]=useState(false);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  const [report,setReport]=useState(null);
  const [saveStatus,setSaveStatus]=useState('');
  const [saveError,setSaveError]=useState('');
  const pendingSave=useRef(null);
  const lastQueued=useRef('');
  const savedSnapshot=useRef('');
  const saveItinerary=React.useCallback(stops=>{
    const itinerary=serializeItinerary(stops);
    const snapshot=JSON.stringify(itinerary);
    lastQueued.current=snapshot;
    setSaveStatus('saving');setSaveError('');
    const task=Promise.resolve(pendingSave.current).then(()=>window.RB_API.saveViagemItinerario(viagemId,itinerary)).then(()=>{
      savedSnapshot.current=snapshot;
      if(pendingSave.current===task){setSaveStatus('saved');setSaveError('');}
      return true;
    },err=>{
      if(pendingSave.current===task){setSaveStatus('error');setSaveError(cv2Error(err));}
      return false;
    });
    pendingSave.current=task;
    return task;
  },[viagemId]);
  useEffect(()=>{
    if(report && JSON.stringify(serializeItinerary(report.stops))!==lastQueued.current)saveItinerary(report.stops);
  },[report,saveItinerary]);
  useEffect(()=>{
    const warn=event=>{
      if(lastQueued.current!==savedSnapshot.current){event.preventDefault();event.returnValue='';}
    };
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[]);
  const [extraDraft,setExtraDraft]=useState(null);
  const [extraCatalog,setExtraCatalog]=useState([]);
  const [catalogError,setCatalogError]=useState('');
  const [catalogLoading,setCatalogLoading]=useState(false);
  const [savingExtra,setSavingExtra]=useState(false);
  const extraBusy=useRef(false);
  const catalogKey=value=>value.trim().replace(/\s+/g,' ').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');
  const matchingExtra=extraDraft&&extraCatalog.find(item=>catalogKey(item.description)===catalogKey(extraDraft.description));
  const suggestions=extraDraft?extraCatalog.filter(item=>catalogKey(item.description).includes(catalogKey(extraDraft.description))).slice(0,8):[];
  const extraSequence=useRef(0);
  const version=useRef(0);
  useEffect(()=>()=>{version.current++;},[]);
  const close=async()=>{
    if(extraBusy.current)return;
    let pending;
    do {
      pending=pendingSave.current;
      if(pending && !(await pending))return;
    } while(pending!==pendingSave.current);
    version.current++;setOpen(false);setLoading(false);
  };
  const loadCatalog=async(current=version.current)=>{
    setCatalogLoading(true);setCatalogError('');
    try { const items=await window.RB_API.listItineraryExtras();if(current===version.current)setExtraCatalog(items); }
    catch(err){if(current===version.current)setCatalogError(`Não foi possível consultar os itens. ${cv2Error(err)}`);}
    finally{if(current===version.current)setCatalogLoading(false);}
  };
  const prepare=async()=>{
    const current=++version.current;
    setOpen(true);setLoading(true);setError("");setReport(null);setExtraDraft(null);
    setSaveStatus('');setSaveError('');pendingSave.current=null;
    setSavingExtra(false);setExtraCatalog([]);loadCatalog(current);
    try {
      const trip=await window.RB_API.getViagemV2(viagemId);
      const ids=[...new Set((trip.cargas||[]).map(load=>load.id))];
      if(!ids.length)throw new Error("Esta viagem não possui cargas vinculadas.");
      const loads=new Array(ids.length);let cursor=0;
      await Promise.all(Array.from({length:Math.min(4,ids.length)},async()=>{
        while(cursor<ids.length && current===version.current){const index=cursor++;loads[index]=await window.RB_API.getCargaV2(ids[index]);}
      }));
      if(current===version.current){
        const stops=buildItinerary(loads,trip.itinerario);
        lastQueued.current=savedSnapshot.current=JSON.stringify(serializeItinerary(stops));
        setReport({trip,loads,stops});
      }
    }catch(err){if(current===version.current)setError(cv2Error(err));}
    finally{if(current===version.current)setLoading(false);}
  };
  const move=(id,target)=>setReport(current=>{
    if(!current || !Number.isInteger(target) || target<0 || target>=current.stops.length)return current;
    const index=current.stops.findIndex(stop=>stop.id===id);
    if(index<0 || index===target)return current;
    const stops=[...current.stops];
    const [stop]=stops.splice(index,1);
    stops.splice(target,0,stop);
    return {...current,stops:stops.map(stop=>({...stop,reviewed:false}))};
  });
  const addExtra=async event=>{
    event.preventDefault();
    const quantity=Number(extraDraft.quantity);
    if(!extraDraft.description.trim() || !Number.isSafeInteger(quantity) || quantity<1 || !report.stops.some(stop=>stop.id===extraDraft.stopId))return;
    if(extraBusy.current)return;
    extraBusy.current=true;setSavingExtra(true);setCatalogError('');
    const currentVersion=version.current;
    try {
      const item=await window.RB_API.saveItineraryExtra(extraDraft.description);
      if(currentVersion!==version.current)return;
      const extra={id:`${Date.now()}-${++extraSequence.current}`,catalogId:String(item.id),description:item.description,quantity};
      setExtraCatalog(items=>items.some(existing=>existing.id===item.id)?items:[...items,item]);
      setReport(current=>({...current,stops:current.stops.map(stop=>{
        if(stop.id!==extraDraft.stopId)return stop;
        const extras=stop.extras||[];
        const existing=extras.find(entry=>entry.catalogId===String(item.id));
        return {...stop,reviewed:false,extras:existing?extras.map(entry=>entry.id===existing.id?{...entry,quantity:entry.quantity+quantity}:entry):[...extras,extra]};
      })}));
      setExtraDraft(null);
    } catch(err) { if(currentVersion===version.current)setCatalogError(`Não foi possível incluir o item. ${cv2Error(err)}`); }
    finally {extraBusy.current=false;if(currentVersion===version.current)setSavingExtra(false);}
  };
  const removeExtra=(stopId,extraId)=>setReport(current=>({...current,stops:current.stops.map(stop=>stop.id===stopId?{...stop,reviewed:false,extras:stop.extras.filter(extra=>extra.id!==extraId)}:stop)}));
  const reviewed=report?.stops.filter(stop=>stop.reviewed).length||0;
  const progress=report?Math.round(reviewed/report.stops.length*100):0;
  const extraCount=report?.stops.reduce((total,stop)=>total+(stop.extras||[]).reduce((sum,extra)=>sum+extra.quantity,0),0)||0;
  const toggleReview=id=>setReport(current=>({...current,stops:current.stops.map(stop=>stop.id===id?{...stop,reviewed:!stop.reviewed}:stop)}));
  const print=()=>{
    const popup=window.open("","_blank","width=980,height=760");
    if(!popup){setError("Permita pop-ups para abrir a impressão.");return;}
    popup.document.write(itineraryHtml(report.trip,report.loads,report.stops));popup.document.close();
    popup.document.getElementById("print-document")?.addEventListener("click",()=>popup.print());
    popup.document.getElementById("close-print")?.addEventListener("click",()=>popup.close());
  };
  return <><button className="btn" disabled={disabled||loading} onClick={prepare}>Itinerário / conferência</button>{open && <Cv2Modal title="Itinerário de conferência" subtitle="Organize a sequência de atendimento antes de imprimir" onClose={close} wide portal className="cv2-itinerary-modal">
    <div className="cv2-modal-body cv2-journey">
      {saveStatus==='saving' && <p role="status">Salvando itinerário…</p>}
      {saveStatus==='saved' && <p role="status">Itinerário salvo.</p>}
      {saveError && <div className="cv2-alert error" role="alert">Não foi possível salvar o itinerário. {saveError} <button className="btn" onClick={()=>saveItinerary(report.stops)}>Salvar novamente</button></div>}
      {error && <div className="cv2-alert error" role="alert">{error}<button className="btn" onClick={prepare}>Tentar novamente</button></div>}
      {loading && <p role="status">Carregando volumes e paradas das cargas…</p>}
      {report && <><section className={`cv2-journey-hero ${progress===100?'complete':''}`}>
        <div className="cv2-journey-heading"><div><span className="cv2-journey-eyebrow">PREPARAÇÃO DA ROTA</span><h3>{progress===100?'Rota revisada. Próxima etapa: imprimir!':'Cada parada, tudo no lugar.'}</h3><p>{report.trip.numero} · {report.trip.placa}</p></div><div className="cv2-journey-score" style={{'--progress':`${progress}%`}}><span>{progress}<small>% revisado</small></span></div></div>
        <div className="cv2-journey-stats"><span><strong>{report.stops.filter(stop=>stop.tipo==='coleta').length}</strong> coletas</span><span><strong>{report.stops.filter(stop=>stop.tipo==='entrega').length}</strong> entregas</span><span><strong>{extraCount}</strong> volumes extras</span></div>
        <div className="cv2-journey-progress-label" aria-live="polite"><span>{reviewed} de {report.stops.length} paradas revisadas</span><span>{progress===100?'✓ Revisão concluída':'Sua missão: revisar a sequência'}</span></div>
        <div className="cv2-journey-progress" role="progressbar" aria-label="Progresso da revisão" aria-valuemin={0} aria-valuemax={report.stops.length} aria-valuenow={reviewed}><span style={{width:`${progress}%`}} /></div>
        <p className="cv2-journey-note">As alterações são salvas automaticamente na viagem. A revisão é opcional e não confirma coleta ou entrega.</p>
      </section>
        <div className="cv2-journey-volumes"><span>Volumes previstos: <strong>{volumesSummary(report.loads).text}</strong></span><small>Quantidades conferidas serão preenchidas no papel.</small></div>
        <div className="cv2-itinerary-extras">
          <div className="cv2-extra-heading"><div><span className="cv2-journey-eyebrow">KIT DA VIAGEM</span><h4>Algo mais para levar?</h4><span>Máquina de cartão, documentos ou outros itens.</span></div><button type="button" className="btn" disabled={!!extraDraft} onClick={()=>setExtraDraft({description:'',quantity:'1',stopId:report.stops.find(stop=>stop.tipo==='entrega')?.id||report.stops[0]?.id})}>Adicionar volume extra</button></div>
          <p className="cv2-cte-hint">Os nomes ficam salvos para as próximas viagens. Quantidades e paradas ficam salvas neste itinerário.</p>
          {catalogError && <div role="alert" className="cv2-catalog-message">{catalogError} <button type="button" className="btn" onClick={()=>loadCatalog()}>Consultar novamente</button></div>}
          {extraDraft && <form className="cv2-extra-form" onSubmit={addExtra}>
            <div className="cv2-extra-description"><label>Descrição do volume extra<input required disabled={savingExtra} autoComplete="off" maxLength={200} placeholder="Digite para buscar ou cadastrar" value={extraDraft.description} onChange={event=>setExtraDraft({...extraDraft,description:event.target.value})} /></label>
              <div className="cv2-catalog-hint" aria-live="polite">{catalogLoading?'Consultando itens cadastrados…':matchingExtra?'✓ Item já cadastrado. Vamos reutilizar este nome.':extraDraft.description.trim()?'Novo item: será cadastrado ao incluir.':'Escolha um item cadastrado ou escreva um novo nome.'}</div>
              {!!suggestions.length && <div className="cv2-extra-suggestions" role="group" aria-label="Itens já cadastrados">{suggestions.map(item=><button type="button" className="btn" key={item.id} disabled={savingExtra} onClick={()=>setExtraDraft({...extraDraft,description:item.description})}>{item.description}</button>)}</div>}
            </div>
            <label className="cv2-extra-quantity">Quantidade extra<input disabled={savingExtra} required type="number" min="1" max={Number.MAX_SAFE_INTEGER} step="1" value={extraDraft.quantity} onChange={event=>setExtraDraft({...extraDraft,quantity:event.target.value})} /></label>
            <label className="cv2-extra-stop">Parada do volume extra<select disabled={savingExtra} required value={extraDraft.stopId} onChange={event=>setExtraDraft({...extraDraft,stopId:event.target.value})}>{report.stops.map((stop,index)=><option key={stop.id} value={stop.id}>{index+1}. {stop.tipo==='coleta'?'Coleta':'Entrega'} · {stop.cliente||'Local não informado'} · {stop.carga}</option>)}</select></label>
            <div className="cv2-extra-actions"><button type="submit" className="btn primary" disabled={!extraDraft.description.trim()||savingExtra||catalogLoading}>{savingExtra?'Incluindo…':'Incluir extra'}</button><button type="button" className="btn" disabled={savingExtra} onClick={()=>setExtraDraft(null)}>Cancelar</button></div>
          </form>}
        </div>
        <div className="cv2-journey-route-title"><h4>Etapas da rota</h4><span>Organize · revise · imprima</span></div>
        <p id="cv2-itinerary-order-help" className="cv2-cte-hint">Use as setas ou altere o número da posição. Marque cada parada após revisar seus dados.</p>
        <ol className="cv2-itinerary-list">{report.stops.map((stop,index)=><li className={`cv2-journey-stop ${stop.tipo} ${stop.reviewed?'reviewed':''}`} key={stop.id}><input key={index} className="cv2-itinerary-position" type="number" min="1" max={report.stops.length} step="1" defaultValue={index+1} aria-label={`Posição da parada ${index+1}`} aria-describedby="cv2-itinerary-order-help" onFocus={event=>event.target.select()} onBlur={event=>{
          const target=Number(event.target.value);
          event.target.value=String(index+1);
          if(Number.isInteger(target) && target>=1 && target<=report.stops.length)move(stop.id,target-1);
        }} onKeyDown={event=>{
          if(event.key==='Enter'){event.preventDefault();event.currentTarget.blur();}
          if(event.key==='Escape'){event.preventDefault();event.stopPropagation();event.currentTarget.value=String(index+1);event.currentTarget.blur();}
        }} /><div className="cv2-stop-details"><b>{stop.tipo==='coleta'?'Coleta':'Entrega'} · {stop.cliente||'Local não informado'}</b><small>{stop.carga} · {[stop.cidade,stop.uf].filter(Boolean).join('/')} · {stop.volumes==null?'Volumes a distribuir':`${formatVolumes(stop.volumes)} volume(s)`}</small>{stop.endereco && <small>{stop.endereco}</small>}{(stop.extras||[]).map(extra=><div className="cv2-extra-item" key={extra.id}><span>Extra: {extra.description} · {formatVolumes(extra.quantity)} volume(s)</span><button type="button" className="btn" aria-label={`Remover extra ${extra.description}`} onClick={()=>removeExtra(stop.id,extra.id)}>Remover</button></div>)}</div><div className="cv2-stop-controls"><button type="button" className="btn cv2-review-button" aria-pressed={!!stop.reviewed} aria-label={`Revisar parada ${index+1}`} onClick={()=>toggleReview(stop.id)}>{stop.reviewed?"✓ Revisada":"Revisar"}</button><button className="btn" aria-label={`Subir parada ${index+1}`} disabled={index===0} onClick={()=>move(stop.id,index-1)}>↑</button><button className="btn" aria-label={`Descer parada ${index+1}`} disabled={index===report.stops.length-1} onClick={()=>move(stop.id,index+1)}>↓</button></div></li>)}</ol>
      </>}
    </div><footer className="cv2-modal-actions"><button className="btn" onClick={close}>Fechar</button><button className="btn primary" disabled={!report||loading||!!extraDraft} onClick={print}>Imprimir itinerário</button></footer>
  </Cv2Modal>}</>;
}

export function Cv2ErpDocumentModal({ viagem, onClose, onSaved }) {
  const [numero,setNumero] = useState("");
  const [data,setData] = useState("");
  const [results,setResults] = useState([]);
  const [selected,setSelected] = useState(viagem.documentoErp || null);
  const [loading,setLoading] = useState(false);
  const [saving,setSaving] = useState(false);
  const [searched,setSearched] = useState(false);
  const [page,setPage] = useState(0);
  const [hasMore,setHasMore] = useState(false);
  const [error,setError] = useState("");
  const version = useRef(0);
  useEffect(()=>()=>{version.current++;},[]);
  const reset = () => { version.current++; setResults([]); setSearched(false); setLoading(false); setHasMore(false); };
  const same = (a,b) => a && b && a.tipo===b.tipo && a.numero===b.numero && a.empresa===b.empresa && a.serie===b.serie;
  const search = async (more=false) => {
    const current=++version.current;
    setLoading(true); setError("");
    if (!more) {setResults([]);setSearched(false);}
    try {
      const response=await window.RB_API.searchViagemDocumentosErp(viagem.id,{numero,data,page:more?page+1:1});
      if(current!==version.current)return;
      setResults(items=>more?[...items,...response.items.filter(item=>!items.some(existing=>same(existing,item)))]:response.items);
      setPage(response.page);setHasMore(response.hasMore);setSearched(true);
    } catch(err) {if(current===version.current)setError(cv2Error(err));}
    finally {if(current===version.current)setLoading(false);}
  };
  const save = async () => {
    setSaving(true);setError("");
    try { const result=await window.RB_API.saveViagemDocumentoErp(viagem.id,selected); onSaved(result.documentoErp); }
    catch(err){setError(cv2Error(err));}
    finally{setSaving(false);}
  };
  const ownership=String(viagem.tipoPropriedade || "").toUpperCase();
  const classified=["FROTA","TERCEIRO"].includes(ownership);
  const label=ownership === "FROTA" ? "Viagem frota" : "Carta frete";
  return <Cv2Modal className="cv2-cte-modal cv2-erp-modal" title="Vincular documento da viagem" subtitle={`${viagem.numero} · Consulta no ERP`} onClose={()=>{if(!saving)onClose();}}>
    <div className="cv2-modal-body">
      {error && <div className="cv2-alert error" role="alert">{error}</div>}
      <div className="cv2-erp-vehicle">
        <div className="cv2-erp-plate"><small>VEÍCULO</small><strong>{viagem.placa || "Sem placa"}</strong></div>
        <div className="cv2-erp-classification"><span className={`cv2-erp-badge ${ownership === "FROTA" ? "fleet" : "third"}`}>{classified ? ownership === "FROTA" ? "Frota própria" : "Veículo terceiro" : "Tipo não informado"}</span><p>{classified ? <>Consulta automática de <b>{ownership === "FROTA" ? "viagens da frota" : "cartas de frete"}</b></> : "Defina o tipo do veículo no cadastro da viagem para pesquisar."}</p></div>
      </div>
      <section className="cv2-cte-search-panel"><div className="cv2-cte-heading"><strong><span className="cv2-erp-step">1</span> Encontre o documento</strong><p>Pesquise os documentos desta placa. Use os filtros para refinar a consulta.</p></div>
        <div className="cv2-cte-filters">
          <Cv2Field label="Número (opcional)"><input aria-label="Número do documento" value={numero} disabled={saving} onChange={e=>{reset();setNumero(e.target.value);}} placeholder="Ex.: 12345" /></Cv2Field>
          <Cv2Field label={ownership === "FROTA" ? "Data de saída (opcional)" : "Data de emissão (opcional)"}><input aria-label="Data do documento" type="date" value={data} disabled={saving} onChange={e=>{reset();setData(e.target.value);}} /></Cv2Field>
          <button className="btn primary" disabled={loading||saving||!classified} onClick={()=>search()}>{loading?"Buscando...":"Pesquisar"}</button>
        </div>
      </section>
      {(loading || searched) && <div className="cv2-erp-results-heading" role="status"><strong>{loading ? "Consultando o ERP…" : `${results.length} documento(s) carregado(s)`}</strong><span>{loading ? "Aguarde a consulta" : "Escolha um documento abaixo"}</span></div>}
      {searched && !loading && !results.length && <div className="cv2-erp-empty"><strong>Nenhum documento encontrado</strong><span>Confira o número ou tente outra data para esta placa.</span></div>}
      <div className="cv2-cte-results" role="radiogroup" aria-label="Documentos disponíveis">{results.map(item=><button className="cv2-cte-result" role="radio" aria-checked={Boolean(same(item,selected))} disabled={saving} key={`${item.empresa}-${item.serie}-${item.numero}`} onClick={()=>setSelected(item)}>
        <div><strong>{label} {item.numero}</strong><span>Empresa {item.empresa}{item.serie?` · Série ${item.serie}`:""} · {cv2Date(item.data)}</span><span>{item.motorista || "Motorista não informado"}</span></div><div>{item.placa}<span>{same(item,selected)?"Selecionado":"Selecionar"}</span></div>
      </button>)}</div>
      {hasMore && <button className="btn" disabled={loading||saving} onClick={()=>search(true)}>Carregar mais resultados</button>}
      <section className={`cv2-erp-preview ${selected ? "has-document" : ""}`}>
        <div className="cv2-erp-preview-heading"><strong><span className="cv2-erp-step">2</span> Documento para impressão</strong><span>{selected ? "Pronto para salvar" : "Aguardando seleção"}</span></div>
        <div className="cv2-erp-preview-content"><div className="cv2-erp-paper" aria-hidden="true"><i /><i /><i /></div><div><strong>{selected ? `${cv2ErpLabel(selected)} ${selected.numero}` : "Selecione um documento na consulta"}</strong><p>{selected ? `Empresa ${selected.empresa}${selected.serie ? ` · Série ${selected.serie}` : ""} · ${selected.placa || viagem.placa}` : "O número aparecerá no campo Documento da viagem e das cargas."}</p></div>
          {selected && <button className="btn" disabled={saving} onClick={()=>setSelected(null)}>Remover vínculo</button>}
        </div>
      </section>
      <p className="cv2-cte-hint">O mesmo documento pode ser usado em várias viagens. Ao trocar a placa ou o tipo do veículo, vincule novamente.</p>
    </div>
    <footer className="cv2-modal-actions"><button className="btn" disabled={saving} onClick={onClose}>Cancelar</button><button className="btn primary" disabled={saving||loading||(!selected&&!viagem.documentoErp)} onClick={save}>{saving?"Salvando...":"Salvar vínculo"}</button></footer>
  </Cv2Modal>;
}

export function Cv2TripDetails({ viagem: initialViagem, onClose, onLinkCte, onDuplicateCarga }) {
  const [viagem,setViagem]=useState(initialViagem);
  const [linking,setLinking]=useState(false);
  const [historyCarga,setHistoryCarga]=useState(null);
  const [auditEntity,setAuditEntity]=useState(null);
  useEffect(()=>setViagem(initialViagem),[initialViagem]);
  if(auditEntity) return <Cv2Modal wide title="Auditoria de alterações" onClose={()=>setAuditEntity(null)}><div className="cv2-modal-body"><OperationHistory entity={auditEntity.entity} id={auditEntity.id}/></div></Cv2Modal>;
  if(historyCarga) return <Cv2Modal wide title={`Histórico de valores · ${historyCarga.codigo}`} onClose={()=>setHistoryCarga(null)}><div className="cv2-modal-body"><CargaHistoricoValores id={historyCarga.id}/></div></Cv2Modal>;
  if(linking) return <Cv2ErpDocumentModal viagem={viagem} onClose={()=>setLinking(false)} onSaved={documentoErp=>{setViagem(current=>({...current,documentoErp}));setLinking(false);}} />;
  return <Cv2Modal title={`Viagem ${viagem.numero}`} subtitle={`${cv2Date(viagem.data)} · ${viagem.placa || "Sem placa"}`} onClose={onClose} wide>
    <div className="cv2-modal-body">
      <section className="cv2-delivery-forecast" aria-label="Data prevista de carregamento">
        <span>Data prevista de carregamento</span>
        {viagem.previsaoCarregamento ? <ForecastBadge item={{previsao:viagem.previsaoCarregamento,alerta:viagem.alertaCarregamento}}/> : <strong>Não informada</strong>}
        <small>Opcional · Horário de Brasília</small>
      </section>
      <section className="cv2-delivery-forecast" aria-label="Data prevista de entrega">
        <span>Data prevista de entrega</span>
        {viagem.previsao ? <ForecastBadge item={viagem}/> : <strong>Não informada</strong>}
        <small>{viagem.previsao ? 'Horário de Brasília' : 'Informe a previsão ao editar a viagem.'}</small>
      </section>
      <button className="btn" onClick={()=>setAuditEntity({entity:"viagem",id:viagem.id})}>Auditoria da viagem</button>
      <ForecastHistory item={viagem}/>
      <div className="cv2-detail-grid"><div><span>Operação</span><Cv2Status value={viagem.situacao} vehicleLinked={Boolean(viagem.placa)} /></div><div><span>Financeiro</span><Cv2FinancialStatus value={viagem.financeiro} /></div><div><span>Motorista</span><b>{viagem.motorista || "—"}</b></div><div><span>KM previsto</span><b>{viagem.km ?? "—"}</b></div><div><span>ANTT / RNTRC</span><b>{viagem.antt || "—"}</b></div><div><span>Celular / CNH</span><b>{[viagem.numeroMotorista, viagem.cnh].filter(Boolean).join(" · ") || "—"}</b></div></div>
      <Cv2TripBilling financeiro={viagem.financeiro} />
      <section className="cv2-erp-link"><div><span>Documento para impressão</span><strong>{viagem.documentoErp ? `${cv2ErpLabel(viagem.documentoErp)} ${viagem.documentoErp.numero}` : "Viagem frota / carta frete não vinculada"}</strong><small>{viagem.documentoErp ? `Empresa ${viagem.documentoErp.empresa}${viagem.documentoErp.serie ? ` · Série ${viagem.documentoErp.serie}` : ""}` : "Consulte o ERP e selecione o documento desta placa."}</small></div><button className="btn primary" onClick={()=>setLinking(true)}>{viagem.documentoErp?"Gerenciar vínculo":"Vincular viagem / carta frete"}</button></section>
      <h3 className="cv2-subtitle">Cargas vinculadas</h3>
      <div className="cv2-linked-loads">{viagem.cargas.map((carga) => { const hasCte = (carga.documentos || []).some(cv2IsTransportDocument); return <div key={carga.id}><div><strong>{carga.codigo} · {carga.cliente}</strong><span>{carga.origem}/{carga.ufOrigem} → {carga.destino}/{carga.ufDestino}</span><small>{carga.bonificacao ? "Frete bonificado" : `CT-es: ${cv2CteNumbers(carga) || "Nenhum vinculado"}`}</small></div><div className="cv2-linked-statuses"><Cv2Status value={carga.status} /><Cv2FinancialStatus value={carga.financeiro} />{carga.status !== "nao_carregada" && <button className={`btn ${hasCte || carga.bonificacao || carga.status === "aguardando_viagem" ? "" : "primary"}`} onClick={() => onLinkCte(carga)}><Icon name="file" size={13} /> {carga.bonificacao ? "Gerenciar bonificação" : hasCte ? "Gerenciar CT-es" : "Vincular CT-e"}</button>}<button className="btn" onClick={()=>setAuditEntity({entity:"carga",id:carga.id})}>Auditoria da carga</button><button className="btn" onClick={()=>setHistoryCarga(carga)}>Histórico de valores</button><Cv2PrintLoadsButton ids={[carga.id]}>Imprimir carga</Cv2PrintLoadsButton>{onDuplicateCarga && <button className="btn" onClick={() => onDuplicateCarga(carga)}>Duplicar carga</button>}</div></div>; })}</div>
    </div>
    <footer className="cv2-modal-actions"><button className="btn" onClick={onClose}>Fechar</button><Cv2ItineraryButton viagemId={viagem.id} disabled={!viagem.cargas?.length} /><Cv2PrintLoadsButton viagemId={viagem.id} disabled={!viagem.cargas?.length}>Imprimir cargas da viagem</Cv2PrintLoadsButton><button className="btn primary" onClick={() => cv2PrintTrip(viagem)}>Imprimir folha da viagem</button></footer>
  </Cv2Modal>;
}

export function Cv2Pagination({ page, pageSize, total, totalPages, onPage, onPageSize }) {
  if (!total) return null;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  const pages = [];
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const end = Math.min(totalPages, Math.max(5, page + 2));
  for (let value = start; value <= end; value += 1) pages.push(value);
  return <div className="cv2-pagination">
    <div className="cv2-page-summary">Exibindo <b>{first}–{last}</b> de <b>{total.toLocaleString("pt-BR")}</b> registros</div>
    <label>Registros por página<select value={pageSize} onChange={(event) => onPageSize(Number(event.target.value))}>
      <option value="25">25</option><option value="50">50</option><option value="100">100</option>
    </select></label>
    <nav aria-label="Paginação">
      <button disabled={page === 1} onClick={() => onPage(page - 1)} aria-label="Página anterior">‹</button>
      {start > 1 && <><button onClick={() => onPage(1)}>1</button>{start > 2 && <span>…</span>}</>}
      {pages.map((value) => <button key={value} className={value === page ? "active" : ""} onClick={() => onPage(value)}>{value}</button>)}
      {end < totalPages && <>{end < totalPages - 1 && <span>…</span>}<button onClick={() => onPage(totalPages)}>{totalPages}</button></>}
      <button disabled={page === totalPages} onClick={() => onPage(page + 1)} aria-label="Próxima página">›</button>
    </nav>
  </div>;
}

const Cv2Styles = () => <style>{`
  .cv2{width:100%;height:100%;min-height:0;max-width:1680px;margin:0 auto;padding:4px 10px 40px 2px;color:var(--text);overflow-y:auto;overflow-x:hidden;scrollbar-gutter:stable}
  .cv2 *{box-sizing:border-box}.cv2-head{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:14px;padding:17px 20px;border:1px solid var(--border);border-radius:16px;background:linear-gradient(135deg,var(--surface),var(--surface-2));box-shadow:0 8px 30px rgba(0,0,0,.08)}.cv2-head h1{margin:3px 0 0;font-size:27px;letter-spacing:-.03em}.cv2-head p{margin:6px 0 0;color:var(--muted);font-size:13px}.cv2-eyebrow{color:var(--accent);font-size:10px;font-weight:700;letter-spacing:.13em;text-transform:uppercase}.cv2-head-actions,.cv2-actions{display:flex;gap:9px}
  .cv2 .btn{border:1px solid var(--border);background:var(--surface);color:var(--text);border-radius:8px;padding:9px 13px;cursor:pointer;font:inherit}.cv2 .btn:hover{border-color:var(--accent-border);background:var(--hover)}.cv2 .btn.primary{background:var(--brand-navy);border-color:var(--brand-navy-2);color:#fff}.cv2 .btn.danger{background:var(--crit-bg);border-color:var(--crit-border);color:var(--crit)}.cv2 .btn:disabled{opacity:.5;cursor:not-allowed}
  .cv2-flow{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid var(--border);border-radius:12px;background:var(--surface);overflow:hidden;margin-bottom:14px}.cv2-flow>div{padding:12px 15px;display:flex;gap:10px;align-items:center;border-right:1px solid var(--border)}.cv2-flow>div:last-child{border:0}.cv2-flow b{display:block;font-size:12px}.cv2-flow small{display:block;color:var(--muted);margin-top:2px}.cv2-flow i,.cv2-section-title>span{width:25px;height:25px;border-radius:50%;display:grid;place-items:center;background:var(--accent-soft);color:var(--accent);font-style:normal;font-weight:700;flex:none}
  .cv2-kpis{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:9px;margin-bottom:14px}.cv2-kpi{border:1px solid var(--border);background:var(--surface);color:var(--text);border-radius:10px;padding:12px 14px;text-align:left;font:inherit;cursor:pointer}.cv2-kpi:hover{border-color:var(--accent-border);background:var(--hover);transform:translateY(-1px)}.cv2-kpi span{color:var(--muted);font-size:12px}.cv2-kpi b{display:block;font-size:23px;margin-top:7px}.cv2-tabbar{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--border)}.cv2-tabs{display:flex;gap:4px}.cv2-tabs button{border:0;background:none;color:var(--muted);padding:12px 16px;cursor:pointer;border-bottom:2px solid transparent}.cv2-tabs button.active{color:var(--text);border-color:var(--accent)}.cv2-tabs small{margin-left:6px;background:var(--neutral-bg);color:var(--neutral-text);border-radius:10px;padding:2px 6px}.cv2-tab-actions{display:flex;gap:8px;padding-bottom:7px}
  .cv2-seller-bar{display:flex;align-items:center;gap:13px;margin-top:12px;padding:10px 12px;border:1px solid var(--border);border-radius:9px;background:var(--surface-2)}.cv2-seller-bar label{display:flex;align-items:center;gap:9px}.cv2-seller-bar label span{font-size:11px;font-weight:600;white-space:nowrap}.cv2-seller-bar select{width:220px;padding:7px 30px 7px 9px}.cv2-seller-bar small{color:var(--muted);font-size:10.5px}.cv2-toolbar{display:flex;justify-content:space-between;gap:12px;align-items:center;padding:10px 0 14px}.cv2-search{position:relative;max-width:520px;flex:1}.cv2-search input{width:100%;padding-left:36px}.cv2-search svg{position:absolute;left:12px;top:11px;color:var(--muted)}.cv2-filters{display:flex;gap:6px;flex-wrap:wrap}.cv2-filters button{border:1px solid var(--border);background:var(--surface);color:var(--muted);padding:7px 10px;border-radius:7px;cursor:pointer}.cv2-filters button.active{background:var(--accent-soft);border-color:var(--accent-border);color:var(--accent)}.cv2-advanced-filters{border:1px solid var(--border);background:var(--surface);border-radius:10px;padding:13px;margin-bottom:14px}.cv2-advanced-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:11px}.cv2-advanced-head b{font-size:12px}.cv2-advanced-head button{border:0;background:none;color:var(--accent);cursor:pointer;font-size:11px}.cv2-filter-grid{display:grid;grid-template-columns:1.3fr 1.2fr 80px 1.2fr 80px 1.2fr;gap:9px}.cv2-filter-grid label span{display:block;color:var(--muted);font-size:10px;margin-bottom:5px}
  .cv2-table-wrap{border:1px solid var(--border);border-radius:11px;overflow:auto;background:var(--surface)}.cv2-table{width:100%;border-collapse:collapse;min-width:1360px;table-layout:auto}.cv2-table th{position:sticky;top:0;z-index:2;background:var(--surface);color:var(--muted);font-size:10.5px;font-weight:600;letter-spacing:.02em;text-align:left;padding:13px 14px;border-bottom:1px solid var(--border);white-space:nowrap}.cv2-table td{padding:13px 14px;border-bottom:1px solid var(--border);font-size:12px;line-height:1.35;vertical-align:middle}.cv2-table tr:last-child td{border:0}.cv2-table tr:hover td{background:var(--hover)}.cv2-table strong{display:block;color:var(--text);overflow-wrap:anywhere}.cv2-table small{display:block;color:var(--muted);margin-top:4px;line-height:1.35}.cv2-route{max-width:260px}.cv2-route span{color:var(--muted)}.cv2-client-cell{min-width:210px}.cv2-client-line{display:flex!important;gap:5px;align-items:baseline;margin-top:4px!important}.cv2-client-line b{color:var(--muted);font-size:9px;letter-spacing:.04em;text-transform:uppercase;min-width:48px}.cv2-client-line span{color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:190px}.cv2-plate{display:inline-block!important;border:1px solid #35445d;border-radius:5px;padding:4px 7px;background:#171b22;color:#fff!important;letter-spacing:.7px}.cv2-row-actions{display:flex;justify-content:flex-end;align-items:center;gap:6px;min-width:max-content}.cv2-row-actions .btn{padding:7px 10px;white-space:nowrap}.cv2-row-actions .cv2-icon-btn{width:32px;height:32px;font-size:16px;color:var(--crit)}
  .cv2-status-stack{display:flex;flex-direction:column;align-items:flex-start;min-width:max-content}.cv2-status-stack>.cv2-status+.cv2-status{margin-top:5px}.cv2-status-stack>small{margin:5px 0 0 2px;font-size:9.5px}.cv2-status{display:inline-flex!important;align-items:center;gap:6px;border:1px solid var(--border);border-radius:14px;padding:5px 8px;font-size:11px;white-space:nowrap}.cv2-status i{width:6px;height:6px;border-radius:50%;background:var(--neutral-text)}.cv2-status.linked{color:#a78bfa;border-color:rgba(167,139,250,.35);background:rgba(139,92,246,.10)}.cv2-status.linked i{background:#a78bfa}.cv2-status.warning,.cv2-status.open{color:var(--warn);border-color:var(--warn-border);background:var(--warn-bg)}.cv2-status.warning i,.cv2-status.open i{background:var(--warn)}.cv2-status.info,.cv2-status.blue{color:var(--info);border-color:var(--info-border);background:var(--info-bg)}.cv2-status.info i,.cv2-status.blue i{background:var(--info)}.cv2-status.delivered{color:#2dd4bf;border-color:rgba(45,212,191,.35);background:rgba(20,184,166,.10)}.cv2-status.delivered i{background:#2dd4bf}.cv2-status.paid{color:var(--ok);border-color:var(--ok-border);background:var(--ok-bg)}.cv2-status.paid i{background:var(--ok)}.cv2-status.partial{color:#c084fc;border-color:rgba(192,132,252,.35);background:rgba(168,85,247,.10)}.cv2-status.partial i{background:#c084fc}.cv2-status.danger{color:var(--crit);border-color:var(--crit-border);background:var(--crit-bg)}.cv2-status.danger i{background:var(--crit)}
  .cv2-empty{padding:60px 20px;text-align:center;color:var(--muted)}.cv2-empty b,.cv2-empty span{display:block}.cv2-empty span{margin-top:7px}.cv2-empty.small{padding:28px}.cv2-note{font-size:12px;color:var(--muted);margin-top:10px}.cv2-pagination{display:flex;align-items:center;gap:18px;padding:16px 2px;color:var(--muted);font-size:11.5px}.cv2-page-summary{margin-right:auto}.cv2-page-summary b{color:var(--text)}.cv2-pagination>label{display:flex;align-items:center;gap:8px;white-space:nowrap}.cv2-pagination select{width:auto;padding:7px 28px 7px 9px}.cv2-pagination nav{display:flex;align-items:center;gap:4px}.cv2-pagination nav button{min-width:32px;height:32px;padding:0 8px;border:1px solid var(--border);border-radius:7px;background:var(--surface);color:var(--muted);cursor:pointer}.cv2-pagination nav button:hover:not(:disabled){border-color:#5270ae;color:var(--text)}.cv2-pagination nav button.active{background:#1a2d5a;border-color:#4164ad;color:#fff}.cv2-pagination nav button:disabled{opacity:.35;cursor:not-allowed}.cv2-pagination nav span{padding:0 3px}
  .cv2-overlay{position:fixed;inset:0;background:rgba(9,9,11,.58);z-index:1300;display:grid;place-items:center;padding:24px;backdrop-filter:blur(2px)}.cv2-modal{width:min(680px,calc(100vw - 48px));max-height:94vh;background:var(--surface);color:var(--text);border:1px solid var(--border-strong);border-radius:13px;box-shadow:var(--shadow-lg);overflow:hidden;display:flex;flex-direction:column}.cv2-modal.wide{width:min(1120px,calc(100vw - 48px))}.cv2-modal>header{display:flex;justify-content:space-between;gap:15px;padding:20px 22px;background:var(--surface);border-bottom:1px solid var(--border)}.cv2-modal h2{color:var(--text);font-size:18px;line-height:1.3;margin:0}.cv2-modal header p{font-size:12px;line-height:1.5;color:var(--muted);margin:5px 0 0}.cv2-icon-btn{width:34px;height:34px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--muted);font-size:20px;cursor:pointer}.cv2-icon-btn:hover{background:var(--hover);color:var(--text)}.cv2-modal form{display:flex;flex-direction:column;min-height:0}.cv2-modal-body{padding:22px;background:var(--surface);overflow-y:auto;overflow-x:hidden}.cv2-modal-actions{flex-shrink:0;flex-wrap:wrap;border-top:1px solid var(--border);padding:14px 22px;display:flex;align-items:center;justify-content:flex-end;gap:9px;background:var(--surface-2)}.cv2-modal-actions>span{margin-right:auto;color:var(--muted);font-size:12px}.cv2-modal-actions>div{display:flex;gap:8px}
  .cv2-section-title{display:flex;align-items:center;gap:10px;margin:4px 0 14px}.cv2-section-title:not(:first-of-type){margin-top:25px}.cv2-section-title b,.cv2-section-title small{display:block}.cv2-section-title small{font-size:11px;color:var(--muted);margin-top:3px}.cv2-grid{display:grid;gap:13px}.cv2-grid.four{grid-template-columns:repeat(4,1fr)}.cv2-grid.three{grid-template-columns:repeat(3,1fr)}.cv2-field{display:block;min-width:0}.cv2-field>span{display:block;color:var(--muted);font-size:11px;margin:0 0 6px}.cv2-field>span b{color:#ff8d8d}.cv2-field small{display:block;color:var(--muted);font-size:10.5px;margin-top:5px}.cv2 input,.cv2 select,.cv2 textarea{width:100%;border:1px solid var(--border);background:var(--bg);color:var(--text);border-radius:7px;padding:10px 11px;outline:none;font:inherit;font-size:12.5px}.cv2 input:focus,.cv2 select:focus,.cv2 textarea:focus{border-color:#729ce9;box-shadow:0 0 0 2px rgba(81,127,215,.16)}.cv2 textarea{resize:vertical}
  .cv2-autocomplete{position:relative}.cv2-suggestions{position:absolute;z-index:20;left:0;top:calc(100% + 5px);width:100%;min-width:min(360px,calc(100vw - 70px));max-height:245px;overflow:auto;background:var(--surface);border:1px solid var(--border-strong);border-radius:9px;padding:5px;box-shadow:var(--shadow-lg)}.cv2-suggestions button{display:flex;flex-direction:column;align-items:flex-start;width:100%;border:0;background:transparent;color:var(--text);border-radius:6px;padding:10px;text-align:left;cursor:pointer}.cv2-suggestions button:hover{background:var(--hover)}.cv2-suggestions strong{font-size:12.5px}.cv2-suggestions span{font-size:10.5px;color:var(--accent);margin-top:4px}.cv2-suggestion-empty{padding:12px;color:var(--muted);font-size:12px}.cv2-vehicle-option{display:grid!important;grid-template-columns:minmax(76px,auto) auto 1fr;align-items:center;gap:10px;width:100%}.cv2-vehicle-option strong{white-space:nowrap}.cv2-vehicle-option span{margin:0!important;color:var(--accent)!important;font-weight:600}.cv2-vehicle-option em{font-style:normal;color:var(--text-2);white-space:normal;overflow-wrap:anywhere}
  .cv2-alert{border:1px solid var(--info-border);background:var(--info-bg);color:var(--info);border-radius:8px;padding:11px 13px;font-size:12px;margin:14px 0}.cv2-alert.success{color:var(--ok);border-color:var(--ok-border);background:var(--ok-bg)}.cv2-alert.error{color:var(--crit);border-color:var(--crit-border);background:var(--crit-bg)}.cv2-stops-head{display:flex;justify-content:space-between;align-items:center;margin-top:22px}.cv2-stops-head b,.cv2-stops-head small{display:block}.cv2-stops-head small{color:var(--muted);font-size:11px;margin-top:3px}.cv2-stop{display:grid;grid-template-columns:95px minmax(0,1fr) 50px minmax(0,1.2fr) minmax(0,1.4fr) minmax(0,1fr) 78px 34px;gap:7px;margin-top:9px}.cv2-stop .cv2-icon-btn{height:auto}.cv2-details{margin:16px 0;border:1px solid var(--border);border-radius:8px;padding:12px}.cv2-details summary{cursor:pointer;font-size:12px}.cv2-checks{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:13px}.cv2-checks label{font-size:11px;color:var(--muted);display:flex;gap:7px;align-items:center}.cv2-checks input{width:auto}
  .cv2-stop .cv2-field>span{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}.cv2-stop .cv2-suggestions{min-width:0;overflow-wrap:anywhere}
  .cv2-bulk-print{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:12px 0}.cv2-bulk-print>div{flex:1;min-width:220px}.cv2-bulk-print strong,.cv2-bulk-print small{display:block}.cv2-bulk-print small{color:var(--muted);font-size:11px;margin-top:4px}.cv2-select-cell{width:36px}.cv2 .cv2-select-cell input{width:16px;height:16px;cursor:pointer;accent-color:var(--accent)}.cv2-print-error{display:block;color:var(--crit);font-size:12px;max-width:420px}
  .cv2-price-box{border:1px solid var(--accent-border);background:var(--accent-soft);border-radius:10px;padding:0 14px 14px;margin-top:18px}.cv2-price-box .cv2-stops-head{margin-top:14px}.cv2-price-inputs{margin-top:13px}.cv2-price-results{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:13px}.cv2-price-results>div{border:1px solid var(--border);background:var(--surface);border-radius:8px;padding:11px}.cv2-price-results span,.cv2-price-results b,.cv2-price-results small{display:block}.cv2-price-results span,.cv2-price-results small{font-size:10px;color:var(--muted)}.cv2-price-results b{margin:6px 0;font-size:14px}.cv2-price-results .negative b{color:var(--crit)}.cv2-price-results .positive b{color:var(--ok)}
  .cv2-load-picker{border:1px solid var(--border);background:var(--surface);border-radius:9px;max-height:260px;overflow:auto;padding:7px}.cv2-load-picker>label{display:grid;grid-template-columns:20px 1fr auto;gap:10px;align-items:center;padding:11px;border-radius:7px;cursor:pointer}.cv2-load-picker>label:hover,.cv2-load-picker>label.selected{background:var(--accent-soft)}.cv2-load-picker input{width:auto;accent-color:var(--accent)}.cv2-load-picker strong,.cv2-load-picker span{display:block}.cv2-load-picker span{color:var(--muted);font-size:11px;margin-top:4px}.cv2-load-picker em{font-size:11px;color:var(--muted);font-style:normal}.cv2-search-row{display:flex;gap:8px}.cv2-search-row .btn{white-space:nowrap}.cv2-cte-result{width:100%;display:flex;justify-content:space-between;text-align:left;border:1px solid var(--border);background:var(--surface);color:var(--text);border-radius:8px;padding:12px;margin-top:8px;cursor:pointer}.cv2-cte-result:hover{border-color:var(--accent-border);background:var(--hover)}.cv2-cte-result strong,.cv2-cte-result span{display:block}.cv2-cte-result span{color:var(--muted);font-size:11px;margin-top:4px}.cv2-doc-list{margin-top:22px}.cv2-doc-list>b,.cv2-doc-list>span{display:block;margin-bottom:10px}.cv2-doc-list>span{color:var(--muted);font-size:12px}.cv2-doc-list>div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;align-items:center;border-top:1px solid var(--border);padding:12px 0}.cv2-doc-list>div>span{grid-column:1;grid-row:1}.cv2-doc-list>div>strong{grid-column:1;grid-row:2;min-width:0;overflow-wrap:anywhere}.cv2-doc-list>div>small{grid-column:1;grid-row:3;min-width:0}.cv2-doc-list>div>button{grid-column:2;grid-row:1 / span 3;white-space:nowrap;min-width:96px;padding:9px 12px;border:1px solid var(--border);border-radius:7px;background:var(--surface);color:var(--crit)}.cv2-doc-list>div>button:hover:not(:disabled){background:var(--hover);border-color:var(--crit)}.cv2-doc-list>div>button:disabled{opacity:.5;cursor:not-allowed}.cv2-doc-list small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--muted)}.cv2-doc-list button{cursor:pointer}.cv2-doc-type{font-size:10px;color:var(--accent)}.cv2-detail-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.cv2-detail-grid>div{border:1px solid var(--border);background:var(--surface-2);border-radius:8px;padding:12px}.cv2-detail-grid>div>span{display:block;color:var(--muted);font-size:10px;margin-bottom:7px}.cv2-subtitle{font-size:14px;margin:22px 0 10px}.cv2-linked-loads{border:1px solid var(--border);border-radius:8px}.cv2-linked-loads>div{padding:12px;display:flex;justify-content:space-between;align-items:center;gap:18px;border-bottom:1px solid var(--border)}.cv2-linked-loads>div:last-child{border:0}.cv2-linked-loads strong,.cv2-linked-loads span{display:block}.cv2-linked-loads span{color:var(--muted);font-size:11px;margin-top:4px}.cv2-linked-statuses{display:flex;align-items:flex-start;gap:9px}
  .cv2-delete-message{padding:5px 2px}.cv2-delete-message b{font-size:15px}.cv2-delete-message p{color:var(--muted);line-height:1.6;margin:8px 0 0}
  .cv2-billing{margin-top:18px;border:1px solid var(--border);border-radius:10px;background:var(--surface-2);overflow:hidden}.cv2-billing-head{display:flex;align-items:center;justify-content:space-between;gap:15px;padding:14px 16px;border-bottom:1px solid var(--border)}.cv2-billing-head h3{margin:0;font-size:14px}.cv2-billing-head p{margin:4px 0 0;color:var(--muted);font-size:10.5px}.cv2-billing-summary{display:grid;grid-template-columns:repeat(4,1fr);gap:1px;background:var(--border);border-bottom:1px solid var(--border)}.cv2-billing-summary>div{padding:12px 14px;background:var(--surface)}.cv2-billing-summary span,.cv2-billing-summary b{display:block}.cv2-billing-summary span{color:var(--muted);font-size:10px}.cv2-billing-summary b{margin-top:6px;font-size:14px}.cv2-billing-summary b.received{color:var(--ok)}.cv2-billing-summary b.open{color:var(--warn)}.cv2-progress{height:4px;margin-top:7px;border-radius:4px;background:var(--neutral-bg);overflow:hidden}.cv2-progress i{display:block;height:100%;border-radius:inherit;background:var(--ok)}.cv2-billing-empty{padding:20px 16px}.cv2-billing-empty b,.cv2-billing-empty span{display:block}.cv2-billing-empty span{margin-top:5px;color:var(--muted);font-size:11px}.cv2-installments{overflow:auto}.cv2-installments table{width:100%;min-width:790px;border-collapse:collapse}.cv2-installments th{padding:10px 12px;color:var(--muted);font-size:9.5px;text-align:left;text-transform:uppercase;letter-spacing:.04em;background:var(--surface)}.cv2-installments td{padding:11px 12px;border-top:1px solid var(--border);font-size:11px;white-space:nowrap}.cv2-installments td strong,.cv2-installments td small{display:block}.cv2-installments td small{margin-top:3px;color:var(--muted);font-size:9.5px}.cv2-installments .cv2-status{font-size:10px;padding:4px 7px}
  .cv2-quote-filters{display:grid;grid-template-columns:90px minmax(170px,1fr) 90px minmax(170px,1fr);gap:12px;align-items:start;padding:13px;border:1px solid var(--border);border-radius:9px;background:var(--surface-2)}.cv2-quote-loading{margin-top:10px;padding:8px 11px;border-radius:7px;background:var(--accent-soft);color:var(--accent);font-size:11px}.cv2-quote-sheet{margin-top:14px;border:1px solid var(--border);border-radius:9px;overflow:hidden}.cv2-quote-sheet-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 11px;background:var(--surface-2);border-bottom:1px solid var(--border)}.cv2-quote-sheet-head>div{display:flex;align-items:center;gap:12px}.cv2-quote-sheet-head b{font-size:12px}.cv2-quote-sheet-head span,.cv2-quote-sheet-head small{color:var(--muted);font-size:10.5px}.cv2-quote-view-actions .btn{padding:6px 9px;font-size:10.5px}.cv2-quote-view-actions details{position:relative}.cv2-quote-view-actions summary{padding:6px 9px;border:1px solid var(--border);border-radius:7px;background:var(--surface);font-size:10.5px;cursor:pointer;list-style:none}.cv2-quote-view-actions details>div{position:absolute;z-index:10;right:0;top:calc(100% + 5px);width:210px;padding:8px;border:1px solid var(--border-strong);border-radius:8px;background:var(--surface);box-shadow:var(--shadow-lg)}.cv2-quote-view-actions details label{display:flex;align-items:center;gap:8px;padding:6px;border-radius:5px;font-size:10.5px;cursor:pointer}.cv2-quote-view-actions details label:hover{background:var(--hover)}.cv2-quote-view-actions details input{width:auto}.cv2-quote-view-actions details button{width:100%;margin-top:5px;padding:7px;border:0;border-top:1px solid var(--border);background:none;color:var(--accent);font-size:10.5px;cursor:pointer}.cv2-quote-history{max-height:430px;overflow:auto}.cv2-quote-history table{width:max-content;min-width:100%;border-collapse:collapse}.cv2-quote-history th{position:sticky;top:0;z-index:2;padding:0;background:var(--surface-2);border-bottom:1px solid var(--border);text-align:left}.cv2-quote-history th[draggable=true]{cursor:grab}.cv2-quote-history th.dragging{opacity:.45}.cv2-quote-history th button{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:9px 10px;border:0;background:transparent;color:var(--muted);font:inherit;font-size:9px;font-weight:700;text-align:left;text-transform:uppercase;cursor:pointer;white-space:nowrap}.cv2-quote-history th button:hover{color:var(--accent);background:var(--hover)}.cv2-quote-history th button span{font-size:8px}.cv2-quote-history td{max-width:250px;padding:8px 10px;border-top:1px solid var(--border);font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cv2-quote-history.comfortable th button{padding:12px 14px}.cv2-quote-history.comfortable td{padding:12px 14px;font-size:11px}.cv2-quote-history tbody tr:hover td{background:var(--hover)}.cv2-quote-history td strong{display:block}
  .cv2-kpi{position:relative;overflow:hidden;border-radius:12px;padding:15px 17px}.cv2-kpi:before{content:"";position:absolute;inset:0 auto 0 0;width:3px;background:var(--accent)}.cv2-kpi span{font-size:11px}.cv2-kpi b{font-size:24px;letter-spacing:-.03em}.cv2-table-wrap{border-radius:12px;box-shadow:0 8px 25px rgba(0,0,0,.05)}.cv2-table th{background:var(--surface-2);font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}.cv2-table td{padding-top:14px;padding-bottom:14px}.cv2-row-actions .btn{display:inline-flex;align-items:center;gap:5px}.cv2-edit-btn{color:var(--accent)!important}.cv2-section-title-action>div{flex:1}.cv2-section-title-action>.btn{margin-left:auto}
  .cv2-kpi.total:before{background:var(--brand-navy-2)}.cv2-kpi.total b{color:var(--text)}.cv2-kpi.vehicle:before{background:#a78bfa}.cv2-kpi.vehicle b{color:#a78bfa}.cv2-kpi.cte:before{background:var(--warn)}.cv2-kpi.cte b{color:var(--warn)}.cv2-kpi.transit:before{background:var(--info)}.cv2-kpi.transit b{color:var(--info)}.cv2-kpi.delivered:before{background:#2dd4bf}.cv2-kpi.delivered b{color:#2dd4bf}.cv2-kpi.paid:before{background:var(--ok)}.cv2-kpi.paid b{color:var(--ok)}
  .cv2-filters button{display:inline-flex;align-items:center;gap:5px}.cv2-filters button.active.warning,.cv2-filters button.active.open{color:var(--warn);border-color:var(--warn-border);background:var(--warn-bg)}.cv2-filters button.active.info{color:var(--info);border-color:var(--info-border);background:var(--info-bg)}.cv2-filters button.active.success,.cv2-filters button.active.paid{color:var(--ok);border-color:var(--ok-border);background:var(--ok-bg)}.cv2-filters button.active.delivered{color:#2dd4bf;border-color:rgba(45,212,191,.35);background:rgba(20,184,166,.10)}.cv2-filter-divider{width:1px;background:var(--border);margin:3px 2px}.cv2-filter-toggle{margin-left:4px;color:var(--text)!important}
  .cv2-more{position:relative}.cv2-more summary{display:grid;place-items:center;width:34px;height:34px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--muted);cursor:pointer;list-style:none;font-weight:700;letter-spacing:1px}.cv2-more summary::-webkit-details-marker{display:none}.cv2-more[open] summary{border-color:var(--accent-border);background:var(--accent-soft);color:var(--accent)}.cv2-more>div{position:absolute;z-index:30;right:0;top:calc(100% + 5px);width:190px;padding:5px;border:1px solid var(--border-strong);border-radius:9px;background:var(--surface);box-shadow:var(--shadow-lg)}.cv2-more>div button{display:block;width:100%;padding:9px 10px;border:0;border-radius:6px;background:transparent;color:var(--text);font:inherit;font-size:11.5px;text-align:left;cursor:pointer}.cv2-more>div button:hover{background:var(--hover)}.cv2-more>div button.approve{color:var(--ok)}.cv2-more>div button.danger{color:var(--crit)}.cv2-more>div button:disabled{opacity:.5}.cv2-load-count{padding:0;border:0;background:none;color:var(--accent);text-align:left;cursor:pointer}.cv2-load-count strong,.cv2-load-count small{color:inherit}.cv2-load-count:hover{text-decoration:underline}
  /* Preserve button styling; constrain actions to the available column. */
  .cv2{min-width:0;box-sizing:border-box}
  .cv2-table-wrap{min-width:0;max-width:100%}
  .cv2-table th:last-child,.cv2-table td:last-child:not([colspan]){position:sticky;right:0;min-width:290px;width:290px;box-sizing:border-box;background:var(--surface);z-index:1}
  .cv2-table th:last-child{background:var(--surface-2);z-index:3}
  .cv2-table .cv2-row-actions{width:262px;min-width:0;flex-wrap:wrap;gap:6px}
  .cv2-table .cv2-more[open]{flex-basis:100%}
  .cv2-table .cv2-more[open] summary{margin-left:auto}
  .cv2-table .cv2-more>div{position:static;box-sizing:border-box;width:100%;margin-top:5px}
  @media(max-width:1250px){.cv2-kpis{grid-template-columns:repeat(3,1fr)}}
  @media(max-width:1000px){.cv2-grid.four,.cv2-grid.three{grid-template-columns:repeat(2,1fr)}.cv2-kpis{grid-template-columns:repeat(2,1fr)}.cv2-flow{grid-template-columns:repeat(2,1fr)}.cv2-stop{grid-template-columns:1fr 1fr 60px}.cv2-stop>*{min-width:0}.cv2-toolbar{align-items:flex-start;flex-direction:column}.cv2-search{max-width:none;width:100%}.cv2-filter-grid{grid-template-columns:repeat(3,1fr)}.cv2-quote-filters{grid-template-columns:repeat(2,1fr)}}
  @media(max-width:650px){.cv2-head{flex-direction:column;align-items:stretch}.cv2-head-actions{display:grid;grid-template-columns:1fr}.cv2-flow,.cv2-kpis,.cv2-grid.four,.cv2-grid.three,.cv2-detail-grid,.cv2-filter-grid,.cv2-billing-summary,.cv2-quote-filters,.cv2-quote-summary,.cv2-quote-routes>div{grid-template-columns:1fr}.cv2-billing-head,.cv2-quote-result-head,.cv2-quote-privacy,.cv2-seller-bar{align-items:flex-start;flex-direction:column}.cv2-seller-bar label{width:100%;align-items:flex-start;flex-direction:column}.cv2-seller-bar select{width:100%}.cv2-tabbar{align-items:stretch;flex-direction:column}.cv2-tab-actions .btn{width:100%}.cv2-checks{grid-template-columns:1fr 1fr}.cv2-filter-divider{display:none}.cv2-overlay{padding:0}.cv2-modal,.cv2-modal.wide{width:100%;height:100vh;max-height:none;border-radius:0}.cv2-suggestions{width:100%}.cv2-pagination{align-items:flex-start;flex-direction:column;gap:10px}.cv2-pagination nav{max-width:100%;overflow:auto}.cv2-page-summary{margin:0}.cv2-linked-loads>div{align-items:flex-start;flex-direction:column}.cv2-linked-statuses{flex-wrap:wrap}}
`}</style>;

const CargasViagensV2 = ({ user, cteRequest }) => {
  const userIdentity = user?.id || user?.login || user?.email;
  const tabStorageKey = userIdentity ? `rb:cargas-viagens:tab:${userIdentity}` : null;
  const [tab, setTab] = useState(() => {
    try { return tabStorageKey && window.localStorage.getItem(tabStorageKey) === "viagens" ? "viagens" : "cargas"; }
    catch { return "cargas"; }
  });
  useEffect(() => {
    if (!tabStorageKey) return;
    try { window.localStorage.setItem(tabStorageKey, tab); } catch { /* Storage may be unavailable. */ }
  }, [tabStorageKey, tab]);
  const [cargas, setCargas] = useState([]);
  const [selectedLoads, setSelectedLoads] = useState([]);
  const togglePrintLoad = id => setSelectedLoads(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]);
  const allPageSelected = cargas.length > 0 && cargas.every(carga => selectedLoads.includes(carga.id));
  const togglePrintPage = () => setSelectedLoads(current => allPageSelected ? current.filter(id => !cargas.some(carga => carga.id === id)) : [...new Set([...current, ...cargas.map(carga => carga.id)])]);
  const [viagens, setViagens] = useState([]);
  const [summary, setSummary] = useState({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [pageInfo, setPageInfo] = useState({ total: 0, totalPages: 1 });
  const [query, setQuery] = useState("");
  const [listPeriod,setListPeriod]=useState({dateFrom:"",dateTo:""});
  const [status, setStatus] = useState(() => tab === "viagens" ? "" : "aguardando_viagem");
  const [financialStatus, setFinancialStatus] = useState("");
  const [forecastType,setForecastType] = useState("carregamento");
  const [forecastLevel,setForecastLevel] = useState("");
  const [forecastRevision,setForecastRevision] = useState(0);
  const [seller, setSeller] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [cargaFilters, setCargaFilters] = useState(emptyCargaFilters());
  const [filterOptions, setFilterOptions] = useState({ empresas: [], origens: [], ufsOrigem: [], destinos: [], ufsDestino: [], materiais: [], vendedores: [] });
  useEffect(() => { setSelectedLoads([]); }, [listPeriod.dateFrom,listPeriod.dateTo,tab, query, status, financialStatus, forecastLevel, forecastType, seller, cargaFilters.empresa, cargaFilters.origem, cargaFilters.ufOrigem, cargaFilters.destino, cargaFilters.ufDestino, cargaFilters.material]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null);
  useEffect(() => {
    if (!cteRequest) return;
    let active = true;
    setTab("viagens"); setStatus("aguardando_cte"); setPage(1); setQuery("");
    setFinancialStatus(""); setForecastLevel(""); setSeller("");
    setListPeriod({ dateFrom: "", dateTo: "" }); setModal(null);
    if (cteRequest.id) window.RB_API.getViagemV2(cteRequest.id)
      .then(item => { if (active) setModal({ type: "details", item }); })
      .catch(err => { if (active) setError(cv2Error(err)); });
    return () => { active = false; };
  }, [cteRequest]);
  const loadVersion = useRef(0);
  const loadInFlight = useRef(null);
  const metadataVersion = useRef(0);
  const metadataLoaded = useRef(false);
  const refreshMetadata = () => {
    metadataLoaded.current = true;
    const version = ++metadataVersion.current;
    const failed = () => {
      if (version !== metadataVersion.current) return;
      metadataLoaded.current = false;
      setError("A lista está disponível, mas não foi possível atualizar o resumo ou os filtros. Tente novamente.");
    };
    window.RB_API.getCargasViagensV2Resumo().then(stats=>{
      if(version===metadataVersion.current)setSummary(stats);
    }).catch(failed);
    window.RB_API.getCargasViagensV2Filtros().then(options=>{
      if(version!==metadataVersion.current)return;
      setFilterOptions(options);
      if(seller && options.responsaveis?.length && !options.responsaveis.some(item=>item.nome===seller))setSeller("");
    }).catch(failed);
  };
  useEffect(() => () => { metadataVersion.current += 1; }, []);
  const load = async (refreshMeta = false, background = false) => {
    if(background && loadInFlight.current!==null)return;
    const version = ++loadVersion.current;
    loadInFlight.current=version;
    if(listPeriod.dateFrom && listPeriod.dateTo && listPeriod.dateFrom>listPeriod.dateTo){loadInFlight.current=null;setLoading(false);setError("Período inválido. Corrija as datas para atualizar a lista.");return;}
    if (!background) setLoading(true);
    setError("");
    if (refreshMeta || !metadataLoaded.current) {refreshMetadata();setForecastRevision(n=>n+1);}
    if (refreshMeta) window.dispatchEvent(new Event("rodobach:cte-changed"));
    try {
      const request = tab === "cargas"
        ? window.RB_API.listCargasV2({ ...listPeriod, q: query, status, alerta: forecastLevel, financeiro: financialStatus, responsavel: seller, ...cargaFilters, page, pageSize })
        : window.RB_API.listViagensV2({ ...listPeriod, q: query, status, etapa: forecastType, alerta: forecastLevel, financeiro: financialStatus, responsavel: seller, page, pageSize });
      const result = await request;
      if (version !== loadVersion.current) return;
      const rows = Array.isArray(result) ? result : result.items || [];
      if (tab === "cargas") setCargas(rows); else setViagens(rows);
      const totalPages = Number(result.totalPages || 1);
      setPageInfo({ total: Number(result.total ?? rows.length), totalPages });
      if (page > totalPages) setPage(totalPages);
    } catch (err) { if (version === loadVersion.current) setError(cv2Error(err)); }
    finally { if(loadInFlight.current===version)loadInFlight.current=null; if (version === loadVersion.current) setLoading(false); }
  };
  useEffect(() => {
    const timer = setTimeout(load, 260);
    const refresh = setInterval(() => { if (!document.hidden) load(true, true); }, 60_000);
    return () => { clearTimeout(timer); clearInterval(refresh); loadVersion.current += 1; };
  }, [listPeriod.dateFrom,listPeriod.dateTo,tab, page, pageSize, query, status, financialStatus, forecastLevel, forecastType, seller, cargaFilters.empresa, cargaFilters.origem, cargaFilters.ufOrigem, cargaFilters.destino, cargaFilters.ufDestino, cargaFilters.material]);
  const saved = (kind, item) => {
    setModal(kind === "viagem" ? { type: "tripDone", item } : null);
    load(true);
  };
  const setCargaFilter = (key, value) => { setPage(1); setCargaFilters((current) => ({ ...current, [key]: value })); };
  const removeDone = async () => {
    setModal(null); await load(true);
  };
  const openViagemForm = async (initialCargaId = null) => {
    setError("");
    try {
      const rows = await window.RB_API.listCargasV2({ status: "aguardando_viagem" });
      const selectedCargaId = Number.isInteger(Number(initialCargaId)) ? Number(initialCargaId) : null;
      setModal({ type: "viagem", cargas: rows, initialCargaId: selectedCargaId });
    } catch (err) { setError(cv2Error(err)); }
  };
  const openViagemEdit = async (viagem) => {
    setError("");
    try {
      const available = await window.RB_API.listCargasV2({ status: "aguardando_viagem" });
      const byId = new Map([...(viagem.cargas || []), ...available].map((carga) => [carga.id, carga]));
      setModal({ type: "viagem", item: viagem, cargas: [...byId.values()] });
    } catch (err) { setError(cv2Error(err)); }
  };
  const saveCargaInViagem = async (viagem, carga) => {
    const fresh = await window.RB_API.getViagemV2(viagem.id);
    const updated = await window.RB_API.updateViagemV2(viagem.id, {
      ...fresh, cargaIds: [...new Set([...(fresh.cargas || []).map((item) => item.id), carga.id])],
    });
    setModal({ type: "details", item: updated });
    await load(true);
  };
  const useStatusShortcut = (nextStatus = "", nextFinancial = "") => {
    setPage(1); setForecastLevel(""); setStatus(nextStatus); setFinancialStatus(nextFinancial);
  };
  const duplicateLoading = useRef(false);
  const [duplicating, setDuplicating] = useState(false);
  const openDuplicateCarga = async (carga) => {
    if (duplicateLoading.current) return;
    duplicateLoading.current = true; setDuplicating(true); setError("");
    try {
      const complete = await window.RB_API.getCargaV2(carga.id);
      setModal({ type: "duplicateCarga", item: complete });
    } catch (err) { setModal(null); setError(cv2Error(err)); }
    finally { duplicateLoading.current = false; setDuplicating(false); }
  };
  const cargaActions = (carga) => {
    const hasCte = carga.documentos.some(cv2IsTransportDocument);
    return <div className="cv2-row-actions">
      <button className="btn" onClick={()=>setModal({type:"forecastHistory",item:carga})}>Acompanhamento</button>
      <button className="btn" onClick={()=>setModal({type:"audit",entity:"carga",item:carga})}>Auditoria</button>
      <button className="btn" onClick={()=>setModal({type:"valueHistory",item:carga})}>Histórico de valores</button>
      <button className="btn" disabled={duplicating} onClick={() => openDuplicateCarga(carga)}>Duplicar carga</button>
      {carga.status === "aguardando_viagem" && <button className="btn primary" onClick={() => openViagemForm(carga.id)}>Programar veículo</button>}
      {carga.status !== 'nao_carregada' && <button className={`btn ${hasCte || carga.bonificacao ? "" : "primary"}`} onClick={() => setModal({ type: "cte", item: carga })}>{carga.bonificacao ? "Gerenciar bonificação" : hasCte ? "Gerenciar CT-es" : "Vincular CT-e"}</button>}
      <details className="cv2-more"><summary aria-label="Mais ações">•••</summary><div>
      {["aguardando_viagem","nao_carregada"].includes(carga.status) && !carga.viagemId && <button disabled={user?.readOnly} onClick={()=>setModal({type:"notLoaded",item:carga})}>{carga.status==="nao_carregada"?"Reabrir carga":"Não carregada"}</button>}
        <button onClick={() => cv2PrintLoad(carga)}><Icon name="file" size={13} /> Imprimir folha da carga</button>
        <button onClick={() => setModal({ type: "carga", item: carga })}>Editar carga</button>
        {!carga.acompanhamento?.historico?.some(entry=>entry.tipo==="nao_carregada") && <button className="danger" onClick={() => setModal({ type: "deleteCarga", item: carga })}>Excluir carga</button>}
      </div></details>
    </div>;
  };
  return <div className="cv2">
    <Cv2Styles />
    <header className="cv2-head"><div><span className="cv2-eyebrow">Operação logística</span><h1>Cargas e viagens</h1><p>Acompanhe a operação, a entrega e a quitação financeira em uma única tela.</p></div><div className="cv2-head-actions"><button className="btn" onClick={()=>setModal({type:"audit",entity:tab==='viagens'?'viagem':'carga'})}>Auditoria</button><button className="btn" onClick={() => setModal({ type: "quote" })}>Cotação</button><button className="btn" onClick={() => setModal({ type: "carga" })}>+ Nova carga</button><button className="btn primary" onClick={() => openViagemForm()}>+ Nova viagem</button></div></header>
    <DriverBoard />
    <div className="cv2-flow"><div><i>1</i><div><b>Cadastre a carga</b><small>Clientes, rota, peso e valor</small></div></div><div><i>2</i><div><b>Vincule o veículo</b><small>Viagem, placa e motorista</small></div></div><div><i>3</i><div><b>Emita o CT-e</b><small>Documento e acompanhamento</small></div></div><div><i>4</i><div><b>Entregue e receba</b><small>Entrega operacional e quitação</small></div></div></div>
    {tab === "cargas" ? <div className="cv2-kpis">
      <button className="cv2-kpi total" onClick={() => useStatusShortcut()}><span>Cargas cadastradas</span><b>{summary.cargas || 0}</b></button>
      <button className="cv2-kpi vehicle" onClick={() => useStatusShortcut("veiculo_vinculado")}><span>Veículo vinculado</span><b>{summary.cargas_vinculadas || 0}</b></button>
      <button className="cv2-kpi cte" onClick={() => useStatusShortcut("aguardando_cte")}><span>Aguardando CT-e</span><b>{summary.aguardando_cte || 0}</b></button>
      <button className="cv2-kpi transit" onClick={() => useStatusShortcut("em_transito")}><span>Em trânsito</span><b>{summary.cargas_em_transito || 0}</b></button>
      <button className="cv2-kpi delivered" onClick={() => useStatusShortcut("entregue")}><span>Entregues</span><b>{summary.cargas_entregues || 0}</b></button>
      <button className="cv2-kpi paid" onClick={() => useStatusShortcut("", "quitado")}><span>Quitadas</span><b>{summary.quitadas || 0}</b></button>
    </div> : <div className="cv2-kpis">
      <button className="cv2-kpi total" onClick={() => useStatusShortcut()}><span>Viagens cadastradas</span><b>{summary.viagens || 0}</b></button>
      <button className="cv2-kpi cte" onClick={() => useStatusShortcut("aguardando_cte")}><span>Aguardando CT-e</span><b>{summary.viagens_aguardando_cte || 0}</b></button>
      <button className="cv2-kpi transit" onClick={() => useStatusShortcut("em_transito")}><span>Em trânsito</span><b>{summary.viagens_em_transito || 0}</b></button>
      <button className="cv2-kpi delivered" onClick={() => useStatusShortcut("entregue")}><span>Entregues</span><b>{summary.viagens_entregues || 0}</b></button>
      <button className="cv2-kpi paid" onClick={() => useStatusShortcut("", "quitado")}><span>Quitadas</span><b>{summary.viagens_quitadas || 0}</b></button>
    </div>}
    <div className="cv2-tabbar"><div className="cv2-tabs"><button className={tab === "cargas" ? "active" : ""} onClick={() => { setTab("cargas"); setPage(1); setForecastLevel(""); setStatus("aguardando_viagem"); setFinancialStatus(""); setQuery(""); }}>Cargas <small>{summary.cargas || 0}</small></button><button className={tab === "viagens" ? "active" : ""} onClick={() => { setTab("viagens"); setPage(1); setForecastLevel(""); setStatus(""); setFinancialStatus(""); setQuery(""); }}>Viagens <small>{summary.viagens || 0}</small></button></div></div>
    <div className="cv2-seller-bar"><label><span>Responsável exibido</span><select value={seller} onChange={(event) => { setPage(1); setSeller(event.target.value); }}><option value="">Todos os responsáveis</option>{(filterOptions.responsaveis || []).map((item) => <option key={`${item.empresa}:${item.codigo}`} value={item.nome}>{item.nome}</option>)}</select></label>{seller ? <small>A tela está mostrando somente cargas e viagens de <b>{seller}</b>.</small> : <small>A tela está mostrando cargas e viagens de <b>todos os responsáveis</b>.</small>}</div>
    {tab === "viagens" && <>
      <label className="cv2-field"><span>Acompanhar previsão de</span><select value={forecastType} onChange={e=>{setForecastType(e.target.value);setForecastLevel("");setPage(1);}}><option value="carregamento">Carregamento</option><option value="viagem">Entrega / término</option></select></label>
      <ForecastDashboard kind={forecastType} selected={forecastLevel} revision={forecastRevision} onFilter={level=>{setPage(1);setStatus("");setFinancialStatus("");setForecastLevel(level);}}/>
    </>}
    <CargasPeriodFilter value={listPeriod} kind={tab} onChange={value=>{setPage(1);setListPeriod(value);}} statusFiltered={Boolean(status||financialStatus||forecastLevel)} onAllStatuses={()=>{setPage(1);setStatus("");setFinancialStatus("");setForecastLevel("");}}/>
    <div className="cv2-toolbar"><div className="cv2-search"><Icon name="search" /><input value={query} onChange={(e) => { setPage(1); setQuery(e.target.value); }} placeholder={tab === "cargas" ? "Buscar carga, cliente, cidade, placa..." : "Buscar viagem, placa, motorista ou CT-e..."} /></div><div className="cv2-filters">
      <button className={!status && !financialStatus ? "active" : ""} onClick={() => { setPage(1); setForecastLevel(""); setStatus(""); setFinancialStatus(""); }}>Todas</button>
      {tab === "cargas" && <button className={status === "aguardando_viagem" ? "active" : ""} onClick={() => { setPage(1); setForecastLevel(""); setStatus("aguardando_viagem"); setFinancialStatus(""); }}>Somente carga</button>}
      <button className={status === "aguardando_cte" ? "active warning" : ""} onClick={() => { setPage(1); setForecastLevel(""); setStatus("aguardando_cte"); setFinancialStatus(""); }}>Aguardando CT-e</button>
      <button className={status === "em_transito" ? "active info" : ""} onClick={() => { setPage(1); setForecastLevel(""); setStatus("em_transito"); setFinancialStatus(""); }}>Em trânsito</button>
      <button className={status === "entregue" ? "active delivered" : ""} onClick={() => { setPage(1); setForecastLevel(""); setStatus("entregue"); setFinancialStatus(""); }}>Entregue</button>
      {tab === "cargas" && <button className={status === "nao_carregada" ? "active" : ""} onClick={()=>{setPage(1);setForecastLevel("");setStatus("nao_carregada");setFinancialStatus("");}}>Não carregadas</button>}
      <span className="cv2-filter-divider" />
      <button className={financialStatus === "em_aberto" ? "active open" : ""} onClick={() => { setPage(1); setForecastLevel(""); setStatus(""); setFinancialStatus(financialStatus === "em_aberto" ? "" : "em_aberto"); }}>Financeiro em aberto</button>
      <button className={financialStatus === "quitado" ? "active paid" : ""} onClick={() => { setPage(1); setForecastLevel(""); setStatus(""); setFinancialStatus(financialStatus === "quitado" ? "" : "quitado"); }}>Quitado</button>
      {tab === "cargas" && <button className="cv2-filter-toggle" onClick={() => setFiltersOpen((value) => !value)}><Icon name="filter" size={13} /> Filtros {filtersOpen ? "▴" : "▾"}</button>}
    </div></div>
    {tab === "viagens" && <p className="cv2-muted">Para localizar um CT-e, digite o número ou a chave na busca. Abra Detalhes → Gerenciar CT-es para conferir ou desvincular documentos.</p>}
    {tab === "cargas" && filtersOpen && <div className="cv2-advanced-filters"><div className="cv2-advanced-head"><b>Filtros avançados da carga</b><button onClick={() => { setPage(1); setCargaFilters(emptyCargaFilters()); }}>Limpar filtros</button></div><div className="cv2-filter-grid">
      <label><span>Empresa / cliente</span><input list="cv2-empresas" value={cargaFilters.empresa} onChange={(e) => setCargaFilter("empresa", e.target.value)} placeholder="Todas" /><datalist id="cv2-empresas">{filterOptions.empresas.map((item) => <option key={item} value={item} />)}</datalist></label>
      <label><span>Origem</span><input list="cv2-origens" value={cargaFilters.origem} onChange={(e) => setCargaFilter("origem", e.target.value)} placeholder="Todas as cidades" /><datalist id="cv2-origens">{filterOptions.origens.map((item) => <option key={item} value={item} />)}</datalist></label>
      <label><span>UF origem</span><select value={cargaFilters.ufOrigem} onChange={(e) => setCargaFilter("ufOrigem", e.target.value)}><option value="">Todas</option>{filterOptions.ufsOrigem.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
      <label><span>Destino</span><input list="cv2-destinos" value={cargaFilters.destino} onChange={(e) => setCargaFilter("destino", e.target.value)} placeholder="Todas as cidades" /><datalist id="cv2-destinos">{filterOptions.destinos.map((item) => <option key={item} value={item} />)}</datalist></label>
      <label><span>UF destino</span><select value={cargaFilters.ufDestino} onChange={(e) => setCargaFilter("ufDestino", e.target.value)}><option value="">Todas</option>{filterOptions.ufsDestino.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
      <label><span>Material</span><input list="cv2-materiais" value={cargaFilters.material} onChange={(e) => setCargaFilter("material", e.target.value)} placeholder="Todos" /><datalist id="cv2-materiais">{filterOptions.materiais.map((item) => <option key={item} value={item} />)}</datalist></label>
    </div></div>}
    {error && <div className="cv2-alert error">{error}</div>}
    {tab === "cargas" && status === "nao_carregada" && <NotLoadedReportButton/>}
    {tab === "cargas" && <div className="cv2-bulk-print"><div><strong>{selectedLoads.length} carga(s) selecionada(s)</strong><small>Selecione as cargas abaixo. A seleção é mantida entre páginas e limpa ao mudar os filtros.</small></div><button className="btn" disabled={!selectedLoads.length} onClick={() => setSelectedLoads([])}>Limpar seleção</button><Cv2PrintLoadsButton ids={selectedLoads}>Imprimir selecionadas ({selectedLoads.length})</Cv2PrintLoadsButton></div>}
    {tab === "cargas" ? <div className="cv2-table-wrap"><table className="cv2-table"><thead><tr><th className="cv2-select-cell"><input type="checkbox" aria-label="Selecionar todas as cargas desta página" checked={allPageSelected} disabled={loading || !cargas.length} onChange={togglePrintPage} ref={node => { if (node) node.indeterminate = !allPageSelected && cargas.some(carga => selectedLoads.includes(carga.id)); }} /></th><th>Carga / data</th><th>Clientes</th><th>Origem</th><th>Destino</th><th>Material / peso</th><th>Valor da carga</th><th>Placa / viagem</th><th>Operação</th><th>Financeiro</th><th></th></tr></thead><tbody>
      {!loading && !cargas.length && <tr><td colSpan="11"><div className="cv2-empty"><b>Nenhuma carga encontrada.</b><span>Ajuste os filtros.</span></div></td></tr>}
      {cargas.map((carga) => <tr key={carga.id}><td className="cv2-select-cell"><input type="checkbox" aria-label={`Selecionar carga ${carga.codigo}`} checked={selectedLoads.includes(carga.id)} disabled={loading} onChange={() => togglePrintLoad(carga.id)} /></td><td><strong>{carga.codigo}</strong><small>{cv2Date(carga.data)}</small></td><td className="cv2-client-cell"><small className="cv2-client-line"><b>Inicial</b><span>{carga.cliente || "—"}</span></small><small className="cv2-client-line"><b>Entrega</b><span>{carga.clienteFinal || "—"}</span></small><small className="cv2-client-line"><b>Tomador</b><span>{carga.tomadorServico || "—"}</span></small></td><td><strong>{carga.origem || "—"}</strong><small>{carga.ufOrigem || "Sem UF"}</small></td><td><strong>{carga.destino || "—"}</strong><small>{carga.ufDestino || "Sem UF"}</small></td><td><strong>{carga.material || "—"}</strong><small>{cv2Weight(carga.peso)} ? {formatVolumes(carga.volumes)} vol.</small></td><td><strong>{cv2Money(carga.valorCliente)}</strong><small>{cv2Money(carga.valorTon)}/ton</small></td><td>{carga.placa ? <><strong className="cv2-plate">{carga.placa}</strong><small>{[carga.numeroViagem, carga.motorista].filter(Boolean).join(" · ")}</small></> : <><strong>Sem veículo</strong><small>Não programada</small></>}</td><td><Cv2Status value={carga.status} vehicleLinked={Boolean(carga.placa)} detail={carga.status === "aguardando_viagem" ? "Sem veículo programado" : ""} /></td><td><Cv2FinancialStatus value={carga.financeiro} /></td><td>{cargaActions(carga)}</td></tr>)}
    </tbody></table></div> : <div className="cv2-table-wrap"><table className="cv2-table"><thead><tr><th>Viagem / data</th><th>Motorista / placa</th><th>Rota</th><th>Cargas</th><th>Peso total</th><th>Receita</th><th>Operação</th><th>Financeiro</th><th></th></tr></thead><tbody>
      {!loading && !viagens.length && <tr><td colSpan="9"><div className="cv2-empty"><b>Nenhuma viagem encontrada.</b><span>Programe um veículo usando as cargas disponíveis.</span></div></td></tr>}
      {viagens.map((viagem) => { const first = viagem.cargas[0] || {}; const destinations = [...new Set(viagem.cargas.map((carga) => [carga.destino, carga.ufDestino].filter(Boolean).join("/")).filter(Boolean))]; const delivered = viagem.cargas.filter((carga) => carga.status === "entregue").length; return <tr key={viagem.id}><td><strong>{viagem.numero}</strong><small>{cv2Date(viagem.data)}</small><small>Carregamento</small><ForecastBadge item={{previsao:viagem.previsaoCarregamento,alerta:viagem.alertaCarregamento}}/><small>Entrega</small><ForecastBadge item={viagem}/></td><td><strong>{viagem.motorista || "—"}</strong>{viagem.placa ? <small><span className="cv2-plate">{viagem.placa}</span></small> : <small>Sem placa</small>}</td><td className="cv2-route"><strong>{first.origem ? `${first.origem}/${first.ufOrigem}` : "—"}</strong><span>{destinations.length === 1 ? ` → ${destinations[0]}` : destinations.length > 1 ? ` → ${destinations.length} destinos` : ""}</span></td><td><button className="cv2-load-count" onClick={() => setModal({ type: "details", item: viagem })}><strong>{viagem.cargas.length} {viagem.cargas.length === 1 ? "carga" : "cargas"}</strong><small>{delivered}/{viagem.cargas.length} entregue(s)</small></button></td><td><strong>{cv2Weight(viagem.cargas.reduce((sum, carga) => sum + carga.peso, 0))}</strong></td><td><strong>{cv2Money(viagem.cargas.reduce((sum, carga) => sum + carga.valorCliente, 0))}</strong></td><td><Cv2Status value={viagem.situacao} vehicleLinked={Boolean(viagem.placa)} detail={`${delivered}/${viagem.cargas.length} cargas entregues`} /></td><td><Cv2FinancialStatus value={viagem.financeiro} /></td><td><div className="cv2-row-actions"><button className="btn" onClick={() => setModal({ type: "details", item: viagem })}>Detalhes</button><button className="btn primary" onClick={() => cv2PrintTrip(viagem)}><Icon name="file" size={13} /> Imprimir</button><details className="cv2-more"><summary aria-label="Mais ações"><Icon name="more" size={14} aria-hidden="true" /></summary><div><Cv2ItineraryButton viagemId={viagem.id} disabled={!viagem.cargas?.length} /><Cv2PrintLoadsButton viagemId={viagem.id} disabled={!viagem.cargas?.length}>Imprimir cargas da viagem</Cv2PrintLoadsButton><button onClick={() => openViagemEdit(viagem)}><Icon name="wrench" size={13} /> Editar viagem</button><button onClick={() => setModal({ type: "cargaViagem", viagem })}>+ Adicionar carga</button><button className="danger" onClick={() => setModal({ type: "deleteViagem", item: viagem })}>Excluir viagem</button></div></details></div></td></tr>; })}
    </tbody></table></div>}
    <Cv2Pagination page={page} pageSize={pageSize} total={pageInfo.total} totalPages={pageInfo.totalPages}
      onPage={setPage} onPageSize={(value) => { setPage(1); setPageSize(value); }} />
    {modal?.type === "audit" && <Cv2Modal wide title="Auditoria de alterações" onClose={()=>setModal(null)}><div className="cv2-modal-body"><OperationHistory entity={modal.entity} id={modal.item?.id}/></div></Cv2Modal>}
    {modal?.type === "valueHistory" && <Cv2Modal wide title={`Histórico de valores · ${modal.item.codigo}`} onClose={()=>setModal(null)}><div className="cv2-modal-body"><CargaHistoricoValores id={modal.item.id}/></div></Cv2Modal>}
    {modal?.type === "forecastHistory" && <Cv2Modal title={`Acompanhamento ${modal.item.codigo}`} onClose={()=>setModal(null)}><div className="cv2-modal-body"><ForecastHistory item={modal.item}/></div></Cv2Modal>}
    {modal?.type === "notLoaded" && <Cv2Modal title={modal.item.status==="nao_carregada"?`Reabrir ${modal.item.codigo}`:`Não carregada: ${modal.item.codigo}`} onClose={()=>setModal(null)}><NotLoadedForm item={modal.item} onClose={()=>setModal(null)} onSaved={()=>{setModal(null);load(true);}}/></Cv2Modal>}
    {modal?.type === "quote" && <Cv2QuoteModal user={user} sellers={filterOptions.vendedores || []} onClose={() => setModal(null)} />}
    {modal?.type === "carga" && <Cv2CargaForm initial={modal.item} user={user} onClose={() => setModal(null)} onSaved={(item) => saved("carga", item)} />}
    {modal?.type === "duplicateCarga" && <Cv2CargaForm duplicateFrom={modal.item} user={user} onClose={() => setModal(null)} onSaved={(item) => { setTab("cargas"); setPage(1); setForecastLevel(""); setStatus("aguardando_viagem"); setFinancialStatus(""); setQuery(""); setCargaFilters(emptyCargaFilters()); setSeller(""); saved("carga", item); }} />}
    {modal?.type === "viagem" && <Cv2ViagemForm initial={modal.item} initialCargaId={modal.initialCargaId} cargas={modal.cargas || []} onClose={() => setModal(null)} onCreateCarga={(viagem) => setModal({ type: "cargaViagem", viagem })} onSaved={(item) => { setModal(modal.item ? null : { type: "tripDone", item }); load(true); }} />}
    {modal?.type === "cargaViagem" && <Cv2CargaForm user={user} onClose={() => setModal({ type: "details", item: modal.viagem })} onSaved={(carga) => saveCargaInViagem(modal.viagem, carga).catch((err) => { setError(cv2Error(err)); setModal(null); })} />}
    {modal?.type === "cte" && <Cv2CteModal carga={modal.item} onClose={() => setModal(modal.viagem ? { type: "details", item: modal.viagem } : null)} onSaved={async (carga) => {
      const viagemId = modal.viagem?.id || carga.viagemId;
      if (viagemId) {
        try { setModal({ type: "details", item: await window.RB_API.getViagemV2(viagemId) }); }
        catch { setModal(null); setError("Documentos salvos. Não foi possível atualizar os detalhes da viagem; consulte a aba Viagens."); }
      } else setModal(null);
      load(true);
    }} />}
    {modal?.type === "details" && <Cv2TripDetails viagem={modal.item} onDuplicateCarga={openDuplicateCarga} onClose={() => setModal(null)} onLinkCte={(carga) => setModal({ type: "cte", item: carga, viagem: modal.item })} />}
    {modal?.type === "deleteCarga" && <Cv2DeleteModal type="carga" item={modal.item} onClose={() => setModal(null)} onDeleted={removeDone} />}
    {modal?.type === "deleteViagem" && <Cv2DeleteModal type="viagem" item={modal.item} onClose={() => setModal(null)} onDeleted={removeDone} />}
    {modal?.type === "tripDone" && <Cv2Modal title="Viagem criada com sucesso" subtitle={`${modal.item.numero} · ${CV2_STATUS[modal.item.situacao]?.label || "Viagem programada"}`} onClose={() => setModal(null)}><div className="cv2-modal-body"><div className="cv2-alert success"><b>{modal.item.placa}</b> · {modal.item.motorista || "Motorista não informado"}<br />{modal.item.cargas.length} carga(s) vinculada(s).</div></div><footer className="cv2-modal-actions"><button className="btn" onClick={() => setModal(null)}>Fechar</button><Cv2ItineraryButton viagemId={modal.item.id} disabled={!modal.item.cargas?.length} /><Cv2PrintLoadsButton viagemId={modal.item.id} disabled={!modal.item.cargas?.length}>Imprimir cargas da viagem</Cv2PrintLoadsButton><button className="btn primary" onClick={() => cv2PrintTrip(modal.item)}>Imprimir folha da viagem</button></footer></Cv2Modal>}
  </div>;
};

window.CargasViagensV2 = CargasViagensV2;

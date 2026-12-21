import {RepaymentNotice} from './expense-repayment.jsx';
import {offlineDriver} from './portal-sync.js';
import ChangePassword from "./change-password.jsx";
import CteNotifications from "./cte-notifications.jsx";
import { createScreenLoader } from "./screen-loader.js";
import { useAppearancePreferences } from "./appearance-preferences.js";
// Norte Telemetria — App shell, router, sidebar, Tweaks
import { getNavForUser as filterNavForUser, getCurrentScreen } from "./permissions.js";

const { useState, useEffect } = React;

const MainContent = React.memo(
  ({ children }) => (
    <main className="main">
      <div className="main-content">{children}</div>
    </main>
  ),
  (previous, next) => previous.renderKey === next.renderKey,
);

const loadScreen = createScreenLoader(import.meta.glob(["./screens/*.jsx", "!./screens/*.test.jsx"]));

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/ {
  theme: "auto",
  density: "comfortable",
}; /*EDITMODE-END*/

const NAV = [
  { id: "minha-viagem", label: "Minha viagem", icon: "truck", title: "Minha viagem", section: "operacao" },
  {id:"adiantamentos",label:"Adiantamentos e saldos",icon:"money",title:"Controle de adiantamentos e saldos",section:"operacao",permission:"viagens"},
  {id:"bloco-notas",label:"Bloco de notas",icon:"file",title:"Bloco de notas",section:"ferramentas",permission:"bloco-notas"},
  {id:"painel-faturamento",label:"TV · Faturamento",icon:"chart",title:"Faturamento da frota",section:"ferramentas",permission:"faturamento-diario"},
  {id:"manutencao-plantao",label:"Despesas",icon:"wrench",title:"Despesas",subgroup:"frota",section:"frota",permissionsAny:["manutencao-plantao", "conferencia-manutencao", "pagamento-despesas", "lancamento-despesas", "reembolso-despesas"],href:"/manutencao-plantao"},
  {
    id: "diretoria",
    label: "Diretoria",
    icon: "dashboard",
    title: "Resumo executivo",
    section: "direcao",
  },
  {
    id: "dre-empresarial",
    label: "DRE Empresarial",
    icon: "chart",
    title: "DRE Empresarial",
    subgroup: "financeiro",
    section: "financeiro",
  },
  {
    id: "fluxo-caixa",
    label: "Fluxo de Caixa",
    icon: "money",
    title: "Fluxo de Caixa",
    subgroup: "financeiro",
    section: "financeiro",
  },
  {
    id: "despesas-futuras",
    label: "Despesas Futuras",
    icon: "clock",
    title: "Despesas Futuras",
    subgroup: "financeiro",
    section: "financeiro",
    permission: "fluxo-caixa",
  },
  {
    id: "faturamento-diario",
    label: "Faturamento Diário",
    icon: "chart",
    title: "Faturamento Diário",
    subgroup: "financeiro",
    section: "financeiro",
  },
  {
    id: "comparativo-faturamento",
    label: "Comparativo Mensal",
    icon: "chart",
    title: "Comparativo Mensal",
    subgroup: "financeiro",
    section: "financeiro",
  },
  { id: "evolucao-custos", label: "Análise de custos", icon: "chart", title: "Análise de custos", subgroup: "financeiro", section: "financeiro", permission: "custos-veiculos" },
  {
    id: "resultado-veiculos",
    label: "Resultado por Veículo",
    icon: "truck",
    title: "Resultado por Veículo",
    subgroup: "financeiro",
    section: "financeiro",
    permission: "custos-veiculos",
  },
  {
    id: "lucro-viagens",
    label: "Viagens por região",
    icon: "route",
    title: "Viagens por região",
    group: "resultados",
    section: "financeiro",
  },
  {id:"consulta-viagens",label:"Controle de viagens",icon:"route",title:"Controle de viagens",group:"resultados",section:"financeiro",permission:"lucro-viagens"},
  {
    id: "clientes",
    label: "Análise",
    icon: "user",
    title: "Análise de Clientes",
    group: "clientes",
    section: "financeiro",
  },
  {
    id: "clientes-ranking",
    label: "Ranking",
    icon: "chart",
    title: "Ranking e evolução de Clientes",
    group: "clientes",
    section: "financeiro",
    permission: "clientes",
  },
  {
    id: "clientes-lucro",
    label: "Lucro",
    icon: "chart",
    title: "Rentabilidade Clientes",
    group: "clientes",
    section: "financeiro",
  },
  {
    id: "clientes-embarques",
    label: "Embarques",
    icon: "route",
    title: "Embarques por Cliente",
    group: "clientes",
    section: "financeiro",
    permission: "clientes",
  },
  {
    id: "abastecimentos",
    label: "Abastecimentos",
    icon: "fuel",
    title: "Análise de Abastecimentos",
    subgroup: "frota",
    section: "frota",
  },
  {
    id: "precos-combustivel",
    label: "Preços dos Postos",
    icon: "money",
    title: "Preços combinados de combustível",
    subgroup: "frota",
    section: "frota",
  },
  {
    id: "simulador",
    label: "Calculadora",
    icon: "calculator",
    title: "Calculadora de Frete ANTT",
    section: "operacao",
  },
  {
    id: "compras",
    label: "Compras",
    icon: "package",
    title: "Compras — cotações e fornecedores",
    section: "operacao",
    href: "/compras",
  },
  {
    id: "viagens",
    label: "Cargas e viagens",
    icon: "route",
    title: "Cargas e viagens",
    section: "operacao",
  },
  {
    id: "folgas-motoristas",
    label: "Folgas",
    icon: "user",
    title: "Jornada e Folgas dos Motoristas",
    section: "operacao",
  },
  {
    id: "status-carga",
    label: "Status Carga",
    icon: "package",
    title: "Status de Carga da Frota",
    section: "operacao",
  },
  {
    id: "ociosidade-frota",
    label: "Ociosidade (teste)",
    icon: "clock",
    title: "Ociosidade da Frota",
    section: "operacao",
    permission: "ociosidade-frota",
  },
  {
    id: "trafegus",
    label: "Trafegus",
    icon: "map",
    title: "SMs e Rotas do Trafegus",
    section: "operacao",
  },
  {
    id: "oportunidades-retorno",
    label: "Retorno",
    icon: "route",
    title: "Clientes próximos e carga de retorno",
    section: "operacao",
  },
  {
    id: "consulta-cte",
    label: "NF / NCM e rateio",
    icon: "search",
    title: "Consulta de NCM e rateio de frete",
    section: "operacao",
    permission: "consulta-cte",
  },
  {
    id: "controle-canhotos",
    label: "Canhotos",
    icon: "check",
    title: "Controle de canhotos",
    section: "operacao",
  },
  {
    id: "colaboradores", label: "Colaboradores", icon: "user", title: "Gestão de colaboradores", subgroup: "frota", section: "frota",
  },
  {
    id: "pneus",
    label: "Pneus",
    icon: "truck",
    title: "Movimentação de Pneus",
    subgroup: "frota",
    section: "frota",
  },
  {
    id: "multas-frota",
    label: "Multas",
    icon: "alert",
    title: "Controle de Multas da Frota",
    subgroup: "frota",
    section: "frota",
  },
  {
    id: "manutencao-posicoes",
    label: "Manutenções",
    icon: "wrench",
    title: "Manutenção por posição",
    subgroup: "frota",
    section: "frota",
  },
  {
    id: "manutencao",
    label: "Alertas de Manutenção",
    icon: "bell",
    title: "Automação de Manutenção",
    subgroup: "frota",
    section: "frota",
  },
  {
    id: "automacoes-n8n",
    label: "Automações n8n",
    icon: "plug",
    title: "Automações n8n",
    section: "ferramentas",
  },
  {id:"painel-tv",label:"Painel TV",icon:"dashboard",title:"Painel TV da Frota",section:"ferramentas",permission:"painel-tv"},
  {
    id: "settings",
    label: "Configurações",
    icon: "settings",
    title: "Configurações",
    sistema: true,
  },
  {
    id: "usuarios",
    label: "Usuários",
    icon: "user",
    title: "Gerenciar Usuários",
    sistema: true,
    adminOnly: true,
  },
];

const BASE_NAV = NAV;
const DEFAULT_SCREEN = "diretoria";

const NAV_SECTION_LABELS = {
  direcao: "Visão geral",
  financeiro: "Financeiro",
  operacao: "Operação",
  frota: "Frota",
  ferramentas: "Ferramentas",
};

const NAV_GROUPS = {
  clientes: {
    label: "Clientes",
    icon: "user",
    screens: ["clientes", "clientes-ranking", "clientes-lucro"],
  },
  resultados: {
    label: "Viagens",
    icon: "chart",
    screens: ["lucro-viagens", "consulta-viagens"],
  },
};

function getSidebarNav(visibleNav) {
  const seenGroups = new Set();
  return visibleNav.flatMap((n) => {
    if (!n.group) return [n];
    if (seenGroups.has(n.group)) return [];
    const group = NAV_GROUPS[n.group];
    const firstAvailable = group?.screens
      .map((id) => visibleNav.find((item) => item.id === id))
      .find(Boolean);
    if (!group || !firstAvailable) return [];
    seenGroups.add(n.group);
    return [
      {
        ...firstAvailable,
        id: firstAvailable.id,
        label: group.label,
        icon: group.icon,
        group: n.group,
      },
    ];
  });
}

function isNavActive(item, currentScreen) {
  if (item.group)
    return NAV_GROUPS[item.group]?.screens.includes(currentScreen);
  return currentScreen === item.id;
}

const ScreenGroup = ({ tabs, active, onChange, children }) => {
  const availableTabs = tabs.filter((tab) => tab.available !== false);
  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div style={{ padding: "16px 24px 0", flexShrink: 0 }}>
        <Tabs tabs={availableTabs} active={active} onChange={onChange} />
      </div>
      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {children}
      </div>
    </div>
  );
};

const FinancialScreenGroup = ({ active, onChange, visibleNav, children }) => {
  const dreScreenIds = ["dre-empresarial", "faturamento-diario", "comparativo-faturamento"];
  const screens = dreScreenIds
    .map((id) => visibleNav.find((item) => item.id === id))
    .filter(Boolean);
  const activeItem = screens.find((item) => item.id === active);
  return (
    <div className="financial-screen-group">
      <div className="financial-screen-switcher">
        <div><span>Financeiro</span><strong>{activeItem?.label || "DRE Empresarial"}</strong></div>
        <label>
          <Icon name="chart" size={15} />
          <select value={active} onChange={(event) => onChange(event.target.value)} aria-label="Escolher tela financeira">
            {screens.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
          <Icon name="chevron-down" size={14} />
        </label>
      </div>
      <div className="financial-screen-content">{children}</div>
    </div>
  );
};

function getNavForUser(user) {
  return filterNavForUser(BASE_NAV, user);
}

function readRoute() {
  const h = (window.location.hash || "").replace(/^#\/?/, "");
  if (!h) return { screen: DEFAULT_SCREEN };
  const parts = h.split("/");
  return { screen: parts[0] || DEFAULT_SCREEN };
}

function setRoute(r) {
  window.location.hash = "/" + r.screen;
}

// â”€â”€ Componente principal â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const App = () => {
  const [route, setRouteState] = useState(readRoute());
  const [auth, setAuth] = useState({ checking: true, user: null });
  const [t, setTweak] = useAppearancePreferences(auth.user, TWEAK_DEFAULTS);
  const [authError, setAuthError] = useState(null);
  const [authAttempt, setAuthAttempt] = useState(0);
  const [loadedScreen, setLoadedScreen] = useState(null);
  const [screenError, setScreenError] = useState(null);
  const [screenAttempt, setScreenAttempt] = useState(0);
  const visibleNav = getNavForUser(auth.user);
  const currentScreen = getCurrentScreen(visibleNav, route.screen);
  const [sidebarExpanded, setSidebarExpanded] = useState(
    () => window.innerWidth > 960,
  );
  const [costFocused, setCostFocused] = useState(true);
  const [frotaMenu, setFrotaMenu] = useState(null);
  const [financeiroMenu, setFinanceiroMenu] = useState(null);
  const [viagensMenu, setViagensMenu] = useState(null);
  const [cteRequest, setCteRequest] = useState(null);

  // Verificar sessÃ£o existente ao carregar
  useEffect(() => {
    setAuthError(null);
    setAuth({ checking: true, user: null });
    const token = RB_AUTH.getToken();
    const cachedUser = RB_AUTH.getUser();
    if (token && cachedUser) {
      if(offlineDriver(cachedUser,token)){setAuth({checking:false,user:cachedUser});return;}
      RB_AUTH.me()
        .then((data) => { localStorage.setItem("rodobach_user",JSON.stringify(data.user)); setAuth({ checking: false, user: data.user }); })
        .catch((error) => {
          if (!RB_AUTH.getToken()) RB_AUTH.logout();
          else setAuthError(error.message || "Não foi possível verificar sua sessão.");
          setAuth({ checking: false, user: null });
        });
    } else {
      setAuth({ checking: false, user: null });
    }
  }, [authAttempt]);

  // Ouvir evento de sessÃ£o expirada
  useEffect(() => {
    const handler = () => setAuth({ checking: false, user: null });
    window.addEventListener("rodobach:unauthorized", handler);
    return () => window.removeEventListener("rodobach:unauthorized", handler);
  }, []);

  // Hash change
  useEffect(() => {
    const on = () => setRouteState(readRoute());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  // Tema e densidade
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const resolved =
        t.theme === "auto" ? (mq.matches ? "dark" : "light") : t.theme;
      document.documentElement.setAttribute("data-theme", resolved);
      document.documentElement.setAttribute("data-theme-pref", t.theme);
    };
    apply();
    document.documentElement.setAttribute("data-density", t.density);
    if (t.theme === "auto") {
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
  }, [t.theme, t.density]);

  // Load only the authorized active screen; ignore results after navigation.
  useEffect(() => {
    if (!auth.user || auth.user.mustChangePassword || !currentScreen) return;
    if (route.screen === "conferencia-manutencao" && (auth.user.admin || auth.user.permissions?.["conferencia-manutencao"] === true)) {
      window.location.replace("/manutencao-plantao?visao=conferencia");
      return;
    }
    const standalone = visibleNav.find(item => item.id === currentScreen)?.href;
    if (standalone) { window.location.replace(standalone); return; }
    let cancelled = false;
    setScreenError(null);
    loadScreen(currentScreen).then(() => {
      if (!cancelled) setLoadedScreen(currentScreen);
    }).catch(() => {
      if (!cancelled) setScreenError("Não foi possível carregar esta tela. Tente novamente.");
    });
    return () => { cancelled = true; };
  }, [auth.user, currentScreen, screenAttempt, route.screen]);

  const handleLogin = ({ user }) => {
    setAuth({ checking: false, user });
  };

  const handleLogout = () => {
    setCteRequest(null);
    RB_AUTH.logout();
    setAuth({ checking: false, user: null });
    window.location.hash = "";
  };

  // â”€â”€ Estados de carregamento e nÃ£o autenticado â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  if (auth.checking) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "var(--bg)",
        }}
      >
        <div style={{ color: "var(--muted)", fontSize: 13.5 }}>
          Verificando sessão…
        </div>
      </div>
    );
  }

  if (!auth.user) {
    if (authError) return <div style={{ padding: 32 }}><p>{authError}</p><button className="btn" onClick={() => setAuthAttempt(value => value + 1)}>Tentar novamente</button><button className="btn" onClick={() => { setAuthError(null); handleLogout(); }}>Sair</button></div>;
    return <LoginScreen onLogin={handleLogin} />;
  }

  if (auth.user.mustChangePassword) return <ChangePassword onComplete={handleLogin} onLogout={handleLogout} />;

  if (!currentScreen) return <div style={{ padding: 32 }}><p>Seu usuário ainda não possui telas liberadas. Solicite acesso ao administrador.</p><button className="btn" onClick={handleLogout}>Sair</button></div>;

  if (loadedScreen !== currentScreen) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "var(--bg)",
          gap: 16,
        }}
      >
        <div className="norte-loading-brand">
          <img className="norte-theme-light" src="/brand/norte-01.png" alt="Norte - Gestão Inteligente" />
          <img className="norte-theme-dark" src="/brand/norte-03.png" alt="Norte - Gestão Inteligente" />
        </div>
        <div style={{ color: "var(--muted)", fontSize: 13 }}>
          {screenError || "Carregando a tela…"}
          {screenError && <div><button className="btn" onClick={() => setScreenAttempt(value => value + 1)}>Tentar novamente</button><button className="btn" onClick={handleLogout}>Sair</button></div>}
        </div>
      </div>
    );
  }

  // â”€â”€ App autenticado â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  if (currentScreen === "minha-viagem" && !auth.user.admin) {
    return <main className="mv-mobile"><MinhaViagem user={auth.user} onLogout={handleLogout} /></main>;
  }
  const sidebarNav = getSidebarNav(visibleNav);

  const go = (screen) => setRoute({ screen });
  const onNavigate = (screen) => {
    if (screen !== "viagens") setCteRequest(null);
    if(screen === "evolucao-custos") setCostFocused(true);
    const standalone = visibleNav.find(item => item.id === screen)?.href;
    if (standalone) { window.location.assign(standalone); return; }
    if (visibleNav.some((n) => n.id === screen)) {
      go(screen);
      setFrotaMenu(null);
      setFinanceiroMenu(null);
      setViagensMenu(null);
      if (window.innerWidth <= 960) setSidebarExpanded(false);
    }
  };
  const hasScreen = (screen) => visibleNav.some((n) => n.id === screen);
  const renderNavItems = (items) =>
    items.map((n) => (
      <button
        key={n.id}
        className={`nav-item ${isNavActive(n, currentScreen) ? "active" : ""}`}
        data-tip={n.label}
        data-has-badge={n.badge != null ? "true" : "false"}
        onClick={() => onNavigate(n.id)}
      >
        <Icon name={n.icon} />
        <span className="lbl">{n.label}</span>
        {n.badge != null && <span className="badge-count">{n.badge}</span>}
      </button>
    ));

  let body;
  const financialBody = (screen) => (
    <FinancialScreenGroup active={currentScreen} onChange={onNavigate} visibleNav={visibleNav}>
      {screen}
    </FinancialScreenGroup>
  );
  switch (currentScreen) {
    case "colaboradores":
      body = <window.Colaboradores user={auth.user} />;
      break;
    case "diretoria":
      body = <Diretoria onNavigate={onNavigate} />;
      break;
    case "simulador":
      body = <SimuladorFrete onNavigate={onNavigate} />;
      break;
    case "compras":
      body = <ComprasDemo />;
      break;
    case "viagens":
      body = <CargasViagensV2 onNavigate={onNavigate} user={auth.user} cteRequest={cteRequest} />;
      break;
    case "minha-viagem":
      body = <MinhaViagem user={auth.user} />;
      break;
    case "folgas-motoristas":
      body = <FolgasMotoristas onNavigate={onNavigate} />;
      break;
    case "status-carga":
      body = <StatusCargaFrota onNavigate={onNavigate} />;
      break;
    case "painel-tv":
      body = <PainelTv user={auth.user} />;
      break;
    case "painel-faturamento":
      body = <PainelFaturamento />;
      break;
    case "bloco-notas":
      body = <BlocoNotas key={auth.user.id} user={auth.user} />;
      break;
    case "manutencao-plantao":
      body = <ManutencaoPlantao initialView="driver"/>;
      break;
    case "conferencia-manutencao":
      body = <ManutencaoPlantao initialView="manager"/>;
      break;
    case "ociosidade-frota":
      body = <OciosidadeFrota onNavigate={onNavigate} />;
      break;
    case "adiantamentos":
      body = <Adiantamentos />;
      break;
    case "trafegus":
      body = <Trafegus onNavigate={onNavigate} />;
      break;
    case "dre-empresarial":
      body = financialBody(<DreEmpresarial onNavigate={onNavigate} />);
      break;
    case "fluxo-caixa":
      body = <FluxoCaixa onNavigate={onNavigate} />;
      break;
    case "despesas-futuras":
      body = <DespesasFuturas onNavigate={onNavigate} />;
      break;
    case "abastecimentos":
      body = (
        <AnaliseFrota
          key="abastecimentos"
          onNavigate={onNavigate}
          modoAbastecimento
        />
      );
      break;
    case "precos-combustivel":
      body = <PrecosCombustivel onNavigate={onNavigate} />;
      break;
    case "lucro-viagens":
    case "consulta-viagens":
      body = currentScreen === "consulta-viagens" ? <ConsultaViagens/> : <ResultadoFretes onNavigate={onNavigate} />;
      break;
    case "faturamento-diario":
      body = financialBody(<FaturamentoDiario onNavigate={onNavigate} />);
      break;
    case "comparativo-faturamento":
      body = financialBody(<ComparativoFaturamento onNavigate={onNavigate} />);
      break;
    case "evolucao-custos":
      body = <EvolucaoCustos focused={costFocused} onToggleFocus={() => setCostFocused(value => !value)} />;
      break;
    case "resultado-veiculos":
      body = <ResultadoVeiculos onNavigate={onNavigate} />;
      break;
    case "manutencoes-veiculos":
      body = <ManutencoesVeiculos onNavigate={onNavigate} />;
      break;
    case "clientes":
      body = (
        <ScreenGroup
          tabs={[
            {
              id: "clientes",
              label: "Análise",
              available: hasScreen("clientes"),
            },
            {
              id: "clientes-ranking",
              label: "Ranking e evolução",
              available: hasScreen("clientes-ranking"),
            },
            {
              id: "clientes-lucro",
              label: "Lucro",
              available: hasScreen("clientes-lucro"),
            },
            { id: "clientes-embarques", label: "Embarques", available: hasScreen("clientes-embarques") },
          ]}
          active={currentScreen}
          onChange={onNavigate}
        >
          <AnaliseClientes onNavigate={onNavigate} />
        </ScreenGroup>
      );
      break;
    case "clientes-ranking":
      body = (
        <ScreenGroup
          tabs={[
            {
              id: "clientes",
              label: "Análise",
              available: hasScreen("clientes"),
            },
            {
              id: "clientes-ranking",
              label: "Ranking e evolução",
              available: hasScreen("clientes-ranking"),
            },
            {
              id: "clientes-lucro",
              label: "Lucro",
              available: hasScreen("clientes-lucro"),
            },
            { id: "clientes-embarques", label: "Embarques", available: hasScreen("clientes-embarques") },
          ]}
          active={currentScreen}
          onChange={onNavigate}
        >
          <RankingClientes onNavigate={onNavigate} />
        </ScreenGroup>
      );
      break;
    case "clientes-lucro":
      body = (
        <ScreenGroup
          tabs={[
            {
              id: "clientes",
              label: "Análise",
              available: hasScreen("clientes"),
            },
            {
              id: "clientes-ranking",
              label: "Ranking e evolução",
              available: hasScreen("clientes-ranking"),
            },
            {
              id: "clientes-lucro",
              label: "Lucro",
              available: hasScreen("clientes-lucro"),
            },
            { id: "clientes-embarques", label: "Embarques", available: hasScreen("clientes-embarques") },
          ]}
          active={currentScreen}
          onChange={onNavigate}
        >
          <RentabilidadeClientes onNavigate={onNavigate} />
        </ScreenGroup>
      );
      break;
    case "clientes-embarques":
      body = (
        <ScreenGroup
          tabs={[
            { id: "clientes", label: "Análise", available: hasScreen("clientes") },
            { id: "clientes-ranking", label: "Ranking e evolução", available: hasScreen("clientes-ranking") },
            { id: "clientes-lucro", label: "Lucro", available: hasScreen("clientes-lucro") },
            { id: "clientes-embarques", label: "Embarques", available: hasScreen("clientes-embarques") },
          ]}
          active={currentScreen}
          onChange={onNavigate}
        >
          <EmbarquesClientes onNavigate={onNavigate} />
        </ScreenGroup>
      );
      break;
    case "manutencao":
      body = <ManutencaoMensagens onNavigate={onNavigate} />;
      break;
    case "automacoes-n8n":
      body = <AutomacoesN8n onNavigate={onNavigate} />;
      break;
    case "oportunidades-retorno":
      body = <OportunidadesRetorno onNavigate={onNavigate} />;
      break;
    case "consulta-cte":
      body = <ConsultaCte />;
      break;
    case "controle-canhotos":
      body = <ControleCanhotos />;
      break;
    case "usuarios":
      body = <GerenciarUsuarios onNavigate={onNavigate} />;
      break;
    case "pneus":
      body = <Pneus onNavigate={onNavigate} />;
      break;
    case "multas-frota":
      body = <MultasFrota />;
      break;
    case "manutencao-posicoes":
      body = <ManutencaoPosicoesScreen />;
      break;
    case "settings":
      body = (
        <SettingsScreen
          theme={t.theme}
          setTheme={(v) => setTweak("theme", v)}
          density={t.density}
          setDensity={(v) => setTweak("density", v)}
          onNavigate={onNavigate}
          canManageUsers={hasScreen("usuarios")}
        />
      );
      break;
    default:
      body = <SimuladorFrete onNavigate={onNavigate} />;
      break;
  }

  const userLogin = (auth.user.login || "Usuário") + (auth.user.readOnly ? " · Consulta" : "");
  const userInitials =
    userLogin
      .split(".")
      .map((p) => p[0] || "")
      .join("")
      .toUpperCase()
      .slice(0, 2) || "U";

  return (
    <div
      className={`app-shell ${currentScreen === "evolucao-custos" && costFocused ? "cost-focus-mode" : ""} ${sidebarExpanded ? "sidebar-is-expanded" : "sidebar-is-collapsed"}`}
    >
      {sidebarExpanded && (
        <button
          className="sidebar-backdrop"
          aria-label="Fechar menu"
          onClick={() => setSidebarExpanded(false)}
        />
      )}
      <aside
        id="app-sidebar-navigation"
        className={`sidebar ${sidebarExpanded ? "expanded" : "collapsed"}`}
      >
        <div className="sidebar-brand">
          <img
            src="/brand/norte-03.png"
            alt="Norte - Gestão Inteligente"
            className="sidebar-logo sidebar-logo-full"
          />
          <img
            src="/brand/norte-06.png"
            alt="Norte - Gestão Inteligente"
            className="sidebar-logo sidebar-logo-compact"
          />
          <button
            className="sidebar-toggle"
            onClick={() => setSidebarExpanded((v) => !v)}
            title={sidebarExpanded ? "Recolher menu" : "Expandir menu"}
            aria-label={sidebarExpanded ? "Recolher menu" : "Expandir menu"}
            aria-controls="app-sidebar-navigation"
            aria-expanded={sidebarExpanded}
          >
            <Icon name="chevron-right" size={17} />
          </button>
        </div>

        <div className="sidebar-nav-scroll">
          {Object.entries(NAV_SECTION_LABELS).map(([section, label]) => {
            const items = sidebarNav.filter(
              (n) => !n.sistema && (n.section || "direcao") === section,
            );
            if (!items.length) return null;
            return (
              <div className="nav-section" key={section}>
                <div className="nav-label">{label}</div>
                {renderNavItems(
                  items.filter(
                    (item) =>
                      !item.subgroup &&
                      section !== "financeiro" &&
                      (section !== "direcao" || item.id === "diretoria"),
                  ),
                )}
                {items.some((item) => item.subgroup === "financeiro") && (
                  <button
                    type="button"
                    className={`nav-item nav-flyout-trigger ${items.some((item) => item.subgroup === "financeiro" && item.id === currentScreen) ? "active" : ""}`}
                    data-tip="Financeiro"
                    aria-expanded={Boolean(financeiroMenu)}
                    onClick={(event) => {
                      if (financeiroMenu) return setFinanceiroMenu(null);
                      setViagensMenu(null);
                      setFrotaMenu(null);
                      const rect = event.currentTarget.getBoundingClientRect();
                      setFinanceiroMenu({
                        left: rect.right + 7,
                        top: Math.max(8, Math.min(rect.top, window.innerHeight - 180)),
                      });
                    }}
                  >
                    <Icon name="chart" />
                    <span className="lbl">Financeiro</span>
                    <Icon name="chevron-right" size={13} />
                  </button>
                )}
                {section === "financeiro" && items.some(item => item.group === "resultados") && (
                  <button type="button" className={`nav-item nav-flyout-trigger ${NAV_GROUPS.resultados.screens.includes(currentScreen) ? "active" : ""}`} data-tip="Viagens" aria-expanded={Boolean(viagensMenu)} onClick={event => {
                    if (viagensMenu) return setViagensMenu(null);
                    setFinanceiroMenu(null); setFrotaMenu(null);
                    const rect = event.currentTarget.getBoundingClientRect();
                    setViagensMenu({left:rect.right+7,top:Math.max(8,Math.min(rect.top,window.innerHeight-180))});
                  }}><Icon name="route"/><span className="lbl">Viagens</span><Icon name="chevron-right" size={13}/></button>
                )}
                {section === "financeiro" &&
                  renderNavItems(items.filter((item) => !item.subgroup && item.group !== "resultados"))}
                {section === "direcao" &&
                  renderNavItems(
                    items.filter(
                      (item) => !item.subgroup && item.id !== "diretoria",
                    ),
                  )}
                {items.some((item) => item.subgroup === "frota") && (
                  <button
                    type="button"
                    className={`nav-item nav-flyout-trigger ${items.some((item) => item.subgroup === "frota" && item.id === currentScreen) ? "active" : ""}`}
                    data-tip="Frota"
                    aria-expanded={Boolean(frotaMenu)}
                    onClick={(event) => {
                      if (frotaMenu) return setFrotaMenu(null);
                      setViagensMenu(null);
                      setFinanceiroMenu(null);
                      const rect = event.currentTarget.getBoundingClientRect();
                      setFrotaMenu({
                        left: rect.right + 7,
                        top: Math.max(
                          8,
                          Math.min(rect.top, window.innerHeight - 180),
                        ),
                      });
                    }}
                  >
                    <Icon name="truck" />
                    <span className="lbl">Frota</span>
                    <Icon name="chevron-right" size={13} />
                  </button>
                )}
              </div>
            );
          })}

          <div className="nav-section">
            <div className="nav-label">Administração</div>
            {renderNavItems(sidebarNav.filter((n) => n.sistema))}
          </div>
        </div>

        <div className="sidebar-footer">
          <div className="avatar">{userInitials}</div>
          <div className="who" style={{ flex: 1, minWidth: 0 }}>
            <div
              className="who-name"
              style={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {userLogin}
            </div>
            <div
              className="who-org"
              style={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {auth.user.email || "Rodobach"}
            </div>
          </div>
          <button
            onClick={handleLogout}
            title="Sair do sistema"
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: "4px 6px",
              color: "var(--muted)",
              display: "flex",
              alignItems: "center",
              borderRadius: 5,
              flexShrink: 0,
              transition: "color 120ms",
            }}
            onMouseOver={(e) => (e.currentTarget.style.color = "var(--text)")}
            onMouseOut={(e) => (e.currentTarget.style.color = "var(--muted)")}
          >
            <Icon name="external" size={14} />
          </button>
        </div>
      </aside>

      {frotaMenu && (
        <>
          <button
            className="nav-flyout-dismiss"
            aria-label="Fechar opções da frota"
            onClick={() => setFrotaMenu(null)}
          />
          <div
            className="nav-flyout"
            style={{ left: frotaMenu.left, top: frotaMenu.top, "--flyout-top": `${frotaMenu.top}px` }}
          >
            <div className="nav-flyout-title">
              <Icon name="truck" size={14} />
              <span>Frota</span>
            </div>
            {renderNavItems(
              sidebarNav.filter((item) => item.subgroup === "frota"),
            )}
          </div>
        </>
      )}

      {viagensMenu && <>
        <button className="nav-flyout-dismiss" aria-label="Fechar opções de viagens" onClick={() => setViagensMenu(null)}/>
        <div className="nav-flyout" style={{left:viagensMenu.left,top:viagensMenu.top,"--flyout-top":`${viagensMenu.top}px`}}>
          <div className="nav-flyout-title"><Icon name="route" size={14}/><span>Viagens</span></div>
          {renderNavItems(visibleNav.filter(item => item.group === "resultados").map(item => ({...item,group:undefined})))}
        </div>
      </>}
      {financeiroMenu && (
        <>
          <button className="nav-flyout-dismiss" aria-label="Fechar opções financeiras" onClick={() => setFinanceiroMenu(null)} />
          <div className="nav-flyout" style={{ left: financeiroMenu.left, top: financeiroMenu.top, "--flyout-top": `${financeiroMenu.top}px` }}>
            <div className="nav-flyout-title"><Icon name="chart" size={14} /><span>Financeiro</span></div>
            {renderNavItems(
              sidebarNav.filter((item) => item.subgroup === "financeiro" && !["faturamento-diario", "comparativo-faturamento"].includes(item.id)),
            )}
          </div>
        </>
      )}

      <MainContent
        renderKey={`${currentScreen}:${t.theme}:${t.density}:${auth.user.id || auth.user.login || "user"}:${currentScreen === "evolucao-custos" ? costFocused : ""}:${cteRequest?.revision || 0}`}
      >
        <div className="app-pending-notices">
        {hasScreen("manutencao-plantao") && (auth.user.admin || auth.user.permissions?.["pagamento-despesas"]) && <RepaymentNotice key={auth.user.id}/>}
        {hasScreen("viagens") && <CteNotifications key={auth.user.id || auth.user.login} onOpen={id => { setCteRequest(previous => ({ id, revision: (previous?.revision || 0) + 1 })); onNavigate("viagens"); }} />}
        </div>
        {body}
      </MainContent>

      <TweaksPanel title="Tweaks">
        <TweakSection title="Aparência">
          <TweakRadio
            label="Tema"
            value={t.theme}
            onChange={(v) => setTweak("theme", v)}
            options={[
              { value: "auto", label: "Auto" },
              { value: "light", label: "Claro" },
              { value: "dark", label: "Escuro" },
            ]}
          />
          <TweakRadio
            label="Densidade"
            value={t.density}
            onChange={(v) => setTweak("density", v)}
            options={[
              { value: "comfortable", label: "Confortável" },
              { value: "compact", label: "Compacta" },
            ]}
          />
        </TweakSection>
      </TweaksPanel>
    </div>
  );
};

function formatPhone(raw) {
  if (!raw) return raw;
  const num = String(raw).replace(/\D/g, "");
  if (num.length === 13 && num.startsWith("55")) {
    return `+55 (${num.slice(2, 4)}) ${num.slice(4, 9)}-${num.slice(9)}`;
  }
  if (num.length === 12 && num.startsWith("55")) {
    return `+55 (${num.slice(2, 4)}) ${num.slice(4, 8)}-${num.slice(8)}`;
  }
  return `+${num}`;
}

// Settings — with theme + density switchers
const SettingsScreen = ({
  theme,
  setTheme,
  density,
  setDensity,
  onNavigate,
  canManageUsers,
}) => {
  const [showWaModal, setShowWaModal] = React.useState(false);
  const [waState, setWaState] = React.useState({
    loading: false,
    qrcode: null,
    connected: false,
    phone: null,
    profileName: null,
    error: null,
  });
  const pollRef = React.useRef(null);

  React.useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  async function loadQrCode() {
    setWaState({ loading: true, qrcode: null, connected: false, error: null });
    try {
      const data = await RB_API.whatsappConnect();
      if (data.connected) {
        setWaState({
          loading: false,
          qrcode: null,
          connected: true,
          phone: data.phone,
          profileName: data.profileName,
          error: null,
        });
        return;
      }
      setWaState({
        loading: false,
        qrcode: data.qrcode,
        connected: false,
        phone: null,
        profileName: null,
        error: null,
      });
      if (pollRef.current) clearInterval(pollRef.current);
      pollRef.current = setInterval(async () => {
        try {
          const status = await RB_API.whatsappStatus();
          if (status.state === "open") {
            setWaState({
              loading: false,
              qrcode: null,
              connected: true,
              phone: status.phone,
              profileName: status.profileName,
              error: null,
            });
            clearInterval(pollRef.current);
          }
        } catch {}
      }, 3000);
    } catch (err) {
      setWaState({
        loading: false,
        qrcode: null,
        connected: false,
        error: err.message,
      });
    }
  }

  function openWaModal() {
    setShowWaModal(true);
    loadQrCode();
  }

  function closeWaModal() {
    setShowWaModal(false);
    if (pollRef.current) clearInterval(pollRef.current);
    setWaState({ loading: false, qrcode: null, connected: false, error: null });
  }
  const themeOptions = [
    {
      id: "auto",
      label: "Sistema",
      desc: "Acompanhar o tema do sistema operacional",
      preview: "auto",
    },
    {
      id: "light",
      label: "Claro",
      desc: "Tema claro fixo, ideal para uso diurno",
      preview: "light",
    },
    {
      id: "dark",
      label: "Escuro",
      desc: "Tema escuro fixo, melhor em ambientes com pouca luz",
      preview: "dark",
    },
  ];

  const ThemePreview = ({ kind }) => {
    const bgs = {
      light: {
        bg: "#fafafa",
        surface: "#ffffff",
        border: "#e8e8eb",
        text: "#09090b",
        muted: "#71717a",
        accent: "#4f7fab",
      },
      dark: {
        bg: "#09090b",
        surface: "#0f0f11",
        border: "#232327",
        text: "#fafafa",
        muted: "#71717a",
        accent: "#6a98c4",
      },
    };
    if (kind === "auto") {
      return (
        <div
          style={{
            display: "flex",
            borderRadius: 6,
            overflow: "hidden",
            border: "1px solid var(--border)",
          }}
        >
          <Mini c={bgs.light} />
          <Mini c={bgs.dark} />
        </div>
      );
    }
    return (
      <div
        style={{
          borderRadius: 6,
          overflow: "hidden",
          border: "1px solid var(--border)",
        }}
      >
        <Mini c={bgs[kind]} full />
      </div>
    );
  };

  const Mini = ({ c, full }) => (
    <div
      style={{
        flex: 1,
        width: full ? "100%" : "50%",
        height: 72,
        background: c.bg,
        padding: 8,
        display: "flex",
        gap: 6,
      }}
    >
      <div
        style={{
          width: 18,
          height: "100%",
          background: "#141936",
          borderRadius: 3,
          padding: 4,
          display: "flex",
          flexDirection: "column",
          gap: 3,
        }}
      >
        <div
          style={{
            width: 10,
            height: 2,
            background: "#6a98c4",
            borderRadius: 1,
          }}
        />
        <div
          style={{
            width: 10,
            height: 1.5,
            background: "rgba(255,255,255,0.4)",
            borderRadius: 1,
          }}
        />
        <div
          style={{
            width: 10,
            height: 1.5,
            background: "rgba(255,255,255,0.4)",
            borderRadius: 1,
          }}
        />
      </div>
      <div
        style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4 }}
      >
        <div
          style={{
            height: 10,
            background: c.surface,
            border: `0.5px solid ${c.border}`,
            borderRadius: 2,
            display: "flex",
            padding: 2,
            gap: 2,
            alignItems: "center",
          }}
        >
          <div
            style={{
              width: 8,
              height: 4,
              background: c.text,
              borderRadius: 1,
              opacity: 0.6,
            }}
          />
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 3,
            flex: 1,
          }}
        >
          <div
            style={{
              background: c.surface,
              border: `0.5px solid ${c.border}`,
              borderRadius: 2,
              padding: 3,
            }}
          >
            <div
              style={{
                width: 8,
                height: 1.5,
                background: c.muted,
                borderRadius: 1,
                marginBottom: 2,
              }}
            />
            <div
              style={{
                width: 14,
                height: 3,
                background: c.text,
                borderRadius: 1,
              }}
            />
          </div>
          <div
            style={{
              background: c.surface,
              border: `0.5px solid ${c.border}`,
              borderRadius: 2,
              padding: 3,
            }}
          >
            <div
              style={{
                width: 8,
                height: 1.5,
                background: c.muted,
                borderRadius: 1,
                marginBottom: 2,
              }}
            />
            <div
              style={{
                width: 12,
                height: 3,
                background: c.accent,
                borderRadius: 1,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="view">
      <div className="page-head">
        <div>
          <h1>Configurações</h1>
          <div className="sub">Aparência, conta, integrações e usuários</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="section-head" style={{ marginBottom: 14 }}>
          <div>
            <h2 style={{ color: "var(--text)", fontSize: 14 }}>Aparência</h2>
            <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
              Personalize o tema e a densidade da interface
            </div>
          </div>
        </div>

        <div style={{ marginBottom: 22 }}>
          <div className="row between" style={{ marginBottom: 10 }}>
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 500 }}>Tema</div>
              <div className="muted" style={{ fontSize: 11.5, marginTop: 2 }}>
                {theme === "auto"
                  ? "Acompanhando o sistema operacional"
                  : `Fixo em modo ${theme === "light" ? "claro" : "escuro"}`}
              </div>
            </div>
          </div>

          <div className="grid cols-3" style={{ gap: 12 }}>
            {themeOptions.map((opt) => {
              const active = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  onClick={() => setTheme(opt.id)}
                  style={{
                    border: `1.5px solid ${active ? "var(--brand-blue)" : "var(--border)"}`,
                    borderRadius: 8,
                    background: active
                      ? "var(--accent-soft)"
                      : "var(--surface)",
                    padding: 12,
                    cursor: "pointer",
                    textAlign: "left",
                    boxShadow: active
                      ? "0 0 0 3px color-mix(in oklab, var(--brand-blue) 12%, transparent)"
                      : "none",
                    transition: "all 120ms ease",
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                  }}
                >
                  <ThemePreview kind={opt.preview} />
                  <div className="row between">
                    <div>
                      <div style={{ fontSize: 12.5, fontWeight: 500 }}>
                        {opt.label}
                      </div>
                      <div
                        className="muted"
                        style={{ fontSize: 11.5, marginTop: 2 }}
                      >
                        {opt.desc}
                      </div>
                    </div>
                    <div
                      style={{
                        width: 16,
                        height: 16,
                        borderRadius: "50%",
                        border: `1.5px solid ${active ? "var(--brand-blue)" : "var(--border-strong)"}`,
                        background: active
                          ? "var(--brand-blue)"
                          : "transparent",
                        display: "grid",
                        placeItems: "center",
                        flexShrink: 0,
                      }}
                    >
                      {active && (
                        <Icon
                          name="check"
                          size={10}
                          strokeWidth={3}
                          style={{ color: "#fff" }}
                        />
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ borderTop: "1px solid var(--divider)", paddingTop: 16 }}>
          <div className="row between" style={{ marginBottom: 10 }}>
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 500 }}>
                Densidade da interface
              </div>
              <div className="muted" style={{ fontSize: 11.5, marginTop: 2 }}>
                Ajuste o espaçamento de tabelas e cards
              </div>
            </div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            {[
              {
                id: "comfortable",
                label: "Confortável",
                desc: "Mais espaço entre os elementos",
              },
              {
                id: "compact",
                label: "Compacta",
                desc: "Mais informação por tela",
              },
            ].map((opt) => {
              const active = density === opt.id;
              return (
                <button
                  key={opt.id}
                  onClick={() => setDensity(opt.id)}
                  style={{
                    flex: 1,
                    border: `1.5px solid ${active ? "var(--brand-blue)" : "var(--border)"}`,
                    background: active
                      ? "var(--accent-soft)"
                      : "var(--surface)",
                    borderRadius: 8,
                    padding: "10px 14px",
                    cursor: "pointer",
                    textAlign: "left",
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <div
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: "50%",
                      border: `1.5px solid ${active ? "var(--brand-blue)" : "var(--border-strong)"}`,
                      background: active ? "var(--brand-blue)" : "transparent",
                      display: "grid",
                      placeItems: "center",
                      flexShrink: 0,
                    }}
                  >
                    {active && (
                      <Icon
                        name="check"
                        size={10}
                        strokeWidth={3}
                        style={{ color: "#fff" }}
                      />
                    )}
                  </div>
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 500 }}>
                      {opt.label}
                    </div>
                    <div
                      className="muted"
                      style={{ fontSize: 11.5, marginTop: 1 }}
                    >
                      {opt.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="section-head">
        <h2>Outras configurações</h2>
      </div>
      <div className="grid cols-3">
        {[
          {
            t: "Conta da empresa",
            d: "Norte Logística · CNPJ 32.480.591/0001-04",
            i: "user",
          },
          {
            t: "Usuários e permissões",
            d: "Gerenciar acessos e telas liberadas",
            i: "user",
            action: canManageUsers ? () => onNavigate("usuarios") : null,
          },
          {
            t: "Perfis de alerta",
            d: "Velocidade · RPM · Cerca virtual · Sirene",
            i: "bell",
          },
          {
            t: "Integração Trucks",
            d: "API v3.4 · token expira em 142 dias",
            i: "plug",
          },
          {
            t: "Webhooks e notificações",
            d: "2 webhooks ativos",
            i: "external",
          },
          {
            t: "Exportação e BI",
            d: "PowerBI · Looker Studio · CSV",
            i: "download",
          },
        ].map((c, i) => (
          <div
            key={i}
            className="card"
            style={{
              cursor: c.action ? "pointer" : "default",
              opacity: c.action === null ? 0.72 : 1,
            }}
            onClick={c.action || undefined}
          >
            <div className="row between">
              <div className="row" style={{ gap: 10 }}>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 6,
                    background: "var(--accent-soft)",
                    display: "grid",
                    placeItems: "center",
                    color: "var(--brand-blue)",
                    border: "1px solid var(--accent-border)",
                  }}
                >
                  <Icon name={c.i} size={15} />
                </div>
                <h3 style={{ margin: 0, fontSize: 13 }}>{c.t}</h3>
              </div>
              <Icon name="chevron-right" size={14} className="dim" />
            </div>
            <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>
              {c.d}
            </div>
          </div>
        ))}

        {/* Card WhatsApp */}
        <div
          className="card"
          style={{ cursor: "pointer" }}
          onClick={openWaModal}
        >
          <div className="row between">
            <div className="row" style={{ gap: 10 }}>
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 6,
                  background: "color-mix(in oklab, #25d366 12%, transparent)",
                  display: "grid",
                  placeItems: "center",
                  color: "#25d366",
                  border:
                    "1px solid color-mix(in oklab, #25d366 25%, transparent)",
                }}
              >
                <Icon name="whatsapp" size={15} />
              </div>
              <h3 style={{ margin: 0, fontSize: 13 }}>WhatsApp</h3>
            </div>
            <Icon name="chevron-right" size={14} className="dim" />
          </div>
          <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>
            Conectar celular para automações
          </div>
        </div>
      </div>

      {/* Modal QR Code WhatsApp */}
      {showWaModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: 16,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeWaModal();
          }}
        >
          <div
            style={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: 12,
              padding: 24,
              width: "100%",
              maxWidth: 380,
            }}
          >
            <div className="row between" style={{ marginBottom: 20 }}>
              <div className="row" style={{ gap: 8 }}>
                <div
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 6,
                    background: "color-mix(in oklab, #25d366 12%, transparent)",
                    display: "grid",
                    placeItems: "center",
                    color: "#25d366",
                    border:
                      "1px solid color-mix(in oklab, #25d366 25%, transparent)",
                  }}
                >
                  <Icon name="whatsapp" size={13} />
                </div>
                <h2 style={{ margin: 0, fontSize: 15 }}>Conectar WhatsApp</h2>
              </div>
              <button
                onClick={closeWaModal}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "var(--muted)",
                  padding: 4,
                }}
              >
                <Icon name="x" size={18} />
              </button>
            </div>

            {waState.loading && (
              <div
                style={{
                  textAlign: "center",
                  padding: "40px 0",
                  color: "var(--muted)",
                  fontSize: 13,
                }}
              >
                Gerando QR Code...
              </div>
            )}

            {waState.connected && (
              <div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "16px 0 20px",
                  }}
                >
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: "50%",
                      flexShrink: 0,
                      background:
                        "color-mix(in oklab, #25d366 12%, transparent)",
                      border: "2px solid #25d366",
                      display: "grid",
                      placeItems: "center",
                      color: "#25d366",
                    }}
                  >
                    <Icon name="check" size={20} strokeWidth={2.5} />
                  </div>
                  <div>
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 600,
                        color: "#25d366",
                      }}
                    >
                      WhatsApp conectado!
                    </div>
                    {waState.profileName && (
                      <div
                        style={{
                          fontSize: 12.5,
                          color: "var(--text)",
                          marginTop: 1,
                        }}
                      >
                        {waState.profileName}
                      </div>
                    )}
                    {waState.phone && (
                      <div
                        className="muted"
                        style={{ fontSize: 12, marginTop: 1 }}
                      >
                        {formatPhone(waState.phone)}
                      </div>
                    )}
                  </div>
                </div>

                <div
                  className="row"
                  style={{ gap: 8, justifyContent: "flex-end" }}
                >
                  <button
                    onClick={closeWaModal}
                    className="btn primary"
                    style={{ fontSize: 13 }}
                  >
                    Fechar
                  </button>
                </div>
              </div>
            )}

            {waState.qrcode && !waState.connected && (
              <div style={{ textAlign: "center" }}>
                <div
                  className="muted"
                  style={{ fontSize: 12, marginBottom: 14, lineHeight: 1.5 }}
                >
                  Abra o WhatsApp → <strong>Dispositivos vinculados</strong> →{" "}
                  <strong>Vincular um dispositivo</strong>
                </div>
                <img
                  src={waState.qrcode}
                  alt="QR Code WhatsApp"
                  style={{
                    width: 220,
                    height: 220,
                    borderRadius: 8,
                    border: "1px solid var(--border)",
                  }}
                />
                <div
                  className="muted"
                  style={{ fontSize: 11.5, marginTop: 10 }}
                >
                  Aguardando leitura do QR Code...
                </div>
                <button
                  onClick={loadQrCode}
                  className="btn primary"
                  style={{ marginTop: 14, fontSize: 13 }}
                >
                  Gerar novo QR Code
                </button>
              </div>
            )}

            {waState.error && (
              <div style={{ textAlign: "center", padding: "20px 0" }}>
                <div
                  style={{ color: "#dc2626", fontSize: 13, marginBottom: 12 }}
                >
                  {waState.error}
                </div>
                <button
                  onClick={loadQrCode}
                  className="btn primary"
                  style={{ fontSize: 13 }}
                >
                  Tentar novamente
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

window.App = App;

// Mount
ReactDOM.createRoot(document.getElementById("app")).render(<App />);

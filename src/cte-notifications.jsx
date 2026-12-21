import React, { useEffect, useRef, useState } from 'react';
import './cte-notifications.css';

function elapsed(value) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (!Number.isFinite(minutes)) return '';
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h`;
  const days = Math.floor(minutes / 1440);
  return `${days} ${days === 1 ? 'dia' : 'dias'}`;
}

export default function CteNotifications({ onOpen }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const root = useRef(null);
  const trigger = useRef(null);
  useEffect(() => {
    let active = true, busy = false;
    const refresh = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const result = await window.RB_API.getPendenciasCte();
        if (active) { setData(result); setError(false); }
      } catch { if (active) setError(true); }
      finally { busy = false; }
    };
    refresh();
    const interval = setInterval(refresh, 60000);
    window.addEventListener('rodobach:cte-changed', refresh);
    window.addEventListener('focus', refresh);
    return () => { active = false; clearInterval(interval); window.removeEventListener('focus', refresh); window.removeEventListener('rodobach:cte-changed', refresh); };
  }, [revision]);
  useEffect(() => {
    if (!open) return;
    const outside = event => { if (!root.current?.contains(event.target)) setOpen(false); };
    const escape = event => { if (event.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);
  const navigate = id => { setOpen(false); onOpen(id); };
  return <div className="cte-notifications" ref={root}>
    <button ref={trigger} className="btn cte-notifications-trigger" aria-expanded={open} aria-controls="cte-pending-panel" aria-label={`Pendências de CT-e${data ? `: ${data.total} viagens` : ''}${error ? ' — falha ao atualizar' : ''}`} onClick={() => { setOpen(!open); if (!open) setRevision(n => n + 1); }}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
      <span>Pendências CT-e</span>{error ? <b>!</b> : data?.total > 0 ? <b>{data.total}</b> : null}
    </button>
    {open && <section id="cte-pending-panel" className="cte-pending-panel" aria-label="Viagens aguardando CT-e">
      <header><div><span className="cte-eyebrow">CENTRAL DE DOCUMENTOS</span><strong>Aguardando CT-e</strong><small>{data ? `${data.total} ${data.total === 1 ? 'viagem precisa' : 'viagens precisam'} de atenção` : 'Consultando pendências…'}</small></div><button className="btn cte-close" aria-label="Fechar pendências" onClick={() => { setOpen(false); trigger.current?.focus(); }}>×</button></header>
      {error && <div role="alert" className="cte-pending-message">Não foi possível atualizar. {data && 'A lista pode estar desatualizada.'} <button className="btn" onClick={() => setRevision(n => n + 1)}>Tentar novamente</button></div>}
      {!error && data?.total === 0 && <p className="cte-pending-message">Tudo em dia! Nenhuma viagem aguardando CT-e.</p>}
      <div className="cte-pending-list">{data?.items.map(item => <button key={item.id} className="cte-pending-item" onClick={() => navigate(item.id)}>
        <span className="cte-item-heading"><strong>Viagem {item.numero}</strong><span className="cte-plate">{item.placa || 'Sem placa'}</span></span>
        <span className="cte-client">{item.clientes || 'Cliente não informado'}</span>
        <span className="cte-item-meta"><span className="cte-pending-count"><i />{item.cargasPendentes} {item.cargasPendentes === 1 ? 'carga pendente' : 'cargas pendentes'}</span><small>Criada há {elapsed(item.criadoEm)}</small></span>
        <span className="cte-item-action">Ver viagem e vincular CT-e <span aria-hidden="true">↗</span></span>
      </button>)}</div>
      <footer><button className="btn cte-view-all" onClick={() => navigate(null)}>Ver todas as pendências <span aria-hidden="true">→</span></button><small><i />Atualizado automaticamente a cada minuto</small></footer>
    </section>}
  </div>;
}

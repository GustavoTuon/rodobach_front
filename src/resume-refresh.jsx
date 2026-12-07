import React, { useEffect, useState } from "react";
import { getLoadingActivity, subscribeLoadingActivity } from "./loading-activity.js";
import "./resume-refresh.css";

export const RESUME_REFRESH_AFTER = 5 * 60 * 1000;
const reloadPage = () => window.location.reload();

// No polling: only returning to the app can request a refresh.
export function watchResumeRefresh({ reload = reloadPage, onDeferred }) {
  let lastActivity = Date.now();
  let stale = false;
  let reloading = false;
  let deferred = false;
  const edited = new Set();
  const isVisible = () => !document.hidden && navigator.onLine !== false;
  const hasWork = () => {
    for (const node of edited) if (!node.isConnected) edited.delete(node);
    return edited.size > 0 || Boolean(document.querySelector('dialog[open], [role="dialog"], form, [data-prevent-auto-refresh]'));
  };
  const refresh = () => {
    if (!stale || reloading || !isVisible() || getLoadingActivity().pending) return;
    if (deferred || hasWork()) {
      deferred = true;
      onDeferred(true);
      return;
    }
    reloading = true;
    reload();
  };
  const resume = () => {
    if (!isVisible()) return;
    stale ||= Date.now() - lastActivity >= RESUME_REFRESH_AFTER;
    lastActivity = Date.now();
    refresh();
  };
  const leave = () => { if (!stale) lastActivity = Date.now(); };
  const visibility = () => { if (document.hidden) leave(); else resume(); };
  const edit = event => {
    if (event.target.matches?.('input, select, textarea, [contenteditable]:not([contenteditable="false"])')) edited.add(event.target);
  };
  const activity = () => {
    // Also catches a laptop waking with the same tab still selected.
    resume();
  };
  const events = [
    [window, "focus", resume], [window, "blur", leave],
    [window, "pageshow", resume], [window, "online", resume],
    [document, "visibilitychange", visibility],
    [document, "input", edit], [document, "change", edit],
    [document, "pointerdown", activity], [document, "keydown", activity],
    [document, "pointermove", activity], [document, "scroll", activity],
  ];
  events.forEach(([target, name, listener]) => target.addEventListener(name, listener, true));
  const unsubscribe = subscribeLoadingActivity(refresh);
  return () => {
    events.forEach(([target, name, listener]) => target.removeEventListener(name, listener, true));
    unsubscribe();
  };
}

export function ResumeRefresh({ reload = reloadPage }) {
  const [deferred, setDeferred] = useState(false);
  useEffect(() => watchResumeRefresh({ reload, onDeferred: setDeferred }), [reload]);
  if (!deferred) return null;
  return <aside className="resume-refresh" role="status">
    <span>A aba ficou inativa e os dados podem estar desatualizados. Salve seu trabalho antes de atualizar; campos não salvos serão descartados.</span>
    <button type="button" onClick={() => {
      if (!getLoadingActivity().pending && navigator.onLine !== false) reload();
    }}>Atualizar página</button>
  </aside>;
}

// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ResumeRefresh, RESUME_REFRESH_AFTER } from "./resume-refresh.jsx";
import { beginLoadingActivity } from "./loading-activity.js";

let reload;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-07T12:00:00Z"));
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  reload = vi.fn();
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });
const age = () => vi.advanceTimersByTime(RESUME_REFRESH_AFTER + 1);

it("does not poll and refreshes once on returning to an old tab", () => {
  render(<ResumeRefresh reload={reload} />);
  fireEvent.blur(window);
  age();
  expect(reload).not.toHaveBeenCalled();
  fireEvent.focus(window);
  fireEvent(document, new Event("visibilitychange"));
  expect(reload).toHaveBeenCalledTimes(1);
});

it("does not refresh on quick tab switches or while the user stays active", () => {
  render(<ResumeRefresh reload={reload} />);
  for (let i = 0; i < 10; i++) {
    vi.advanceTimersByTime(60000);
    fireEvent.pointerMove(document);
    fireEvent.focus(window);
  }
  expect(reload).not.toHaveBeenCalled();
});

it("waits until visible and online, including a return from sleep", () => {
  render(<ResumeRefresh reload={reload} />);
  vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  fireEvent(document, new Event("visibilitychange"));
  age();
  fireEvent.focus(window);
  expect(reload).not.toHaveBeenCalled();
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  fireEvent(document, new Event("visibilitychange"));
  expect(reload).not.toHaveBeenCalled();
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  fireEvent.online(window);
  expect(reload).toHaveBeenCalledTimes(1);
});

it("refreshes after sleep even when the browser did not emit focus", () => {
  render(<ResumeRefresh reload={reload} />);
  age();
  fireEvent.pointerMove(document);
  expect(reload).toHaveBeenCalledTimes(1);
});

it("preserves changed fields and requires an explicit refresh", () => {
  render(<><ResumeRefresh reload={reload} /><input aria-label="Despesa" /></>);
  fireEvent.change(screen.getByLabelText("Despesa"), { target: { value: "123" } });
  age();
  fireEvent.focus(window);
  expect(reload).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Despesa").value).toBe("123");
  expect(screen.getByRole("status").textContent).toContain("Salve seu trabalho");
  fireEvent.click(screen.getByRole("button", { name: "Atualizar página" }));
  expect(reload).toHaveBeenCalledTimes(1);
});

it.each([<form key="form" />, <dialog key="dialog" open />])("preserves open forms and dialogs", element => {
  render(<><ResumeRefresh reload={reload} />{element}</>);
  age();
  fireEvent.focus(window);
  expect(reload).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Atualizar página" })).toBeTruthy();
});

it("waits for requests to finish before refreshing", () => {
  render(<ResumeRefresh reload={reload} />);
  const finish = beginLoadingActivity();
  age();
  fireEvent.focus(window);
  expect(reload).not.toHaveBeenCalled();
  finish();
  expect(reload).toHaveBeenCalledTimes(1);
});

it("removes listeners on unmount", () => {
  const { unmount } = render(<ResumeRefresh reload={reload} />);
  unmount();
  age();
  fireEvent.focus(window);
  expect(reload).not.toHaveBeenCalled();
});

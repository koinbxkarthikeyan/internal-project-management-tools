"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { isWeekend } from "@/features/work/utils";
import { DisabledTip } from "./DisabledTip";
import { Field, controlClass } from "./FormControls";
import { CalendarIcon } from "./icons";

const SHOWN = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const TITLE = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const FULL = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const WEEK = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const MARGIN = 8;

const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
const at = (d: string) => new Date(`${d}T00:00:00Z`);
/** The month `by` months from `y`/`m`, as a year, a month and a sortable "yyyy-mm" key. */
function shift(y: number, m: number, by: number) {
  const n = y * 12 + m + by;
  const ny = Math.floor(n / 12);
  const nm = n - ny * 12;
  return { y: ny, m: nm, key: iso(ny, nm, 1).slice(0, 7) };
}

type Props = {
  /** The field's label. Leave it out (with `bare`) for a date box that sits inside another control, such as the from / to filter. */
  label?: string;
  /** yyyy-mm-dd, or "" for no date. */
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  min?: string;
  max?: string;
  /** Days that can't be picked (leave); days outside min / max never can. */
  blocked?: ReadonlySet<string>;
  /** Saturdays and Sundays can be picked (work and leave days leave them off). */
  allowWeekends?: boolean;
  /** Shows a "Clear date" row. Defaults to every field that is not required. */
  clearable?: boolean;
  /** No label or wrapper, a plain trigger (give it `ariaLabel`). */
  bare?: boolean;
  ariaLabel?: string;
  /** Classes for the trigger button in `bare` mode. */
  className?: string;
  placeholder?: string;
  /** Classes for the field's wrapper (its place in a grid). */
  fieldClassName?: string;
  /** A day was picked or the date was cleared (not a click on the day already chosen): the caller moves on to the next field. */
  onPicked?: () => void;
};

/**
 * One date, picked from the application's calendar popup (the same look everywhere). The popup is a top-layer popover placed from the button's position on
 * screen, so a form, table or side panel never clips it: below the button, or above it when there is no room, always 8px inside the screen. Inside a modal
 * <dialog> it is rendered in that dialog (everything outside a modal dialog is inert). It closes on Escape (and only it, not the form behind), on a click
 * outside, and on a scroll of the page or a resize. A required field keeps a hidden twin input, so the form's required check sees it.
 */
export default function DayField({ label, value, onChange, required, disabled, disabledReason, min, max, blocked, allowWeekends = false, clearable = !required, bare = false, ariaLabel, className = "", placeholder = "Select a date", fieldClassName, onPicked }: Props) {
  const popId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState({ y: 0, m: 0 });
  const [host, setHost] = useState<Element | null>(null);

  const lead = (new Date(Date.UTC(view.y, view.m, 1)).getUTCDay() + 6) % 7; // Monday first
  const count = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const today = new Date().toISOString().slice(0, 10);
  const off = (d: string) => (!!min && d < min) || (!!max && d > max) || !!blocked?.has(d) || (!allowWeekends && isWeekend(d));
  const reach = (by: number) => {
    const t = shift(view.y, view.m, by);
    return { ...t, ok: by < 0 ? !min || t.key >= min.slice(0, 7) : !max || t.key <= max.slice(0, 7) };
  };

  function show() {
    const start = value || min || today;
    setView({ y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) - 1 });
    setHost(trigger.current?.closest("dialog") ?? document.body);
    setOpen(true);
  }

  function close(returnFocus = false) {
    setOpen(false);
    if (returnFocus) trigger.current?.focus();
  }

  function pick(d: string) {
    if (d === value) return close(true);
    onChange(d);
    close(true);
    onPicked?.();
  }

  // Show the popover and put it beside the button (again when the month has more or fewer weeks); the focus goes to the chosen day, else the first day that can be picked.
  useLayoutEffect(() => {
    const el = panel.current;
    const anchor = trigger.current;
    if (!open || !el || !anchor) return;
    if (!el.matches(":popover-open")) el.showPopover();
    const r = anchor.getBoundingClientRect();
    const w = Math.min(window.matchMedia("(pointer: coarse), (max-width: 639px)").matches ? 292 : 224, window.innerWidth - 2 * MARGIN);
    const h = el.offsetHeight;
    const flip = window.innerHeight - r.bottom - 4 - MARGIN < h && r.top - 4 - MARGIN > window.innerHeight - r.bottom;
    const top = flip ? r.top - 4 - h : r.bottom + 4;
    el.style.width = `${w}px`;
    el.style.left = `${Math.min(Math.max(MARGIN, r.left), window.innerWidth - w - MARGIN)}px`;
    el.style.top = `${Math.min(Math.max(MARGIN, top), window.innerHeight - h - MARGIN)}px`;
  }, [open, view]);

  useEffect(() => {
    const el = panel.current;
    if (!open || !el) return;
    (el.querySelector<HTMLElement>("[aria-pressed='true']:not(:disabled)") ?? el.querySelector<HTMLElement>("[data-day]:not(:disabled)") ?? el.querySelector<HTMLElement>("button:not(:disabled)"))?.focus({ preventScroll: true });
    // Escape is taken here, before a form or dialog behind the popup sees it.
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      close(true);
    };
    const outside = (e: MouseEvent) => {
      if (!el.contains(e.target as Node) && !trigger.current?.contains(e.target as Node)) close();
    };
    // Scrolling inside the popup does not close it; scrolling anything else does (the button has moved), and so does a resize.
    const onScroll = (e: Event) => !el.contains(e.target as Node) && close();
    const onResize = () => close();
    document.addEventListener("keydown", esc, true);
    document.addEventListener("mousedown", outside);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("keydown", esc, true);
      document.removeEventListener("mousedown", outside);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  // Arrow keys walk the days that can be picked (a week up or down, a day left or right).
  function onDayKey(e: React.KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    const days = [...(panel.current?.querySelectorAll<HTMLElement>("[data-day]") ?? [])];
    const next = days[days.indexOf(e.target as HTMLElement) + step];
    e.preventDefault();
    if (next && !(next as HTMLButtonElement).disabled) next.focus();
  }

  const shown = value ? SHOWN.format(at(value)) : "";
  const triggerButton = (
    <button
      ref={trigger}
      type="button"
      disabled={disabled}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={popId}
      aria-label={ariaLabel}
      onClick={() => (open ? close() : show())}
      className={`${bare ? `${className} text-left` : `${controlClass} h-10 text-left disabled:opacity-60`} flex items-center justify-between gap-2`}
    >
      <span className={`min-w-0 truncate ${shown ? "" : "text-muted"}`}>{shown || placeholder}</span>
      <CalendarIcon width={16} height={16} className="shrink-0 text-muted" />
    </button>
  );

  const nav = (by: number, name: string) => {
    const t = reach(by);
    return (
      <button type="button" disabled={!t.ok} aria-label={name} onClick={() => setView({ y: t.y, m: t.m })} className="grid h-7 w-6 place-items-center rounded-md text-muted hover:bg-hover disabled:opacity-30 disabled:hover:bg-transparent pointer-coarse:size-10 max-sm:size-10">
        <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {/* One chevron moves a month, two move a year; the right-hand ones are the left-hand ones turned round. */}
          <g transform={by > 0 ? "translate(24 0) scale(-1 1)" : undefined}>{Math.abs(by) === 12 ? <path d="M12 6l-6 6 6 6M19 6l-6 6 6 6" /> : <path d="M15 6l-6 6 6 6" />}</g>
        </svg>
      </button>
    );
  };

  const popup =
    open && host
      ? createPortal(
          <div
            ref={panel}
            id={popId}
            popover="manual"
            role="dialog"
            aria-label={`${label ?? ariaLabel ?? "Date"} calendar`}
            className="anim-menu-in m-0 overflow-hidden rounded-xl border border-border bg-surface p-2 text-foreground shadow-menu"
            style={{ position: "fixed", inset: "auto" }}
          >
            <div className="mb-1 flex items-center justify-between">
              {nav(-12, "Previous year")}
              {nav(-1, "Previous month")}
              <span aria-live="polite" className="min-w-0 flex-1 text-center text-[13px] font-semibold leading-tight">{TITLE.format(new Date(Date.UTC(view.y, view.m, 1)))}</span>
              {nav(1, "Next month")}
              {nav(12, "Next year")}
            </div>
            <div className="grid grid-cols-7 gap-0.5 text-center text-xs max-sm:text-sm pointer-coarse:text-sm" onKeyDown={onDayKey}>
              {WEEK.map((w) => (
                <span key={w} className="py-1 font-medium text-muted">{w}</span>
              ))}
              {Array.from({ length: lead }, (_, i) => (
                <span key={`b${i}`} />
              ))}
              {Array.from({ length: count }, (_, i) => {
                const d = iso(view.y, view.m, i + 1);
                const on = d === value;
                return (
                  <button
                    key={d}
                    type="button"
                    data-day
                    disabled={off(d)}
                    aria-pressed={on}
                    aria-label={FULL.format(at(d))}
                    onClick={() => pick(d)}
                    className={`h-7 rounded-md tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-accent pointer-coarse:h-10 max-sm:h-10 ${
                      on ? "bg-accent font-semibold text-white" : off(d) ? "cursor-not-allowed text-muted/40" : d === today ? "font-semibold text-accent ring-1 ring-inset ring-accent hover:bg-hover" : "font-medium hover:bg-hover"
                    }`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
            {clearable && (
              <button
                type="button"
                disabled={!value}
                onClick={() => {
                  onChange("");
                  close(true);
                  onPicked?.();
                }}
                className="mt-1 w-full rounded-md border-t border-border px-2 pt-2 text-left text-xs text-muted hover:text-foreground disabled:opacity-40 disabled:hover:text-muted pointer-coarse:py-2 max-sm:py-2"
              >
                Clear date
              </button>
            )}
          </div>,
          host,
        )
      : null;

  const body = (
    <div className={bare ? "relative min-w-0 flex-1 sm:flex-none" : "relative"}>
      {bare ? triggerButton : <DisabledTip reason={disabled && disabledReason}>{triggerButton}</DisabledTip>}
      {/* The twin the form's required check reads (the visible trigger is a button). */}
      <input aria-hidden="true" tabIndex={-1} readOnly required={required} value={value} className="pointer-events-none absolute inset-0 -z-10 opacity-0" />
      {popup}
    </div>
  );

  return bare ? body : <Field label={label ?? ""} required={required} className={fieldClassName}>{body}</Field>;
}

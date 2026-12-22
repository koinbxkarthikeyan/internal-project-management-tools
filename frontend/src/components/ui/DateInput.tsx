"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import MultiDatePicker from "./MultiDatePicker";

const SHOWN = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** The calendar's width on a touch screen (see MultiDatePicker); on a computer it is narrower, so this is the most room it ever needs. */
const WIDTH = 296;

type Props = {
  /** The date (ISO, yyyy-mm-dd) or "". */
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  /** Days that can't be picked (leave). */
  blocked?: ReadonlySet<string>;
  /** Weekends can be picked too (an ETA or a created date); a work day (leave, hours) leaves them greyed out. */
  weekends?: boolean;
  /** Adds a "Clear" row to the calendar, for a date that may be left empty. */
  clearable?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  placeholder?: string;
  /** Classes of the button that shows the date (the look of the field it stands in). */
  className?: string;
  /** Called with the button after a date is picked and the calendar has closed (to move on to the next field). */
  onPicked?: (button: HTMLElement) => void;
  /** Extra content inside the button after the date (nothing by default). */
  children?: ReactNode;
};

/**
 * One date from a calendar that opens under the field. The calendar is a top-layer popover placed from the field's position on screen (so a form, a table or a side panel
 * never clips it): as wide as it needs, kept inside the screen, and flipped above the field when there is no room below. It is the same calendar on every screen size and in every
 * form, in place of the browser's own date box, whose popup cannot be placed or styled and runs off a phone's screen.
 */
export default function DateInput({ value, onChange, min, max, blocked, weekends = true, clearable = false, disabled, ariaLabel, placeholder = "Select a date", className = "", onPicked, children }: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  // Where the calendar lives in the page. Inside a form window (a modal <dialog>) everything outside the window is inert, so a calendar in <body> would not take clicks: it goes in the window itself.
  const [host, setHost] = useState<Element | null>(null);

  function close(returnFocus = false) {
    setOpen(false);
    if (returnFocus) trigger.current?.focus();
  }

  useEffect(() => {
    const el = panel.current;
    const anchor = trigger.current;
    if (!el || !anchor || typeof el.showPopover !== "function") return;
    if (!open) {
      if (el.matches(":popover-open")) el.hidePopover();
      return;
    }
    el.showPopover();
    const place = () => {
      const r = anchor.getBoundingClientRect();
      const w = Math.min(WIDTH, window.innerWidth - 16);
      const h = el.offsetHeight;
      const below = window.innerHeight - r.bottom - 8;
      const flip = below < h && r.top - 8 > below;
      el.style.width = `${w}px`;
      el.style.left = `${Math.min(Math.max(8, r.left), window.innerWidth - w - 8)}px`;
      el.style.top = `${flip ? Math.max(8, r.top - h - 4) : Math.max(8, Math.min(r.bottom + 4, window.innerHeight - h - 8))}px`;
    };
    place();
    // The day picked (or the first one that can be) takes the keyboard focus, so the calendar works without the mouse.
    requestAnimationFrame(() => el.querySelector<HTMLElement>("button[aria-pressed=true]:not(:disabled), button[aria-pressed]:not(:disabled)")?.focus({ preventScroll: true }));
    const outside = (e: MouseEvent | TouchEvent) => {
      if (!el.contains(e.target as Node) && !anchor.contains(e.target as Node)) close();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation(); // closes the calendar, not the form behind it
      close(true);
    };
    // Scrolling the page or a form behind it, or turning the screen, closes it (the field has moved); scrolling the calendar itself does not.
    const openedAt = performance.now();
    const onScroll = (e: Event) => performance.now() - openedAt > 300 && !el.contains(e.target as Node) && close();
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", esc, true);
    window.addEventListener("scroll", onScroll, true);
    const onResize = () => close();
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", esc, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        role="combobox"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={id}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (setHost(trigger.current?.closest("dialog") ?? document.body), setOpen((o) => !o))}
        className={`flex items-center gap-2 text-left disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
      >
        <span className={`min-w-0 flex-1 truncate ${value ? "" : "text-muted"}`}>{value ? SHOWN.format(new Date(`${value}T00:00:00Z`)) : placeholder}</span>
        <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-muted">
          <rect x="3" y="4.5" width="14" height="12" rx="2" />
          <path d="M3 8.5h14M7 3v3M13 3v3" />
        </svg>
        {children}
      </button>
      {host &&
        createPortal(
          <div
            ref={panel}
            id={id}
            popover="manual"
            role="dialog"
            aria-label={ariaLabel ?? "Choose a date"}
            className="anim-menu-in m-0 overflow-hidden rounded-xl border border-border bg-surface p-1 text-sm text-foreground shadow-menu"
            style={{ position: "fixed", inset: "auto" }}
          >
            {open && (
              <>
                <MultiDatePicker
                  compact
                  fill
                  weekends={weekends}
                  value={value ? [value] : []}
                  min={min}
                  max={max}
                  taken={blocked}
                  onChange={(v) => {
                    const picked = v.find((d) => d !== value);
                    // Clicking the day that is already chosen just closes the calendar (the date stays).
                    if (!picked) return close(true);
                    onChange(picked);
                    close(true);
                    if (trigger.current) onPicked?.(trigger.current);
                  }}
                />
                {clearable && value && (
                  <button type="button" onClick={() => (onChange(""), close(true))} className="btn-inline mt-1 w-full rounded-lg px-3 py-1.5 text-left text-xs font-medium text-accent hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent">
                    Clear date
                  </button>
                )}
              </>
            )}
          </div>,
          host,
        )}
    </>
  );
}

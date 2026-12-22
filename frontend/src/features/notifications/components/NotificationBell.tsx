"use client";

import NotificationKind from "./NotificationKind";
import { useTabKeys } from "@/hooks/useTabKeys";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import EmptyState from "@/components/ui/EmptyState";
import { BellIcon } from "@/components/ui/icons";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { MY_TASK_HREF } from "@/constants/work";
import { EVENT_LABEL, describe, isDirect, isPod, kindTint, timeAgo } from "../describe";
import { useMyTasksStore } from "@/stores/myTasksStore";
import { useOpenNotification } from "../open";
import { selectUnread, useNotificationStore } from "../store";
import type { AppNotification } from "../types";
import ExpandToggle from "@/components/ui/ExpandToggle";

const WIDTH = 384;
/** Where notifications come from. */
function ConnectionLine() {
  return (
    <p className="flex items-center gap-1.5 border-b border-border px-4 py-1.5 text-xs text-muted" role="status" data-notification-status="local">
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" aria-hidden="true" />
      Shared with every computer · new ones show up within seconds
    </p>
  );
}

/** The bell in the header: unread count, and a panel with the list, Mark read and Mark all as read. Clicking one opens its task. */
export default function NotificationBell() {
  const { user, settingsOnly } = useAuth();
  const router = useRouter();
  const openNotification = useOpenNotification();
  const allItems = useNotificationStore((s) => s.items);
  const filter = useNotificationStore((s) => s.filter);
  const hasMore = useNotificationStore((s) => s.hasMore);
  const loading = useNotificationStore((s) => s.loading);
  const error = useNotificationStore((s) => s.error);
  // The server filters by itself; this keeps the list right while a change is still arriving.
  const shown = filter === "unread" ? allItems.filter((n) => !n.read) : filter === "read" ? allItems.filter((n) => n.read) : allItems;
  // Unread first, then newest first.
  const items = [...shown].sort((x, y) => Number(x.read) - Number(y.read) || y.occurredAt.localeCompare(x.occurredAt));
  const unread = useNotificationStore(selectUnread);
  // How many open Subtasks are assigned to the signed-in person (by their user id; the lists come from the data, not from the notifications).
  const myTickets = useMyTasksStore((s) => (s.scope === user?.id ? s.buckets.tickets.filter((t) => t.status !== "Done").length : 0));
  const [open, setOpen] = useState(false);
  // Full view: the same panel grows wider and taller where it is, and each notification shows its changes in full.
  const [full, setFull] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0, width: WIDTH });
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  function toggle() {
    if (!open && button.current) {
      const r = button.current.getBoundingClientRect();
      const width = Math.min(WIDTH, window.innerWidth - 16);
      // Always under the bell, the same place whether it was clicked or the key was pressed (kept inside the screen).
      setPos({ top: Math.max(8, r.bottom + 8), left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)), width });
    }
    setFull(false);
    setOpen((o) => !o);
  }

  // The app has more than one bell (the top bar and the sidebar): only one panel is ever open, and the key does nothing while one is.
  const me = useRef(useId());
  useEffect(() => {
    if (open) window.dispatchEvent(new CustomEvent("notifications-opened", { detail: me.current }));
    const other = (e: Event) => (e as CustomEvent).detail !== me.current && setOpen(false);
    window.addEventListener("notifications-opened", other);
    return () => window.removeEventListener("notifications-opened", other);
  }, [open]);

  // While the panel is open 1 2 3 pick All, Unread, Read.
  useTabKeys([{ id: "all" }, { id: "unread" }, { id: "read" }], (id) => useNotificationStore.getState().setFilter(id as "all" | "unread" | "read"), { enabled: open, panel: true });

  // The Menu key (between the right Alt and right Ctrl) opens the panel from anywhere, not while typing in a field or with a form open.
  useEffect(() => {
    if (!user || settingsOnly || open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ContextMenu" || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.defaultPrevented) return;
      if ((e.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable=''], [contenteditable=true], [role=combobox]")) return;
      if (document.querySelector("dialog[open], [role=dialog][aria-label=Notifications]")) return;
      // A bell that is not on the screen (the hidden one) leaves the key to the visible bell.
      if (!button.current || button.current.offsetParent === null) return;
      e.preventDefault();
      // The very same path as a click on the bell, so the panel opens in the same place.
      button.current?.click();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [user, settingsOnly, open]);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !button.current?.contains(t)) setOpen(false);
    };
    const keys = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // Full view first returns to the normal size; Esc again closes the panel.
        if (full) setFull(false);
        else {
          setOpen(false);
          button.current?.focus();
        }
        return;
      }
      // Ctrl+F (⌘F) while the panel is open switches it to full view, instead of the browser's find bar; Esc takes it back.
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "f") {
        if (full) return;
        e.preventDefault();
        setFull(true);
      }
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", keys);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", keys);
    };
  }, [open, full]);

  // A new notification arrived (see NotificationFeed): the bell rings for a moment, whether or not the pointer is on it.
  const [ringing, setRinging] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ring = () => {
      setRinging(true);
      clearTimeout(timer);
      timer = setTimeout(() => setRinging(false), 1200);
    };
    window.addEventListener("notification-arrived", ring);
    return () => (window.removeEventListener("notification-arrived", ring), clearTimeout(timer));
  }, []);

  if (!user || settingsOnly) return null;

  // Full view keeps the panel under the bell, wider, and slid left only as far as needed to stay on the screen.
  const fullWidth = Math.min(768, window.innerWidth - 16);
  const panelStyle = full ? { top: pos.top, left: Math.max(8, Math.min(pos.left, window.innerWidth - fullWidth - 8)), width: fullWidth } : { top: pos.top, left: pos.left, width: pos.width };

  function openTask(n: AppNotification) {
    setOpen(false);
    openNotification(n);
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={toggle}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-keyshortcuts="ContextMenu"
        title="Notifications (Menu key, between right Alt and Ctrl)"
        aria-haspopup="dialog"
        aria-expanded={open}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted transition-[background-color,border-color,color] duration-300 ease-out hover:border-amber-400/50 hover:bg-amber-400/15 hover:text-amber-500 focus-visible:border-amber-400/50 focus-visible:text-amber-500 focus-visible:outline-2 focus-visible:outline-accent motion-reduce:transition-none"
      >
        <BellIcon className={`bell-shake ${ringing ? "bell-ringing" : ""}`} />
        {unread > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[11.5px] font-semibold tabular-nums text-white" aria-hidden="true">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open &&
        createPortal(
          <div
            ref={panel}
            role="dialog"
            aria-label="Notifications"
            style={panelStyle}
            className={`anim-fade-up fixed z-[60] flex flex-col overflow-hidden card shadow-menu ${full ? "h-[calc(100dvh-5rem)] max-h-[48rem]" : "max-h-[min(34rem,calc(100vh-5rem))]"}`}
          >
            <div className="flex items-center gap-2 whitespace-nowrap border-b border-border px-4 py-3">
              <h2 className="flex min-w-0 items-center gap-1.5 text-sm font-semibold">
                Notifications {unread > 0 && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">{unread} new</span>}
              </h2>
              <span className="ml-auto" />
              <ExpandToggle expanded={full} onToggle={() => setFull((f) => !f)} label={false} />
              <button
                type="button"
                disabled={unread === 0}
                onClick={() => useNotificationStore.getState().markAllRead()}
                className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-accent hover:bg-hover disabled:cursor-not-allowed disabled:text-muted disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent"
              >
                Mark all read
              </button>
            </div>
            <button
              type="button"
              onClick={() => (setOpen(false), router.push(MY_TASK_HREF))}
              className="flex w-full items-center justify-between gap-2 border-b border-border px-4 py-2 text-left text-xs hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent"
            >
              <span className="text-muted">Subtasks assigned to you</span>
              <span className={`rounded-full px-2 py-0.5 font-semibold tabular-nums ${myTickets > 0 ? "bg-accent-soft text-accent" : "bg-hover text-muted"}`}>{myTickets}</span>
            </button>
            <ConnectionLine />
            <div role="group" aria-label="Show notifications" className="flex gap-1 border-b border-border px-3 py-1.5">
              {(["all", "unread", "read"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={filter === f}
                  onClick={() => useNotificationStore.getState().setFilter(f)}
                  className={`rounded-md px-2.5 py-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-accent ${filter === f ? "bg-accent-soft font-medium text-accent" : "text-muted hover:bg-hover hover:text-foreground"}`}
                >
                  {f === "all" ? "All" : f === "unread" ? "Unread" : "Read"}
                </button>
              ))}
            </div>
            {items.length === 0 ? (
              loading ? (
                <p className="px-4 py-6 text-center text-xs text-muted" role="status">Loading…</p>
              ) : error ? (
                <div role="alert" className="flex flex-col items-center gap-2 px-4 py-6 text-center">
                  <p className="text-sm font-medium">Couldn&apos;t load notifications</p>
                  <p className="text-xs text-muted">Check your connection and try again.</p>
                  <button type="button" onClick={() => useNotificationStore.getState().reload()} className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent">
                    Try again
                  </button>
                </div>
              ) : (
                <EmptyState compact title={filter === "unread" ? "No unread notifications" : filter === "read" ? "No read notifications" : "No notifications yet"} description={filter === "unread" ? "You are all caught up." : filter === "read" ? "Notifications you have read show here." : "You will be told when a task is assigned to you or changes."} />
              )
            ) : (
              <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto">
                {items.map((n) => (
                  <li key={n.id} onClick={() => openTask(n)} className={`flex cursor-pointer items-start gap-2 px-3 py-2.5 transition-colors hover:bg-hover ${n.read ? "" : "bg-accent-soft/50"}`}>
                    {/* The whole card opens the item (the click bubbles up from this button too, so keyboard users get it as well). */}
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 items-start gap-2 rounded-lg px-1 py-0.5 text-left focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-transparent" : "bg-accent"}`} aria-label={n.read ? undefined : "Unread"} />
                      <NotificationKind type={n.type} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className={`text-sm ${full ? "" : "truncate"} ${n.read ? "font-medium" : "font-semibold"}`}>
                            {isDirect(n) ? n.actor.name : `${n.taskCode} · ${n.taskTitle}`}
                          </span>
                          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11.5px] font-medium ${kindTint(n)}`}>{EVENT_LABEL[n.type]}</span>
                        </span>
                        <span className="mt-0.5 block text-xs text-muted">
                          {/* A direct message has the sender as its title; a POD message names who wrote it. */}
                          {n.message && !isPod(n) ? n.message : <><span className="font-medium text-foreground">{n.actor.name}</span>{n.message ? (/^mentioned you/.test(n.message) ? " " : ": ") + n.message : ` ${describe(n)}`}</>}
                        </span>
                        {full && !!n.changes?.length && (
                          <span className="mt-1.5 flex flex-wrap gap-1.5">
                            {n.changes.map((c, i) => (
                              <span key={i} className="rounded-md border border-border bg-background px-2 py-0.5 text-xs text-muted">
                                <span className="font-medium text-foreground">{c.field}</span>
                                {c.from || c.to ? <>: {c.from ?? "–"} → {c.to ?? "–"}</> : null}
                              </span>
                            ))}
                          </span>
                        )}
                        <time dateTime={n.occurredAt} title={new Date(n.occurredAt).toLocaleString()} className="mt-0.5 block text-xs text-muted">
                          {timeAgo(n.occurredAt)}
                        </time>
                      </span>
                    </button>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={(e) => (e.stopPropagation(), useNotificationStore.getState().markRead(n.id))}
                        className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-accent hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent"
                      >
                        Mark read
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {hasMore && (
              <button
                type="button"
                disabled={loading}
                onClick={() => useNotificationStore.getState().loadMore()}
                className="shrink-0 border-t border-border px-4 py-2 text-xs font-medium text-accent hover:bg-hover disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-accent"
              >
                {loading ? "Loading…" : "Load more"}
              </button>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}

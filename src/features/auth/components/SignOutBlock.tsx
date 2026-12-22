"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BookOpenIcon, LogoutIcon, MonitorIcon, MoonIcon, SettingsIcon, SunIcon, ChevronDownIcon } from "@/components/ui/icons";
import { LOGIN_PATH } from "@/constants/auth";
import { signOut } from "@/lib/auth/authService";
import { useThemeStore, type ThemePreference } from "@/stores/themeStore";
import { useAuth } from "../hooks/useAuth";

const THEMES: {
  value: ThemePreference;
  label: string;
  icon: typeof SunIcon;
}[] = [
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
  { value: "system", label: "System", icon: MonitorIcon },
];

const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "?";

function Avatar({ name, size }: { name: string; size: string }) {
  return (
    <span
      className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent`}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

/** Who is signed in, at the bottom of the sidebar: one card (avatar and name) that opens a menu with the account, Theme, Settings and Sign Out. */
export default function SignOutBlock() {
  const { user } = useAuth();
  const router = useRouter();
  const preference = useThemeStore((s) => s.preference);
  const [pos, setPos] = useState<{
    left: number;
    bottom: number;
    width: number;
    zone: DOMRect | null;
  } | null>(null);
  const [themeOpen, setThemeOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const open = pos !== null;
  const close = () => (setPos(null), setThemeOpen(false));

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!menu.current?.contains(t) && !trigger.current?.contains(t)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      trigger.current?.focus();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => (
      document.removeEventListener("mousedown", onDown),
      document.removeEventListener("keydown", onKey)
    );
  }, [open]);

  if (!user) return null;

  const toggle = () => {
    if (open) return close();
    const r = trigger.current!.getBoundingClientRect();
    setPos({
      left: r.left,
      bottom: window.innerHeight - r.top + 8,
      width: 191, // fixed width of the account menu
      zone: (trigger.current?.closest(".sb-pad")?.previousElementSibling ?? trigger.current?.closest("aside"))?.getBoundingClientRect() ?? null,
    });
  };
  // The theme in use now; read only while the menu is open (so never on the server).
  const dark = pos !== null && document.documentElement.classList.contains("dark");
  const item =
    "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-foreground transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent";

  return (
    <div className="border-t border-border pt-2">
      <button
        ref={trigger}
        type="button"
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        title={user.name}
        className="sb-item flex w-full items-center gap-3 rounded-xl border border-border bg-background/60 px-3 py-2 text-left transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent"
      >
        <Avatar name={user.name} size="h-9 w-9" />
        <span className="sb-label min-w-0 flex-1 truncate text-sm font-semibold">
          {user.name}
        </span>
        <span className="sb-label flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border text-muted">
          <ChevronDownIcon width={14} height={14} className={`transition-transform duration-200 ${open ? "" : "rotate-180"}`} />
        </span>
      </button>

      {pos &&
        createPortal(
          <>
            {/* Only the sidebar's menu is blurred (the logo, the page and the account card stay sharp). */}
            {pos.zone && (
              <div
                aria-hidden="true"
                className="fixed z-[55] bg-black/10 backdrop-blur-[2px]"
                style={{ left: pos.zone.left, top: pos.zone.top, width: pos.zone.width, height: pos.zone.height }}
              />
            )}
            <div
              ref={menu}
              role="menu"
              aria-label="Account"
              style={{ left: pos.left, bottom: pos.bottom, width: pos.width }}
              className="fixed z-[60] rounded-2xl border border-border bg-surface p-2 shadow-xl"
            >
              <div className="min-w-0 border-b border-border px-3 pb-3 pt-2">
                <p className="truncate text-sm font-semibold">{user.name}</p>
                <p className="truncate text-xs text-muted">{user.email}</p>
              </div>
              <div className="mt-2 flex flex-col gap-0.5">
                {/* Theme opens a small list to the right on hover (or focus, or a click). */}
                <div
                  className="relative"
                  onMouseEnter={() => setThemeOpen(true)}
                  onMouseLeave={() => setThemeOpen(false)}
                  onBlur={(e) => e.currentTarget.contains(e.relatedTarget as Node) || setThemeOpen(false)}
                >
                  <button
                    type="button"
                    role="menuitem"
                    aria-haspopup="menu"
                    aria-expanded={themeOpen}
                    onClick={() => setThemeOpen(true)}
                    onFocus={() => setThemeOpen(true)}
                    className={`${item} ${themeOpen ? "bg-hover" : ""}`}
                  >
                    {/* The icon and the label show the theme in use now (a sun / "Light", a moon / "Dark"), whatever the preference is; the list beside it still picks System, Light or Dark. */}
                    {dark ? <MoonIcon width={16} height={16} className="text-muted" /> : <SunIcon width={16} height={16} className="text-muted" />}
                    <span>Theme</span>
                    <span className="ml-auto text-xs text-muted">{dark ? "Dark" : "Light"}</span>
                    <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-muted">
                      <path d="m8 5 5 5-5 5" />
                    </svg>
                  </button>
                  {themeOpen && (
                    <div className="absolute left-full top-0 z-10 pl-2">
                      <div role="radiogroup" aria-label="Theme" className="w-40 rounded-2xl border border-border bg-surface p-2 shadow-xl">
                        {THEMES.map(({ value, label, icon: Icon }) => (
                          <button
                            key={value}
                            type="button"
                            role="radio"
                            aria-checked={preference === value}
                            onClick={() => useThemeStore.getState().setPreference(value)}
                            className={`${item} ${preference === value ? "font-medium" : "text-muted"}`}
                          >
                            <span className="flex w-2 shrink-0 justify-center" aria-hidden="true">
                              {preference === value && <span className="h-1.5 w-1.5 rounded-full bg-foreground" />}
                            </span>
                            <Icon width={16} height={16} />
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <Link
                  href="/settings"
                  role="menuitem"
                  onClick={close}
                  className={item}
                >
                  <SettingsIcon width={16} height={16} className="text-muted" />
                  Settings
                </Link>
                <Link
                  href="/guide"
                  role="menuitem"
                  onClick={close}
                  className={item}
                >
                  <BookOpenIcon width={16} height={16} className="text-muted" />
                  Workflow Guide
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    close();
                    signOut();
                    router.replace(LOGIN_PATH);
                  }}
                  className={item}
                >
                  <LogoutIcon width={16} height={16} className="text-muted" />
                  Sign Out
                </button>
              </div>
            </div>
          </>,
          document.body,
        )}
    </div>
  );
}

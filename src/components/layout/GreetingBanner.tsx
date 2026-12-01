"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { MY_TASK_HREF } from "@/constants/work";

// The badges on the right: x, y (in a 640 x 120 box), radius, colour, and a 24-unit line icon for what this app is about (tasks, sprints, hours, people, backlog). The big one in the middle is the focus.
const ICONS = {
  // One per part of this app: the backlog, the sprint cycle, work in progress, blocked and on-hold tasks, done, logged hours, owners, the team, and the Excel export.
  backlog:
    "M8 2h8v4H8zM16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M12 11h4M12 16h4M8 11h.01M8 16h.01",
  sprint:
    "M17 2l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3",
  progress: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM10 8l6 4-6 4z",
  blocked: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM4.9 4.9l14.2 14.2",
  done: "M5 12.5l4.5 4.5L19 7.5",
  hold: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM10 15V9M14 15V9",
  hours: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2",
  owners:
    "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 21v-2a4 4 0 0 1 4-4h3M18 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18 12.5V14M18 23v-1.5M13.5 18.5H15M21 18.5h1.5",
  team: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c0-3 2.5-5 6-5s6 2 6 5M17 6a2.5 2.5 0 0 1 0 5M18 14c2 .5 3 2 3 4",
  calendar: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
  bolt: "M13 2L3 14h8l-1 8 10-12h-8z",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  excel:
    "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h8M10 9H8",
};
const COINS: {
  x: number;
  y: number;
  r: number;
  fill: string;
  icon: keyof typeof ICONS;
}[] = [
  { x: 110, y: 34, r: 14, fill: "#2dd4bf", icon: "backlog" },
  { x: 250, y: 76, r: 12, fill: "#a78bfa", icon: "team" },
  { x: 390, y: 36, r: 16, fill: "#38bdf8", icon: "hours" },
  { x: 560, y: 66, r: 22, fill: "#6366f1", icon: "calendar" },
  { x: 760, y: 50, r: 32, fill: "#f59e0b", icon: "done" },
  { x: 960, y: 70, r: 22, fill: "#10b981", icon: "hours" },
  { x: 1090, y: 34, r: 14, fill: "#eab308", icon: "bolt" },
  { x: 1200, y: 78, r: 13, fill: "#f472b6", icon: "list" },
];
const NODES: [number, number][] = [
  [180, 12],
  [320, 104],
  [470, 12],
  [660, 106],
  [860, 12],
  [1030, 106],
  [1150, 104],
  [1260, 20],
];

/** The top of the Overview and Settings pages: the mark, "Good Morning / Afternoon / Evening, <first name>" (the name in a blue-violet gradient), a line under it, and a row of linked badges. `actions` sit under the banner on the right. */
export default function GreetingBanner({
  name,
  description,
  actions,
  prompt = true,
}: {
  name: string;
  description?: string;
  actions?: ReactNode;
  /** The "What are you working on today?" link (left out on Settings). */
  prompt?: boolean;
}) {
  // From the device's clock, checked again every minute: Morning 5 am–noon, Afternoon noon–5 pm, Evening 5–9 pm, Night 9 pm–5 am.
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const t = setInterval(() => setHour(new Date().getHours()), 60_000);
    return () => clearInterval(t);
  }, []);
  const greeting =
    hour >= 5 && hour < 12
      ? "Good Morning"
      : hour >= 12 && hour < 17
        ? "Good Afternoon"
        : hour >= 17 && hour < 21
          ? "Good Evening"
          : "Good Night";
  return (
    <header className="flex flex-col gap-3">
      <div className="relative flex items-center gap-4 overflow-hidden rounded-2xl border border-border bg-gradient-to-r from-surface via-surface to-accent-soft/40 px-5 py-4">
        <div className="relative z-10 min-w-0">
          <h1 className="font-display text-xl font-semibold tracking-tight sm:text-2xl">
            {greeting},{" "}
            <span className="bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent dark:from-sky-400 dark:to-violet-400">
              {name.split(" ")[0]}
            </span>
          </h1>
          {description && (
            <p className="mt-0.5 text-sm text-muted">{description}</p>
          )}
        </div>
        {prompt && (
          <Link
            href={MY_TASK_HREF}
            className="relative z-10 ml-auto hidden shrink-0 items-center gap-2 rounded-full border border-border bg-background/60 px-4 py-2 text-sm text-muted backdrop-blur-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent md:inline-flex"
          >
            What are you working on today?
            <span aria-hidden="true" className="text-accent">
              →
            </span>
          </Link>
        )}
        <svg
          viewBox="0 0 1400 120"
          aria-hidden="true"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none -my-4 -mr-5 hidden min-w-0 flex-1 self-stretch lg:block"
        >
          <g
            stroke="#94a3b8"
            strokeOpacity=".35"
            strokeDasharray="3 4"
            fill="none"
          >
            <polyline points={COINS.map((c) => `${c.x},${c.y}`).join(" ")} />
            {NODES.map(([x, y]) => {
              const c = COINS.reduce((a, b) =>
                Math.hypot(a.x - x, a.y - y) < Math.hypot(b.x - x, b.y - y)
                  ? a
                  : b,
              );
              return <line key={`${x}-${y}`} x1={x} y1={y} x2={c.x} y2={c.y} />;
            })}
          </g>
          {NODES.map(([x, y]) => (
            <circle
              key={`${x}-${y}`}
              cx={x}
              cy={y}
              r="3.5"
              fill="#60a5fa"
              fillOpacity=".6"
            />
          ))}
          {COINS.map((c) => (
            <g key={c.x}>
              {c.r > 30 && (
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={c.r + 14}
                  fill={c.fill}
                  fillOpacity=".18"
                />
              )}
              <circle
                cx={c.x}
                cy={c.y}
                r={c.r}
                fill={c.fill}
                stroke="#fff"
                strokeOpacity=".35"
                strokeWidth="1.5"
              />
              <path
                d={ICONS[c.icon]}
                transform={`translate(${c.x - c.r * 0.55} ${c.y - c.r * 0.55}) scale(${(c.r * 1.1) / 24})`}
                fill="none"
                stroke="#fff"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          ))}
        </svg>
      </div>
      {actions && <div className="flex justify-end">{actions}</div>}
    </header>
  );
}

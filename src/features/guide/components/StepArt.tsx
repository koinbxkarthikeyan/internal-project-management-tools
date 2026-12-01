import type { ReactNode } from "react";

/**
 * One drawing per step of the guide. They are plain SVG in the app's own colours (so they follow Light and Dark), with text kept short: the
 * theory is in the paragraph beside each drawing.
 */
type Tone = "accent" | "success" | "danger" | "warn" | "plain";
const TONE: Record<Tone, string> = {
  accent: "fill-accent-soft stroke-accent",
  success: "fill-success/15 stroke-success",
  danger: "fill-danger/15 stroke-danger",
  warn: "fill-amber-500/15 stroke-amber-500",
  plain: "fill-surface stroke-border",
};

function Box({ x, y, w, h, title, sub, tone = "plain" }: { x: number; y: number; w: number; h: number; title: string; sub?: string; tone?: Tone }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={10} strokeWidth={1.5} className={TONE[tone]} />
      <text x={x + w / 2} y={y + (sub ? h / 2 - 3 : h / 2 + 4)} textAnchor="middle" className="fill-foreground text-[12px] font-semibold">{title}</text>
      {sub && <text x={x + w / 2} y={y + h / 2 + 13} textAnchor="middle" className="fill-muted text-[10px]">{sub}</text>}
    </g>
  );
}

function Arrow({ x1, y1, x2, y2, dashed }: { x1: number; y1: number; x2: number; y2: number; dashed?: boolean }) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const hx = (d: number) => x2 - 8 * Math.cos(a + d);
  const hy = (d: number) => y2 - 8 * Math.sin(a + d);
  return (
    <g className="stroke-muted" strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <line x1={x1} y1={y1} x2={x2} y2={y2} strokeDasharray={dashed ? "4 4" : undefined} />
      <path d={`M${hx(0.5)} ${hy(0.5)} L${x2} ${y2} L${hx(-0.5)} ${hy(-0.5)}`} />
    </g>
  );
}

function Frame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 480 220" role="img" aria-label={label} className="h-auto w-full max-w-xl">
      {children}
    </svg>
  );
}

export function RolesArt({ role = "User" }: { role?: "Super Admin" | "Admin" | "User" }) {
  const roles = {
    "Super Admin": { t: "Super Admin", s: "you", l: ["Everything", "Users and their roles", "Backlog, sprints, reports"], tone: "accent" as Tone },
    Admin: { t: "Admin", s: "you", l: ["Backlog and sprints", "Users, Bulk upload", "Team work details"], tone: "success" as Tone },
    User: { t: "Team Member", s: "you", l: ["Your own Overview", "My sprint and My Task", "Settings"], tone: "warn" as Tone },
  };
  const r = roles[role];
  const dot = r.tone === "accent" ? "fill-accent" : r.tone === "success" ? "fill-success" : "fill-amber-500";
  return (
    <Frame label={`What a ${r.t} can open`}>
      <Box x={150} y={14} w={180} h={54} title={r.t} sub="signed in as" tone={r.tone} />
      <Arrow x1={240} y1={68} x2={240} y2={86} />
      <rect x={110} y={90} width={260} height={112} rx={10} strokeWidth={1.5} className="fill-surface stroke-border" />
      {r.l.map((line, i) => (
        <g key={line}>
          <circle cx={134} cy={118 + i * 30} r={4} className={dot} />
          <text x={148} y={122 + i * 30} className="fill-foreground text-[12px]">{line}</text>
        </g>
      ))}
    </Frame>
  );
}

export function SetupArt() {
  return (
    <Frame label="Set up: team members, then owners, then tasks in bulk">
      <Box x={10} y={80} w={130} h={60} title="Users" sub="sign-in accounts" tone="accent" />
      <Box x={175} y={80} w={130} h={60} title="Owners & sprints" sub="who owns, when" tone="success" />
      <Box x={340} y={80} w={130} h={60} title="Bulk upload" sub="many tasks at once" tone="warn" />
      <Arrow x1={140} y1={110} x2={173} y2={110} />
      <Arrow x1={305} y1={110} x2={338} y2={110} />
      <text x={240} y={185} textAnchor="middle" className="fill-muted text-[11px]">Admins only. Do it once, then keep it up to date.</text>
    </Frame>
  );
}

export function BacklogArt() {
  const cards = [
    { y: 28, t: "Mobile SMS OTP", tone: "plain" as Tone, tag: "To Do" },
    { y: 78, t: "Fix login redirect", tone: "plain" as Tone, tag: "On hold" },
    { y: 128, t: "Export report", tone: "plain" as Tone, tag: "Blocked" },
  ];
  return (
    <Frame label="A new task goes into the Backlog">
      <Box x={10} y={80} w={120} h={60} title="New task" sub="type, priority, owner" tone="accent" />
      <Arrow x1={130} y1={110} x2={200} y2={110} />
      <rect x={205} y={10} width={265} height={200} rx={12} strokeWidth={1.5} strokeDasharray="5 4" className="fill-transparent stroke-border" />
      <text x={220} y={30} className="fill-muted text-[11px] font-semibold">BACKLOG  (in no sprint)</text>
      {cards.map((c) => (
        <g key={c.t}>
          <Box x={220} y={c.y + 14} w={235} h={38} title={c.t} tone={c.tone} />
          <text x={440} y={c.y + 37} textAnchor="end" className="fill-accent text-[10px] font-semibold">{c.tag}</text>
        </g>
      ))}
    </Frame>
  );
}

export function SprintArt() {
  return (
    <Frame label="A sprint goes from Planned to Active to Closed">
      <Box x={10} y={30} w={120} h={56} title="Backlog" sub="unplanned tasks" />
      <Box x={10} y={134} w={120} h={56} title="Tasks" sub="drag into a sprint" tone="accent" />
      <Arrow x1={70} y1={134} x2={70} y2={88} />
      <Box x={170} y={82} w={90} h={56} title="Planned" tone="warn" />
      <Box x={290} y={82} w={90} h={56} title="Active" sub="Start sprint" tone="success" />
      <Box x={400} y={82} w={70} h={56} title="Closed" sub="read only" />
      <Arrow x1={130} y1={58} x2={168} y2={102} />
      <Arrow x1={260} y1={110} x2={288} y2={110} />
      <Arrow x1={380} y1={110} x2={398} y2={110} />
      <text x={325} y={178} textAnchor="middle" className="fill-muted text-[11px]">One Active sprint at a time</text>
    </Frame>
  );
}

export function WorkArt() {
  const cols = [
    { x: 10, t: "To Do", tone: "plain" as Tone },
    { x: 170, t: "In progress", tone: "accent" as Tone },
    { x: 330, t: "Done", tone: "success" as Tone },
  ];
  return (
    <Frame label="A task moves across the board; blocked or on hold needs a reason">
      {cols.map((c) => (
        <g key={c.t}>
          <rect x={c.x} y={10} width={140} height={150} rx={12} strokeWidth={1.5} className="fill-surface stroke-border" />
          <text x={c.x + 12} y={32} className="fill-foreground text-[12px] font-semibold">{c.t}</text>
        </g>
      ))}
      <Box x={22} y={48} w={116} h={32} title="Task A" />
      <Box x={22} y={90} w={116} h={32} title="Task B" />
      <Box x={182} y={48} w={116} h={32} title="Task C" tone="accent" />
      <Box x={342} y={48} w={116} h={32} title="Task D" tone="success" />
      <Arrow x1={138} y1={106} x2={180} y2={72} />
      <Arrow x1={298} y1={64} x2={340} y2={64} />
      <Box x={170} y={174} w={140} h={36} title="Blocked / On hold" sub="" tone="danger" />
      <text x={330} y={196} className="fill-muted text-[10px]">reason is required</text>
      <Arrow x1={240} y1={160} x2={240} y2={172} dashed />
    </Frame>
  );
}

export function LogArt() {
  const days = [3.5, 6, 5, 6, 2, 4.5];
  const names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const base = 170;
  const k = 22; // pixels per hour
  return (
    <Frame label="Hours logged per day against six focus hours">
      <line x1={30} y1={base} x2={460} y2={base} className="stroke-border" strokeWidth={1.5} />
      <line x1={30} y1={base - 6 * k} x2={460} y2={base - 6 * k} strokeDasharray="5 4" className="stroke-success" strokeWidth={1.5} />
      <text x={462} y={base - 6 * k + 4} className="fill-success text-[10px]" textAnchor="end" dy={-6}>6 h focus day</text>
      {days.map((h, i) => (
        <g key={names[i]}>
          <rect x={52 + i * 70} y={base - h * k} width={34} height={h * k} rx={5} className={h >= 6 ? "fill-success" : "fill-accent"} />
          <text x={69 + i * 70} y={base - h * k - 6} textAnchor="middle" className="fill-foreground text-[10px] font-semibold">{h}h</text>
          <text x={69 + i * 70} y={base + 16} textAnchor="middle" className="fill-muted text-[10px]">{names[i]}</text>
        </g>
      ))}
      <text x={30} y={210} className="fill-muted text-[10px]">Holidays and your leave count as 0-hour days.</text>
    </Frame>
  );
}

export function ReviewArt() {
  return (
    <Frame label="Finished tasks and a closed sprint">
      <circle cx={240} cy={78} r={44} className="fill-success/15 stroke-success" strokeWidth={2} />
      <path d="M220 78l14 14 28-30" fill="none" className="stroke-success" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <Box x={20} y={150} w={130} h={50} title="Done" sub="finished tasks" tone="success" />
      <Box x={175} y={150} w={130} h={50} title="Overview" sub="what is left" tone="accent" />
      <Box x={330} y={150} w={130} h={50} title="Excel export" sub="per sprint" tone="warn" />
    </Frame>
  );
}

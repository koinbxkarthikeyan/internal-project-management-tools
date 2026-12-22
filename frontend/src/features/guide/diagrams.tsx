/**
 * Two small vector diagrams for the guide, drawn in code (so they stay sharp at any size and follow the light and dark theme): how a task's status moves, and how a Subtask
 * goes round between QA and the developer. They use the app's colour tokens and plain text, no script and nothing loaded from outside.
 */
const BOX = "fill-surface stroke-border";
const TEXT = "fill-foreground text-[11.5px] font-medium";
const SUB = "fill-muted text-[11.5px]";

function Arrow({ x1, y1, x2, y2, dashed = false }: { x1: number | string; y1: number | string; x2: number | string; y2: number | string; dashed?: boolean }) {
  return <line x1={x1} y1={y1} x2={x2} y2={y2} className="stroke-muted" strokeWidth="1.5" strokeDasharray={dashed ? "4 3" : undefined} markerEnd="url(#head)" />;
}

const Defs = () => (
  <defs>
    <marker id="head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M0 0 10 5 0 10z" className="fill-muted" />
    </marker>
  </defs>
);

/** To Do → In progress → Ready for QA → Testing → Done, with Blocked and On hold beside In progress and Reopen back from Done. */
export function StatusDiagram() {
  const steps = [
    ["To Do", "new task"],
    ["In progress", "being worked on"],
    ["Ready for QA", "handed to QA"],
    ["Testing", "QA tests it"],
    ["Done", "finished"],
  ];
  return (
    <svg viewBox="0 0 760 170" role="img" aria-label="Task status flow: To Do, In progress, Ready for QA, Testing, Done. Blocked and On hold can be set from In progress. A Done task can be reopened." className="h-auto w-full max-w-3xl">
      <Defs />
      {steps.map(([name, sub], i) => (
        <g key={name}>
          <rect x={10 + i * 150} y="60" width="120" height="46" rx="10" className={BOX} strokeWidth="1.5" />
          <text x={70 + i * 150} y="80" textAnchor="middle" className={TEXT}>{name}</text>
          <text x={70 + i * 150} y="96" textAnchor="middle" className={SUB}>{sub}</text>
          {i < steps.length - 1 && <Arrow x1={130 + i * 150} y1="83" x2={158 + i * 150} y2="83" />}
        </g>
      ))}
      {[["Blocked", 10], ["On hold", 112]].map(([name, dx]) => (
        <g key={name as string}>
          <rect x={(160 + (dx as number)) - 10} y="8" width="86" height="30" rx="8" className={BOX} strokeWidth="1.5" strokeDasharray="4 3" />
          <text x={(160 + (dx as number)) + 33} y="27" textAnchor="middle" className={TEXT}>{name as string}</text>
        </g>
      ))}
      <Arrow x1="220" y1="40" x2="220" y2="58" dashed />
      <path d="M610 108 V146 H70 V110" fill="none" className="stroke-muted" strokeWidth="1.5" strokeDasharray="4 3" markerEnd="url(#head)" />
      <text x="340" y="162" textAnchor="middle" className={SUB}>Reopen: back to the status it had before it was done</text>
    </svg>
  );
}

/** The Subtask loop: QA creates, the developer fixes and hands back, QA closes or sends it back; when every Subtask is Done the task can be Done. */
export function QaLoopDiagram() {
  const nodes: [string, string, number, number][] = [
    ["QA creates a Subtask", "Create Subtask", 10, 20],
    ["Developer fixes it", "In progress", 200, 20],
    ["Hands back to QA", "Ready for QA", 390, 20],
    ["QA checks the fix", "Testing", 580, 20],
  ];
  return (
    <svg viewBox="0 0 760 200" role="img" aria-label="Subtask flow: QA creates a Subtask, the developer fixes it and hands it back as Ready for QA, QA checks it. If it is fixed the Subtask is Done, otherwise QA sends it back to the developer. When every Subtask is Done, QA sets the task to Done." className="h-auto w-full max-w-3xl">
      <Defs />
      {nodes.map(([name, sub, x, y], i) => (
        <g key={name}>
          <rect x={x} y={y} width="160" height="48" rx="10" className={BOX} strokeWidth="1.5" />
          <text x={x + 80} y={y + 21} textAnchor="middle" className={TEXT}>{name}</text>
          <text x={x + 80} y={y + 37} textAnchor="middle" className={SUB}>{sub}</text>
          {i < nodes.length - 1 && <Arrow x1={x + 160} y1={y + 24} x2={x + 188} y2={y + 24} />}
        </g>
      ))}
      <path d="M660 70 V104" fill="none" className="stroke-muted" strokeWidth="1.5" markerEnd="url(#head)" />
      <rect x="580" y="108" width="160" height="40" rx="10" className="fill-surface stroke-border" strokeWidth="1.5" />
      <text x="660" y="132" textAnchor="middle" className={TEXT}>Fixed: Subtask is Done</text>
      <path d="M580 128 H280 V72" fill="none" className="stroke-muted" strokeWidth="1.5" strokeDasharray="4 3" markerEnd="url(#head)" />
      <text x="430" y="122" textAnchor="middle" className={SUB}>Not fixed: Send back to developer</text>
      <path d="M660 150 V176 H120" fill="none" className="stroke-muted" strokeWidth="1.5" markerEnd="url(#head)" />
      <text x="390" y="192" textAnchor="middle" className={SUB}>Every Subtask Done: QA sets the task to Testing or Done</text>
    </svg>
  );
}

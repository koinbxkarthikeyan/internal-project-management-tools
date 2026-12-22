import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  /** An icon before the title (accent colour); the title is then set larger. */
  icon?: ReactNode;
};

export default function PageHeader({ title, description, actions, icon }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      {/* The text takes the free width (so a long description doesn't push the action down). The action stays on the title's line, and wraps under only when it is too wide to share the row with at least 6rem of text. */}
      <div className="min-w-0 flex-1 basis-24">
        <h1 className={`font-display flex items-center gap-3 font-semibold tracking-tight ${icon ? "text-2xl" : "text-xl"}`}>
          {icon && <span aria-hidden="true" className="shrink-0 text-accent">{icon}</span>}
          {title}
        </h1>
        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </header>
  );
}

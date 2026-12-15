import type { ReactNode } from 'react';

interface PageHeaderProps {
  readonly title: string;
  readonly eyebrow?: ReactNode;
  readonly description?: ReactNode;
  readonly actions?: ReactNode;
}

export function PageHeader({ title, eyebrow, description, actions }: PageHeaderProps) {
  return (
    <header className="grid gap-4 pb-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid min-w-0 gap-2">
          {eyebrow && <div className="eyebrow">{eyebrow}</div>}
          <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">{title}</h1>
          {description && <div className="text-muted-foreground">{description}</div>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {/* A pauta: cinco linhas no dourado da paleta, no lugar do traço. */}
      <div aria-hidden className="staff" />
    </header>
  );
}

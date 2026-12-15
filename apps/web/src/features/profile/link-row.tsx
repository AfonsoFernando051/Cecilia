import { ChevronRight, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { IconTile } from './icon-tile';

interface LinkRowProps {
  readonly href: string;
  readonly icon: LucideIcon;
  readonly title: string;
  readonly detail?: string;
  readonly badge?: ReactNode;
}

/** Linha de uma lista do Perfil que leva a outra tela. */
export function LinkRow({ href, icon: Icon, title, detail, badge }: LinkRowProps) {
  return (
    <li>
      <Link
        href={href}
        className="flex min-h-14 items-center gap-3 px-3.5 py-2.5 no-underline -outline-offset-2 hover:bg-accent"
      >
        <IconTile>
          <Icon size={20} strokeWidth={1.75} />
        </IconTile>
        <span className="grid min-w-0 flex-1 gap-px">
          <span className="text-[15px] leading-5 font-bold wrap-anywhere">{title}</span>
          {detail && (
            <span className="text-[13px] leading-[18px] wrap-anywhere text-muted-foreground">
              {detail}
            </span>
          )}
        </span>
        {badge}
        <ChevronRight
          aria-hidden
          size={20}
          strokeWidth={1.75}
          className="shrink-0 text-muted-foreground"
        />
      </Link>
    </li>
  );
}

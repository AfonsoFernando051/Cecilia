'use client';

import { Ellipsis } from 'lucide-react';
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { cn } from '../lib/utils';
import { Button } from './ui/button';

/** Altura da navegação inferior e da barra de publicação no celular. */
const BOTTOM_BARS = 144;

/** Respiro entre o menu e a borda da tela. */
const SCREEN_MARGIN = 8;

/** Quanto mover o menu, em px, para ele caber na largura da tela. */
export function shiftIntoView(left: number, width: number, screenWidth: number): number {
  const lastLeft = screenWidth - SCREEN_MARGIN - width;
  return Math.max(SCREEN_MARGIN, Math.min(left, lastLeft)) - left;
}

const CloseMenu = createContext<() => void>(() => undefined);

interface ActionMenuProps {
  /** Nome acessível do botão; diz de quem são as ações. */
  readonly label: string;
  readonly children: ReactNode;
  /** Conteúdo visível do botão; sem ele, as reticências. */
  readonly trigger?: ReactNode;
  readonly variant?: 'ghost' | 'outline';
  readonly align?: 'start' | 'end';
  readonly disabled?: boolean;
}

/**
 * Ações secundárias atrás de um botão (padrão de divulgação): abre abaixo do botão, fecha ao
 * escolher, com Esc ou com um toque fora, e devolve o foco ao botão.
 */
export function ActionMenu({
  label,
  children,
  trigger,
  variant = 'ghost',
  align = 'end',
  disabled = false,
}: ActionMenuProps) {
  const [open, setOpen] = useState(false);
  const [above, setAbove] = useState(false);
  const [shift, setShift] = useState(0);
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) button.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    // Perto do fim da tela (ou da navegação do celular), o menu abre para cima.
    const panel = document.getElementById(panelId);
    const trigger = button.current?.getBoundingClientRect();
    if (panel && trigger) {
      const reserved = window.innerWidth < 1024 ? BOTTOM_BARS : 0;
      const below = window.innerHeight - reserved - trigger.bottom;
      setAbove(panel.offsetHeight > below && trigger.top > below);
      const width = panel.offsetWidth;
      const left = align === 'end' ? trigger.right - width : trigger.left;
      setShift(shiftIntoView(left, width, document.documentElement.clientWidth));
    }
    root.current?.querySelector<HTMLButtonElement>('[data-menu-item]')?.focus();
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open, panelId, align]);

  return (
    <div
      ref={root}
      className="relative"
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          event.stopPropagation();
          close(true);
        }
      }}
    >
      <Button
        ref={button}
        variant={variant}
        size={trigger ? 'sm' : 'icon-sm'}
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        disabled={disabled}
        onClick={() => {
          setAbove(false);
          setOpen((current) => !current);
        }}
      >
        {trigger ?? <Ellipsis aria-hidden />}
      </Button>
      {open && (
        <div
          id={panelId}
          style={{ translate: `${shift}px` }}
          className={cn(
            'absolute z-30 grid min-w-48 gap-0.5 rounded-xl border border-border bg-card p-1 text-foreground shadow-lg',
            align === 'end' ? 'right-0' : 'left-0',
            above ? 'bottom-full mb-1' : 'top-full mt-1',
          )}
        >
          <CloseMenu.Provider value={() => close(true)}>{children}</CloseMenu.Provider>
        </div>
      )}
    </div>
  );
}

interface ActionMenuItemProps extends Omit<ComponentProps<'button'>, 'onSelect'> {
  readonly onSelect: () => void;
  readonly icon?: ReactNode;
  readonly tone?: 'default' | 'danger';
}

export function ActionMenuItem({
  onSelect,
  icon,
  tone = 'default',
  children,
  className,
  ...props
}: ActionMenuItemProps) {
  const close = useContext(CloseMenu);
  return (
    <button
      type="button"
      data-menu-item
      className={cn(
        'flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 text-left text-[15px] font-medium whitespace-nowrap outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:text-muted-foreground lg:min-h-9 [&_svg]:size-[18px] [&_svg]:shrink-0',
        tone === 'danger' && 'text-destructive',
        className,
      )}
      onClick={() => {
        close();
        onSelect();
      }}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}

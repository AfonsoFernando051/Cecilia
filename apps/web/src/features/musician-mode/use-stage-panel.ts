'use client';

import { useEffect, useId, useRef, type KeyboardEvent } from 'react';

interface StagePanelOptions {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** Com texto por guardar, um toque fora não pode jogá-lo fora. */
  readonly closeOutside?: boolean;
}

const insideDialog = (target: EventTarget | null) =>
  target instanceof Element && target.closest('[role="dialog"], .dialog-overlay') !== null;

/**
 * Painel que abre junto ao botão dele, sem escurecer a cifra: fecha com Esc ou com um toque
 * fora, e o foco que estava nele volta ao botão. O diálogo que o próprio painel abre não conta
 * como fora.
 */
export function useStagePanel({ open, onOpenChange, closeOutside = true }: StagePanelOptions) {
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const change = useRef(onOpenChange);
  useEffect(() => {
    change.current = onOpenChange;
  });

  useEffect(() => {
    if (!open || !closeOutside) return undefined;
    const outside = ({ target }: PointerEvent) => {
      if (insideDialog(target)) return;
      if (target instanceof Node && !root.current?.contains(target)) change.current(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open, closeOutside]);

  const wasOpen = useRef(open);
  useEffect(() => {
    // O que tinha o foco saiu junto com o painel.
    if (wasOpen.current && !open && document.activeElement === document.body) {
      button.current?.focus();
    }
    wasOpen.current = open;
  }, [open]);

  return {
    panelId,
    root,
    trigger: {
      ref: button,
      'aria-expanded': open,
      'aria-controls': open ? panelId : undefined,
      onClick: () => onOpenChange(!open),
    },
    onKeyDown: (event: KeyboardEvent) => {
      // Pelo React, a tecla de um diálogo aberto daqui também chega; ela é dele.
      if (!open || event.key !== 'Escape' || insideDialog(event.target)) return;
      event.stopPropagation();
      onOpenChange(false);
      button.current?.focus();
    },
  };
}

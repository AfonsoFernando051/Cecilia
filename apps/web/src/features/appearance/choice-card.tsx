import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface ChoiceCardProps {
  /** O grupo do botão de opção: as setas do teclado andam dentro dele. */
  readonly group: string;
  readonly checked: boolean;
  readonly onChoose: () => void;
  readonly className?: string;
  /** O desenho da opção, o nome dela e a marca de escolhida. */
  readonly children: ReactNode;
}

/** Uma opção em cartão: o cartão inteiro é o botão de opção. */
export function ChoiceCard({ group, checked, onChoose, className, children }: ChoiceCardProps) {
  return (
    <label className={cn('choice', className)}>
      <input type="radio" name={group} checked={checked} onChange={onChoose} />
      {children}
    </label>
  );
}

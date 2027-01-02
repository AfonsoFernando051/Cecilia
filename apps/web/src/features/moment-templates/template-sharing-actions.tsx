'use client';

import {
  useMessages,
  type TemplateSharingView,
  type useMomentTemplateActions,
} from '@missa/app-core';
import type { MomentTemplate } from '@missa/domain';
import type { ReactNode } from 'react';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';

interface TemplateSharingActionsProps {
  readonly template: MomentTemplate;
  readonly view: TemplateSharingView;
  readonly actions: ReturnType<typeof useMomentTemplateActions>;
}

/** Enviar a todos, cancelar o envio ou parar de compartilhar (BR78). */
export function TemplateSharingActions({ template, view, actions }: TemplateSharingActionsProps) {
  const t = useMessages();
  const { id, name } = template;
  const { send, canCancel, canStop } = view;
  const texts = t.momentTemplates.sharing;
  return (
    <div className="flex flex-wrap gap-2">
      {send && (
        <ConfirmedAction
          label={send}
          name={name}
          confirm={texts.send}
          disabled={actions.pending}
          onConfirm={() => void actions.submit(id)}
        >
          <DialogDescription>
            {canStop ? texts.updateExplanation : texts.shareExplanation}
          </DialogDescription>
          <p className="notice">{texts.peopleWarning}</p>
        </ConfirmedAction>
      )}
      {canCancel && (
        <Button
          variant="outline"
          size="sm"
          aria-label={texts.named(texts.cancel, name)}
          disabled={actions.pending}
          onClick={() => void actions.cancelSubmission(id)}
        >
          {texts.cancel}
        </Button>
      )}
      {canStop && (
        <ConfirmedAction
          label={texts.stop}
          name={name}
          confirm={texts.stop}
          disabled={actions.pending}
          onConfirm={() => void actions.stopSharing(id)}
        >
          <DialogDescription>{texts.stopQuestion(name)}</DialogDescription>
        </ConfirmedAction>
      )}
    </div>
  );
}

interface ConfirmedActionProps {
  readonly label: string;
  readonly name: string;
  readonly confirm: string;
  readonly disabled: boolean;
  readonly onConfirm: () => void;
  readonly children: ReactNode;
}

function ConfirmedAction(props: ConfirmedActionProps) {
  const t = useMessages();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label={t.momentTemplates.sharing.named(props.label, props.name)}
          disabled={props.disabled}
        >
          {props.label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-xl">{props.label}</DialogTitle>
        {props.children}
        <div className="flex flex-wrap gap-2">
          <DialogClose asChild>
            <Button onClick={props.onConfirm}>{props.confirm}</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="outline">{t.common.cancel}</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

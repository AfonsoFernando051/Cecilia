'use client';

import { useMessages } from '@missa/app-core';
import { Eye, EyeOff } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { Button } from './button';
import { TextField } from './field';

type PasswordFieldProps = Omit<ComponentProps<typeof TextField>, 'type' | 'trailing'>;

/** Senha escondida por padrão, com um botão para conferir o que foi digitado. */
export function PasswordField(props: PasswordFieldProps) {
  const t = useMessages();
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  const action = visible ? t.auth.hidePassword : t.auth.showPassword;
  return (
    <TextField
      {...props}
      type={visible ? 'text' : 'password'}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      trailing={
        <Button
          variant="outline"
          size="icon"
          aria-label={action(props.label)}
          onClick={() => setVisible((current) => !current)}
        >
          <Icon aria-hidden />
        </Button>
      }
    />
  );
}

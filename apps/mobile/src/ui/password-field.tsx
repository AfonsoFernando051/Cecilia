import { useMessages } from '@missa/app-core';
import { Eye, EyeOff } from 'lucide-react-native';
import { useState, type ComponentProps } from 'react';
import { Button } from './button';
import { TextField } from './text-field';

type PasswordFieldProps = Omit<ComponentProps<typeof TextField>, 'secureTextEntry' | 'trailing'>;

/** Senha escondida por padrão, com um botão para conferir o que foi digitado. */
export function PasswordField(props: PasswordFieldProps) {
  const t = useMessages();
  const [visible, setVisible] = useState(false);
  const action = visible ? t.auth.hidePassword : t.auth.showPassword;
  return (
    <TextField
      {...props}
      secureTextEntry={!visible}
      // Com a senha à mostra, o teclado não pode capitalizar nem corrigir o que se digita.
      autoCapitalize="none"
      autoCorrect={false}
      trailing={
        <Button
          label={action(props.label)}
          icon={visible ? EyeOff : Eye}
          iconOnly
          variant="outline"
          onPress={() => setVisible((current) => !current)}
        />
      }
    />
  );
}

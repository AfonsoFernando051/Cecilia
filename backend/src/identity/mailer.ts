export interface PasswordResetMessage {
  readonly to: string;
  readonly link: string;
  readonly minutes: number;
}

/** Porta de envio de e-mail; também é o token de injeção. */
export abstract class Mailer {
  abstract sendPasswordReset(message: PasswordResetMessage): Promise<void>;
}

export const passwordResetEmail = ({ link, minutes }: PasswordResetMessage) => ({
  subject: 'Redefinir sua senha no Missa Música',
  text: [
    'Recebemos um pedido para redefinir a senha da sua conta no Missa Música.',
    '',
    `Abra o link para escolher uma nova senha. Ele vale por ${minutes} minutos e só funciona uma vez:`,
    link,
    '',
    'Se você não pediu, ignore este e-mail: a senha continua a mesma.',
  ].join('\n'),
});

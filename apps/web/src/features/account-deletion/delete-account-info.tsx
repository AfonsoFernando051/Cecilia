import { ACCOUNT_DELETION_GRACE_DAYS } from '@missa/domain';
import Link from 'next/link';
import { PageHeader } from '../../components/page-header';
import { ButtonLink } from '../../components/ui/button';

/**
 * Página pública sobre a exclusão de conta: as lojas pedem um endereço em que se possa pedir
 * a exclusão sem o app instalado. Também confirma um pedido recém-feito.
 */
export function DeleteAccountInfo({ requested }: { readonly requested: boolean }) {
  return (
    <main id="content" className="frame grid max-w-2xl gap-6 py-10">
      <PageHeader title="Excluir sua conta" />
      {requested && (
        <p role="status" className="notice notice-warning">
          Pedido registrado. Seus dados serão apagados em {ACCOUNT_DELETION_GRACE_DAYS} dias. Se
          você entrar de novo antes disso, o pedido é cancelado.
        </p>
      )}
      <section className="grid gap-2" aria-labelledby="how-title">
        <h2 id="how-title">Como pedir</h2>
        <p>
          Entre na sua conta, abra o Perfil e escolha “Excluir minha conta”. No aplicativo, o
          caminho é o mesmo.
        </p>
        <p>
          Se você entra só com o Google e não tem o aplicativo, use{' '}
          <Link href="/recover">Esqueci a senha</Link> com o mesmo e-mail para criar uma senha e
          entrar aqui.
        </p>
      </section>
      <section className="grid gap-2" aria-labelledby="what-title">
        <h2 id="what-title">O que acontece</h2>
        <ul className="grid list-disc gap-1 pl-5">
          <li>Sua conta sai dos ministérios e todas as sessões são encerradas na hora.</li>
          <li>
            As cópias baixadas são apagadas do aparelho em que você pede. Nos outros, quando o app
            se conectar, se a sessão ainda estiver aberta.
          </li>
          <li>Nome, e-mail e senha são apagados depois de {ACCOUNT_DELETION_GRACE_DAYS} dias.</li>
          <li>Repertórios e eventos continuam no ministério, sem o seu nome.</li>
          <li>
            Registros de autorização das músicas e de moderação são guardados enquanto a música
            estiver publicada e por mais 5 anos, mesmo depois da exclusão.
          </li>
        </ul>
      </section>
      {!requested && (
        <ButtonLink href="/sign-in" className="justify-self-start">
          Entrar para pedir a exclusão
        </ButtonLink>
      )}
    </main>
  );
}

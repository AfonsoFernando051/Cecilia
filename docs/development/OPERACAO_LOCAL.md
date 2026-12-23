# Execução e diagnóstico local

Execute os comandos na raiz. Confira `node --version` e `pnpm --version` contra o [package.json](../../package.json). Com Corepack habilitado, instale com `pnpm install --frozen-lockfile`. Preserve os arquivos de ambiente existentes ao consultar os exemplos.

## Escolha o ambiente

| Objetivo | Configuração | Resultado esperado |
|---|---|---|
| Explorar telas | Modo padrão, sem selecionar `real`. Rode `pnpm dev:web` ou `pnpm dev:mobile` | Contas de demonstração e dados em memória |
| Validar persistência web | [Backend local](../../backend/README.md#execução-local) e [exemplo web](../../apps/web/.env.example) em `apps/web/.env.local` | Navegador acessa a API pelo proxy da web |
| Validar no aparelho | Mesmo backend e [exemplo mobile](../../apps/mobile/.env.example) em `apps/mobile/.env` | App acessa o servidor pelo endereço alcançável pelo aparelho |

Em modo real, comece pelo PostgreSQL. Configure `backend/.env`, gere a chave da instalação conforme o guia do backend e confirme o banco de destino antes das migrações. Mantenha a chave privada fora do Git e das mensagens de suporte.

~~~sh
pnpm --filter @missa/backend db:migrate
pnpm --filter @missa/backend dev
~~~

Em outro terminal, confira os dois sinais antes de iniciar o cliente.

~~~sh
curl -i http://127.0.0.1:3001/api/v1/health
curl -i http://127.0.0.1:3001/api/v1/health/ready
~~~

A primeira rota confirma que o processo HTTP responde. A segunda verifica o banco. Se a primeira responder e a segunda devolver 503, confira serviço, conexão e permissões do PostgreSQL. A prontidão sozinha não garante que todas as migrações foram aplicadas.

## Diagnóstico por sintoma

| Sintoma | Verificação e ação |
|---|---|
| Web abre a demonstração ou falha ao compilar | Confira `NEXT_PUBLIC_API_MODE=real` e `API_PROXY_TARGET=http://127.0.0.1:3001`, sem `/api/v1` no destino. Reinicie o servidor de desenvolvimento ou refaça o build. |
| Web lê dados, mas não consegue gravar | Confira a origem completa em `WEB_ORIGINS`, inclusive esquema e porta. Em sessão por cookie, verifique a presença de `Origin` e `X-CSRF-Token` sem copiar valores privados. |
| App mostra “Configuração incompleta” | Confira `EXPO_PUBLIC_API_MODE=real` e `EXPO_PUBLIC_API_URL` com o sufixo `/api/v1`. Recarregue o bundle com a configuração nova. |
| Funciona no computador e falha no celular | No celular, `localhost` aponta para o próprio aparelho. Em rede local confiável, use o IP do computador, configure `HOST=0.0.0.0` no backend e teste a rota de saúde pelo aparelho. Confira a porta e o firewall. Use HTTPS na versão de publicação. |
| Convite ou recuperação abre no endereço errado | Confira `EXPO_PUBLIC_INVITATION_ORIGIN` para links de convite e `PASSWORD_RESET_URL` para recuperação. A página de recuperação precisa ser acessível pelo dispositivo que abre o e-mail. |
| Entrada Google ausente | Confira os IDs de cliente no [guia Google](GOOGLE_SIGN_IN.md). O app precisa de build com integração nativa. |
| Repertório antigo para outra conta | Compare o espaço, a data, a revisão publicada e a revisão baixada. Salvar o rascunho não substitui a publicação. Reconecte antes de descartar uma cópia válida. |
| Downloads ausentes no app | Confira `EXPO_PUBLIC_OFFLINE_DOWNLOADS=true` no bundle real. Para testar reinício, use a [versão de release](OFFLINE_ACCEPTANCE.md). |

## Respostas que mudam a ação do cliente

- **401** indica problema de autenticação. Confira a sessão e o fluxo de renovação. **403** pede verificar associação ativa e capacidade no recurso. Um link compartilhado não dá acesso direto ao evento.
- **404** pode indicar que ainda não existe publicação. Confira o código de erro, como `not-published`, e a conta usada. Uma playlist de outra pessoa também fica invisível.
- **412** ao salvar indica uma versão desatualizada. Preserve a edição local, releia o recurso e reconcilie as mudanças antes de salvar novamente. **428** pede o `If-Match` obtido do `ETag` da leitura correspondente.
- **429** pede aguardar o intervalo de `Retry-After`. Evite novas tentativas em sequência.

Se a resposta da publicação se perder, repita a mesma operação com a mesma `Idempotency-Key`. Uma nova intenção de publicar usa outra chave. Consulte o [contrato](../../backend/openapi.yaml) para os cabeçalhos de cada rota.

## Registro de falha

Registre versão, plataforma, modo, horário com fuso, ação, resultado esperado, resultado observado, status HTTP e etapa em que a falha ocorreu. Use a rota com marcadores, por exemplo `/shared-setlists/{code}`. Remova códigos, cookies, tokens, e-mails, conteúdo musical e dados pessoais de capturas e relatórios. Nunca anexe o arquivo de ambiente.

[Manutenção e testes](MANUTENCAO.md) · [Homologação](DEPLOY.md) · [Índice](../README.md)

# Frente 2 · Segurança e privacidade em 21/12/2026

Revisão da develop em `885f59a`, após o merge do PR #118, com as alterações locais desta frente. O escopo inclui auditoria defensiva, retenção e exclusão de conta, preparação de páginas públicas e acesso pelo aplicativo. Nenhuma contratação, implantação, migração ou alteração de dados de produção.

## Orientações disponíveis

No cadastro e no Perfil, a web oferece três links. No celular, **Privacidade e termos** abre uma folha rolável com os mesmos textos em português e permite voltar sem sair do formulário. A página de exclusão também oferece os links.

| Rota pública | Conteúdo |
| --- | --- |
| `/privacy` | Dados do perfil, participação em ministérios, compartilhamento e microfone |
| `/terms` | Conta, permissões e cuidados ao compartilhar arquivos |
| `/copyright` | Autorização de uso e caminho para denunciar uma música |
| `/delete-account` | Pedido, consequências, cancelamento e acesso à conta |

As três novas páginas informam que os documentos estão em revisão. Têm instrução de não indexar e permanecem acessíveis sem sessão. As [minutas de privacidade](PRIVACY_POLICY.md), [termos](TERMS_OF_USE.md) e direitos autorais (esta retirada em 23/12/2026, com a página `/copyright`) continuam internas ao processo de revisão. Não há coleta de aceite, licença concedida ou identificação fictícia de responsável. Não usar essas URLs como prova de política aprovada nas lojas. As rotas foram verificadas localmente. A homologação publicada ainda precisa receber as alterações.

## Exclusão e retenção

A confirmação agora informa que os 15 dias são para desistência. O pedido aceito revoga sessões e suspende vínculos. Um novo login dentro da janela desfaz o pedido. No limite exato, o cancelamento é recusado. A [rotina](../../backend/src/identity/infrastructure/account-purge-schedule.ts) verifica contas vencidas ao iniciar e a cada hora. Falhas podem adiar a conclusão. A mensagem anterior prometia o instante da remoção.

**Decisão pendente sobre DEM-006.** A janela integral de desistência e a execução posterior não garantem eliminação em até 15 dias. Produto e jurídico devem conciliar o prazo prometido, o prazo operacional e o tratamento de indisponibilidade antes de aprovar os textos. A regra de domínio e o agendamento permaneceram intactos.

O teste PostgreSQL inseriu em conta fictícia já purgada uma credencial, uma sessão sem revogação e um e-mail residual, separadamente. Antes do ajuste, a consulta retornava zero com a credencial presente. Agora identifica as três situações e volta a zero após a limpeza. Também verifica interrupção transacional, repetição da purga, preservação de outra conta e entrega de notificação residual. Há cobertura para concorrência, último administrador, senha incorreta, Google, recuperação de senha, cookies e CSRF.

### Repetir a consulta agregada

Usar uma conexão autorizada ao banco escolhido e executar na raiz. Nunca passar a senha em argumentos nem copiar linhas de usuários para relatórios.

```sh
psql -X -v ON_ERROR_STOP=1 <<'SQL'
BEGIN READ ONLY;
SET LOCAL statement_timeout = '10s';
\i backend/scripts/retention-audit.sql
ROLLBACK;
SQL
```

Na API de homologação existente, com o cliente PostgreSQL da aplicação, executei apenas a [consulta](../../backend/scripts/retention-audit.sql) em transação de leitura com rollback. A amostra retornou **0 pedidos vencidos** e **0 contas purgadas com resíduos**. Nenhum dado individual foi exibido.

- `due` soma pedidos cujo prazo já passou e que ainda não foram processados. Repetir após a próxima rodada e examinar falhas de purga se persistirem.
- `residual_accounts` conta uma vez cada conta marcada como purgada com identidade divergente, papel global, credencial, vínculo Google, token de redefinição, sessão sem revogação, preferência, entrega ou inscrição push. Se positivo, interromper a promoção e investigar em acesso restrito. A consulta não modifica registros. Conferir o marcador “Conta excluída” se o texto do servidor mudar.
- A amostra não certifica contas ainda no prazo, dispositivos offline, sessões revogadas antigas, arquivos exportados, fornecedores, backups ou dados escritos livremente em eventos. Ver [inventário atualizado](DATA_INVENTORY.md) e [matriz de retenção](PRIVACY_AUDIT.md).

## Segurança de entrega

A auditoria do pnpm reportou zero avisos conhecidos nas 957 dependências de produção e nas 1.361 da árvore completa. A verificação de nomes rastreados procurou arquivos locais de ambiente, chaves, certificados e configuração Google do Android. Nenhum arquivo desses padrões foi encontrado. Não cobre histórico, segredos embutidos em textos, bibliotecas nativas ou imagens já construídas.

O contexto Docker agora exclui `backend/.catalog-enrichment`, logs, APK e AAB. O teste de release falhou com a ausência da primeira regra e agora exige as quatro. O teste confere a configuração. A inspeção da imagem final continua necessária.

## Resultados finais

| Verificação | Aprovados |
| --- | ---: |
| Backend com PostgreSQL, incluindo exclusão e concorrência | 1.272 |
| Web | 1.084 |
| Mobile | 905 |
| Internacionalização | 16 |
| Configuração de release e plano de promoção | 18 |
| Jornadas Chromium com API real local | 8 |
| Total sem somar repetições | 3.303 |

As novas verificações falharam inicialmente com HTTP 404 nas três rotas, ausência dos acessos no cadastro e Perfil mobile, mensagem imprecisa do prazo, resíduo não contado e exclusões ausentes no Docker. Nos testes mobile isolados o Jest permaneceu aberto após o relatório de falha e foi encerrado. A execução completa final terminou normalmente. As jornadas verificaram acesso sem sessão, largura de 320 px, axe, navegação para a exclusão e retorno, autenticação, cancelamento da exclusão e preferências. A entrega externa de e-mail ou push ficou fora desta rodada.

Lint e tipos passaram nos quatro projetos. Também passaram Prettier nos arquivos TypeScript e MJS alterados, limites de dependências, build do backend, build Next.js em modo real local e exportação Expo para Android e iOS com a URL de homologação. A exportação valida o empacotamento JavaScript. Não houve assinatura, instalação em aparelho físico ou publicação.

## Reprodução local

Usar Node 22, pnpm do projeto, navegadores Playwright e PostgreSQL 17 descartável. Definir TEST_DATABASE_URL apenas para a instância de teste em loopback. As suítes de integração criam e removem esquemas. Nunca apontá-las para homologação ou produção.

```sh
pnpm audit --prod --json
pnpm audit --json
node --test tooling/release/check.test.mjs docs/production/automation/plan.test.mjs
pnpm deps:check
pnpm --filter @missa/backend build
# Com as variáveis públicas de homologação, API real e diretório de saída temporário
pnpm --filter @missa/mobile exec expo export --platform all --max-workers 2 --output-dir "$(mktemp -d)"
for app in backend web mobile i18n; do
  pnpm --filter "@missa/$app" lint || exit 1
  pnpm --filter "@missa/$app" typecheck || exit 1
done
pnpm --filter @missa/backend test:integration --maxWorkers=2
pnpm --filter @missa/i18n test --maxWorkers=2
pnpm --filter @missa/web test --maxWorkers=2
pnpm --filter @missa/mobile test --maxWorkers=2 --workerIdleMemoryLimit=768MB
pnpm --filter @missa/web test:e2e:real 'legal.spec|account-deletion.spec|auth.spec|notification-preferences.spec' --reporter=list
```

## Antes da publicação pública

1. Identificar titular do serviço, canal de atendimento acessível sem conta, contato de privacidade e responsáveis pelos fornecedores. Definir tratamento de menores e participação religiosa com revisão especializada.
2. Conciliar a DEM-006, medir o ciclo completo até a purga e demonstrar expiração das cópias, registros de acesso e backups. Verificar descarte após reconexão física.
3. Validar autorização do catálogo e canal externo para titulares de direitos. Ensaiar denúncia, decisão, retirada e retorno ao solicitante com material autorizado.
4. Após aprovação, versionar documentos, titular e vigência, substituir as orientações provisórias, revisar indexação e validar os links antes de enviar às lojas. A revisão técnica não certifica conformidade jurídica.

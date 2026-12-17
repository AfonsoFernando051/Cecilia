# Guia de primeiros passos

O cartão **Primeiros passos** aparece na página inicial da web e do app. A pessoa pode escolher um caminho, dispensar o cartão ou retomar o último caminho pelo botão **Retomar primeiros passos** na mesma página.

| Caminho | Etapas |
| --- | --- |
| Preparar com um ministério | Abrir o formulário de ministério, criar um evento no ministério e adicionar e salvar músicas no repertório do evento |
| Preparar um evento pessoal | Abrir o formulário no espaço pessoal e adicionar e salvar músicas no repertório do evento |

Após criar um evento, o aplicativo leva à página do evento, onde a seção **Repertório** já permite adicionar músicas. Ao retornar à página inicial, o guia oferece o atalho para essa página até que haja músicas salvas. Um rascunho salvo basta para concluir. A publicação para o ministério continua sendo uma ação separada. A pessoa pode trocar de caminho a qualquer momento. Links de convite continuam levando ao fluxo normal de entrada.

## Como o progresso é determinado

- O `app-core` compartilha a seleção do próximo passo. Web e mobile usam os componentes de cada plataforma e as traduções de `@missa/i18n`.
- As etapas são inferidas de dados do servidor. Abrir um formulário, fechar antes de salvar ou adicionar uma música sem salvar não avança o guia.
- O caminho em grupo usa o ministério ativo se ele permitir criar eventos. Caso contrário, procura um ministério gerenciável ou oferece criar um. O caminho pessoal seleciona o espaço pessoal antes de abrir a criação de evento. Quando já existem eventos, o guia escolhe o primeiro evento não cancelado pela data inicial. A série é usada para localizar repertórios compartilhados entre datas.
- O servidor continua validando acesso e alterações. O guia consulta o direito de edição antes de oferecer o atalho de repertório. Uma falha de consulta permite tentar carregar novamente.
- O estado local guarda a escolha e a preferência de visibilidade por ID de conta. A web usa `localStorage` e o app usa `expo-secure-store`. Os dados de domínio podem ser reconhecidos em outro aparelho. A escolha e a visibilidade independem entre dispositivos e podem ser apagadas ao limpar os dados locais.

## Reproduzir

Com um banco PostgreSQL descartável em `TEST_DATABASE_URL`, rode da raiz:

```sh
pnpm --filter @missa/app-core test first-steps
pnpm --filter @missa/web test dashboard-screen event-form-screen personal-space
(cd apps/mobile && pnpm exec jest --runInBand home-screen.test.tsx event-form-screen.test.tsx personal-space.test.tsx)
pnpm --filter @missa/web test:e2e:real first-steps
pnpm --filter @missa/mobile test:integration --runInBand first-steps
pnpm deps:check
```

Para aceite manual, entre com uma conta nova no navegador e no app, escolha o caminho em grupo, dispense, feche a página ou o app, reabra e retome. Crie um ministério, um evento e salve uma música. Volte para o início e confira a conclusão. Repita em uma conta nova no espaço pessoal. Percorra o cartão com teclado no navegador e com TalkBack ou VoiceOver no celular.

## Validação local em 17/12/2026

- Regras de progresso no pacote compartilhado. 3 testes passaram.
- Regressão web de início, formulário e espaço pessoal. 50 testes passaram.
- Regressão mobile dos mesmos fluxos. 50 testes passaram.
- Web com Playwright, API e PostgreSQL locais. Os 2 caminhos passaram, incluindo recarregar após dispensar, criar o evento, salvar o repertório e verificar a conclusão.
- Mobile com Expo Router em testes, API e PostgreSQL locais. Os 2 caminhos passaram, incluindo remontar o app após dispensar e concluir o repertório.
- Lint, typecheck e regras entre módulos passaram. O build web foi exercitado pelo Playwright e o Expo completou a exportação Android.
- A validação mobile foi automatizada. A instalação em aparelho físico e o aceite com TalkBack e VoiceOver estão pendentes.

# Guia de primeiros passos

## Web

O cartão **Primeiros passos** aparece na página inicial da web. A pessoa pode escolher um caminho, dispensar o cartão ou retomar o último caminho pelo botão **Retomar primeiros passos** na mesma página.

| Caminho | Etapas |
| --- | --- |
| Preparar com um ministério | Abrir o formulário de ministério, criar um evento no ministério e adicionar e salvar músicas no repertório do evento |
| Preparar um evento pessoal | Abrir o formulário no espaço pessoal e adicionar e salvar músicas no repertório do evento |

Após criar um evento, o aplicativo leva à página do evento, onde a seção **Repertório** já permite adicionar músicas. Ao retornar à página inicial, o guia oferece o atalho para essa página até que haja músicas salvas. Um rascunho salvo basta para concluir. A publicação para o ministério continua sendo uma ação separada. A pessoa pode trocar de caminho a qualquer momento. Links de convite continuam levando ao fluxo normal de entrada.

## Como o progresso é determinado

- O `app-core` compartilha a seleção do próximo passo. A web usa suas próprias telas e as traduções de `@missa/i18n`.
- As etapas são inferidas de dados do servidor. Abrir um formulário, fechar antes de salvar ou adicionar uma música sem salvar não avança o guia.
- O caminho em grupo usa o ministério ativo se ele permitir criar eventos. Caso contrário, procura um ministério gerenciável ou oferece criar um. O caminho pessoal seleciona o espaço pessoal antes de abrir a criação de evento. Quando já existem eventos, o guia escolhe o primeiro evento não cancelado pela data inicial. A série é usada para localizar repertórios compartilhados entre datas.
- O servidor continua validando acesso e alterações. O guia consulta o direito de edição antes de oferecer o atalho de repertório. Uma falha de consulta permite tentar carregar novamente.
- O estado local guarda a escolha e a preferência de visibilidade por ID de conta. A web usa `localStorage`. Os dados de domínio podem ser reconhecidos em outro aparelho. A escolha e a visibilidade independem entre dispositivos e podem ser apagadas ao limpar os dados locais.

## Reproduzir

Com um banco PostgreSQL descartável em `TEST_DATABASE_URL`, rode da raiz:

```sh
pnpm --filter @missa/app-core test first-steps
pnpm --filter @missa/web test dashboard-screen event-form-screen personal-space
pnpm --filter @missa/web test:e2e:real first-steps
pnpm deps:check
```

Para aceite manual, entre com uma conta nova no navegador, escolha o caminho em grupo, dispense, feche a página, reabra e retome. Crie um ministério, um evento e salve uma música. Volte para o início e confira a conclusão. Repita em uma conta nova no espaço pessoal. Percorra o cartão com teclado no navegador.

## Validação histórica da primeira versão em 17/12/2026

- Regras de progresso no pacote compartilhado. 3 testes passaram.
- Regressão web de início, formulário e espaço pessoal. 50 testes passaram.
- Regressão mobile dos mesmos fluxos. 50 testes passaram.
- Web com Playwright, API e PostgreSQL locais. Os 2 caminhos passaram, incluindo recarregar após dispensar, criar o evento, salvar o repertório e verificar a conclusão.
- Mobile com Expo Router em testes, API e PostgreSQL locais. Os 2 caminhos passaram, incluindo remontar o app após dispensar e concluir o repertório.
- Lint, typecheck e regras entre módulos passaram. O build web foi exercitado pelo Playwright e o Expo completou a exportação Android.
- A validação mobile foi automatizada. A instalação em aparelho físico e o aceite com TalkBack e VoiceOver estão pendentes.

## Tour no app Android e iOS

O mobile usa o Copilot no **Início**, em dois passos sobre controles reais:

1. O seletor de ministério ou espaço pessoal apresenta o caminho até Eventos e Repertório.
2. O atalho de busca apresenta a biblioteca de cifras. O tour rola a tela até esse atalho.

O app espera o layout dos dois controles antes de abrir o tour. **Pular** e **Concluir** encerram o tour e registram o evento de parada no AsyncStorage. **Rever tour**, abaixo dos atalhos do Início, permite abrir novamente. O registro vale por instalação e por versão do tour. Sair da conta preserva a preferência.

### Compatibilidade

O Expo 58.1.0 declara React Native 0.88.1, AsyncStorage 2.2.0 e SVG 15.16.0 em seu manifesto de módulos nativos. AsyncStorage 2.2.0 foi incluído para guardar apenas o marcador de conclusão. SVG 15.16.0 já estava instalado e desenha o destaque do Copilot 3.3.3. Recompile o app nativo para incluir o AsyncStorage.

O Copilot v3 usa um identificador numérico para medir o alvo dentro da rolagem. O Fabric do React Native 0.88 exige o ref do elemento nativo. O patch do pnpm usa o ref do conteúdo do ScrollView e ajusta a declaração TypeScript ao tipo de instância atual. O tooltip usa os componentes do Cecília e o modal nativo do Copilot. O Início continua dentro da área segura da tela.

### Testes e reset

```sh
(cd apps/mobile && pnpm exec jest --runInBand home-tour-tooltip use-home-tour home-screen)
```

- Abra uma instalação de teste sem a chave `@app:onboarding:home:v1`. Confira os dois destaques, **Próximo**, **Voltar**, **Pular** e **Concluir**. Teste com fonte ampliada, TalkBack ou VoiceOver e em uma tela estreita.
- Após pular, encerre o processo e reabra. O tour não deve iniciar. Use **Rever tour**, conclua e repita o teste de reabertura. Confira se a busca, a troca de ministério e a navegação para Eventos ainda funcionam.
- Para simular uma revisão sem apagar dados, altere temporariamente a chave para `@app:onboarding:home:v2` em um build de teste. Para testar novamente o primeiro acesso da versão atual, use uma instalação limpa em um emulador dedicado. Limpar os dados do app apaga também a sessão e as cópias locais.

### Validação local em 18/12/2026

Passaram 825 testes mobile com cobertura, incluindo o teste de persistência, os botões do tooltip e a regressão do Início. Também passaram quatro testes de integração de conta e ministério com API e PostgreSQL locais. TypeScript, lint, regras entre módulos, auditoria das dependências e exportação Expo passaram. O aceite visual e a medição dos destaques em Android e iOS físicos ainda precisam ser feitos com um binário nativo novo.

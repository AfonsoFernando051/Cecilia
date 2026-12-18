# Tour do Início

## Web

Ao entrar no **Início** pela primeira vez, o tour destaca dois controles da página.

1. **Ministério em uso** permite alternar entre o espaço pessoal e os ministérios. Em **Eventos**, abra uma celebração ou ensaio para consultar o repertório. Quem tem permissão pode editá-lo.
2. **Buscar músicas** abre a biblioteca de cifras. Use o título para encontrar uma música e escolha as músicas da celebração no repertório do evento.

Use **Próximo** e **Voltar** para navegar. **Pular**, **Concluir** e a tecla **Esc** fecham o tour. Para vê-lo novamente desde o começo, selecione **Rever tour** abaixo dos atalhos do Início. O tour não cria ministérios, eventos ou repertórios. Essas ações continuam disponíveis nas respectivas telas.

### Persistência e reset

A web grava apenas o valor `seen` na chave `@app:onboarding:home:v1` do `localStorage` ao fechar o tour. A preferência vale para todas as contas no mesmo perfil de navegador e origem. Homologação, produção e o aplicativo nativo mantêm registros independentes. Recarregar antes de terminar a primeira exibição permite que ela comece novamente. Rever preserva a preferência anterior.

Se o navegador bloquear a leitura, a abertura manual continua disponível. Se bloquear apenas a escrita, a dispensa dura enquanto a aplicação permanecer em memória. O marcador antigo `missa.first-steps.<id>` pertence ao cartão removido e é ignorado. Quem já usou o cartão verá o novo tour uma vez.

Para simular o primeiro acesso, execute no console da página de teste. A sessão e os downloads são preservados.

```js
localStorage.removeItem('@app:onboarding:home:v1');
location.reload();
```

Ao publicar uma revisão que deva aparecer novamente, incremente o sufixo em `apps/web/src/providers/home-tour-storage.ts` e atualize as expectativas e os estados iniciais do Playwright.

### Implementação e testes

O componente `HomeTour` usa o elemento nativo `dialog` e os textos `homeTour` compartilhados com o mobile. O atributo `data-home-tour` identifica o seletor visível e o atalho da biblioteca. O módulo `tour-position.ts` mede os alvos, acompanha rolagem e mudanças de tamanho e posiciona o painel acima ou abaixo do destaque. Não há nova dependência nem consulta à API para acompanhar progresso.

Com PostgreSQL descartável em `TEST_DATABASE_URL` e os navegadores do Playwright instalados, execute na raiz do projeto.

```sh
pnpm --filter @missa/web test
pnpm --filter @missa/web lint
pnpm --filter @missa/web typecheck
pnpm deps:check
pnpm --filter @missa/web test:e2e:real home-tour --browser=all
```

As jornadas do tour começam sem armazenamento. As demais simulam um navegador que já dispensou a versão atual. Confira a posição dos destaques, o indicador de passo, o foco do teclado e o retorno a **Rever tour** após Esc. Teste também ampliar o texto, girar o celular e trocar de ministério depois de fechar o tour.

### Validação web em 18/12/2026

Passaram 908 testes web, 676 de app-core e 16 de i18n, além do lint, da checagem de tipos e da verificação de dependências. O Playwright compilou o Next.js em modo real e executou seis jornadas com API e PostgreSQL locais. Chromium, Firefox e WebKit passaram nos dois cenários, com larguras de 390 e 1440 px, redimensionamento durante o tour, verificação de foco, axe, persistência depois de recarregar, criação de evento e salvamento do repertório em espaço pessoal e ministério. A máquina usou uma instalação local do WebKit com ICU 74. O teste em celulares físicos e com leitores de tela permanece manual.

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

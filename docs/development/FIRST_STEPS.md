# Tour do Início

## Web

Ao entrar no **Início** pela primeira vez, o tour percorre o Cecília em até doze passos. Cada um destaca um controle da página e traz título, texto curto e o que a seção oferece.

| Passo | Destaque | O que apresenta |
|---|---|---|
| Boas-vindas | Nenhum | A ideia do tour |
| Onde você está | Ministério em uso | Espaço pessoal e ministérios |
| Eventos | Eventos | Repertório, escala, permissões e exportação |
| Calendário | Calendário | Dia e cor litúrgica com os eventos |
| Biblioteca | Biblioteca ou Buscar músicas | Busca, tom, capotraste e modo músico |
| Playlists | Playlists | Listas pessoais, que podem virar evento |
| Downloads | Downloads | Cópias para tocar sem internet |
| Instrumento | Afinador, ou Metrônomo onde ele está desligado | Afinador e metrônomo |
| Treino vocal | Treino vocal | Aquecimento, trilhas e retorno pela voz |
| Ministério | Ministério | Membros, convites e permissões |
| Perfil | Perfil | Tema, avisos e conta |
| Por onde começar | Nenhum | Criar evento (para quem pode), buscar músicas, criar ou entrar em um ministério |

Áreas desligadas na fonte de dados ficam fora, e a contagem acompanha. No computador o destaque fica na barra lateral, com o painel ao lado; no celular, nos atalhos e na barra inferior.

No celular e no tablet, o painel fica no pé da tela do primeiro ao último passo, com os botões no mesmo lugar, e a página rola até o destaque ficar acima dele. Com o celular deitado, ele vai para o lado do destaque. A regra é `placeTourPanel`, em `packages/app-core`, a mesma no app; o tamanho da letra do aparelho entra na conta. Quando falta altura, só o texto rola.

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

O componente `HomeTour` usa o elemento nativo `dialog` e os textos `homeTour` compartilhados com o mobile. Os passos, a ordem e os alvos ficam em `home-tour-steps.ts`. O atributo `data-home-tour` marca o seletor de ministério, os itens da navegação e os atalhos; vale o primeiro visível. O módulo `tour-position.ts` mede os alvos, rola a página e aplica a posição de `placeTourPanel`. Não há nova dependência nem consulta à API para acompanhar progresso.

Com PostgreSQL descartável em `TEST_DATABASE_URL` e os navegadores do Playwright instalados, execute na raiz do projeto.

```sh
pnpm --filter @missa/web test
pnpm --filter @missa/web lint
pnpm --filter @missa/web typecheck
pnpm deps:check
pnpm --filter @missa/web test:e2e home-tour
pnpm --filter @missa/web test:e2e:real home-tour --browser=all
```

As jornadas do tour começam sem armazenamento. As demais simulam um navegador que já dispensou a versão atual. Confira a posição dos destaques, o indicador de passo, o foco do teclado e o retorno a **Rever tour** após Esc. Teste também ampliar o texto, girar o celular e trocar de ministério depois de fechar o tour.

### Validação web em 18/12/2026

Passaram 908 testes web, 676 de app-core e 16 de i18n, além do lint, da checagem de tipos e da verificação de dependências. O Playwright compilou o Next.js em modo real e executou seis jornadas com API e PostgreSQL locais. Chromium, Firefox e WebKit passaram nos dois cenários, com larguras de 390 e 1440 px, redimensionamento durante o tour, verificação de foco, axe, persistência depois de recarregar, criação de evento e salvamento do repertório em espaço pessoal e ministério. A máquina usou uma instalação local do WebKit com ICU 74. O teste em celulares físicos e com leitores de tela permanece manual.

## Tour no app Android e iOS

O mobile usa o Copilot no **Início**, em até oito passos sobre controles reais: ministério em uso, **Ver todos os eventos**, Calendário litúrgico, Buscar músicas, Downloads, Afinador, Treino vocal e **Rever tour**. O último fala das abas Playlists, Ministério e Perfil, que o destaque não alcança. A ordem fica em `home-tour-steps.ts`, e os textos são os da web.

O Copilot escurece a tela e mede o destaque; o cartão usa a tela inteira dele e se posiciona por `placeTourPanel`. O patch em `patches/` entrega ao cartão a área medida. O app desenha de borda a borda, e `androidStatusBarVisible` impede o Copilot de descontar a barra de status, o que subiria o destaque em cada aparelho uma altura diferente. Girar ou desdobrar o aparelho mede de novo.

O app espera o layout do seletor e do último atalho antes de abrir o tour. **Pular** e **Concluir** encerram o tour e registram o evento de parada no AsyncStorage. **Rever tour**, abaixo dos atalhos do Início, permite abrir novamente. O registro vale por conta, por instalação e por versão do tour. Sair da conta preserva a preferência.

### Compatibilidade

O Expo 58.1.0 declara React Native 0.88.1, AsyncStorage 2.2.0 e SVG 15.16.0 em seu manifesto de módulos nativos. AsyncStorage 2.2.0 foi incluído para guardar apenas o marcador de conclusão. SVG 15.16.0 já estava instalado e desenha o destaque do Copilot 3.3.3. Recompile o app nativo para incluir o AsyncStorage.

O Copilot v3 usa um identificador numérico para medir o alvo dentro da rolagem. O Fabric do React Native 0.88 exige o ref do elemento nativo. O patch do pnpm usa o ref do conteúdo do ScrollView e ajusta a declaração TypeScript ao tipo de instância atual. O tooltip usa os componentes do Cecília e o modal nativo do Copilot. O Início continua dentro da área segura da tela.

### Testes e reset

```sh
(cd apps/mobile && pnpm exec jest --runInBand src/features/home)
```

- Abra uma instalação de teste sem a chave `@app:onboarding:home:v1`. Confira os oito destaques, **Próximo**, **Voltar**, **Pular** e **Concluir**. Teste com fonte ampliada, TalkBack ou VoiceOver, em uma tela estreita, com o aparelho deitado e em um Android com câmera na tela.
- Após pular, encerre o processo e reabra. O tour não deve iniciar. Use **Rever tour**, conclua e repita o teste de reabertura. Confira se a busca, a troca de ministério e a navegação para Eventos ainda funcionam.
- Para simular uma revisão sem apagar dados, altere temporariamente a chave para `@app:onboarding:home:v2` em um build de teste. Para testar novamente o primeiro acesso da versão atual, use uma instalação limpa em um emulador dedicado. Limpar os dados do app apaga também a sessão e as cópias locais.

### Validação local em 18/12/2026

Passaram 825 testes mobile com cobertura, incluindo o teste de persistência, os botões do tooltip e a regressão do Início. Também passaram quatro testes de integração de conta e ministério com API e PostgreSQL locais. TypeScript, lint, regras entre módulos, auditoria das dependências e exportação Expo passaram. O aceite visual e a medição dos destaques em Android e iOS físicos ainda precisam ser feitos com um binário nativo novo.

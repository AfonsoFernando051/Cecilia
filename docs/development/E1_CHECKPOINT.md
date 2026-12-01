# Checkpoint visual da etapa E1

A implementação foi retomada a partir de `bdc1467`. A sessão anterior entregou as bibliotecas de cifras, tokens, domínio, sincronização e cliente de dados com adaptador em memória. A mudança local para o prefixo CSS `--mm-*` foi preservada.

## Prévia implementada

- Web em `apps/web`. Next.js App Router, Tailwind, botão adaptado do shadcn/ui e diálogo Radix com foco gerenciado. A rota `/design-system` reúne a cifra, a troca de tema e exemplos de formulário e de estado offline.
- Mobile em `apps/mobile`. Expo Router, controles React Native, áreas seguras, seleção do tema e do tom da prévia. A leitura de cifra anuncia cada linha com seus acordes e trechos de letra.
- As duas telas usam os mesmos tokens azul-marinho e dourado e o mesmo motor ChordPro. Inter e Source Serif 4 são distribuídas com os aplicativos. A demonstração usa uma letra fictícia.
- O lockfile registra as dependências instaladas. A CI executa os testes de componente web além dos testes com cobertura dos pacotes compartilhados.

## Validação

Os testes de componente reproduzem a falta da transposição e do diálogo antes de exercitar a implementação. O Playwright verifica os temas claro e escuro, a ausência de rolagem horizontal e a transposição nas larguras de 360, 390, 768, 1024 e 1440 px. O axe analisa a tela em cada configuração. A validação nativa deste recorte é a exportação dos bundles Android e iOS.

- `pnpm verify` passou com 22 tarefas e 279 testes Vitest. O build web e a exportação Expo para Android e iOS foram concluídos.
- `pnpm test:e2e` passou com 10 cenários em Chromium, sem violações nas verificações automatizadas do axe. Foram geradas capturas de 390 e 1440 px nos dois temas.

## Atualização: design do handoff e jornada web

- O design do handoff (verde e dourado, Inter e JetBrains Mono) substituiu a prévia anterior em web e mobile. Os artboards de referência não foram recebidos, portanto não houve comparação tela a tela.
- A web cobre a jornada principal e as demais telas com dados simulados em memória. Downloads e publicações somem ao recarregar.
- `pnpm turbo run lint typecheck test test:coverage build` passou com 31 tarefas; `pnpm test:e2e` passou com 17 cenários em Chromium, com axe, nas larguras de 360 a 1440 px.
- O mobile continua apenas com a prévia do design system, exportada para Android e iOS e não testada em aparelho.

## Próxima entrega

Pendências: jornada no mobile, edição de evento e de versão de cifra, denúncia e moderação, integração com a API NestJS, validação em dispositivos e offline real após reinício.

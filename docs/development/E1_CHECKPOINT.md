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

## Próxima entrega

O checkpoint cobre a prévia de componentes. O conjunto de componentes restante e a jornada com sessão, ministério, eventos, repertório e modo músico continuam pendentes. A validação em dispositivos Android e iOS e o fluxo offline após reinício pertencem às etapas respectivas. O envio ao GitHub está previsto para a conclusão da implementação inicial.

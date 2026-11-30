# Prompt para iniciar no Claude Code
Atue como product designer e engenheiro frontend sênior. Leia CLAUDE.md e toda a documentação. Primeiro inspecione o repositório e apresente plano, decisões e dependências; não sobrescreva arquivos existentes. Nesta etapa implemente somente a fundação e o protótipo navegável web e mobile com mocks fictícios.

Crie monorepo pnpm/Turborepo com apps/web (Next.js), apps/mobile (Expo Router), packages/domain, packages/chords, packages/api-client, packages/design-tokens e packages/sync. Use shadcn/ui/Tailwind na web e componentes React Native acessíveis no mobile. Não configure backend real ou cobrança nesta etapa. Valide compatibilidade das versões e registre escolhas.

Implemente tokens azul-marinho/dourado, temas claro/escuro, navegação e telas do design system. Priorize jornada completa: login simulado, seleção de ministério, evento missa, calendário e sugestões claramente marcados como mock, catálogo, repertório ordenado, tom por item, publicação simulada, modo músico. Inclua editor ChordPro com prévia e transposição real testada. Modele estados de download/offline sem alegar sincronização real; se implementar persistência local, teste e descreva seu alcance. Use somente músicas fictícias.

Valide web em 360, 390, 768, 1024 e 1440 px; mobile em Android/iOS quando ambiente permitir. Inclua estados vazios, erros, sem permissão e offline. Execute testes, lint, typecheck e builds disponíveis. Entregue relatório de arquivos, comandos, resultados, screenshots quando possível e bloqueios. Pare após o protótipo para aprovação antes de integrar backend.

Siga docs/development/ENGINEERING_STANDARDS.md: TDD em domínio, cifras e sync; limites de dependência entre pacotes verificados no CI; código organizado por funcionalidade. Configure no bootstrap a ferramenta de testes de cada pacote e o lint de imports antes de escrever lógica.

# Instruções permanentes para Claude Code
Leia docs/product/PRD.md, REQUIREMENTS.md, BUSINESS_RULES.md, docs/architecture/*, docs/design/DESIGN_SYSTEM.md e docs/development/ROADMAP.md antes de implementar. Decisões aprovadas no PRD prevalecem; propostas e pendências não são autorização para inventar requisitos.
- O app é um produto, não um MVP nem um protótipo (09/12/2026): não justifique atalhos ou lacunas com isso; o modo `demo` é só ferramenta de desenvolvimento e teste.
- UI pt-BR; código em inglês; TypeScript strict nos clientes e no backend (NestJS, Node.js e PostgreSQL).
- Web e mobile são entregas de primeira classe. Compartilhe domínio, parser, contratos e tokens, não force componentes idênticos.
- Não faça scraping, não inclua letras protegidas, não invente dados litúrgicos reais.
- Não implemente cobrança real, licenças ou fonte litúrgica sem decisão explícita.
- Nunca confie em permissões do cliente; valide no servidor. Não registre segredos ou conteúdo musical em logs.
- Antes de alterar arquitetura, proponha ADR e registre impacto. Não adicione dependências sem justificar.
- Trabalhe por etapas pequenas; execute lint, typecheck, testes e builds aplicáveis. Relate resultados reais, arquivos alterados, limitações e decisões pendentes.
- Não declare offline pronto sem teste após reinício em modo avião.
- Branches (docs/development/GIT_FLOW.md): o trabalho sai da `develop` e volta para ela. A `main` só recebe release ou hotfix, quando o usuário pedir; não faça commit nem push nela.

## Padrões de engenharia (obrigatórios)
Siga docs/development/ENGINEERING_STANDARDS.md em todo código. Resumo:
- TDD: nenhuma lógica sem teste que falhou antes (red → green → refactor); bug começa por teste que o reproduz; nunca pule ou afrouxe teste para passar.
- Código limpo: nomes do domínio, funções pequenas e puras, sem `any`, erros explícitos, KISS/YAGNI.
- Alta coesão: organizar por funcionalidade; uma responsabilidade por unidade; sem `utils` genérico para domínio.
- Baixo acoplamento: portas e adaptadores nas fronteiras; respeitar a tabela de dependências entre pacotes e módulos; sem ciclos nem imports internos de outro módulo.
- Clean Architecture (ADR-018): a dependência só aponta para dentro. No backend, cada módulo tem `application` (casos de uso e portas, sem NestJS, banco, HTTP ou biblioteca; erros por `ApplicationError`; relógio, IDs e transação por portas do `kernel`), `infrastructure` (adaptadores e SQL), `api` (controllers sem regra) e `<módulo>.module.ts` (composição). Nos clientes, regras em `domain`/`chords`, casos de uso em `app-core`/`sync`, adaptadores atrás das portas de `api-client`, criados só em `apps/*/src/providers`. `pnpm deps:check` verifica.

## Agentes do projeto (.claude/agents)
shared-packages-engineer (packages/*), web-engineer (apps/web), mobile-engineer (apps/mobile), backend-engineer (backend/), code-reviewer (revisão antes de aprovar uma entrega).

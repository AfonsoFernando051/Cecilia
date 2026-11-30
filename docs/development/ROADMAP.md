# Roadmap

Use o [backlog de demandas](../BACKLOG.md) para acompanhar o estado das entregas e seus critérios de aceite.

| Épico | Entrega | Dependência |
|---|---|---|
| E0 | Validar licenças, fonte litúrgica, piloto e regras offline | Nenhuma; bloqueia lançamento público |
| E1 | Monorepo, CI, tokens e protótipo web/mobile | PRD |
| E2 | Auth, ministérios, convites, permissões | E1 |
| E3 | Parser ChordPro, catálogo, editor, moderação | E1, E0 para conteúdo real |
| E4 | Eventos, repertórios, revisões e publicação | E2, E3 |
| E5 | Calendário e sugestões | E0, E3, E4 |
| E6 | Downloads, modo músico, reconexão | E3, E4 |
| E7 | Entitlements, privacidade, observabilidade | E2 |
| E8 | Piloto, testes de dispositivos, lojas e lançamento | E0–E7 |

## Histórias prioritárias
- US01 (RF02–04): como coordenador, quero criar ministério e convidar membros. Aceite: convite válido ingressa; usuário sem permissão recebe 403.
- US02 (RF05–09): como músico, quero encontrar cifra autorizada. Aceite: busca retorna publicada; pendente não aparece; denúncia permite revisão.
- US03 (RF10–16): como coordenador, quero preparar missa e publicar repertório. Aceite: modelo editável, ordem e tom persistidos; rascunho invisível aos leitores.
- US04 (RF12–13): como coordenador, quero sugestões adequadas. Aceite: motivo explícito, fonte identificada, escolha manual sempre possível.
- US05 (RF17–23): como músico, quero tocar sem internet. Aceite: baixar, fechar, ativar modo avião, reabrir, transpor e navegar; falha de atualização preserva revisão anterior.
- US06 (RF24): como responsável pelo produto, quero diferenciar planos. Aceite: servidor valida direitos; nenhuma cobrança simulada é apresentada como real.

## Definition of Done
Critérios de aceite cumpridos, testes automatizados e manuais relevantes, documentação atualizada, revisão de segurança/acessibilidade, build e CI verdes. Para mobile testar dispositivo real iOS e Android. Sem prazo fechado até estimar capacidade e dependências.

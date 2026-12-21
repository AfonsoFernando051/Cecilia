# Auditoria de privacidade para o lançamento

[Frente 2 · segurança, retenção e orientações de privacidade em 21/12/2026](SECURITY_PRIVACY_2026-12-21.md)

[Atualização de 20/12/2026 · iOS, operação, privacidade e decisão de lançamento](IOS_OPERATIONS_2026-12-20.md)

**Atualização sobre `a22ae46`** — [Frente 1 e verificações de publicação](RELEASE_READINESS.md). A limpeza transacional de notificações foi corrigida e testada localmente. Conferir dados residuais históricos e o prazo antes do aceite. Os resultados abaixo mantêm a referência à revisão originalmente auditada.

**Decisão recomendada em 16/12/2026.** Não publicar as minutas como políticas vigentes nem liberar a base real até resolver os itens de prioridade alta abaixo. A avaliação cobre a leitura do código em `257bc42`, migrações, documentação e fontes oficiais. Não houve consulta a dados pessoais, acesso a contas de terceiros ou validação de contratos, aparelhos e ambiente de produção. Os itens abaixo são recomendações para decisão e revisão jurídica, não certificação de conformidade.

[Inventário](DATA_INVENTORY.md) · [Aviso de privacidade](PRIVACY_POLICY.md) · [Termos](TERMS_OF_USE.md) · [Direitos autorais](COPYRIGHT_POLICY.md)

## Riscos e critérios para encerrar cada item

| Prioridade e responsável sugerido | Constatação | Evidência para encerrar |
|---|---|---|
| Alta · responsável pelo produto e jurídico | Vínculo com ministério, participação em grupos, local, lembretes e repertórios associados a pessoas podem revelar religião. Uma conta não prova crença individual. | Mapear se há dado sensível por operação e documentar hipótese do art. 11 quando aplicável. Não usar interesse legítimo ou execução contratual como fundamento isolado para dados sensíveis. Registrar necessidade, alternativa menos invasiva e avaliação de impacto. |
| Alta · responsável pelo produto | Faltam a identificação pública de quem decide os tratamentos, canal de direitos, papéis de ministérios e fornecedores e política de uso por menores. | Identificar os responsáveis reais e o canal acessível, decidir representação de menores, testar pedido sem acesso ao app e aprovar os textos com data e versão. Se houver crianças ou adolescentes, avaliar concretamente seu melhor interesse e adequar linguagem e fluxos. |
| Alta · engenharia de identidade | A [decisão de retenção](../product/DECISIONS.md) fala em eliminar dados em até 15 dias. [O código](../../backend/src/identity/application/account-deletions.ts) permite desfazer por 15 dias e a [rotina](../../backend/src/identity/infrastructure/account-purge-schedule.ts) processa apenas contas vencidas ao iniciar e por hora. O atraso pode crescer em falha. | Alinhar o compromisso e o código. Com relógio controlado, provar o instante da solicitação, bloqueio, retorno antes do prazo, limite exato, eliminação e repetição após indisponibilidade. Não prometer eliminação completa em 15 dias enquanto esse alinhamento faltar. |
| Alta · engenharia de notificações e identidade | A [eliminação](../../backend/src/identity/infrastructure/postgres-account-deletions.ts) substitui dados do usuário, mantendo o ID. A [composição](../../backend/src/account-memberships.module.ts) trata playlists, mas não encontrei limpeza por titular de `notification_preferences` e `notification_deliveries`. [Entregas de eventos de grupo](../../backend/migrations/1796569200000_notifications.sql) podem continuar associadas ao ID preservado. | Teste com conta fictícia, dois aparelhos, uma entrega pessoal e outra de grupo. Após a eliminação, conferir preferências, marcas de entrega, inscrições, sessões e links. Justificar e limitar eventual retenção ou eliminar os vínculos. Não chamar a substituição de nome e e-mail de anonimização garantida. |
| Alta · operações e jurídico | A [homologação](../development/DEPLOY.md) não demonstra a trilha reservada de registros de acesso nem expiração de todas as cópias. O log operacional deliberadamente omite IP. | Conferir enquadramento no art. 15 do Marco Civil e o compromisso interno de seis meses. Se aplicável, separar trilha mínima de acesso de logs e métricas. Demonstrar controle de acesso, expiração e restauração sem reativar contas e inscrições removidas. |
| Alta · catálogo e jurídico | O [ADR-036](../architecture/ARCHITECTURE.md) e a [migração](../../backend/migrations/1796536800000_drop-rights-records.sql) eliminaram o registro de autorização. A moderação não comprova permissão nem controla automaticamente a expiração de uma licença. | Exigir rastreabilidade externa de autorizações por versão e modalidade antes da publicação. Definir acesso restrito, expiração, retirada e contestação. Testar com arquivo sintético também PDF, slides, playlists e downloads. |
| Alta antes de ativar cada canal · privacidade e mobile | O [texto enviado para push](../../backend/src/notifications/infrastructure/reminder-text.ts) pode revelar título e horário na tela bloqueada. O [script de autenticação](../../apps/web/src/providers/google-identity-services.ts) faz contato externo onde carregado. | Conferir dados enviados antes da ação, revogação e troca de conta. Avaliar texto neutro na tela bloqueada e carregamento sob ação da pessoa. Documentar fornecedores, países e mecanismos aplicáveis antes de ativar cada fluxo. |
| Alta antes do piloto com dados reais · qualidade | A [identidade web](../../apps/web/src/features/session/local-identity-store.ts) fica no perfil do navegador e pode sobreviver à falta de rede. Links e arquivos copiados têm alcance diferente de uma publicação privada. | Executar o [aceite offline](../development/OFFLINE_ACCEPTANCE.md) com dois usuários sintéticos, validando saída e reconexão. Conferir também audiência de links de espaço pessoal, arquivos exportados e divulgação de local na capa dos slides. |

## Retenção a confrontar com as evidências

As metas abaixo estão registradas na DEM-006 em [Decisões de produto, 07/12](../product/DECISIONS.md). Confirmar divergências com o backlog e ADRs posteriores antes de publicar prazos externos. Não tratar os prazos internos como regras gerais da lei.

| Objeto | Compromisso ou comportamento | Prova a obter |
|---|---|---|
| Sessões | Revogação no pedido de exclusão aceito | Consultas autenticadas falham em todos os aparelhos. Validar separadamente o dado local sem rede. |
| Conta | Janela reversível de 15 dias e eliminação agendada | Datas observadas no teste de limite e atraso, inclusive com falha deliberada da tarefa em ambiente isolado |
| Acessos | Data, hora e IP por seis meses segundo a decisão interna | Parecer de aplicabilidade, segregação, atendimento de ordem válida e expiração, sem lançar IP em logs de diagnóstico |
| Backups | Até 30 dias segundo a decisão interna | Inventário de snapshots e cópias manuais, prazo do provedor e ensaio de restauração sob acesso restrito |
| Autorização e moderação | Durante publicação e mais cinco anos segundo a decisão interna | Seleção mínima das provas, prazos e justificativa por finalidade, histórico de retirada e expurgo |
| Eventos e repertórios coletivos | Preservação com autoria desvinculada | Examinar IDs persistentes, índices, participantes e nomes em texto livre, além de verificar remoção do espaço pessoal |
| Demais registros | Sem prazo único demonstrado | Aprovar matriz para logs de aplicação, suporte, sessões expiradas, denúncias, exportações sob controle do serviço e push. Definir gatilho, prazo, exceção e responsável. |

## Atendimento a titulares e incidentes

1. Registrar protocolo, tipo de pedido e data em canal restrito. Confirmar identidade de forma proporcional por sessão ou canal previamente associado. Não solicitar senha ou token. Prever atendimento independente para quem perdeu acesso ou enfrenta a restrição de último administrador.
2. Mapear sistemas pelo [inventário](DATA_INVENTORY.md). Para confirmação e acesso, a regra geral do art. 19 prevê resposta simplificada imediata ou declaração completa em até 15 dias do pedido. Verificar regimes específicos. Esses prazos não são a janela de reversão da conta e não se aplicam automaticamente a todo direito.
3. Conferir dados de terceiros e segredos protegidos. Responder por canal seguro, explicar limites e fundamentos de conservação, acionar destinatários quando exigido e arquivar a prova mínima do atendimento. Registrar falhas de entrega.
4. Em incidente, registrar quando o controlador soube que dados pessoais foram afetados, conter, preservar evidências restritas e avaliar relevância do risco. Se cabível, comunicar à ANPD e às pessoas afetadas no prazo aplicável. A regra geral é de três dias úteis, sujeita a normas específicas e diferenciações. Documentar a decisão mesmo se a comunicação for dispensada. Não aguardar o diagnóstico completo para escalar.

## Fontes oficiais consultadas

- [LGPD, especialmente arts. 5º, 6º, 7º, 9º, 11, 14–19, 33, 37–41 e 46–49](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm). Rever cada finalidade separadamente. Se a hipótese for consentimento para dado sensível, a manifestação deve ser específica e destacada. A permissão técnica do sistema não resolve essa análise.
- [Marco Civil da Internet, arts. 5º, 10 e 15](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/lei/l12965.htm). A hipótese do caput do art. 15 exige verificar a forma jurídica e a atividade organizada, profissional e com finalidade econômica. A ausência de cobrança neste momento não decide, isoladamente, o enquadramento.
- [ANPD — incidentes de segurança](https://www.gov.br/anpd/pt-br/anpd/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis) e [transferências internacionais](https://www.gov.br/anpd/pt-br/assuntos/assuntos-internacionais/transferencia-internacional-de-dados). Validar as regras e os contratos vigentes na data da publicação.

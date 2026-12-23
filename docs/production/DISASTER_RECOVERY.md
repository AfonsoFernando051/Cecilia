# Recuperação de desastre

[Frente 9 · monitoramento, recuperação e carga em 22/12/2026](MONITORING_RECOVERY_2026-12-22.md)

[Frente 3 · recuperação, monitoramento, carga e reversão em 22/12/2026](OPERATIONS_2026-12-22.md)

Objetivo de ensaio para o Cecília. A equipe deve medir desde a interrupção até a jornada musical funcionar de novo. O [teste local de cópia](BACKUP_RECOVERY.md) cobre apenas uma parte dessa jornada.

## Escolher a ação de menor impacto

| Evidência | Primeira decisão | Critério para avançar |
|---|---|---|
| Falha após release, dados íntegros | Suspender a promoção e verificar reversão da imagem | A versão anterior lê o esquema atual e atende clientes instalados |
| Falha na API com PostgreSQL disponível | Recuperar processo, configuração ou acesso à rede interna | Sondas, transação sintética e agendadores saudáveis |
| Perda de dados ou migração destrutiva | Isolar gravações e comparar pontos de recuperação | Responsável por dados aprovou perdas previstas e destino isolado |
| Indisponibilidade de região ou provedor | Confirmar alcance, dependências e alternativas autorizadas | Capacidade, localização de dados, custo e credenciais de destino aprovados |
| Restauração sem origem confiável | Preservar evidências e escalar para segurança | Integridade da fonte e privilégios de restauração verificados |

Não existe failover regional comprovado nesta entrega. Em falha restrita à interface, seguir o [rollback da aplicação](RELEASE_PROCESS.md) e preservar a base.

## Linha do tempo proposta para o exercício

1. **0–30 min.** Nomear responsável pelo incidente e pelo banco. Registrar início UTC, versão, alcance e estado das três sondas. Suspender lançamentos. Se houver corrupção, impedir novas gravações e pausar processos que possam enviar lembretes ou apagar registros.
2. **30–90 min.** Preservar a origem, localizar a última referência íntegra anterior ao erro e estimar a perda. Se a janela segura ultrapassar 24 horas, escalar a decisão imediatamente. Registrar alternativas de recuperação e a autorização antes de criar qualquer recurso pago.
3. **90 min–5 h.** Restaurar em destino separado seguindo o [procedimento de backup](BACKUP_RECOVERY.md). Validar extensões, esquema, papéis, dados e compatibilidade com os binários previstos. Manter consumidores e serviços externos isolados até concluir a reconciliação.
4. **5–7 h.** Reconciliar alterações posteriores à cópia e validar a jornada de duas contas independentes. Preparar nova conexão direta e, se houver, a do pooler. Garantir que só uma origem aceitará escritas.
5. **7–8 h.** Mediante aceite, redirecionar a API, verificar prontidão, reabrir tráfego gradualmente e retomar agendadores sob supervisão. Se não houver segurança para reabrir, declarar desvio de meta e manter contenção.

## Reconciliação obrigatória antes da reabertura

- **Identidade e privacidade.** Uma restauração antiga pode reativar sessões, convites revogados ou contas eliminadas. Conferir as decisões posteriores com fonte independente autorizada. Invalidar acessos incertos e bloquear a reabertura se não for possível reconstruir exclusões e revogações com segurança. Não inventar histórico perdido.
- **Ministérios e catálogo.** Conferir separação entre duas contas, papéis, remoções de membros, links interrompidos e músicas retiradas. Verificar que a busca e os downloads respeitam o estado reconciliado.
- **Repertórios offline.** Comparar revisões do servidor com uma cópia local anterior. A [ADR-019](../architecture/ARCHITECTURE.md) descreve o caso em que o cliente está à frente. Não apagar a única cópia válida como tentativa de corrigir a divergência. Verificar a reconexão, a revisão correta e as revogações.
- **Tarefas.** Reconciliar os envios de lembretes, as datas geradas e os pedidos de exclusão. Antes de ligar uma API restaurada, lembrar que rotinas podem executar no início. Evitar reenviar push, materializar datas em duplicidade e eliminar contas indevidamente.
- **Retorno.** Abrir, publicar e baixar um repertório sintético com autorização. Repetir a leitura com cliente anterior à release. Depois de retomar gravações no destino, voltar diretamente à origem pode perder alterações. Qualquer nova troca exige conciliação.

## Medição e encerramento

Calcular o RPO observado como a distância entre a falha e o último estado recuperado com integridade. Calcular o RTO observado desde a interrupção até o serviço validado. Exemplo fictício em UTC, falha às 18h, estado recuperado das 12h e retorno às 22h. A perda potencial é de 6 h e a recuperação levou 4 h.

As [metas do produto](../product/REQUIREMENTS.md) são independentes. Uma recuperação de 4 h atende o RTO de 8 h e ainda excede os 216 minutos de interrupção compatíveis com 99,5% de disponibilidade em um mês de 30 dias. Registrar os dois resultados, comunicar o impacto e abrir ações de prevenção no [registro de incidentes](INCIDENT_RESPONSE.md).

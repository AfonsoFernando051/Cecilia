# Como medir o uso do Cecília na campanha da 1.1.0

MKT-04 · DEM-127 · 27/12/2026. Plano de medição para a versão prevista. A data de publicação deve vir do deploy confirmado. Registrar a semana de lançamento como parcial se a versão entrar no ar depois de segunda às 00h.

## Leitura semanal

Na segunda-feira, conferir a última semana completa na área Uso com acesso de administrador. Usar segunda às 00h até a segunda seguinte às 00h, sem incluir o instante final, em America/Sao_Paulo. Comparar as quatro semanas completas mais recentes às quatro anteriores. Para taxas, somar numeradores e denominadores antes de dividir. Exibir “Sem registro” quando faltar histórico ou o denominador for zero. Reservar zero para ausência observada.

| Pergunta | Como calcular | Disponibilidade |
|---|---|---|
| De onde veio o interesse? | Contar cliques no link da apresentação por canal e semana, conforme os relatórios agregados de cada canal. No Search Console, filtrar a página exata /about e usar cliques da pesquisa. | Fora de Uso. Registrar o período e o fuso da fonte. Não somar cliques como pessoas únicas nem atribuir cadastros. WhatsApp e QR sem relatório ficam sem registro. |
| Quantas contas foram criadas? | Contas distintas com cadastro na semana. | Uso, contas novas. Para contas antigas, a data pode vir da primeira sessão. Não há taxa por origem. |
| Quem publicou em sete dias? | Entre as contas criadas na semana, percentual com primeira publicação de repertório, pessoal ou de grupo, desde o cadastro até antes de completar 168 horas. Contar cada autor uma vez. Esperar sete dias após o encerramento da semana. | Proposta para DEM-137. O primeiro evento não comprova publicação. Validar se o histórico preserva a primeira publicação e seu autor. |
| Quantos convites foram aceitos? | Contar pares distintos de conta e ministério com ingresso confirmado por convite na semana. | Uso mostra entradas de não criadores e convites gerados separadamente. Falta comprovar o vínculo. Um link pode admitir várias pessoas. Dividir entradas por links daria uma taxa enganosa. |
| Os ministérios voltaram? | Dos ministérios de grupo que publicaram na semana anterior, percentual que também publicou na semana analisada. Excluir espaços pessoais e contar cada grupo uma vez por semana. | Proposta para DEM-137. Uso já mostra regularidade em três de quatro semanas. Os totais semanais isolados não identificam a interseção. |

Exemplo fictício para conferir os cálculos. Em dez cadastros com janela completa, três autores que publicaram antes de 168 horas representam 30%, mesmo com várias publicações. Uma primeira publicação exatamente na hora 168 fica fora. Se quatro de oito grupos voltaram e dois grupos novos começaram, o retorno é 50%.

## Privacidade e registro

Seguir [BR57](../product/BUSINESS_RULES.md) e [ADR-050](../architecture/ARCHITECTURE.md). Antes de usar os números, confirmar a exclusão da equipe e das contas de teste na DEM-121. Conferir apenas totais no ambiente administrativo. Manter os resultados fora do repositório público. Não registrar nomes, conteúdo, códigos, links de convite, identificadores nem recortes por paróquia. Não cruzar relatórios dos canais com contas. Este plano não adiciona cookies, rastreamento de cliques ou integrações externas.

Para cada fechamento, anotar internamente o período, versão em produção, fonte, indicador, total ou fração e lacunas. Se faltarem dados, registrar o motivo. Na DEM-137, validar as fontes e a privacidade antes de alterar o relatório. Qualquer nova coleta exige decisão prévia.

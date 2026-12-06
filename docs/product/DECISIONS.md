# Decisões de produto

Registro das definições dadas pelo usuário em 05/12/2026. Os textos citam a lei como referência; a leitura jurídica não foi validada aqui. O estado de cada demanda está no [backlog](../BACKLOG.md).

## DEM-011 — Identidade
Autenticação própria no backend NestJS, com sessões no PostgreSQL. Ver [ADR-009](../architecture/ARCHITECTURE.md).

## DEM-031 — Unidade de organização
O ministério é a única unidade de organização do produto. O campo "Comunidade" foi retirado; o "Local" continua sendo uma informação do evento. Ver [ADR-010](../architecture/ARCHITECTURE.md).

## DEM-006 — Offline, revogação e exclusão de conta
Decidido:
- A cópia offline vale por até 7 dias desde a última autorização online, limitada pelo menor prazo das licenças das músicas baixadas. O app mostra o vencimento e permite renovar antes da missa.
- A revogação é imediata na API: remover um membro ou retirar uma música bloqueia novos acessos e downloads. Cada aparelho invalida a cópia afetada na próxima conexão. Sem rede, vale o prazo já concedido. Vencido o prazo, o app bloqueia a abertura até revalidar (BR12).
- O logout limpa os dados privados locais da conta.
- A exclusão confirmada revoga todas as sessões e dispara a limpeza nos aparelhos quando voltarem a se conectar. O servidor elimina os dados pessoais sem motivo válido para retenção. Repertórios e eventos do ministério podem ser preservados com a autoria desvinculada, quando couber.

A definir:
- Tratamento próprio para a atribuição de obras licenciadas e para as evidências de autorização.
- Finalidade e prazo de cada dado retido, incluindo auditoria e backups (LGPD, arts. 15, 16 e 18).

Esclarecido em 06/12/2026, ao implementar a conferência da DEM-021 ([ADR-019](../architecture/ARCHITECTURE.md)):
- Ao abrir o app e ao reconectar, o app confere as cópias com o servidor. Uma revisão nova é baixada sozinha, e a conferência bem-sucedida renova a validade de 7 dias.
- Se o servidor deixar de entregar uma música da cópia (retirada ou sem autorização offline), a cópia inteira é apagada do aparelho, a pessoa é avisada e pode baixar de novo.

Teste de aceite (DEM-021): fechar e reabrir o app em modo avião, abrir um repertório válido, bloquear um vencido e confirmar que a reconexão remove o acesso revogado.

## DEM-005 — Fonte litúrgica
Decidido: o Diretório da Liturgia da Igreja no Brasil, da CNBB, é a referência editorial. Começa pelo rito romano no Brasil e por uma diocese piloto, de preferência a do primeiro ministério que testar o app.

Proposta para o piloto: importar data, celebração, tempo e cor litúrgica, registrando edição da fonte, região e revisão editorial. Leituras integrais e textos litúrgicos ficam fora do escopo inicial.

Pendente de terceiros: confirmar com a CNBB ou a Edições CNBB quais dados podem ser reutilizados no app; confirmar com a diocese a fonte das festas, solenidades e transferências locais; escolher a diocese.

Enquanto a reutilização estiver pendente, o calendário fictício continua identificado como tal e as sugestões reais são só por momento litúrgico.

## DEM-004 — Licenças do catálogo
Decidido:
- Começar com obras originais de autores parceiros que autorizem por escrito.
- Para cada obra e versão, registrar quem autorizou, a evidência, a atribuição exigida, o território, o prazo e os usos concedidos.
- Tratar separadamente publicação de letra e cifra, transposição, cópia offline e exportação em PDF, liberando cada recurso conforme a autorização registrada (Lei 9.610/1998, arts. 29 e 31).
- O envio pelo usuário inicia a revisão; a moderação só publica depois de conferir a autorização.
- Em obra em domínio público, conferir também a versão usada, porque tradução ou arranjo podem ter proteção própria (arts. 14 e 45).

Registrado no sistema em 06/12/2026 ([ADR-014](../architecture/ARCHITECTURE.md)): a moderação preenche os campos ao aprovar, o servidor libera a cópia offline e a transposição só se concedidas e dentro do prazo, e a atribuição aparece na tela da música. Território e exportação em PDF ficam só registrados, porque o servidor não sabe o país da pessoa e o PDF ainda não existe.

Pendente: obter as primeiras autorizações; tratar a obra em domínio público (versão usada); decidir o que acontece com a cifra cujo prazo vence, além da cópia offline.

## Ordem combinada
Login próprio primeiro. Depois, aprovar a política offline e validar a mecânica com conteúdo fictício. Em paralelo, escolher a diocese piloto e obter as autorizações da fonte litúrgica e das primeiras obras, antes de publicar conteúdo real.

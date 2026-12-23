# Homologação do Cecília · roteiro da versão candidata

[Frente 10 · reavaliação do piloto web e Android em 23/12/2026](PILOT_2026-12-23.md)

[Frente 6 · aceite de web e Android em 22/12/2026](WEB_ANDROID_ACCEPTANCE_2026-12-22.md)

[Frente 3 · validação Android de 20/12/2026](ANDROID_ACCEPTANCE_2026-12-20.md)

Referência em 16/12/2026 · `257bc42` · [requisitos](../product/REQUIREMENTS.md), [regras](../product/BUSINESS_RULES.md) e [critério de lançamento](../product/PRD.md#critério-de-lançamento). **Todos os casos desta matriz começam como não executados.** A existência de código, teste unitário, captura da demonstração ou export de bundle não substitui a evidência deste ensaio. Não integrar aqui alterações em andamento em outras branches. Repetir a homologação na versão candidata após a integração.

## Ambiente e dados

Usar ambiente isolado autorizado, API real com HTTPS, conta de e-mail de teste e cópias locais habilitadas. Para web, usar build de produção em perfil limpo. Para Android e iOS, instalar release com o código embarcado, sem servidor de desenvolvimento. Expo Go não valida reinício offline. Nunca interromper um servidor compartilhado para produzir uma falha. Simular perda de rede no próprio dispositivo ou em ambiente local descartável.

| Identificação fictícia | Preparação |
|---|---|
| C e D | Coordenação do ministério A e coordenação do B, sem vínculos cruzados inicialmente. |
| M e E | Músico leitor e editor de repertórios sem permissão de publicação em A. Definir papéis com essas capacidades e registrar a configuração. |
| S e X | Conta individual sem ministério e conta descartável para exclusão. |
| R e G | Moderador e administrador da plataforma sem associação a A ou B. Para mudanças globais usar instalação de teste com administrador de reserva. |
| Material | Duas músicas sintéticas próprias, versões distintas, uma contribuição pendente, um ensaio futuro, uma playlist pessoal e um evento em outro ministério. Usar títulos claramente fictícios e nenhuma letra protegida. |

Executar primeiro os casos de leitura e publicação. Preparar cópias e links novos antes de casos de cancelamento, retirada ou revogação. Isolar cada caso destrutivo com sua própria massa. Para simular a passagem de dias, usar relógio controlado de teste ou aparelho dedicado. Restaurar data, hora e rede antes de outra sessão.

## Matriz por papel

Cada caso supõe os dados acima. Registrar separadamente em web, Android e iOS. Quando faltar um canal, registrar bloqueado e o motivo. P0 e P1 são prioridades propostas para esta rodada, não mudanças no backlog.

| ID | Papel e passos | Resultado verificável |
|---|---|---|
| P0-01 | S cadastra, sai, entra, cria ensaio em Meu espaço, adiciona duas músicas e publica. | Espaço pessoal disponível sem convite ou seleção obrigatória de grupo. Não aceita membros. A revisão volta após novo login. |
| P0-02 | C gera convite, M abre, escolhe "Agora não", abre de novo e confirma. S entra com o mesmo link. C remove S, que tenta voltar com ele. Repetir com o convite revogado. | Só a aceitação válida cria associação. O convite não concede privilégios além do papel atribuído. |
| P0-03 | C inclui duas músicas, repete uma em outro tom, reordena e publica. E altera o rascunho. M recarrega e depois C republica. | M vê primeiro a revisão 1, depois a 2. Posições, repetições e tons se mantêm. O rascunho não substitui a publicação. |
| P0-04 | E tenta publicar. C remove a capacidade de edição de E com a tela aberta. E tenta salvar novamente. | Publicação recusada para E. A nova tentativa de edição também é recusada pelo servidor. Nenhuma alteração persistida indevidamente. |
| P0-05 | D alterna entre as opções disponíveis e abre uma referência de teste de A sem compartilhamento. G e R repetem. | Eventos, locais e repertórios privados de A não são mostrados. Papel global não confere acesso ao ministério. |
| P0-06 | M abre modo músico, aumenta fonte, esconde acordes, muda tom, avança e restaura tom. C consulta em outra sessão. | Letra preservada, transposição aplicada apenas à leitura pessoal. C vê o tom publicado. Rolar exige ação, Pausar interrompe, troca de música interrompe. |
| P0-07 | C compartilha a publicação com D. D abre com sessão, toca, copia para ensaio vazio próprio e guarda em playlist. C republica e revoga os links. | Link acompanha a publicação enquanto ativo. Não mostra local, rascunho nem membros. Revogação bloqueia o link e preserva a cópia independente. |
| P0-08 | S envia cifra sintética. R confere a fila, aprova uma e recusa outra. M denuncia o item publicado. R retira a publicação. | Pendente e recusada permanecem fora da busca pública. A retirada bloqueia novas leituras e a sincronização trata a cópia afetada. Guardar evidência do fluxo de denúncia sem conteúdo musical. |
| P0-09 | G concede e retira moderação de uma conta descartável. Verificar separação entre administração e moderação. No cenário de administrador único isolado, tentar remover a última administração e excluir a conta. | Novas permissões se aplicam no servidor. Último administrador protegido. Mudanças de papel possuem auditoria. Não testar com o responsável de um ambiente real. |
| P0-10 | X solicita recuperação de senha pelo app, abre na web, redefine e tenta reutilizar o link. Em outra conta de teste, solicita exclusão pelo Perfil e acompanha e-mail e sessões. | Recuperação de uso único. Exclusão encerra sessões. Nova entrada antes do prazo desfaz o pedido. Testar eliminação após prazo com outra conta e tempo controlado, sem apagar dados reais. |
| P1-11 | S entra com Google. Em outra conta criada por senha, vincular Google pelo Perfil. Recusar permissão ou cancelar e repetir. | Cancelamento não vincula nem duplica conta. Verificar recuperação, primeira senha e vínculo em navegador e aparelho nativo com credenciais autorizadas. |
| P1-12 | S cria playlist, reordena, tenta repetir música, usa em ensaio vazio, modifica a playlist e abre o evento. | Playlist privada, ordenada e sem duplicatas. A cópia do evento mantém a ordem anterior. A lista avulsa de uma música só funciona offline após download. |
| P1-13 | C cria evento com duas datas e publica. M abre ambas. C finaliza uma data iniciada e cancela outra em massa separada. | BR39 compartilha a publicação entre as datas. Estado, horário e local permanecem específicos de cada uma. |
| P1-14 | C cria ensaio semanal e uma regra mensal no dia 31. Consultar mês curto e calendário além de 90 dias. Alterar uma ocorrência e depois alterar as seguintes ou encerrar a série. | BR42–43 dão repertório independente a cada ocorrência. Mês sem dia 31 é pulado. Previsões fora da janela respeitam a exceção da próxima data. Preservar passado e ocorrências iniciadas. Datas removidas com repertório ou link ficam avulsas. Não duplicar. Retiro e novena não oferecem repetição. |
| P1-15 | C e M exportam revisão em PDF e PowerPoint com acordes e somente letra. E exporta rascunho salvo. M tenta obter rascunho. | M não acessa rascunho. Arquivos da revisão correta abrem em leitor local disponível, ordem e conteúdo condizem com a opção. Restringir circulação, pois a capa de apresentação pode incluir o local. |
| P1-16 | C abre missa de teste e consulta sugestões. Troca para ensaio de lista livre. | Calendário calculado identificado como não revisado, sem atribuir fonte oficial inexistente. Ensaio não exibe dia litúrgico. A revisão editorial deve ter evidência independente. |
| P1-18 | M abre uma trilha do Treino vocal, liga o microfone, canta um tom, pausa, desliga e sai. Repetir negando a permissão e com chamada recebida. | O som do app se cala na vez de cantar. O indicador do sistema apaga ao desligar, sair ou ir a segundo plano. Negar não impede o exercício. No iPhone, a opção não aparece no app. |
| P1-17 | M nega microfone, depois autoriza o afinador, toca uma nota e coloca o app em segundo plano. | Negar não impede leitura. Captura somente dentro do afinador, encerrada ao sair ou ir a segundo plano. Conferir indicador do sistema e anúncio acessível. |

## Reinício sem rede

Executar o [roteiro completo de dez passos](../development/OFFLINE_ACCEPTANCE.md) e registrar cada resultado por plataforma. Os casos abaixo complementam o roteiro. Use exclusivamente a alternativa de falha isolada descrita acima, sem parar a Fly compartilhada.

| ID | Procedimento | Aprovação |
|---|---|---|
| P0-O1 | M baixa a revisão 1 e a playlist. Encerra o processo ou navegador inteiro. Ativa modo avião, desliga Wi-Fi e confirma ausência de acesso a uma página não armazenada. Reabre pelo ícone. | Cópias vigentes disponíveis sem autenticação de rede. Abrir cada uma, navegar e transpor. Sem cifra avulsa ou link externo prometido offline. Medir tempo até leitura útil separadamente. |
| P0-O2 | Com M fora da rede, C publica a revisão 2. M reconecta com a API local temporariamente indisponível para esse aparelho. Restabelecer a conexão e reabrir. | A revisão 1 ainda válida sobrevive à falha. Após sucesso aparece a 2 completa e nenhuma combinação parcial. Confirmar novamente após reinício sem rede. |
| P0-O3 | Em cenário separado, M está offline. C revoga a associação. M reconecta e depois volta a ficar offline. | Não exigir revogação instantânea durante desconexão. Na conferência online a cópia privada é removida e continua indisponível no reinício. |
| P0-O4 | Em dispositivo dedicado, simular oito dias após a última conferência e reabrir sem rede. Restaurar o relógio e reconectar com acesso válido. | Cópia vencida bloqueada. A conferência bem-sucedida renova a validade de sete dias. |
| P0-O5 | S baixa material, sai e X entra no mesmo aparelho. Reabrir Downloads e repetir sem rede. | X não lê dados, identidade ou preferências privadas de S. Conferir também no perfil de navegador reutilizado. |
| P1-O6 | Com cópias válidas, atualizar o aplicativo ou o service worker por mecanismo autorizado. Encerrar, cortar rede e reabrir. Em perfil descartável, testar armazenamento insuficiente. | Sem mistura de versões. Se a instalação da atualização falhar, a cópia anterior válida continua íntegra. Falta de espaço é comunicada sem sucesso falso. |

## Lembretes e plataformas

- **P1-N1** · Em instalação limpa, abrir Perfil sem conceder permissão. Ativar somente por ação do usuário, negar e testar recuperação pelos ajustes. Preferências valem para a conta. Inscrição depende de aparelho e sessão. Repetir em segundo dispositivo.
- **P1-N2** · Criar evento antes da janela escolhida. Em relógio de teste avançar até o lembrete da publicação. Publicar e confirmar que os próximos lembretes de publicação cessam. O aviso de início permanece independente. Repetir com cancelamento, saída da conta e remoção de membro. Nenhum aviso indevido após a reconciliação.
- **P1-N3** · Abrir o aviso com o app ativo, em segundo plano e encerrado. Conferir evento correto e autorização. Medir duplicidade em primeiro plano conforme [limitação do ADR-044](../architecture/ARCHITECTURE.md). O commit auditado tem FCM Android. APNs e Web Push exigem nova verificação após integração.
- **P1-N4** · Abrir convite e repertório compartilhado em aplicativo encerrado, durante outra sessão e após login. Código inválido deve gerar erro claro, sem redirecionamento silencioso para o início. Não anexar URLs completas.

## Evidências e decisão

Executar os P0 aplicáveis em Chrome, Firefox, Edge, Safari, Android e iOS. Acrescentar Chrome Android e Safari iOS ao aceite web e [testes de acessibilidade](ACCESSIBILITY.md). Registrar separadamente instalação limpa e atualização. Para medir o piloto, anotar tempo até a primeira publicação e aberturas de cópias vigentes bem-sucedidas sobre tentativas válidas, sempre com numerador e denominador. Comparar com o processo manual equivalente antes de atribuir ganho.

| Caso | SHA/build | Plataforma, aparelho, SO e navegador | Data/fuso | Resultado observado | Estado | Evidência sanitizada e responsável |
|---|---|---|---|---|---|---|
| — | — | — | — | — | Não executado | — |

Usar uma linha por tentativa. Estados sugeridos — não executado, aprovado, reprovado, bloqueado ou não aplicável com justificativa. Anexar apenas dados sintéticos e código de suporte quando houver. Remover tokens, links, e-mails, fotos e conteúdo musical. Nenhuma conta de teste permanece com papel global depois do ensaio.

**Decisão proposta** · Impedir promoção com isolamento violado, perda de dados, sessão cruzada, falha na jornada offline obrigatória ou P0 sem comprovação. Para outras pendências registrar impacto, alternativa, responsável, decisão do produto e data do reteste. A homologação do cliente não supre aprovações de conteúdo, privacidade, recuperação e operação.

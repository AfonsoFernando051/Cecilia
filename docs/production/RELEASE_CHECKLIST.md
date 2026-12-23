# Checklist de liberação do Cecília

[Frente 10 · reavaliação do piloto web e Android em 23/12/2026](PILOT_2026-12-23.md)

[Frente 9 · monitoramento, recuperação e carga em 22/12/2026](MONITORING_RECOVERY_2026-12-22.md)

[Frente 8 · infraestrutura e preparação de publicação em 22/12/2026](INFRA_RELEASE_2026-12-22.md)

[Frente 7 · auditoria de catálogo e privacidade em 22/12/2026](CATALOG_PRIVACY_2026-12-22.md)

[Frente 6 · aceite de web e Android em 22/12/2026](WEB_ANDROID_ACCEPTANCE_2026-12-22.md)

[Frente 5 · avaliação para piloto em 22/12/2026](PILOT_2026-12-22.md)

[Frente 4 · distribuição e ensaio do build 2 em 22/12/2026](DISTRIBUTION_2026-12-22.md)

[Frente 3 · recuperação, monitoramento, carga e reversão em 22/12/2026](OPERATIONS_2026-12-22.md)

[Frente 2 · segurança, retenção e orientações de privacidade em 21/12/2026](SECURITY_PRIVACY_2026-12-21.md)

[Atualização de 20/12/2026 · iOS, operação, privacidade e decisão de lançamento](IOS_OPERATIONS_2026-12-20.md)

**Atualização sobre `a22ae46`** — [Frente 1 e verificações de publicação](RELEASE_READINESS.md). A limpeza transacional de notificações foi corrigida e testada localmente. Conferir dados residuais históricos e o prazo antes do aceite. Os resultados abaixo mantêm a referência à revisão originalmente auditada.

**Situação da base 257bc42 em 16/12/2026 — publicação pública pendente.** A marcação indica apenas evidência já coletada nesta revisão. Não transferir a aprovação para outro binário. A classificação abaixo organiza o trabalho e não altera o escopo aprovado.

## 1. Antes de usar dados ou repertórios reais

- [ ] Produto e jurídico confirmaram titular, canais de contato, público, dados sensíveis, fornecedores, retenção e tratamento de menores. As três minutas estão revisadas, versionadas e acessíveis. [Pendências](PRIVACY_AUDIT.md)
- [ ] Engenharia demonstrou a exclusão e o tratamento das preferências, entregas de notificações e cópias remanescentes. O prazo informado coincide com a rotina e a tolerância a falhas.
- [ ] A equipe confirmou o uso autorizado das versões do piloto para exibição, cópia offline, transposição, PDF e slides. O processo de denúncia e retirada foi ensaiado. [Direitos](COPYRIGHT_POLICY.md)
- [ ] Responsável litúrgico confirmou fonte, região, revisão de calendário e sugestões. Não substituir dados reais por exemplos ou remover avisos de conteúdo calculado sem validação.

## 2. Antes de congelar o candidato

- [ ] Registrar a saída de [verificação de configuração](RELEASE_READINESS.md) de cada componente no ambiente de distribuição e conferir as contagens de retenção e catálogo.

- [x] Inspeção dos controles de sessão, autorização, logs, revogação e auditoria de dependências na base. [Evidências](SECURITY_AUDIT.md)
- [x] Ensaio de pressão local em cinco níveis de concorrência e três cenários. [Resultados](PERFORMANCE.md)
- [ ] Engenharia investigou a variação do p95 do repertório e comprovou o RNF03 com 100 usuários, além da abertura local em até dois segundos no dispositivo de referência.
- [ ] Após o trabalho paralelo, revalidar as quatro áreas abaixo e anexar evidência do SHA integrado.

| Alteração paralela | Regressão a conferir |
|---|---|
| Web Push | Um único worker compatível com atualização, reinício sem rede, logout, inscrição e abertura de link. Sem notificações de outra conta. |
| Preferências | A conta compartilha as escolhas previstas, cada aparelho conserva a ativação local e revogar a permissão não bloqueia o uso. |
| Eventos recorrentes | Ocorrências independentes preservam repertório e término. Conferir também as séries que compartilham o mesmo repertório e a ausência de avisos duplicados. |
| Planos e direitos | O servidor decide os direitos, o modo real não exibe mocks, nenhum pagamento ou bloqueio novo foi introduzido sem decisão e a leitura offline essencial permanece disponível. |

## 3. Antes do piloto externo e da submissão

- [ ] QA concluiu os [28 cenários](ACCEPTANCE_TESTS.md) e o [roteiro offline](../development/OFFLINE_ACCEPTANCE.md) com evidências por plataforma. Incluir reinício completo em modo avião, perda e retomada da rede, expiração e remoção de acesso.
- [x] Contraste dos pares de tokens verificado na base.
- [ ] Validar teclado, foco, zoom, TalkBack e VoiceOver, inclusive após receber um link e abrir o modo músico. [Roteiro](ACCESSIBILITY.md)
- [ ] Validar Chrome, Firefox, Edge e Safari reais, Android e iOS físicos. Verificar login Google, recuperação e exclusão com e-mail de teste autorizado, links e atualização da versão anterior.
- [ ] Validar build real assinado de cada plataforma. Confirmar conta de distribuição, versões, AAB, TestFlight, APNs, requisitos de login e moderação, formulários de dados e capturas sem informações pessoais. [Android](GOOGLE_PLAY.md) · [iOS](APP_STORE.md)

## 4. Antes de promover

- [x] Ensaio local de restauração com origem sintética e recusa de destinos inválidos.
- [x] Sondas e consultas de métricas verificadas em homologação.
- [ ] Operação confirmou estabilidade, custo aprovado, segregação de ambientes, proxy, DNS, TLS, segredos, armazenamento e SMTP. [Configuração](INFRASTRUCTURE.md)
- [ ] Responsável por dados demonstrou restauração compatível com a versão gerenciada dentro das metas de perda de até 24 h e recuperação em até 8 h. [Plano](DISASTER_RECOVERY.md)
- [ ] Confirmar painel salvo, contato autorizado, recebimento dos dois e-mails e atendimento com código de suporte. [Observabilidade](OBSERVABILITY_CHECK.md)
- [ ] Registrar SHA, builds, contratos, migrações, CI da revisão exata, responsáveis, defeitos e decisão. Nenhuma falha crítica aberta. Testar o [plano de reversão](RELEASE_PROCESS.md) e seguir o fluxo de autorização da release.

## Ficha por candidato

| Campo | Preenchimento obrigatório |
|---|---|
| Identidade | SHA, tag proposta, versão do contrato, migração, digests, números dos builds |
| Evidência | Link restrito de testes, plataformas, data e responsável |
| Risco | Pendências, impacto, mitigação, responsável e prazo |
| Decisão | Aguardar, piloto restrito ou liberar, com justificativa e aprovação identificada |
| Pós-publicação | Janela de acompanhamento, alarmes, quem pode interromper e dupla de imagens anterior |

Sem evidência aplicável, manter o item aberto. Uma decisão de piloto restrito não constitui liberação das lojas.

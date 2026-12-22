# Frente 7 · catálogo, privacidade e conteúdo público

**22/12/2026 · web e Android · manter homologação interna.** Base inicial `5e4cf7c`, atualizada para `e393b45` após o PR #135, mais as mudanças locais desta frente. O diagnóstico é técnico. Nenhuma aprovação de conteúdo, alteração de dados compartilhados, publicação ou contratação foi realizada.

## Catálogo da homologação

Consulta em transação somente leitura e isolamento repetível na API de homologação. Os resultados são agregados. Não foram exportados títulos, nomes, cifras, IDs, credenciais ou relatos.

| Indicador | Resultado |
| --- | ---: |
| Músicas publicadas | 8.869 |
| Sem versão publicada ou sem vínculo de artista | 0 |
| Grupos com título e crédito normalizados iguais | 207 |
| Músicas nesses grupos | 439 |
| Maior grupo | 5 |
| Grupos com ChordPro e tom original iguais | 1 |
| Grupos com alguma diferença de ChordPro ou tom | 206 |
| Grupos sem versão para comparação | 0 |
| Sem URL de YouTube | 2.628 |
| Sem URL de Spotify | 3.607 |
| Denúncias abertas e versões pendentes | 0 em cada fila |
| Pedidos vencidos e contas purgadas com resíduos detectados | 0 em cada indicador |

Os totais de links podem se sobrepor. URL nula indica lacuna de metadados. Nenhum link externo foi validado ou preenchido. A fila vazia não demonstra que o catálogo está autorizado.

O [diagnóstico DEM-057](../../backend/scripts/catalog-duplicates.sql) normaliza título e crédito separadamente. Para cada música repetida, considera a maior revisão publicada, sem usar proposta pendente. Compara o ChordPro armazenado e o tom original sem transpor ou reformatar. Em grupo misto, basta uma diferença para classificar o grupo como diferente. A ausência de versão prevalece sobre as outras classes. A soma das três classes deve coincidir com o total de grupos repetidos.

**Decisão editorial pendente.** Revisar primeiro o grupo de conteúdo coincidente em ambiente restrito. Conferir autoria, créditos, histórico, metadados, repertórios, playlists e downloads antes de decidir. Diferenças podem ser de formatação, tom ou arranjo. Não fundir automaticamente. A [BR05](../product/BUSINESS_RULES.md) mantém a moderação sem cadastro individual de licenças. Nenhuma alteração dessa regra foi feita.

### Como repetir

Na raiz, com conexão autorizada e autenticada por meio seguro, executar em psql na mesma sessão. O ensaio usou o cliente PostgreSQL do servidor de homologação com consultas equivalentes, tempo limite de oito segundos e rollback.

```sql
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '8s';
\i backend/scripts/catalog-duplicates.sql
\i backend/scripts/retention-audit.sql
SELECT count(*) FILTER (WHERE youtube_url IS NULL) AS missing_youtube,
       count(*) FILTER (WHERE spotify_url IS NULL) AS missing_spotify,
       count(*) FILTER (WHERE NOT EXISTS (
         SELECT FROM song_versions v WHERE v.song_id = s.id AND v.status = 'published'
       )) AS no_version,
       count(*) FILTER (WHERE NOT EXISTS (
         SELECT FROM song_artists a WHERE a.song_id = s.id
       )) AS no_artist,
       (SELECT count(*) FROM song_reports WHERE status = 'open') AS open_reports,
       (SELECT count(*) FROM song_versions WHERE status = 'pending') AS pending_versions
FROM songs s WHERE status = 'published';
ROLLBACK;
```

## Privacidade e atendimento

- A homologação apresentou os avisos de revisão em `/privacy`, `/terms` e `/copyright`. As três páginas apontaram para `/delete-account` e a página de exclusão ofereceu o caminho de volta. As orientações continuam com indexação desabilitada no código.
- O aviso anterior mencionava somente o afinador. O [texto compartilhado](../../packages/i18n/src/locales/pt-BR.ts) e a [minuta de privacidade](PRIVACY_POLICY.md) agora distinguem áudio transitório e extensão vocal salva. A extensão pode permanecer após troca de conta. Em Treino vocal, abrir Minha extensão e escolher “Voltar para grave, média ou aguda”. O aviso novo ainda depende de deploy web e nova compilação Android.
- Os testes verificam a informação antes do cadastro no mobile e o acesso sem sessão na web. A [persistência web](../../apps/web/src/providers/warmup-storage.ts) e o [SecureStore mobile](../../apps/mobile/src/providers/secure-vocal-settings-store.ts) são locais. Não foram modificados.
- [DEM-006](SECURITY_PRIVACY_2026-12-21.md) permanece aberta. A janela de 15 dias para desistir antecede o processamento automático. A amostra sem pendências não mede o prazo de eliminação completa, a expiração de backups ou a remoção em outro aparelho desconectado.

## Decisões para liberar

| Responsável proposto | Evidência ainda necessária |
| --- | --- |
| Produto e privacidade | Identificar titular e contato sem login, público e tratamento de menores, participação religiosa, fornecedores, retenção, prazo operacional e falhas de purga. Aprovar e versionar [privacidade](PRIVACY_POLICY.md) e [termos](TERMS_OF_USE.md). |
| Curadoria e responsável pelos direitos | Confirmar conteúdo autorizado para exibição, transposição, cópia offline, PDF e slides. Registrar escopo, responsável, data e referência restrita da evidência. Aprovar o [canal de retirada](COPYRIGHT_POLICY.md) e ensaiar resposta externa. |
| Responsável litúrgico | Confirmar fonte, região, datas, revisão do calendário e sugestões antes de divulgar conteúdo como validado. |
| Engenharia e QA | Repetir a consulta após o ciclo de purga, verificar aparelho compartilhado e aceite físico do Android. Conferir os textos na revisão distribuída e os caminhos sem login. |

A moderação local com dados sintéticos exercitou denúncia e arquivamento no navegador. A integração do backend verificou retirada, ocultação, encerramento de denúncias e bloqueio de novas cópias. Não houve envio a pessoas externas nem retirada do catálogo compartilhado.

## Testes da frente 7

A [CI inicial](https://github.com/AfonsoFernando051/Cecilia/actions/runs/51139275742) passou. O PR #135 modificou a apresentação, inclusive o arquivo de textos comum aos clientes. A revisão integrada preserva os nove passos. As alterações locais desta frente ainda dependem da própria CI.

| Escopo | Resultado local |
| --- | --- |
| Backend com PostgreSQL 17 descartável | 320 testes de catálogo, moderação, exclusão e notificações em 25 arquivos. Mais oito de acesso offline. O backend não mudou entre as duas bases. |
| Web com API local e PostgreSQL descartável | 12 jornadas Playwright em Chromium. Páginas sem sessão a 320 px, exclusão, catálogo, downloads, moderação e reinício offline. Seis testes de apresentação no Vitest. |
| Mobile | 942 testes em 106 suítes. A folha de privacidade é verificada antes do cadastro. O Node avisou que a API SQLite é experimental. |
| Textos | 21 testes do pacote de internacionalização. |
| Qualidade | Lint e tipos nos quatro projetos alterados, verificação de dependências entre 1.879 módulos e auditoria pnpm sem alertas conhecidos. |

As regressões falharam quando faltavam as classes de comparação no SQL, a informação sobre o Treino vocal e a instrução para remover a extensão. A consulta também foi exercitada com duas revisões publicadas, proposta pendente, diferença apenas de tom, diferença apenas de cifra e ausência de versão. Os testes usam dados sintéticos.

Para repetir na raiz, usar a versão de Node do projeto, o lockfile congelado, Chromium do Playwright e `TEST_DATABASE_URL` apontando **exclusivamente para um PostgreSQL descartável em loopback**. Nunca executar as suítes contra a homologação.

```sh
pnpm --filter @missa/backend exec vitest run catalog moderation account-deletion notifications.integration
pnpm --filter @missa/backend exec vitest run offline.integration
pnpm --filter @missa/web test:e2e:real --reporter=list legal account-deletion moderation catalog downloads offline-acceptance
pnpm --filter @missa/web exec vitest run onboarding-screen
pnpm --filter @missa/mobile test --maxWorkers=2 --workerIdleMemoryLimit=650MB
pnpm --filter @missa/i18n test
pnpm deps:check
pnpm audit --audit-level moderate
pnpm format:check
```

## CI e builds

A [CI da develop em e393b45](https://github.com/AfonsoFernando051/Cecilia/actions/runs/51141503881) passou em verify, integração do backend, imagens, Firefox e WebKit. O GitHub avisou sobre a execução forçada de checkout v4 em Node 24. No [workflow local](../../.github/workflows/ci.yml), migramos para [checkout v5](https://github.com/actions/checkout/blob/v5/action.yml), [setup-node v5](https://github.com/actions/setup-node/blob/v5/action.yml) e [upload-artifact v6](https://github.com/actions/upload-artifact/blob/v6/action.yml). O Node do projeto continua em 22 via .nvmrc e o cache automático fica desativado como antes. Nenhum job ou teste foi removido. Validamos a leitura do YAML e os nomes dos parâmetros contra os manifestos oficiais. A verificação de runtime detectou Node 20 antes do ajuste e confirmou Node 24 nas três ações após a mudança. A execução remota do workflow alterado depende do próximo PR.

O build do backend, o Next em modo real local, a verificação mobile e a exportação Expo para Android com URL de homologação passaram. A exportação empacotou 4.266 módulos e mais 179 no leitor de PDF. Nenhum APK foi distribuído.

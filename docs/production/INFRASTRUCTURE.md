# Infraestrutura para o lançamento

[Frente 8 · infraestrutura e preparação de publicação em 22/12/2026](INFRA_RELEASE_2026-12-22.md)

Histórico da base analisada em 16/12/2026, commit `257bc42`. O desenho segue a [ADR-024](../architecture/ARCHITECTURE.md) e as [decisões de produto](../product/DECISIONS.md). Os arquivos existentes configuram **homologação**. Nenhum recurso de produção foi criado. O uso da Fly.io em São Paulo está aprovado no projeto, mas uma nova implantação gera cobrança e exige orçamento próprio.

## Fronteiras e configuração

~~~mermaid
flowchart LR
  C[Web e app] -->|HTTPS| W[Next.js público]
  W -->|Rede interna /api/v1| A[API NestJS 3001]
  A -->|Conexão privada| B[(PostgreSQL 18)]
  M[Coletor privado] -->|9091 /metrics| A
  A --> S[SMTP]
  A --> F[FCM opcional]
~~~

| Peça | Evidência atual | Antes de atender usuários reais |
|---|---|---|
| Web | [Fly web](../../apps/web/fly.toml) força HTTPS na porta pública e mantém uma máquina. [Dockerfile](../../apps/web/Dockerfile) fixa `NEXT_PUBLIC_API_MODE=real` e incorpora o destino do proxy. | Criar configuração independente com nome e domínio aprovados. Definir `API_PROXY_TARGET` para a API interna de produção antes do build. Confirmar DNS, certificado, renovação e redirecionamento HTTP. Não promover a imagem de homologação com o proxy embutido. |
| API | [Fly backend](../../backend/fly.toml) não declara serviço público. A porta 3001 recebe a web. A porta 9091 serve a coleta. | Manter ambas privadas e conferir o inventário de IPs, serviços e rede. Manter o processo ativo para exclusão, recorrências e lembretes. Testar se o proxy preserva o endereço correto a partir de duas redes independentes, sem aceitar tráfego direto de clientes. |
| Dados | [Pool](../../backend/src/database/database.ts) por processo, tempo de conexão de 5 segundos. A [migração](../../backend/scripts/release.sh) prefere conexão direta. | Cluster separado, acesso mínimo, compatibilidade com `pg_trgm`. Somar conexões de réplicas antigas e novas durante deploy, migração e administração. Medir a margem antes de escalar. |
| Mobile | [Configuração](../../apps/mobile/app.config.cjs) deriva os hosts de links do ambiente. | Compilar com `EXPO_PUBLIC_API_MODE=real` e `EXPO_PUBLIC_API_URL=https://<domínio>/api/v1`. Revisar `EXPO_PUBLIC_INVITATION_ORIGIN` e `EXPO_PUBLIC_OFFLINE_DOWNLOADS`. Confirmar o destino do pacote instalado, inclusive ao abrir links com o processo encerrado. |

Separar ambientes por credenciais, cluster, papéis, dados, nomes DNS e fronteira de rede. Nomes diferentes no mesmo domínio interno não comprovam isolamento. Validar que a homologação não alcança o banco de produção. Manter dados sintéticos em homologação e excluir do pacote de build quaisquer arquivos de cliente, cópias de catálogo ou dumps locais. A [lista de exclusão Docker](../../.dockerignore) cobre arquivos de ambiente e Firebase, mas não cobre explicitamente `backend/.catalog-enrichment/`, ignorado pelo [Git](../../.gitignore). Ambos os Dockerfiles copiam o contexto inteiro no estágio de compilação. Usar checkout limpo e efêmero só com arquivos versionados.

## Matriz de ambiente

| Momento | Configuração | Conferência |
|---|---|---|
| Build web | `API_PROXY_TARGET`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID` e `NEXT_PUBLIC_TUNER` | Resolver o destino interno da API correta e revisar o estado do afinador. Alterar uma variável pública exige recompilar. |
| Web em execução | `INVITATION_IOS_TEAM_ID` e `INVITATION_ANDROID_SHA256` | Conferir os dois arquivos em `/.well-known/` via HTTPS sem redirecionamento com a assinatura de distribuição. |
| API em execução | `AUTH_ISSUER`, `AUTH_AUDIENCE`, `WEB_ORIGINS`, `PASSWORD_RESET_URL`, `CLIENT_IP_HEADER`, `METRICS_PORT` | Origens HTTPS exatas, página da recuperação, fronteira de confiança do proxy e coleta interna. |
| Segredos de API | `DATABASE_URL`, `DIRECT_DATABASE_URL` se houver pooler, `AUTH_SIGNING_KEY`, `SMTP_URL` e remetente `MAIL_FROM` | Disponibilizar somente no serviço autorizado. Separar papéis de migração e aplicação quando possível. Testar recebimento real de recuperação e aviso de exclusão em caixa autorizada. |
| Integrações | `GOOGLE_CLIENT_ID`, `FCM_SERVICE_ACCOUNT`, credenciais do catálogo e Loki opcionais | Conferir [Google](../development/GOOGLE_SIGN_IN.md), [push e catálogo](../development/DEPLOY.md) e [telemetria](../development/OBSERVABILIDADE.md). Não carregar integrações em testes de recuperação. |

Manter inventário privado com nome do segredo, finalidade, ambiente, responsável, última rotação e identificador de versão. Nunca registrar valores. Usar o cofre disponível, sem segredos em parâmetros do terminal, artefatos ou transcrições. Para rotação programada, validar a nova credencial em instância isolada, trocar consumidores e revogar a anterior. A troca da chave de sessão pode interromper acessos. Para comprometimento, acionar o [procedimento de incidentes](INCIDENT_RESPONSE.md).

## Aceite de operação

- [ ] A configuração definitiva tem orçamento aprovado, nomes próprios, certificados válidos e nenhuma referência ao host de homologação.
- [ ] Web, API e banco comunicam-se pelos caminhos esperados. As portas internas não têm serviço público. A origem e os cookies funcionam no domínio final.
- [ ] Há evidência de isolamento entre ministérios, retenção de registros de acesso conforme DEM-006, limpeza após saída, e-mail recebido e restauração dentro das metas.
- [ ] Foram verificados inicialização após queda, coleta privada, alerta de falha e recuperação, limites por origem e estratégia IPv6. Ver [pendências do ambiente](../development/DEPLOY.md).
- [ ] O piloto validou a jornada musical, inclusive offline após reinício. Expandir réplicas somente após verificar coordenação dos agendadores, ausência de avisos duplicados e conexões disponíveis.

O [script atual](../../scripts/deploy-homolog.sh) usa `--ha=false`. Uma instância por componente é um ponto de interrupção possível. O [custo](COST_ESTIMATION.md), o [processo de release](RELEASE_PROCESS.md) e a [recuperação](DISASTER_RECOVERY.md) precisam ser avaliados juntos.

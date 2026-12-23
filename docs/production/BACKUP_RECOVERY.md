# Backups e prova de restauração

[Frente 9 · monitoramento, recuperação e carga em 22/12/2026](MONITORING_RECOVERY_2026-12-22.md)

[Frente 3 · recuperação, monitoramento, carga e reversão em 22/12/2026](OPERATIONS_2026-12-22.md)

[Atualização de 20/12/2026 · iOS, operação, privacidade e decisão de lançamento](IOS_OPERATIONS_2026-12-20.md)

O [RNF09](../product/REQUIREMENTS.md) pede cópias diárias, perda máxima pretendida de 24 horas (RPO) e serviço recuperado em até oito horas (RTO). A [DEM-006](../product/DECISIONS.md) determina expiração das cópias em até 30 dias. A equipe precisa comprovar esses prazos no ambiente escolhido antes de lançar.

## Resultado reproduzível em dados sintéticos

Em 16/12/2026, no commit `257bc42`, o [teste do projeto](../../backend/scripts/verify-restore.test.sh) passou com Node 22.23.4, pnpm 12.23.0 e PostgreSQL 17.7 local. A execução levou **4,41 segundos**, incluindo criar e encerrar o cluster, aplicar migrações, comparar e descartar bancos. Esse tempo não mede a recuperação da produção.

~~~sh
RESTORE_TEST_PORT=54867 pnpm --filter @missa/backend test:restore
~~~

Executar a partir da raiz em máquina de teste isolada, sem usuários locais não confiáveis. O script usa autenticação local de confiança em loopback, escolhe o diretório de binários do PostgreSQL disponível e remove o diretório temporário ao terminar. Para selecionar uma versão instalada, informar também `PG_BINDIR`.

| Ensaio | Evidência obtida |
|---|---|
| Origem migrada e dois usuários sintéticos | Restauração em destino vazio e contagem de dois registros confirmadas |
| Destino com tabela preexistente | Verificação recusada. A única tabela existente foi preservada |
| Perda simulada de uma linha após restaurar | Comparação falhou como esperado e identificou a tabela divergente |

**Limite da evidência.** O teste usa um cluster efêmero próprio. Mesmo na [CI](../../.github/workflows/ci.yml), a imagem PostgreSQL 18 das integrações não garante a versão dos binários locais usados pelo teste de restauração. O ensaio não cobre chaves de produção, dados reais, carga concorrente, restauração gerenciada, redundância regional ou o PostgreSQL 18 da hospedagem.

## Conferência de uma cópia lógica

1. Obter autorização específica para dados reais. Usar executor isolado, disco protegido, acesso temporário, origens conhecidas e destino **novo e vazio**. Impedir envio de e-mail, push, integrações e acesso de clientes durante o exercício.
2. Confirmar identidade de origem e destino por inventário e conexão separada. Usar clientes PostgreSQL 18 para uma origem 18. O [pg_dump](https://www.postgresql.org/docs/18/app-pgdump.html) não atende servidores de versão principal mais nova. Tratar dumps de origem não confiável conforme o aviso de [pg_restore](https://www.postgresql.org/docs/18/app-pgrestore.html).
3. Em cópia estável ou janela autorizada sem gravações, injetar `SOURCE_DATABASE_URL` e `RESTORE_DATABASE_URL` apenas no processo protegido. Preferir serviço PostgreSQL e arquivo de senha restrito, sem senha no URI, pois o script passa esses endereços aos processos filhos. Executar `bash backend/scripts/verify-restore.sh`. Não registrar parâmetros ou saída bruta no repositório.
4. O [verificador](../../backend/scripts/verify-restore.sh) gera arquivo temporário, restaura em transação única sem proprietário e privilégios e compara contagens, conteúdo das tabelas e estado das sequências (last_value e is_called). Requer `sha256sum` no computador de teste. Ele **não mantém um backup**. Alterações na origem depois da captura podem causar divergência. Um erro SQL durante o pg_restore desfaz a transação. Uma divergência detectada depois do commit deixa o destino sem aprovação. Isolar esse destino e recomeçar com outro vazio.
5. Comparar também a lista de migrações, extensões, restrições, índices, sequências e permissões com a referência. Validar uma amostra autorizada de relacionamentos e integridade da revisão publicada. A comparação de estado não certifica parâmetros de incremento, permissões ou comportamento da aplicação. Reaplicar controles de acesso antes de conectar qualquer cliente.
6. Seguir a [reconciliação pós-recuperação](DISASTER_RECOVERY.md). Remover o destino de ensaio, cópias transitórias e credenciais provisórias conforme autorização e registrar a evidência de descarte.

## Recuperação gerenciada e rotina

A [Fly.io documenta a restauração de MPG](https://docs.fly.io/flyctl/cmd/fly_mpg_restore). A operação cria **outro cluster cobrado separadamente** e mantém a origem. A documentação anterior de [deploy](../development/DEPLOY.md) ainda descreve essa consulta como pendente. A existência do comando foi conferida no `fly mpg restore --help` local. Nenhum cluster foi criado ou restaurado na Fly.

- Na revisão autorizada, identificar cluster, plano, geração, região, backups disponíveis e janela real. A listagem de cópias antigas requer `fly mpg backup list <ID> --all`. Nunca confiar apenas no estado “configurado”.
- Selecionar uma cópia anterior à falha. Usar recuperação por horário apenas quando plano, geração e janela suportarem. O CLI local exclui o plano Developer e os clusters v1 desse modo. Verificar no ambiente antes da decisão.
- O identificador retornado indica início assíncrono. Aguardar a prontidão do **novo** cluster e validar dados e acesso antes de qualquer troca. Cobrança, localização, descarte do recurso e prazo de retenção devem ter aprovação prévia.
- Na rotina diária, registrar idade e resultado da última cópia recuperável. Como proposta, abrir aviso antes de 20 horas sem cópia confirmada e escalar ao atingir 24 horas. Conferir descarte até 30 dias, inclusive dos ensaios. Repetir o exercício após mudanças relevantes de esquema e periodicamente.

| Evidência sem conteúdo privado | Registro do próximo exercício |
|---|---|
| Data UTC, ambiente, versão de banco, executor e autorizador | Pendente |
| Hora da referência recuperável, início do incidente e perda efetiva | Pendente |
| Início da restauração, fim da validação, retorno do serviço e tempo total | Pendente |
| Contagens, integridade, permissões, revogações e descarte | Pendente |
| Decisão de aceite ou correção com responsável | Pendente |

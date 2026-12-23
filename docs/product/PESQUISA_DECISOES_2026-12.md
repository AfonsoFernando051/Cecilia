# Pesquisa para decisões pendentes (07/12/2026)

Apoio às demandas DEM-005, DEM-006, DEM-012 e correlatas. A parte sobre licenças das músicas saiu em 23/12/2026, quando os direitos autorais deixaram o projeto. **Nada aqui é decisão aprovada nem parecer jurídico.** As decisões vigentes continuam em [DECISIONS.md](DECISIONS.md). As fontes estão no fim; o que não foi verificado está marcado.

## Resumo das recomendações

| Tema | Recomendação | Decisão sua |
|---|---|---|
| Calendário litúrgico (DEM-005) | Calcular o calendário no próprio sistema, com tabela do Brasil conferida contra o Diretório da CNBB | Aceitar usar datas calculadas antes da resposta da CNBB? |
| Exclusão e retenção (DEM-006, DEM-020) | Prazos da tabela da seção 3 | Aprovar ou ajustar |
| Hospedagem (DEM-012) | Fly.io, região `gru` (São Paulo), com Postgres 18 | Aprovar o custo mensal |

## 1. Calendário litúrgico

**O que a lei diz.** A Lei 9.610/1998 exclui da proteção as "informações de uso comum tais como calendários" (art. 8º, V). Numa coletânea ou base de dados, protege a seleção e a organização, não os dados em si (art. 7º, XIII e § 2º). Datas, nomes de celebrações, grau e cor são o tipo de dado que essas regras alcançam. **Isso não libera** o texto do Diretório, os comentários, as leituras nem as orações. A Edições CNBB proíbe a reprodução das suas publicações sem autorização.

| Opção | Avaliação |
|---|---|
| **Cálculo próprio + tabela do Brasil (recomendada)** | Sem dependência externa, funciona offline, cada dado guarda a edição da fonte e quem revisou. Custa digitar e revisar a tabela. |
| `romcal` 1.3.0 (MIT, estável) | Tem arquivo do Brasil com só 11 celebrações, sem português e sem as transferências para domingo. Os dados parecem antigos: trata como beatos André de Soveral e companheiros, canonizados em 2017, e não tem Santa Dulce dos Pobres (observação minha; confirmar no Diretório). |
| `romcal` 3 | Ainda em versão alfa/beta. O pacote do Brasil existe, mas o conteúdo não foi verificado. |
| API LitCal (Apache-2.0) | Não tem calendário nacional do Brasil. |
| Licenciar o Diretório da CNBB | É o caminho para usar textos. Não encontrei política pública de licenciamento para aplicativos. |

**Como fazer, se aprovada.**
1. Regras universais (Páscoa, tempos, precedência) como função pura, testada contra vários anos.
2. Tabela do Brasil digitada a partir do Diretório impresso do ano, sem textos, com edição, página e revisor.
3. Transferências para domingo confirmadas no Diretório. A busca indicou Epifania, São Pedro e São Paulo e Todos os Santos; Ascensão e Assunção aparecem em domingos, mas não achei a norma.
4. Revisão anual e pela diocese piloto (festas e solenidades locais).

Isso muda a regra atual de manter o calendário fictício enquanto a reutilização estiver pendente. Só faça essa troca com a sua aprovação e, de preferência, com a confirmação de um advogado.

## 3. Exclusão de conta e retenção

- A Apple exige que quem cria conta no app possa iniciar a exclusão dentro dele. O Google exige também um endereço na web para o pedido (vi só em fonte de terceiros; conferir no Play Console). Sem isso, o app não passa na loja.
- O Marco Civil (art. 15) manda guardar registros de acesso (data, hora e IP) por 6 meses, para pessoa jurídica que atue profissionalmente e com fins econômicos.

Proposta a aprovar (os prazos que não vêm de lei são sugestão minha):

| Dado | Prazo proposto |
|---|---|
| Sessões | Revogadas na hora do pedido confirmado |
| Nome, e-mail, senha, vínculo Google | Eliminados em até 15 dias, para permitir desfazer um engano |
| Registros de acesso (data, hora, IP) | 6 meses |
| Backups | Expiram em até 30 dias |
| Repertórios e eventos do ministério | Preservados com autoria desvinculada (já decidido) |

## 4. Hospedagem de homologação e produção

Só estes três, entre os pesquisados, listam São Paulo. Render e Railway não têm. AWS e Google Cloud não foram pesquisados.

| | Fly.io | Supabase | Neon |
|---|---|---|---|
| Postgres gerenciado em São Paulo | Sim (`gru`) | Sim (`sa-east-1`) | Sim (`aws-sa-east-1`) |
| Postgres 18 (o da CI) | Sim, em clusters v2 | Não verificado | Não verificado |
| Preço de entrada do banco (US$/mês) | 4 (256 MB, sem suporte); 38 no Basic | a partir de 25 | por uso; exemplo deles, cerca de 15 |
| Backup | Incluído; retenção e restauração a um instante não verificadas | Diário, 7 dias; restauração a um instante é extra de 100 | Histórico de até 7 dias; restauração cobrada à parte |
| API no mesmo provedor e região | Sim | Não | Não |

**Recomendação:** Fly.io, com a API e o banco em `gru`: um só fornecedor, baixa latência e a mesma versão de Postgres da CI. Começar a homologação no plano de US$ 4 e reavaliar para produção. Antes de aprovar, falta verificar o preço das máquinas da API e a retenção dos backups, e a DEM-012 pede um teste de restauração.

## 5. Decisões que não dependem de pesquisa

| Item | Sugestão |
|---|---|
| DEM-007 (piloto) | Um ministério, o mesmo que define a diocese e o repertório inicial |
| DEM-022 (planos) | Lançar sem cobrança, como o PRD permite; adiar preços |
| DEM-032 (coluna `community`) | Exportar os valores uma vez para um arquivo e depois remover |
| ADR-008 (PDF no mobile) | Opção (a), já recomendada na ADR: ler no próprio aparelho |

## Minutas de contato

**CNBB / Edições CNBB**

> Assunto: Pedido de autorização — calendário litúrgico em aplicativo
>
> Prezados, desenvolvemos um aplicativo para ajudar ministérios de música a preparar celebrações. Perguntamos:
> 1. Podemos usar, do Diretório da Liturgia, a data, o nome, o grau, o tempo e a cor das celebrações, citando a edição? Não reproduziremos leituras, orações nem comentários.
> 2. Há condições, custos ou um formulário próprio? Quem é o responsável por esses pedidos?
>
> [nome, instituição, contato]

## O que não foi verificado
- A norma atual completa de transferências e o calendário próprio do Brasil.
- A política do Google Play na fonte oficial.
- Preço das máquinas da API e restauração de backup na Fly.io; Postgres 18 no Neon e no Supabase.
- As leis foram lidas no texto original publicado no portal da Câmara, não no texto consolidado.

## Fontes
- [Lei 9.610/1998 (Câmara)](https://www2.camara.leg.br/legin/fed/lei/1998/lei-9610-19-fevereiro-1998-365399-publicacaooriginal-1-pl.html) · [Lei 12.965/2014 (Câmara)](https://www2.camara.leg.br/legin/fed/lei/2014/lei-12965-23-abril-2014-778630-publicacaooriginal-143980-pl.html)
- [romcal](https://github.com/romcal/romcal) · [arquivo do Brasil na 1.3.0](https://unpkg.com/romcal@1.3.0/src/calendars/brazil.js) · [calendários da LitCal](https://litcal.johnromanodorazio.com/api/dev/calendars)
- [Diretório 2026 na Edições CNBB](https://www.edicoescnbb.com.br/diretorio-da-liturgia-da-igreja-no-brasil-2026) · [Epifania no Brasil](https://arqbrasilia.com.br/wp-content/uploads/2025/01/09.-EPIFANIA.pdf) · [tabela de festas móveis](https://dioceseleopoldina.com.br/?p=29647)
- [Exclusão de conta na App Store](https://developer.apple.com/support/offering-account-deletion-in-your-app) · [guia de terceiros sobre o Google Play](https://newly.app/how-to/account-deletion-requirement)
- [Regiões da Fly.io](https://docs.fly.io/reference/regions) · [Postgres da Fly.io](https://docs.fly.io/mpg) · [preços do Neon](https://neon.com/pricing) · [preços do Supabase](https://supabase.com/pricing) · [regiões do Render](https://render.com/docs/regions) · [regiões do Railway](https://docs.railway.com/reference/regions)

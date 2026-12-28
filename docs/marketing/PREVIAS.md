# Prévias dos links do Cecília

## Antes da DEM-141

Em 27/12/2026, consultamos as quatro rotas públicas sem sessão e sem códigos de convite ou repertório. Foram usados os identificadores HTTP `WhatsApp/2.24`, `facebookexternalhit/1.1`, `Twitterbot/1.0` e `LinkedInBot/1.0`. A simulação verifica o HTML fornecido pelo site. O cartão final depende de cada aplicativo e de seu cache.

| Rota | Título recebido em todos os testes |
|---|---|
| [Apresentação](https://appcecilia.com.br/about) | Cecília: cifras e repertório para a missa |
| [Início](https://appcecilia.com.br/) | Início · Cecília |
| [Convite](https://appcecilia.com.br/invite) | Convite de ministério · Cecília |
| [Repertório](https://appcecilia.com.br/shared-setlist) | Repertório compartilhado · Cecília |

As 16 respostas foram HTTP 200. Os títulos, descrições e imagens Open Graph e Twitter Cards coincidiram em cada página antes da execução de JavaScript. O formato declarado foi `summary_large_image`. A imagem retornou HTTP 200 com os quatro identificadores, em PNG de 1200 × 630 px e 143.295 bytes, idêntica à arte da versão anterior.

Convite e repertório usam títulos genéricos, `noindex, nofollow` e `no-referrer`. Os metadados inspecionados não mostraram códigos nem conteúdo de músicas. Não usar links reais de acesso em depuradores externos.

## Conferência nos aplicativos em 27/12/2026

Foram geradas 12 prévias reais com as quatro rotas da tabela, sem fragmentos ou códigos de acesso. Os cartões mostraram os títulos esperados e a arte do Cecília. Convite e repertório não revelaram nomes de equipes, músicas ou dados de participantes. Nenhuma mensagem ou publicação foi enviada.

| Plataforma | Evidência | Limitação observada |
|---|---|---|
| WhatsApp Web | Rascunhos em Mensagens para mim com título, descrição, domínio e imagem. Campo confirmado vazio ao terminar. | A miniatura quase quadrada corta o início do nome e parte da nota musical nas quatro rotas. Títulos longos e descrições aparecem abreviados. Não houve teste nativo em Android ou iOS. |
| [Depurador da Meta](https://developers.facebook.com/tools/debug/?q=https%3A%2F%2Fappcecilia.com.br%2Fabout) | HTTP 200 nas quatro consultas. Arte horizontal completa e legível na apresentação. | O depurador sinalizou ausência de `og:url` e `fb:app_id` nas quatro rotas. A prévia foi gerada mesmo com os avisos. |
| [Post Inspector do LinkedIn](https://www.linkedin.com/post-inspector/) | HTTP 200 e imagem nas quatro consultas. A apresentação mostrou a marca completa. | O inspetor usou imagens de 160 × 84 px no início e no convite, ampliadas para 520 × 270 px e pouco nítidas. Na apresentação usou 480 × 252 px e no repertório 1200 × 630 px. |

Para divulgação, usar [a apresentação](https://appcecilia.com.br/about). A conferência não cobre o aplicativo do Facebook, o feed publicado do LinkedIn nem o X, que teve apenas o HTML testado.

## DEM-141 · Revalidação em produção em 27/12/2026

Na v1.0.3, as 16 consultas retornaram HTTP 200 e cada rota declarou seu próprio `og:url` sem parâmetros nem fragmentos. A [nova arte](https://appcecilia.com.br/opengraph-image.png?v=2) tem 1200 × 630 px e 76.945 bytes. O arquivo recebido foi idêntico ao do projeto.

Conferimos novamente os 12 cartões de início, apresentação, convite e repertório compartilhado, sem códigos, envios ou publicações. Todos exibiram o título esperado e a nova arte.

| Canal | Resultado |
|---|---|
| WhatsApp Web | Marca, nota e subtítulo visíveis no recorte dos quatro rascunhos. Rascunhos apagados. |
| Depurador da Meta | Após nova extração, HTTP 200 e `og:url` reconhecido nas quatro rotas. Resta o aviso de `fb:app_id`. Nenhum ID oficial foi identificado no projeto. |
| LinkedIn Post Inspector | HTTP 200 nas quatro rotas. Início e repertório usaram 1200 × 630 px. Apresentação usou 480 × 252 px. Mesmo após novas consultas, o LinkedIn serviu uma miniatura de 160 × 84 px para o convite, com perda de nitidez. |

Para divulgação, usar [a apresentação](https://appcecilia.com.br/about).

# Cecília · Instagram e WhatsApp

## Escolha o destino antes de publicar

A apresentação pública foi publicada em 27/12/2026 na versão v1.0.2. Para divulgação, prefira a versão **landing**. Os códigos são estáticos.

- **landing** — https://appcecilia.com.br/about para conhecer o Cecília e assistir ao vídeo sem conta.
- **inicio** — https://appcecilia.com.br/ para acessar diretamente o produto.

Os oito arquivos da versão landing foram decodificados no original e em JPEG reduzido. O endereço abriu com HTTP 200 em navegador nas larguras de 390 e 1366 px. A leitura por câmera física ainda não foi testada.

Cada versão tem três imagens de feed (1080 × 1350), duas de Story e Status (1080 × 1920), um cartão quadrado (1080 × 1080) e o QR isolado em PNG e SVG. Não corte a margem branca do código. Para quem vê a arte no próprio celular, inclua também o link da pasta escolhida na bio, no adesivo do Story ou na mensagem.

## Instagram

**Nome do perfil** — Cecília | Cifras e repertórios para a missa

**Bio**

🎶 Prepare as músicas da missa\
🎸 Ajuste os tons e compartilhe o repertório\
⛪ Para quem toca sozinho ou em ministério\
👇 Conheça o Cecília

Use o avatar e as cinco capas de `perfil`. Centralize o círculo dourado na miniatura. Os ícones são da Lucide, com licença na mesma pasta.

| Destaque | Primeira publicação |
|---|---|
| Comece aqui | Story de apresentação com link |
| Agenda | Como conferir a data e abrir o evento |
| Ensaios | Como ajustar o andamento no metrônomo |
| Modo músico | Como mudar o tom e escolher o capotraste |
| Dúvidas | Responder se é preciso criar um ministério para tocar sozinho |

### Legendas para o feed

**Agenda**\
Já combinaram a ordem dos cantos de domingo? Organize as músicas da missa no Cecília e compartilhe o repertório com a equipe. Acesse pelo link da bio.

**Modo músico**\
A voz pediu outro tom no ensaio? No modo músico, ajuste o tom e confira os acordes com o capotraste na casa escolhida. Experimente pelo link da bio.

**Ensaio**\
Comece devagar e aumente o andamento aos poucos. No metrônomo do Cecília, você também pode marcar o ritmo com toques. Salve para o próximo ensaio.

### Texto alternativo das artes

- Agenda — Tela de eventos do Cecília com datas de ensaios e missas de demonstração. Convite para organizar o repertório do ministério.
- Modo músico — Tela escura com diagramas de acordes, seletor de tom e capotraste. A música está desfocada na prévia.
- Ensaio — Metrônomo do Cecília ajustado para 80 batidas por minuto, com botões de ajuste e marcação por toques.
- Story de agenda — Painel escuro do Cecília com a data do próximo ensaio e o botão para abrir o evento.
- Story do modo músico — Controles de tom e leitura no celular para acompanhar a celebração.
- Cartão — Convite para organizar as cifras e compartilhar o repertório da missa pelo Cecília.

Em cada descrição, acrescente o destino do QR Code da versão publicada.

## WhatsApp

Envie o cartão quadrado com uma das mensagens abaixo. Para o Status, use a arte vertical e coloque o endereço também na legenda.

**Página principal**

Pessoal, vamos testar o Cecília no próximo ensaio? Podemos organizar as músicas da missa, combinar os tons e abrir as cifras no celular. 🎶

https://appcecilia.com.br/

**Apresentação pública**

Paz e bem! Quem prepara as músicas da missa pode conhecer o Cecília neste vídeo curto. Ele mostra a agenda, o metrônomo e como mudar o tom das cifras. 🎸

https://appcecilia.com.br/about

## Acesso e QR Codes da DEM-128 · 28/12/2026

A página de apresentação mantém o cadastro e a entrada pelo navegador em `/about#acesso`. Os códigos existentes continuam válidos. Para a campanha, usar a pasta `landing`. Os códigos da pasta `inicio` levam diretamente ao produto.

A consulta brasileira de `br.com.cecilia` retornou 404 na Google Play e zero resultados na Apple. Manter as duas opções sem configuração até confirmar cada ficha pública. Para ativar uma loja, conferir nome, desenvolvedor e identificador do Cecília. Passar a URL oficial sem parâmetros de campanha como argumento do build da web e recompilar.

- `NEXT_PUBLIC_GOOGLE_PLAY_URL` aceita o endereço de detalhes da Google Play com o ID `br.com.cecilia`.
- `NEXT_PUBLIC_ANDROID_APK_URL` aceita um APK das releases do repositório público Cecilia-APKS, enquanto não há ficha na Google Play. Ver [APK no site](../../production/GOOGLE_PLAY.md#apk-no-site).
- `NEXT_PUBLIC_APP_STORE_URL` aceita a ficha brasileira em `apps.apple.com/br/app/` com o ID numérico oficial. O formato não comprova a titularidade.
- Se uma ficha sair do ar, remover o argumento correspondente e recompilar. Os links não são sondados em tempo real.

### Evidências

- Android emulado, Pixel 6, API 36.1. ZXing leu os oito arquivos de divulgação da pasta `landing`, com o SVG rasterizado. Todos apontaram para a apresentação.
- Playwright com WebKit no perfil iPhone 13 e Chromium no perfil Pixel 5. O jsQR decodificou os 16 arquivos em cada navegador, oito para cada destino. No build local, o atalho levou às opções de acesso sem rolagem horizontal. Entrar e criar conta abriram as rotas esperadas nos dois perfis.
- Em produção, `/`, `/about`, `/sign-in` e `/sign-up` responderam HTTP 200. Os testes da nova interface usaram o build local.
- Pendente em aparelhos físicos. Ler o cartão e o QR isolado pela câmera de Android e iPhone, abrir o endereço sugerido e conferir o destino de cada pasta. Na apresentação, testar entrada e cadastro e conferir que nenhuma loja indisponível é oferecida. Repetir ao ativar cada ficha.

# Frente 6 · aceite de web e Android em 22/12/2026

**Decisão recomendada — manter a homologação interna. O aceite em aparelho físico continua pendente.** O candidato 1fa2054 passou no emulador e nos navegadores. Um defeito de leitura em voz alta foi encontrado e corrigido nesta branch, depois do binário testado. Nenhum celular estava conectado ao ADB. Sem publicação em produção, loja ou gastos.

## Candidato

Revisão [1fa2054](https://github.com/AfonsoFernando051/Cecilia/commit/1fa20549e5fcc76717e89251ee56ab0f888c32c9), com os PRs #131 e #132 do Treino vocal. Nenhuma migração nova desde a00f7e3. A web e a API dessa revisão estão na homologação desde 15h13.

| Item | Identificação |
|---|---|
| API de homologação | versão 44, `sha256:4e5a6c7a4a7f0fa26712a5328e4a049105d6d50343978024e98da54f27e03003` |
| Web de homologação | versão 43, `sha256:3f4de1da219acc6ae8ccae71204cd55d4a9657dd2f2d0ec920027657f31ca367` |
| APK ARM64, para celular | `cecilia-homolog-1fa2054-arm64.apk`, `sha256:99f33bd0f9206e92c64f43c46e9dd7601442b5a8e496d1cb05203cc85f158456` |
| APK x86_64, só para o emulador | `sha256:ad43f4afb0907ff1b6acf9b40fbfc813fea164606074a731cc8bfac653d07be6` |

Os dois APKs são `br.com.cecilia` 1.0.0 (2), têm o mesmo pacote JavaScript (hash igual) e passaram em `zipalign -c -P 16 4`. A assinatura é a de depuração, a mesma do APK anterior e do `assetlinks.json`. Não servem para a loja.

## Web e CI

- A [CI de 1fa2054](https://github.com/AfonsoFernando051/Cecilia/actions/runs/51122932647) passou nos cinco trabalhos. Foram 5.691 testes de unidade e de tela, 1.275 do backend com PostgreSQL (que repetem os de unidade dele) e 105 jornadas de demonstração no Chromium. No Firefox passaram 96 e 39 jornadas (9 e 1 ignoradas). No WebKit, 96 e 38 (9 e 2 ignoradas). Os ignorados não entram no aceite.
- Google Chrome 151 instalado, com API real e PostgreSQL descartáveis: 40 de 40 jornadas em 5,1 minutos. Uma rodada anterior sobre 895dadb, junto com o Gradle, teve 5 falhas por limite de 30 segundos. Sem outra carga, na revisão nova, não se repetiram. Nenhum limite de tempo foi alterado.
- Homologação: prontidão e operação 200, páginas públicas 200, `/metrics` e `/api/v1/metrics` 404, API sem IP público e cinco `401` seguidos de `429` ao forjar o IP. `apple-app-site-association` segue 404, porque o iOS está pendente.

## Android no emulador

Pixel emulado x86_64, Android 16 (API 36), contra a API de homologação, com duas contas sintéticas em domínio reservado. As contas tiveram a exclusão pedida ao final.

| Cenário | Resultado |
|---|---|
| Atualização | De 895dadb para 1fa2054 com `adb install -r`. A sessão e a cópia baixada continuaram. O código de versão era 2 nos dois. |
| Convite por link | Com o app encerrado, o link verificado abriu o convite no app e a conta entrou no ministério. |
| Reinício em modo avião | Identificador de boot novo, sem rede antes e depois. O hash do APK instalado é o do candidato. O app abriu nas cópias, com revisão e validade. |
| Modo músico sem rede | Subir meio tom levou G a Ab só na música aberta. A segunda ficou em G. |
| Cópia vencida | Oito dias adiante, "Cópia vencida", com pedido de conexão e sem ação de abrir. Com o relógio certo, voltou a abrir. |
| Renovação | Revisão 2 publicada com o aparelho sem rede. Ao reconectar, o app baixou a revisão 2 sozinho. |
| Acesso revogado | Vínculo removido com a cópia aberta sem rede. Ao reconectar, o app avisou, apagou a cópia e bloqueou a leitura. Ao reabrir sem rede, nenhuma cópia. |
| Troca de conta | A cópia baixada pela coordenação não apareceu para o músico no mesmo aparelho, mesmo sem rede. |
| Afinador | Recusa com orientação e nova permissão. A captura do microfone terminou ao sair. |
| Metrônomo | Tocou sem rede e parou ao sair. |
| Treino vocal | Respiração com contagem. O som parou em segundo plano e só voltaria com um toque. Com tudo pulado, a tela disse que a voz não aqueceu. Com mais da metade feita, "Voz aquecida". |
| Microfone no Treino vocal | Captura ativa no treino e encerrada em segundo plano. Sem voz, a tela disse que não ouviu bem. |

Nenhuma falha ou travamento do app foi registrado no sistema durante a rodada.

O emulador rodou sem áudio. Não foi possível avaliar som ouvido, altura da voz, corda real nem o silêncio do exemplo na vez de cantar. A abertura a frio de 2,0 segundos após o reinício é do processo no emulador e não comprova o RNF03. O passo 7 do roteiro offline, com a API bloqueada só para o aparelho, não foi repetido.

## Defeito corrigido

DEM-117: com o tom em Ab, o leitor de tela dizia "Dar o tom de Sol sustenido maior". Todo tom com bemol era lido como sustenido, na web e no app. O nome falado agora sai do tom que a tela mostra. Os testes do catálogo de textos e das duas telas falharam antes da correção.

Com a correção passaram as suítes completas da web (1.126), do mobile (942), do `app-core` (804) e do catálogo de textos (21).

A correção não está em 1fa2054. É preciso gerar outro APK e publicar a web depois do merge para que ela chegue à homologação.

## O que falta para fechar o aceite

No celular ARM64, com o APK da revisão integrada. Anotar modelo, sistema, versão e resultado.

- [ ] Instalar por cima da versão atual e conferir sessão e cópias.
- [ ] [Roteiro offline](../development/OFFLINE_ACCEPTANCE.md) completo, com reinício em modo avião. Medir do toque no repertório à primeira cifra, com meta de até 2 segundos.
- [ ] Afinador com corda real. Treino vocal cantado: afinado, fora do tom e atrasado.
- [ ] Dar o tom, metrônomo e exercícios com fone, Bluetooth e interrupção por chamada.
- [ ] Lembrete com o app fechado e a tela bloqueada.
- [ ] Entrada com Google, e links de convite e de repertório.
- [ ] TalkBack no modo músico, inclusive o tom com bemol.
- [ ] Chrome do celular: instalar a web, reabrir sem rede e receber um aviso com o navegador fechado.

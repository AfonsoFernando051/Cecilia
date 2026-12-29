# Partituras no Cecília — estudo de viabilidade

**Situação: estudo guardado para o futuro, ainda não aprovado para implementação.** O usuário pediu o estudo em 29/12/2026 e, no mesmo dia, pediu para guardá-lo e planejar mais adiante. Nada aqui existe no app.

Código conferido em `cdcf2a1`. O acompanhamento está na DEM-157 do [backlog](../BACKLOG.md).

## 1. Conclusão

O Cecília pode ter partituras sem trocar de arquitetura. Vale começar pelo link para a partitura na página da música e, depois, guardar partituras em MusicXML, que transpõem junto com a cifra.

O acervo do hinariocatolico.com.br não pode ser importado: o site só permite link.

## 2. As fontes estudadas

São duas obras diferentes, com nome parecido.

| | [Hinário Católico](https://hinariocatolico.com.br/) | [Hinário Litúrgico da CNBB](https://www.loja.paulus.com.br/hinario-liturgico-iii-domingo-do-tempo-comum-ano-a-o-ano-de-mateus/p) |
|---|---|---|
| O que é | Site gratuito de partituras para a missa | Coleção de livros em partitura, em fascículos por tempo litúrgico |
| Quem responde | São Paulo Schola Cantorum; a página inicial não cita a CNBB | CNBB como autora, Paulus como editora |
| Tamanho | [1.959 partituras](https://hinariocatolico.com.br/canto/), segundo o site | O volume do Tempo Comum, Ano A, tem 328 páginas |
| Formato | Uma página por canto, com PDF no Google Drive | Livro impresso; a loja não menciona edição digital |
| Uso no app | [Só link; o site proíbe copiar o acervo, por robô ou à mão](https://hinariocatolico.com.br/direitos-autorais.html) | Só como referência, sem autorização dos titulares |

Passar um PDF por reconhecimento de partitura ou redigitar o livro também é cópia.

## 3. O que já existe e o que falta

| Parte | Hoje | Para a partitura |
|---|---|---|
| Versão da música | Imutável, com ChordPro, tom original e notas extremas | Recebe a partitura, no mesmo tom original |
| Links | YouTube e Spotify por música, com moderação (BR19) | Ganha um terceiro link, o da partitura |
| Tom | Do evento, pessoal e capotraste | O leitor usa o tom que soa; o capotraste não muda a pauta |
| Sem rede | O pacote leva o texto da cifra e confere o SHA-256 | MusicXML também é texto e segue o mesmo caminho |
| Android | O leitor de PDF roda numa WebView, como componente DOM do Expo | O leitor de partitura usa a mesma técnica |
| Arquivos | O servidor só guarda texto no PostgreSQL | MusicXML cabe; guardar PDF pediria armazenamento novo |

Antes de guardar partituras, três textos precisam mudar:

- O [PRD](PRD.md), que as deixa fora do lançamento.
- A [BR54](BUSINESS_RULES.md), que diz que o app guarda só as duas notas extremas, "nunca a melodia".
- O [modelo de dados do Treino vocal](../vocal-studio/10-modelo-de-dados.md), que não guarda partitura nem MIDI até haver decisão jurídica.

O link para a partitura não esbarra em nenhum deles.

## 4. Formato e leitor

Recomendação: MusicXML como formato e OpenSheetMusicDisplay (OSMD) como leitor.

| Formato | Transpõe | Cabe na tela do celular | Sem rede | Onde fica |
|---|---|---|---|---|
| Link externo | Não | Depende do PDF | Não | No site de origem |
| PDF ou imagem | Não | Página fixa, exige zoom | Sim, com arquivos maiores | Armazenamento novo |
| MusicXML | Sim, com a cifra e a letra | Sim, os compassos se reorganizam | Sim, como texto | PostgreSQL atual |

| Leitor | Licença | Peso (gzip) | Resultado |
|---|---|---|---|
| OSMD 3.0.0 | BSD-3 | 388 KB | Transpôs notas, armadura e acordes com `script-src 'self'`, sem WebAssembly |
| Verovio 6.5.0 | LGPL-3.0 | 3,5 MB | Transpôs bem no Node; no navegador, a política bloqueou o WebAssembly |
| alphaTab 1.10.0 | MPL-2.0 | 421 KB | Não testado; [leitura de MusicXML em nível básico](https://alphatab.net/docs/formats/musicxml) |
| abcjs 6.7.3 | MIT | 149 KB | Não testado; lê a notação ABC, não MusicXML |

### O teste de 29/12/2026

Melodia inventada de 32 compassos, com letra e cifra, em Dó. OSMD e Verovio a levaram para Ré e para Lá sem erro nos acordes: C, Dm7, G7 viraram D, Em7, A7 e A, Bm7, E7.

- **Velocidade:** o OSMD desenhou tudo em até 0,11 s no Chrome de computador. Falta medir num Android simples.
- **Tamanho:** 25 KB sem compressão.
- **Leitura no celular:** com 390 px de largura, coube um compasso por linha, e a música ocupou quase cinco telas. O modo músico vai precisar da rolagem automática, do ajuste de tamanho e da tela deitada.
- **Verovio:** só funcionaria na web com `'wasm-unsafe-eval'` na política de segurança (`apps/web/src/proxy.ts`). Não vale afrouxá-la se o OSMD atende.
- **Som:** a [documentação do OSMD 2.0](https://unpkg.com/opensheetmusicdisplay@2.0.0/README.md) traz o tocador como acesso antecipado para patrocinadores. Ouvir a partitura fica fora deste plano.

## 5. Como funcionaria

A partitura pertence à versão da música, e cada músico escolhe se lê a cifra ou a pauta.

- **Dados:** tabela `song_version_scores`, com a versão, o MusicXML e o SHA-256. Separada, ela não pesa nas listas e na busca. Corrigir a partitura é propor correção (BR06).
- **Envio:** quem contribui anexa um `.musicxml` ou `.mxl`. O app mostra a prévia e recusa o arquivo cujo tom não bate com o da cifra.
- **Moderação:** a mesma fila, com cifra e partitura lado a lado.
- **Modo músico:** um botão "Cifra | Partitura", guardado como preferência pessoal. Sem partitura, o botão não aparece.
- **Tom para a minha voz:** as notas mais grave e mais aguda saem da linha da melodia. Em arquivo com várias vozes, quem envia diz qual é a melodia.
- **Acessibilidade:** a pauta é um desenho, e o leitor de tela não a lê. A letra com cifra continua sendo a alternativa.
- **Segurança:** limite de tamanho, também depois de descompactar o `.mxl`, e recusa de XML com DTD ou entidades.
- **Exportação:** PDF e PowerPoint continuam só com cifra ou letra no início.

## 6. Fases

Cada fase é útil sozinha, e só da terceira em diante é preciso mudar as regras.

1. **Link da partitura (esforço pequeno).** Terceiro link na música, com a mesma moderação do YouTube e do Spotify. Abre em outra aba, porque a política de segurança impede embutir o PDF. Aponta para a página do canto, não para o arquivo no Google Drive. Os links entram um a um, à mão: montar uma lista por robô seria copiar o acervo.
2. **Protótipo do leitor (pequeno).** OSMD com uma música própria, na web e no Android. Só avança se ficar legível num celular comum, com tema escuro e transposição.
3. **Partitura na Biblioteca (grande).** Envio, moderação, modo músico e cópia sem rede, começando por músicas cedidas pelos autores.
4. **Vozes e impressão (grande).** Mostrar só soprano, contralto, tenor ou baixo, e exportar em PDF. Conversa com a fase 4 do [Treino vocal](../vocal-studio/13-roadmap.md).

As fases 2 a 4 devem esperar a publicação na Google Play e pelo menos um compositor parceiro: sem acervo, o leitor abre vazio.

## 7. Decisões em aberto

- Quando a fase 1 entra numa release.
- Se o link da partitura aceita qualquer site ou só uma lista aprovada. Recomendação: lista aprovada, começando pelo Hinário Católico.
- Quem fala com a Schola Cantorum, a Paulus e a CNBB.
- Se guardar a melodia passa a ser permitido quando o autor ceder a partitura.
- Quem cederia as primeiras partituras.

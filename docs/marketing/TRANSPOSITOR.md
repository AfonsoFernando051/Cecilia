# Transpositor público · DEM-134

Em 28/12/2026, o usuário escolheu começar pelo transpositor de material próprio. O escopo atual é web, sem conta. A avaliação do afinador e a priorização das demais ferramentas permanecem abertas.

## Como usar

1. Abra `/transpositor` pela apresentação ou pelo guia de transposição. Cole ou digite material próprio. Use linhas só de acordes, separados por espaços, barras ou traços e com ou sem parênteses em volta, como `(G D)`, `G - D` e `|G|D|`, ou símbolos entre colchetes no texto.
2. Suba ou desça até 11 semitons e escolha a grafia com sustenidos ou bemóis. A ferramenta recalcula a partir do original e mantém os sufixos. Em acordes invertidos, a nota depois da barra também muda.
3. Confira as colunas. Um símbolo maior pode deslocar o próximo se não houver espaço. Linhas com palavras fora das marcações de seção são tratadas como texto. Para evitar ambiguidades, coloque os acordes em colchetes.
4. Copie o resultado antes de sair. Se o navegador negar a cópia, selecione o resultado e use a cópia manual. “Voltar ao original” restaura o tom. “Limpar” apaga os campos.

O processamento usa JavaScript no navegador. A ferramenta não importa arquivos, não identifica o tom automaticamente e não altera músicas da Biblioteca. Não realiza gravação automática, envio à API ou inclusão do texto na URL. Copiar grava apenas o resultado solicitado na área de transferência.

## Validação após publicação

- Abrir uma janela privada e seguir os links da apresentação e do guia. Conferir o endereço canônico, a prévia social e a entrada no sitemap.
- Testar uma cifra própria no celular e no computador. Conferir o baixo de um acorde invertido, um sufixo, um marcador de seção e o retorno ao original.
- Conferir no navegador que o texto não aparece nas requisições e que recarregar limpa os campos. Não registrar cifras em relatórios ou capturas.
- Pedir a músicos que encontrem a ferramenta sem orientação, mudem o tom, copiem o resultado e restaurem o original. Registrar dificuldades de leitura, de identificação de acordes e de uso no celular sem coletar o material utilizado.
- Perguntar como usam o afinador e qual tarefa falta no ensaio. Comparar a demanda por editor ChordPro, modelo de repertório e cálculo de capotraste antes de escolher a próxima ferramenta.

## Situação em 28/12/2026

- O [PR #186](https://github.com/AfonsoFernando051/Cecilia/pull/186) entrou na develop em `a3257679`. Os cinco checks e a execução pós-merge passaram. Os PRs [#187](https://github.com/AfonsoFernando051/Cecilia/pull/187) e [#188](https://github.com/AfonsoFernando051/Cecilia/pull/188) ampliaram os separadores aceitos e atualizaram a dica.
- No build local da develop em `cf2e29ae`, passaram os 30 testes de transposição de texto e as duas jornadas em Chromium, Firefox e WebKit. A nova jornada a 360 px cobre parênteses, barras, traços, baixo invertido, colchetes, sustenidos, bemóis, restauração e limpeza. São testes automatizados.
- Em produção, `/about`, `/tuner` e `/sitemap.xml` responderam HTTP 200. O sitemap continha só a apresentação. Tanto `/transpositor` quanto `/guias/transpor-cifra` responderam HTTP 404. Repetir a conferência após a release antes de divulgar os links.
- [Sessão com músicos e modelo de registro](PILOTO_FERRAMENTAS.md). Ainda não há resultados de entrevistas.

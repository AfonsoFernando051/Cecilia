# Estudo do afinador de referência

Feito em 11/12/2026, a pedido do usuário, para a proposta do afinador da Cecília ([ADR-033](../architecture/ARCHITECTURE.md#adr-033--afinador-de-instrumentos-na-web-e-no-app-dem-044), RF31, BR26, BR27, DEM-044). A referência é o afinador do Cifra Club, na web e nos apps.

## Limite do estudo

Só foi considerado o que qualquer visitante vê: páginas públicas e lojas de aplicativos. Nenhum código, bundle, imagem, som, texto de marca ou nome foi copiado. O site do Cifra Club recusou a leitura automatizada (HTTP 403, inclusive no `robots.txt`), e a recusa foi respeitada. Por isso a página atual do afinador web não foi aberta. O que se sabe dela vem de fontes secundárias ou de trechos de buscadores, e está marcado como **não verificado**. Os textos abaixo são descrições nossas, não citações.

## Fontes públicas consultadas

1. Página do app "Afinador Cifra Club" na App Store do Brasil (`apps.apple.com/BR/app/id480625281`), lida em 11/12/2026.
2. Seção "Segurança dos dados" do mesmo app no Google Play (`com.studiosol.afinadorlite`), lida em 11/12/2026. A página principal da loja não pôde ser lida.
3. TechTudo, ficha "Afinador Cifra Club". A data não aparece; os testes descritos são antigos.
4. Canaltech, "Como usar o Afinador Cifra Club no PC e no celular", de 14/09/2019, atualizado em 27/06/2022.
5. Resultados de busca que listam a página `cifraclub.com.br/afinador/`, intitulada "Afinador online", e um tópico do fórum sobre a frequência do afinador. Nenhum dos dois foi aberto: vale só o título.

## Comportamento observado

| Aspecto | O que se observa | Fonte | Situação |
|---|---|---|---|
| Plataformas | Web, Android e iOS | 1, 3, 5 | Verificado nas lojas; a web atual não foi aberta |
| Instrumentos | Violão em destaque. A loja cita também guitarra, baixo, cavaquinho, banjo, ukulele, violino, viola, violoncelo e qualquer instrumento de corda | 1 | Verificado (app) |
| Afinações | Afinações de outros instrumentos aparecem entre os recursos pagos do app. Quais são, e se a padrão do violão (Mi Lá Ré Sol Si Mi) vem escolhida na web, não se sabe | 1, 5 | Lista **não verificada** |
| Modos | No app, um modo cromático e um modo corda a corda, em que a pessoa escolhe a corda e textos guiam os passos. Um modo que reconhece sozinho a corda tocada, na web, só aparece em resumo de buscador | 1, 5 | App verificado; modo automático **não verificado** |
| Indicador | Um ponteiro que anda para os lados; o centro é o afinado. No modo cromático do app, a cor indica a ação: verde afinado, uma cor para apertar e outra para afrouxar. Notas em letras (C, D, E…), com sustenidos | 1, 3 | Verificado; valor numérico em cents **não verificado** |
| Textos | A descrição manda tocar uma corda e apertar ou afrouxar conforme a indicação. Os textos da tela não foram vistos | 1 | Textos da tela **não verificados** |
| Lá de referência | Não há valor em nenhuma fonte aberta. Há um tópico do fórum sobre qual frequência usar | 5 | **Não verificado** (440 Hz e ajuste) |
| Faixa de frequência | Não informada | — | **Não verificado** |
| Tolerância de afinado | Nenhuma fonte aberta dá número. Um "filtro de ruídos e precisão" é recurso pago do app. Uma opção de precisão "exigente", de cerca de 2 cents, só aparece em resumo de buscador | 1, 5 | **Não verificado** |
| Permissão do microfone | O app pede o microfone; as notificações são opcionais. A web antiga pedia o microfone pelo Flash, hoje extinto. O texto do pedido e o fluxo da web atual não foram vistos | 4 | Fluxo atual **não verificado** |
| Erros | O app corrigiu em 2022 uma falha de captação de áudio no iOS 16. Uma análise antiga relata travamentos e atraso no Android, e a web abrindo só num navegador. Mensagens de erro não foram vistas | 1, 3 | Histórico verificado; mensagens **não verificadas** |
| Segundo plano | Nada informado | — | **Não verificado** |
| Privacidade | No Google Play, o desenvolvedor não declara áudio entre os dados coletados ou compartilhados. Na App Store, declara identificadores para rastreamento, dados de uso e diagnóstico. A afirmação de que a web não grava nem envia o som só aparece em resumo de buscador | 1, 2, 5 | Declarações verificadas; a da web **não verificada** |
| Acessibilidade | O desenvolvedor não indica recursos de acessibilidade | 1 | Verificado |
| Modelo comercial | Anúncios; afinações de outros instrumentos, o filtro de precisão e um tema claro são pagos | 1 | Verificado |

## O que a Cecília leva, em requisitos próprios

- Dois modos: um cromático, para qualquer nota, e um por instrumento, em que a corda-alvo é reconhecida pela nota tocada.
- A afinação padrão do violão é a primeira. O usuário aprovou também o baixo (quatro e cinco cordas), o cavaquinho, o ukulele e o violino ([ADR-033](../architecture/ARCHITECTURE.md)).
- O indicador junta ponteiro, desvio em cents, texto da ação ("Aperte a corda", "Afrouxe a corda", "Afinado") e forma. A cor só reforça, e a leitura de tela anuncia o mesmo.
- O microfone é pedido só no afinador. O som é tratado no aparelho e nunca é gravado nem enviado (BR26). O afinador funciona sem rede (BR27).
- Diferenças deliberadas: sem anúncios nem rastreamento, e acessibilidade prevista desde o início. A proposta é não pôr precisão nem afinações atrás de pagamento, o que depende da decisão de planos (BR14).

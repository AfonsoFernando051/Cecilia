# Acessibilidade · auditoria e roteiro de aceite

**Escopo em 16/12/2026** · `257bc42` · [RNF05 e RF33](../product/REQUIREMENTS.md). Revisão de código, contagem de chamadas de testes e medição dos tokens de cor. Não houve interação com tela real, auditoria de conformidade completa, nova execução do Playwright ou validação em leitor de tela nesta frente.

## Resultado medido

Calculei o contraste de cada combinação de [pares de tokens dos testes](../../packages/design-tokens/src/themes.test.ts) nas [quatro paletas](../../packages/design-tokens/src/themes.ts) e nos modos claro e escuro, com a [função do projeto](../../packages/design-tokens/src/contrast.ts) carregada pelo Node 22.23.4. A comparação usa os valores sem arredondamento.

| Conjunto | Cálculos | Abaixo do limite | Menor razão | Combinação |
|---|---:|---:|---:|---|
| Texto comum, mínimo 4,5 para 1 | 26 × 8 = 208 | 0 | 4,523 para 1 | Clássico escuro, `destructive` sobre `secondary` |
| Componentes, mínimo 3 para 1 | 4 × 8 = 32 | 0 | 3,256 para 1 | Laranja escuro, `input` sobre `card` |

Os 240 resultados cobrem cores sólidas desses pares. A menor margem de texto é de apenas 0,023. Verificar transparência, sobreposição, seleção, links, texto durante transições e fundos reais. Para repetir os testes versionados, em checkout preparado, executar `pnpm --filter @missa/design-tokens exec vitest run src/themes.test.ts src/contrast.test.ts`, usando o [pacote de tokens](../../packages/design-tokens/package.json).

## Achados com evidência

| Prioridade de verificação | Evidência | Risco e ação de aceite |
|---|---|---|
| Alta | O [helper axe](../../apps/web/e2e/axe.ts) devolve lista vazia fora do Chromium. 19 de 21 arquivos de jornada da demonstração chamam `axeViolations(` diretamente. Na [suíte real](../../apps/web/e2e-real/accessible.ts), 12 de 16 arquivos de jornada importam o verificador compartilhado. | Os números são de referências no código, não de jornadas aprovadas. Executar no Chromium e revisar manualmente Firefox, Safari e Edge. WebKit em automação não substitui Safari real. |
| Alta | O [menu do evento](../../apps/web/e2e/event-screen.spec.ts) desativa `target-size` enquanto cobre controles de fundo e mede alturas de itens em separado. | Conferir também largura, espaçamento, área interativa e impedimento de foco nos controles cobertos. A exclusão é localizada e tem justificativa. |
| Alta | [Escala compartilhada](../../packages/design-tokens/src/scales.ts) em 44 e [botão mobile](../../apps/mobile/src/ui/button.tsx) com largura e altura mínimas desse valor. | A base de 44 unidades pode ficar abaixo dos [48 dp recomendados no Android](https://developer.android.com/guide/topics/ui/accessibility/apps). Medir caixa acionável real em botões só com ícone e controles adjacentes antes de atribuir defeito. |
| Alta | [Estados do app](../../apps/mobile/src/ui/states.tsx) usam alerta, progresso e `accessibilityLiveRegion`. [Lembretes](../../apps/mobile/src/features/profile/device-reminders.tsx) exibem estado em texto e ação com rótulo. | Conferir o anúncio de sucesso e falha no VoiceOver e TalkBack, com foco em outro controle. Evitar assumir que o comportamento de região viva é idêntico nos dois sistemas. |
| Média | O [afinador mobile](../../apps/mobile/src/features/tuner/tuner-reading.tsx) limita a escala do símbolo da nota a 1,5 e fornece a descrição do bloco. | Testar com tamanho máximo de texto, paisagem e tela pequena. A nota, o desvio e a ação devem continuar compreensíveis juntos. |
| Média | O [diálogo web](../../apps/web/src/components/ui/dialog.tsx) tenta restaurar o elemento anterior com `preventScroll`. Os [estilos globais](../../apps/web/src/app/styles.css) incluem foco visível e redução de movimento. | Conferir fechamento após rolagem, menu desmontado e confirmação destrutiva. O controle de retorno precisa permanecer visível e navegável. |

Não atribuir violação automaticamente a uma diferença de plataforma. Para a web, avaliar a [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/), inclusive exceções do critério 2.5.8 (24 × 24 pixels CSS ou alternativa permitida). Para os aplicativos, medir em unidades nativas com [orientações Android](https://developer.android.com/guide/topics/ui/accessibility/apps) e [Apple](https://developer.apple.com/design/human-interface-guidelines/accessibility/). Não converter diretamente pixels CSS em pontos ou dp.

## Sessão manual reproduzível

Usar o conjunto de dados sintético do [aceite funcional](ACCEPTANCE_TESTS.md). Registrar navegador, SO, versão, aparelho, leitor, teclado, nível de zoom, paleta e orientação. Executar a jornada completa sem mouse e, em outro ciclo, sem olhar a tela. Os resultados abaixo são expectativas.

| ID | Executar | Critério de aprovação |
|---|---|---|
| A01 | Abrir login, enviar vazio, corrigir só o primeiro erro e reenviar. Colar senha de gerenciador. | Rótulos, erros e dicas associados. Foco no primeiro erro. Colagem permitida. O leitor não anuncia a senha. |
| A02 | Criar evento, adicionar outra data, remover e abrir o menu da música. Usar Tab, Shift+Tab, Enter, Espaço e Escape. | Ordem previsível, nenhum foco preso fora de janela modal. Ao fechar, foco visível no acionador ou sucessor válido. |
| A03 | Usar 200% de zoom e depois largura equivalente a 320 px CSS. Alternar orientação e texto máximo no app. | Sem perda de ações ou texto. Conferir nomes longos e código de suporte. A faixa de diagramas pode rolar localmente sem alargar a página. |
| A04 | Procurar música, escolher filtro e aguardar estados de busca, vazio, falha e recuperação. | Estado anunciado sem roubar o foco de digitação. Seleção não depende só da cor. |
| A05 | Ler desenho de acorde, mudar tom e esconder cifras e riffs. Ligar e pausar rolagem no modo foco. | Leitura identifica acorde, casas e cordas. Controles têm nome e estado. Texto preservado. A rolagem começa somente por ação e pode ser interrompida. |
| A06 | Entrar no afinador, negar o microfone, liberar e afinar. Ativar redução de movimento. | Recusa recuperável, nota e ação em texto além do ponteiro. Sem anúncios contínuos que impeçam a navegação. |
| A07 | Ativar lembretes, negar a permissão e retornar dos ajustes. Repetir com rede interrompida. | Distinguir preferência da conta de ativação local, ouvir falha e encontrar nova tentativa sem reiniciar. |
| A08 | Reabrir cópia sem rede, navegar entre músicas e reconectar após revogação. | Revisão, validade, aviso de perda de acesso e próximo passo disponíveis ao leitor. |
| A09 | Trocar paletas e modos. Examinar campos, tom alterado, avisos e ação destrutiva em foco e pressionada. | Medir os pares efetivos. Texto comum ≥ 4,5 para 1, texto grande ≥ 3 para 1 e componentes necessários ≥ 3 para 1, aplicadas as exceções da WCAG. |
| A10 | Revisar diálogos de exclusão, cancelar e confirmar apenas em conta descartável. | Aviso e consequência são lidos antes de confirmar. Cancelamento preserva dados. Foco retorna a local útil. |

**Matriz mínima proposta** · Chromium/Edge com teclado e NVDA, Firefox com NVDA, Safari macOS com VoiceOver, Chrome Android e app Android com TalkBack, Safari iOS, iPhone e iPad com VoiceOver. Conferir modo claro e escuro. Usar ferramentas de acessibilidade já disponíveis no sistema, sem comprar licenças.

**Registro** · Para cada caso usar `ID | versão | ambiente | tecnologia assistiva | passos | esperado | observado | evidência sanitizada | severidade | responsável | reteste`. Marcar como bloqueante se impedir acesso à conta, publicação, leitura ou exclusão sem alternativa. Para falhas de privacidade suspender o ensaio e seguir o [procedimento de incidentes](INCIDENT_RESPONSE.md). Nenhuma linha deste roteiro equivale a aceite realizado.

# Direitos autorais e retirada de conteúdo

> Minuta para revisão. A primeira parte é destinada ao público. A segunda é um procedimento interno proposto. Não publicar como norma vigente, não ativar licenças e não depositar documentos de autorização neste repositório público.

## Texto para usuários e titulares

O Cecília respeita quem cria, interpreta, edita e adapta obras musicais. Envie materiais que você tenha autorização ou outro fundamento válido para compartilhar. Ao informar autoria e créditos, identifique a obra e a versão correta. Ter uma cópia, encontrar uma letra na internet ou atribuir o nome do autor não substitui a verificação de direitos.

A aprovação editorial de uma cifra não comprova autorização para todos os usos. Antes de reproduzir, adaptar, distribuir, projetar slides ou executar uma obra, confira as condições aplicáveis. Uma obra em domínio público pode ter tradução, arranjo, edição ou gravação com proteção própria.

### Como comunicar um problema

Se você tem uma conta, use a denúncia na página da música. Você também poderá falar com [canal externo confirmado, acessível sem conta]. Para localizarmos o material, informe apenas o necessário.

- Título, artista, versão ou referência pública da música. Não envie códigos de convite nem links privados de repertório.
- Qual é o problema, qual uso está em discussão e em que qualidade você comunica o caso.
- Um contato para resposta. Caso precise demonstrar titularidade ou representação, peça orientação sobre o envio reservado de documentos.

Nunca envie senhas, cópias integrais da obra, documentos pessoais ou contratos em canal público. [Definir confirmação de recebimento, prazo de primeira resposta, procedimento de contestação e canal independente de revisão.] Uma retirada pode interromper novas consultas e afetar cópias locais na reconexão. Não podemos recolher automaticamente arquivos já baixados fora do Cecília.

## Procedimento interno proposto

### Antes da primeira publicação

A [condição do PRD](../product/PRD.md) continua valendo. O [ADR-036](../architecture/ARCHITECTURE.md) removeu o registro de autorizações por versão da aplicação. A decisão de produto não dispensa verificar os direitos. Usar um registro restrito fora do Git, com responsável designado e referência interna para a evidência. Uma autorização de outra versão não comprova cobertura desta versão.

| Conferência | Registro mínimo |
|---|---|
| Obra e versão | Referência de catálogo, versão, autores, tradutor ou arranjador quando houver, fonte, créditos exigidos |
| Fundamento | Autorização expressa e poderes de quem a concede, domínio público verificado ou hipótese legal revista para o caso. Identificador da evidência restrita e data da conferência |
| Modalidades | Analisar separadamente exibição autenticada, reprodução digital, transposição, adaptações, compartilhamento, download offline, PDF, PowerPoint, projeção e execução pública |
| Limites | Território, início, término, possibilidade de revogação, condições sobre redistribuição e prazo das cópias |
| Decisão | Pessoa responsável, pendências, data da próxima revisão, situação e justificativa sem reproduzir a obra |

Se faltar prova ou uma condição não puder ser cumprida pelo sistema, manter o conteúdo fora da publicação até decisão documentada. Por exemplo, se a autorização cobre apenas leitura online, não presumir que o sistema impedirá downloads ou exportações. Antes de um vencimento, considerar cópias ainda válidas por até sete dias, arquivos exportados e limites de revogação. Não adotar uma fórmula geral para domínio público sem verificar a modalidade, autoria, sucessão, edição e versão utilizadas.

### Da denúncia ao encerramento

1. **Receber.** Criar protocolo reservado, atribuir responsável e registrar data, referência da versão, questão alegada e meio de resposta. Separar os dados de contato do relato operacional.
2. **Triar.** Identificar se há prazo judicial, exposição de dados pessoais, risco de nova distribuição ou conflito de interesse. Escalar os casos urgentes e encaminhar conflitos para análise independente. A possibilidade técnica de aprovar o próprio envio não substitui essa revisão.
3. **Verificar.** Confrontar a versão e cada uso contestado com a evidência. Solicitar apenas os documentos faltantes por canal seguro. Avaliar com o responsável jurídico as medidas cabíveis e a necessidade de retirada cautelar. Não afirmar que toda denúncia gera retirada automática.
4. **Decidir e registrar.** Documentar retirada ou arquivamento, fundamento, alcance, data e responsável. Registrar quais versões e recursos foram afetados. Comunicar as partes pelo canal apropriado, protegendo a identidade do denunciante e eventuais terceiros.
5. **Conferir o alcance.** Com material sintético, testar busca, versão, leitura por link, repertório, playlist, novo download, PDF e PowerPoint. Reconectar um aparelho que já possuía cópia. Diferenciar bloqueio online, expiração local e arquivos exportados fora do sistema.
6. **Revisar.** Aceitar documentação complementar pelo canal definido. Registrar nova decisão, requisitos para eventual republicação e evidências de correção. Verificar também o tratamento dos contratos e relatos depois do encerramento.

A [decisão interna de retenção de 07/12](../product/DECISIONS.md) prevê evidências de autorização e moderação durante a publicação e por cinco anos adicionais. Validar finalidade, campos estritamente necessários, marco inicial para material nunca publicado, suspensão de descarte por litígio e descarte final. Não interpretar esse prazo como autorização para conservar todas as denúncias ou dados pessoais por tempo indeterminado.

### Conferência de lançamento

- [ ] Contato externo e fluxo de contestação funcionam sem login. Uma comunicação de teste teve protocolo, encaminhamento e resposta.
- [ ] Cada versão do lote inicial possui prova conferida e cobertura para os usos realmente habilitados. Versões sem prova ficam fora do lote.
- [ ] Materiais litúrgicos, textos, arranjos e referências externas foram avaliados separadamente. A seleção de determinada fonte editorial não implica autorização para reproduzi-la.
- [ ] A retirada foi ensaiada com duas contas e dois aparelhos. A ata não contém trechos musicais, dados de denunciantes nem credenciais.
- [ ] Produto e jurídico validaram o texto público, os prazos, a evidência de autorização e os limites técnicos antes da liberação.

Fontes para revisão — [Lei nº 9.610/1998, arts. 7º, 14, 24, 28–31, 41–46, 49–50 e 68](https://www.planalto.gov.br/ccivil_03/leis/l9610.htm), [LGPD, arts. 6º, 15 e 16](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm) e [regras BR05, BR12, BR22, BR40 e BR46](../product/BUSINESS_RULES.md).

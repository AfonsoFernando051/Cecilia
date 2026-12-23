# 17. Fontes

Consultadas em 21/12/2026. As fontes de cada aplicativo estão ao lado dele no [benchmarking](02-benchmarking.md), com o nível de evidência.

**Limites.** Nenhum aplicativo foi instalado, nenhum vídeo foi assistido e nenhuma faixa foi ouvida. Os itens marcados "trecho" foram lidos pelo resultado da busca, não pela página inteira.

## Código e medições
- Repositório na `develop`, `74e8cfd`.
- Medições do detector no Node 22, com voz sintética. Os parâmetros estão na [auditoria](01-auditoria-tecnica.md); a DEM-109 os transforma em testes.

## Pesquisa em canto e voz

| Fonte | Lida | Usada para |
|---|---|---|
| [Retorno visual e sonoro na afinação, 47 adultos](https://pmc.ncbi.nlm.nih.gov/articles/PMC8297736) | Página | Mostrar a nota ajuda; retenção medida em uma sessão só |
| [Duração do aquecimento, 9 estudantes](https://scholarship.miami.edu/esploro/outputs/journalArticle/Quantifying-Subjective-and-Objective-Measures-of/991031578684502976) | Página | 5 a 10 minutos |
| [Trato vocal semiocluído em pessoas com disfonia](https://apps.asha.org/EvidenceMaps/Articles/ArticleSummary/5baa3e22-e96e-4b14-a922-e848d530023f) | Trecho | Não prometer efeito de saúde |
| [Critérios de classificação vocal em corais escolares](https://digitalcommons.utep.edu/dissertations/AAI1453815) | Trecho | Extensão é um critério entre vários |
| [Tessitura e escolha de repertório](https://pmc.ncbi.nlm.nih.gov/articles/PMC8786980) | Trecho | Comparar a voz com o perfil da música |
| [Campanha da Voz 2025, SBFa](https://assecom.ufersa.edu.br/wp-content/uploads/sites/24/2025/04/Campanha-da-Voz_-2025_-SBFA.pdf) | Trecho | Alteração por mais de 15 dias pede avaliação |
| [Vibrato em cantores com treino clássico](https://pmc.ncbi.nlm.nih.gov/articles/PMC9510150) | Trecho | Velocidade de 4 a 7 Hz e largura de cerca de um semitom para cada lado |
| [Vibrato em dois anos de conservatório, 15 cantores](https://researchers.mq.edu.au/en/publications/change-in-vibrato-rate-and-extent-during-tertiary-training-in-cla/) | Trecho | A regularidade da velocidade melhora com o treino |
| [Dez semanas de exercícios e alcance vocal](https://scholars.uky.edu/en/publications/does-a-systematic-vocal-exercise-program-enhance-the-physiologic-/) | Trecho | O alcance aumentou em estudantes de canto lírico; não prova o mesmo para iniciantes nem para estes exercícios |
| [Retorno visual e auditivo em adultos desafinados](https://researchconnect.buffalo.edu/en/publications/the-effect-of-visual-and-auditory-feedback-on-adult-poor-pitch-re/) | Trecho | Só o grupo com retorno visual melhorou de forma significativa |

## Áudio e licenças

| Fonte | Lida | Usada para |
|---|---|---|
| [SwiftF0](https://arxiv.org/html/2508.18440v1) | Trecho | Plano B; números do próprio autor |
| [CREPE](https://arxiv.org/pdf/1802.06182) | Trecho | Comparação com pYIN |
| [Licenças do Essentia](https://essentia.upf.edu/licensing_information.html) | Trecho | AGPL |
| [Pitchy](https://www.npmjs.com/package/pitchy) | Trecho | MIT |
| [Rubber Band](https://breakfastquay.com/rubberband/license.html) | Trecho | GPL ou comercial |
| [SoundTouch](https://www.github.com/RPCS3/soundtouch) | Trecho | LGPL 2.1 |
| [Signalsmith Stretch no Qt](https://doc.qt.io/QT-6/qtmultimedia-attribution-signalsmith-stretch.html) | Trecho | MIT |
| [Demucs em ONNX](https://pypi.org/project/demucs-onnx/) e [ressalva sobre os pesos](https://huggingface.co/Ryan5453/unblend) | Trecho | Licença em disputa |
| [expo-audio, SDK 59](https://docs.expo.dev/versions/v59.0.0/sdk/audio.md) | Trecho | Alternativa para síntese e agenda |

Licenças conferidas no npm em 21/12/2026: `essentia.js` AGPL 3, `soundtouchjs` LGPL 2.1, `@spotify/basic-pitch` Apache 2.0, `meyda`, `tone` e `onnxruntime-web` MIT. No repositório oficial: CREPE, SwiftF0, Spleeter e o código do Demucs MIT; TarsosDSP GPL 3; Oboe Apache 2.0.

## Leis
- [Lei 9.610/1998](https://www.planalto.gov.br/ccivil_03/leis/l9610.htm), direitos autorais.
- [Lei 13.709/2018](https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm), LGPD.
- Contribuição da Brasscom à consulta da ANPD sobre dados biométricos, de 01/08/2025: leitura do setor, não da autoridade.

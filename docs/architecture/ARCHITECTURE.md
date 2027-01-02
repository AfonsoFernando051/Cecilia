# Arquitetura inicial

A [visão técnica do sistema](VISAO_TECNICA.md) apresenta os componentes em uso e acompanha um repertório da publicação ao download.

## ADR-001 — Stack proposta (backend substituído pelo ADR-006; autenticação, pelo ADR-009)
Next.js web; React Native/Expo mobile; TypeScript strict; Java 21/Spring Boot; PostgreSQL/Flyway; Supabase Auth (OIDC/JWT, validar configuração); Spring Security; OpenAPI; pnpm/Turborepo; Docker; GitHub Actions; EAS. A proposta original de backend foi substituída pelo ADR-006.

## ADR-002 — Monólito modular
Módulos identity, ministries, catalog, moderation, events, setlists, liturgy, sync, entitlements. API REST /api/v1; DTOs separados de entidades; autorização no servidor; migrações versionadas; sem microsserviços. PostgreSQL full-text/trigram para busca inicial.

## ADR-003 — Cifras
ChordPro como fonte canônica; parser TypeScript compartilhado, AST com segmentos acorde/letra, renderização específica por plataforma. Transpor raiz e baixo, preservar qualidade e extensões; escolher grafia conforme tonalidade. Testar C/G, F#m7, Bb9, G7M, retorno de 12 semitons e texto malformado. Nunca inferir acordes de espaços na renderização final.

**Desenhos dos acordes (DEM-051, BR31).** O desenho no violão sai do próprio acorde, sem tabela externa nem dependência nova, em `packages/chords/src/diagram/`: `chordTones` lê o sufixo (notação brasileira e internacional) e separa as notas obrigatórias das que o violão costuma omitir; `knownShape` usa formas de referência, as abertas de C, D, G e B7 e as móveis com raiz na sexta e na quinta corda para as qualidades comuns; `searchVoicingsByPosition` procura, em cada posição da mão, a forma de menor custo com o baixo como nota mais grave, no máximo quatro dedos e uma pestana do indicador. `chordShapes` põe a de referência primeiro (ou, sem ela, a de menor custo) e as outras em seguida; `ChosenShapes` guarda a escolhida por acorde (BR86), que o `ChordShapesProvider` do `app-core` lembra por uma `ChoiceStore`. `chordDiagram` devolve `null` para sufixo que não sabe ler. `songChordDiagrams` lista os acordes da música já transposta. No `app-core`, `chordDiagramLayout` calcula a geometria comum e `describeChordDiagram` o texto do leitor de tela; web (SVG) e app (`react-native-svg`, já usado pelos ícones) só desenham.

**Riffs e dedilhados (DEM-061, BR37).** `withoutRiffs`, em `packages/chords/src/riffs/`, recebe a AST e devolve outra sem as linhas do riff, sem mudar o ChordPro guardado nem o contrato: o filtro roda no aparelho, antes da transposição, e funciona sem rede. Cada linha ganha um papel (rótulo, pauta com nome da corda, pauta sem nome, marca de parte, linha só de acordes, letra), e o trecho escondido é a pauta, mais as linhas só de acordes logo abaixo de um rótulo de riff. `tab-staff.ts` é a única definição de pauta: o importador de PDF (ADR-030) usa o mesmo `isNamedTabStaff`. A web e o app aplicam o filtro na cifra transposta do modo músico conforme a preferência `showRiffs` do `app-core`; os desenhos dos acordes saem da mesma cifra filtrada.

**Rolagem automática (DEM-065, BR38).** A regra fica em `packages/app-core/src/musician/auto-scroll.ts`: as cinco velocidades em pixels por segundo na letra de 18 px, a escala pela fonte e um teto de 100 ms por passo, para a cifra não saltar depois de uma pausa da aba. `useAutoScroll` acumula as frações de pixel (o navegador arredonda passos menores que um) e pede quadros pela porta `FrameScheduler` de `PlatformServices`, como o microfone do afinador: `browserFrames` na web e `nativeFrames` no app, criados só em `providers`; sem a porta, os controles não aparecem. O alvo da rolagem é de cada cliente. A web rola a página (`usePageAutoScroll`) e para na roda do mouse, no toque e nas teclas de rolagem fora dos controles. O app rola a `ScrollView` da cifra (`useSheetAutoScroll`), medida por `onLayout` e `onContentSizeChange`, e para em `onScrollBeginDrag`. Sem dependência nova.

## ADR-004 — Offline
Expo SQLite no mobile; IndexedDB/Dexie e service worker na web. Adaptadores de armazenamento separados. Manifesto de revisão com IDs, versões, hashes, validade e payload de cifras; baixar em staging, validar e trocar ponteiro atomicamente. Manter cópia anterior se falhar. Sincronizar ao abrir, reconectar e por ação manual. Não armazenar tokens em cache de conteúdo; mobile SecureStore e web sessão segura conforme integração. Cache segregado por conta, limpar logout. Sem edição compartilhada offline; preferências locais não precisam de resolução distribuída. Prazo de acesso offline a aprovar com licenciamento e segurança. Navegador pode remover dados; testar persistência e avisar usuário.

## ADR-005 — Liturgia
Adaptador de fonte autorizada, importação versionada, calendário brasileiro com configurações regionais, revisão editorial. Não inventar leituras ou regras. Sugestões por filtros e pontuação explicável; testes de Advento, Quaresma, Páscoa, solenidades e transferências. Fonte ainda não escolhida.

## ADR-006 — Backend em NestJS e PostgreSQL
Decisão de 2026-11-30. Adotar TypeScript com NestJS sobre Node.js 22, PostgreSQL e migrations SQL com `node-pg-migrate`. O backend fica em `backend/` no workspace pnpm. A decisão altera a stack de servidor do ADR-001 e preserva a divisão em módulos do ADR-002.

O monorepo já tem regras de domínio e contratos em TypeScript. A API reaproveita essas regras no servidor e publica um contrato REST para web e mobile. O ganho esperado é reduzir duplicação e manutenção de ferramentas. O tamanho da hospedagem depende de medição com a aplicação em uso.

O primeiro recorte da E2 validava JWTs assimétricos por JWKS de um provedor externo (substituído pelo ADR-009), mantém uma conta local por emissor e sujeito, e autoriza consultas por associação ativa. A criação de ministério, papéis, capacidades e associação inicial é atômica no PostgreSQL. As tabelas impedem que uma associação aponte para papel de outro ministério. Desde o ADR-009 o próprio backend emite os tokens. O teste de integração usa chaves locais e PostgreSQL real.

## ADR-007 — Camada de aplicação compartilhada (`packages/app-core`)
Decisão de 2026-12-01, aprovada para a jornada mobile. Web e mobile usam os mesmos hooks de sessão, ministério ativo, preferências, downloads, editor de repertório, modo músico e gestão de ministério, além da formatação de datas, calendário e mensagens em pt-BR.

O pacote depende de `chords`, `domain`, `api-client`, `design-tokens` e `sync`, com React e TanStack Query como dependências pares. Não importa DOM, Next.js, React Native nem Expo. Cada app fornece na sua raiz de composição as portas de plataforma (`PlatformServices`: cliente de dados, relógio, gerador de identificadores e hash). Telas, navegação, componentes e recursos nativos continuam em cada app.

Impacto: a lógica saiu de `apps/web` com seus testes; correções de regra passam a valer nas duas plataformas. Em troca, mudar um hook exige verificar web e mobile.

## ADR-008 — Importação de cifra em PDF
Proposta de 2026-12-05. No mobile, a opção (a) foi aprovada e implementada em 2026-12-07; falta validar em aparelho.

Nos PDFs de cifra, o formato mais comum traz os acordes na linha de cima da letra. A conversão é pura e fica em `packages/chords`. `layoutTextRuns` reconstrói as colunas a partir do texto posicionado de cada página. `convertChordSheet` põe cada acorde antes da sílaba que fica sob ele. Também reconhece rótulos de seção (`[Intro]`, `[Refrão]`, `Refrão:`), a linha `Tom:`, marcas de repetição e acordes já escritos entre colchetes. O refrão vira seção de refrão; os outros rótulos viram comentário. No `app-core`, `useChordSheetImport` aplica o limite de 5 MB e descreve o resultado em pt-BR. Cada plataforma fornece só a leitura do arquivo.

Na web, o navegador lê o arquivo com `pdfjs-dist`. O build `legacy` atende Safari anterior ao 18.2, comum em tablets antigos. A biblioteca é carregada sob demanda, num chunk separado, e o worker é um asset estático. O arquivo não sai do aparelho. O resultado só preenche o editor, e a importação pode ser desfeita até a primeira edição. A pessoa confere a prévia. O envio continua exigindo a declaração de autorização e a moderação (RF07, RF08, BR05).

Dependência: `pdfjs-dist` (Mozilla, Apache-2.0) é o leitor de PDF de referência dos navegadores. Ele informa a posição de cada trecho, necessária para alinhar os acordes. Alternativas como `pdf-parse` rodam só em Node e perdem a posição. O pacote traz `@napi-rs/canvas` como dependência opcional, usada apenas em Node.

Limites: PDFs digitalizados não têm texto e são recusados, sem OCR. Com fontes proporcionais, o alinhamento é aproximado. Antes da primeira linha de acordes ou do primeiro rótulo de seção, uma linha de tom, crédito ou afinação delimita o cabeçalho. Quando o identifica, o conversor extrai título e crédito e retira o cabeçalho da letra. Também descarta tablaturas identificadas e linhas de ruído reconhecidas. Um acorde deslocado para a segunda letra de uma palavra volta ao início dela. Em envios de músicas novas, web e mobile preenchem o título se estiver vazio e separam o crédito importado em até cinco artistas se todos os campos de artista estiverem vazios (ADR-030).

**Mobile (opção a, aprovada em 2026-12-07).** O arquivo é escolhido com `expo-document-picker`, lido em base64 com `expo-file-system` e entregue a um componente DOM do Expo (`'use dom'`), invisível, que roda o pdf.js numa WebView, na mesma thread. O texto posicionado volta ao app; a cópia que o seletor deixa no cache é apagada em seguida. Se a WebView não responder em 30 segundos, a importação falha. O laço de leitura das páginas e a conversão de coordenadas saíram da web para `packages/chords` (`readPdfRuns`), que recebe o pdf.js como porta e não depende dele.

Dependências novas no app: `expo-document-picker` e `expo-file-system` (módulos nativos: exigem novo build de desenvolvimento); `pdfjs-dist`, na versão da web; `react-dom`, `react-native-web` e `@expo/metro-runtime`, que o Expo exige para componentes DOM em app sem Expo Web.

Verificado sem aparelho: testes do app com o leitor simulado, e o bundle exportado para Android rodando num Chromium sem rede com PDFs fictícios (texto, protegido e inválido). Não verificado: o seletor, a WebView de um Android antigo, o iOS, a memória com um arquivo perto de 5 MB.

Alternativa descartada: (b) `POST /api/v1/song-imports/pdf`, com pdf.js no servidor, que faria o arquivo sair do aparelho.

## ADR-009 — Autenticação própria no backend (DEM-011)
Decisão de 2026-12-05, aprovada pelo usuário. O backend NestJS é responsável pela identidade e pelas sessões, no PostgreSQL já usado. Substitui o provedor externo (Supabase Auth, OIDC e Spring Security) do ADR-001 e a validação por JWKS do ADR-006.

**Contas e senhas.** O cadastro cria a conta de domínio (`users`) e a credencial na mesma transação. O e-mail é normalizado e único entre credenciais, garantido pelo banco. A senha tem de 8 a 128 caracteres e é guardada com Argon2id (19 MiB, 2 iterações, 1 via), pela biblioteca `@node-rs/argon2`: binários prontos, sem script de instalação e sem dependências.

**Sessões.**
- Token de acesso: JWT ES256 assinado pela API, com 15 minutos e as claims `iss`, `aud`, `sub`, `sid` e `exp`. A API reaproveita a validação com `jose` e, a cada requisição, confere se a sessão `sid` continua ativa. Assim, logout e redefinição de senha valem na hora, sem esperar o token vencer.
- Renovação: segredo opaco de 256 bits, guardado só como SHA-256, válido por 30 dias sem uso. Cada renovação o troca. Usar de novo um segredo já trocado encerra a sessão inteira.
- Concorrência: duas renovações simultâneas com o mesmo segredo geram um só sucessor. A outra recebe 409 e não encerra a sessão se chegar até 10 segundos depois da troca; nenhum token é devolvido no reuso.
- Logout encerra a sessão. Redefinir a senha encerra todas as sessões da conta.

**Web.** A API fica na mesma origem que a web (`/api/v1`, por reescrita do Next ou por proxy). Acesso e renovação vão em cookies HttpOnly, SameSite=Strict e Secure sobre HTTPS; o de renovação só é enviado às rotas de sessão. Contra CSRF: as rotas que criam ou encerram sessão por cookie exigem `Origin` permitida (`WEB_ORIGINS`), e toda operação de escrita autenticada por cookie exige também o cabeçalho `X-CSRF-Token`, conferido contra o hash guardado na sessão. Não há CORS.

**Mobile.** Os tokens trafegam no corpo e no cabeçalho `Authorization`. Só o segredo de renovação é guardado, com `expo-secure-store` (Keychain ou Keystore); o token de acesso fica em memória.

**Recuperação de senha.** Token aleatório de uso único, com 30 minutos, guardado só como hash. Um pedido novo invalida o anterior. A resposta só sai depois de o link ser entregue ao servidor de e-mail e diz quando a conta não existe (`404 account_not_found`) ou o envio falhou (`503 email_delivery_failed`), por decisão do usuário em 22/12/2026: antes era a mesma nos dois casos, e uma falha de envio ficava só no registro. O cadastro já dizia se um e-mail tem conta; o limite de tentativas por endereço e por e-mail vale para os dois. O link abre a página web de redefinição, com o token no fragmento (`#`), que não chega a servidores nem a `Referer`. O envio passa por uma porta, com adaptador SMTP (`nodemailer`) e adaptadores de teste.

**Limite de tentativas.** Contadores no PostgreSQL, por janela, com as chaves guardadas como hash: login por conta e endereço, por conta e por endereço; cadastro e recuperação por endereço e, na recuperação, também por e-mail. A resposta é 429 com `Retry-After`. O IP vem da conexão; `X-Forwarded-For` só é considerado quando o proxy está em `TRUSTED_PROXIES`.

**Modos dos aplicativos.** `demo` (padrão) continua como antes, todo em memória. `real` usa a API para a identidade e falha na inicialização se faltar configuração, sem recorrer ao mock. Nesse modo, ministérios, eventos, cifras e as demais áreas ainda não estão ligados: o app mostra a conta e avisa isso, sem exibir dados fictícios sob uma conta real. Ligar essas áreas continua na DEM-010 e seguintes. (Ministérios e eventos: ver ADR-013.)

**Referência conceitual (Petrimonium).** Adotados: acesso curto com renovação opaca rotativa guardada como hash, revogação no logout e na troca de senha, token de recuperação de uso único e comparação com hash fictício quando a conta não existe. Diferenças: Argon2id no lugar de BCrypt; o reuso encerra a sessão afetada, não todas; o token de recuperação é consumido na mesma transação que troca a senha; nenhum token vai para o log, nem em desenvolvimento; limites persistidos no banco, não em memória.

**Impacto no ADR-001.** Saem Supabase Auth e Spring Security. `AUTH_JWKS_URL` deixa de existir e entram a chave de assinatura, as origens web e o e-mail. Contas deixam de ser criadas no primeiro acesso a `/me`: só o cadastro as cria. A API passa a ser a guardiã das credenciais, com os deveres de backup, rotação de chave e resposta a incidentes que o provedor assumiria.

**Migração.** A migration só acrescenta tabelas (`user_credentials`, `auth_sessions`, `auth_refresh_tokens`, `password_reset_tokens`, `auth_attempts`). Contas, ministérios, papéis e permissões continuam ligados ao mesmo `users.id`. Não há ambiente publicado nem contas reais conhecidas. Se algum ambiente tiver contas do emissor antigo, elas permanecem, mas não entram até receber uma credencial. Não há vínculo automático por e-mail, porque isso entregaria a conta a quem não provou ter o endereço: quem administra o ambiente confirma a posse e cria a credencial sem senha, e a pessoa a define pela recuperação (ver [backend](../../backend/README.md)).

**Limitações e pendências.**
- O e-mail não é verificado no cadastro, e o cadastro informa quando o endereço já tem conta. Verificação de e-mail precisa de decisão própria.
- Uma única chave de assinatura: trocá-la invalida os tokens de acesso em uso, que são renovados em seguida.
- Sem rede, o app real não confirma a sessão. Abrir conteúdo offline depende da DEM-021 e da política da DEM-006.
- No mobile, sair sem rede apaga o segredo do aparelho, mas a sessão no servidor só expira depois. Na web, sair exige a API, porque o cookie HttpOnly não pode ser apagado pela página.
- Se a resposta de uma renovação se perder, a pessoa precisa entrar de novo.
- A sessão não tem prazo máximo: usada ao menos a cada 30 dias, continua válida.
- Linhas antigas de sessões, segredos usados, links e contadores ainda não são removidas.

## ADR-010 — O ministério é a única unidade de organização
Decisão de 2026-12-05, pedida pelo usuário. O conceito de comunidade sai do produto. Quem usa o app continua podendo participar de vários ministérios, com papéis e permissões em cada um. O campo "Local" continua sendo uma informação do evento.

**Contrato.** Mudança incompatível: `POST /ministries` recebe só `name` e recusa `community`; `Ministry` deixa de trazer o campo. Não há consumidor publicado: não existe ambiente no ar, e os apps ainda não chamam as rotas de ministério (DEM-010). OpenAPI 0.11.0.

**Banco.** A migration `1796461200000` só dá o padrão `''` à coluna `ministries.community`, para que a API possa deixar de gravá-la. Nada é apagado, e voltar a versão anterior do backend continua possível. Remover a coluna descarta dados já gravados e ficou para uma migração posterior (DEM-032), feita em 2026-12-07: a `1796475600000` remove a coluna e para enquanto houver valor não exportado.

## ADR-011 — Locais de eventos reutilizáveis
Decisão de 2026-12-05, pedida pelo usuário. Um local é só um cadastro para preencher o campo "Local" de um evento; o ministério continua sendo a única unidade de organização (ADR-010).

**Modelo.** A tabela `locations` pertence a um ministério e guarda o nome como foi digitado e uma chave de busca gerada pelo banco (`location_key`: sem caixa, acentos ou espaços repetidos), única por ministério. É a mesma regra de `locationKey` no domínio, usada pelo mock. `events.location` continua sendo o texto exibido; `events.location_id` é opcional e tem chave estrangeira composta (ministério e local), então o banco recusa vínculo com local de outro ministério.

**Contrato.** O cliente envia só o texto do local, nunca um identificador: o servidor o resolve dentro do ministério do evento. Escolher uma sugestão envia o nome dela, que leva ao mesmo registro. `GET /ministries/{ministryId}/locations?search=` exige `manage_events` e devolve até 8 locais em uso, primeiro os que começam com o texto. Nenhum campo existente mudou. OpenAPI 0.12.0.

**Gravação.** Local e evento são gravados na mesma transação: sem evento salvo, não há local novo. A unicidade no banco, com `ON CONFLICT DO NOTHING`, impede duplicatas em gravações simultâneas.

**Edição.** Mudar o texto troca o vínculo daquele evento; o formulário nunca renomeia nem apaga um local. Um local que nenhum evento usa deixa de ser sugerido, mas o registro permanece.

**Banco.** A migration `1796464800000` cria a tabela, registra um local por chave em cada ministério com a grafia mais antiga e vincula os eventos existentes, sem alterar o texto deles. A coluna é opcional, então a versão anterior do backend continua gravando eventos; os que ela gravar ficam sem vínculo e não alimentam sugestões. Desfazer a migração apaga o cadastro e preserva o texto. A função usa `normalize`, que exige banco em UTF-8.

**Limites.** Não há como corrigir a grafia de um local já registrado: uma variação só de caixa, acento ou espaço volta ao nome gravado. Renomear, juntar ou apagar locais pede uma tela própria, ainda não decidida.

## ADR-012 — Entrada com Google no app (DEM-030)
Decisão de 2026-12-05, pedida pelo usuário. Acrescenta ao ADR-009 um segundo meio de entrada, só no app Android e iOS, no modo real.

**Fluxo.** O app pede ao Google um token de identidade (ID token) destinado ao client ID Web da API e o envia a `POST /auth/token/google`. A API valida o token e abre a sessão própria: a partir daí, renovação, armazenamento seguro e logout são os do ADR-009. Nenhum token do Google é guardado, e o app encerra a sessão do Google no aparelho depois de obter o token, então a próxima entrada volta a perguntar a conta.

**Validação.** No backend, com `jose` (já era dependência) e as chaves públicas do Google: assinatura RS256, emissor `accounts.google.com` ou `https://accounts.google.com`, audiência igual a `GOOGLE_CLIENT_ID`, validade, `sub` e e-mail com `email_verified` verdadeiro.

**Conta.** Identificada só pelo `sub`, gravado em `users.auth_issuer = 'https://accounts.google.com'` e `auth_subject`, par que o banco já torna único; não há migração. O primeiro acesso cria a conta e uma credencial sem senha, que reserva o e-mail. Se o e-mail já for de outra conta, inclusive uma antiga sem credencial, a resposta é 409 `email_in_use` e nada é gravado. Não há vínculo por e-mail. Nos acessos seguintes, mudanças de nome ou e-mail no Google não alteram a conta.

**Impacto no ADR-009.**
- A entrada passa a ter um meio que depende de terceiro. Cadastro, login e recuperação por senha continuam iguais.
- Conta criada pelo Google não tem senha: o login por senha responde credenciais inválidas. "Esqueci a senha" permite definir uma, provando a posse do e-mail, e a conta passa a ter os dois meios.
- O cadastro por senha com o e-mail de uma conta Google responde `email_in_use`.
- A entrada com Google conta no limite de login por endereço.
- Cookies e web não mudam.

**Dependências novas, só no app.** `react-native-nitro-google-signin` (MIT) e a dependência par `react-native-nitro-modules`. Motivo: usa o Credential Manager no Android, que o Google indica no lugar do SDK antigo, sem custo, e consta no guia do Expo. A alternativa mais difundida, `@react-native-google-signin/google-signin`, só oferece o Credential Manager no plano pago. Risco: a biblioteca é recente e sua tabela de compatibilidade vai até o React Native 0.87, enquanto o projeto usa o 0.88; só um build nativo confirma. Ela fica atrás de uma porta, num único arquivo. Expo Go não a executa.

**Configuração.** É opcional por ambiente. Sem `GOOGLE_CLIENT_ID`, a rota responde 503 e o restante funciona. Sem client ID no app, o botão não aparece; configuração pela metade interrompe o app com a explicação. Os passos estão em [GOOGLE_SIGN_IN.md](../development/GOOGLE_SIGN_IN.md). Client IDs não são segredos; o fluxo não usa client secret.

**Limitações e pendências.**
- Um ID token interceptado pode ser reapresentado até vencer (cerca de 1 hora): o servidor não emite nonce.
- Revogar o acesso ou excluir a conta no Google não encerra sessões já abertas em Cecília.
- Não havia como vincular o Google a uma conta que já existe, nem entrar com ele na web, e o botão não levava o logotipo. **Resolvido no [ADR-029](#adr-029--google-na-web-vínculo-com-conta-existente-e-marca-dem-030).**

## ADR-013 — Modo real: ministérios e eventos pela API (DEM-010)
Decisão de 2026-12-06, ao seguir a DEM-010. Substitui o trecho do ADR-009 em que o modo real mostrava só a conta.

**Ligado.** Identidade, ministérios (membros, papéis e convites), eventos (com os locais), catálogo de músicas (busca, leitura, envio, nova versão e denúncia), repertórios (rascunho, publicação e leitura), sugestões por momento, a leitura online do pacote de uma revisão publicada, que alimenta o modo músico, e a moderação do catálogo (fila, caso, aprovação com evidência, recusa, retirada e arquivamento de denúncias). Os adaptadores HTTP ficam em `api-client`, sem dependência nova, e conferem o formato de cada resposta.

**Não ligado.** Calendário litúrgico (dia e mês) e planos. (Os downloads foram ligados na DEM-021: na web sempre, no mobile com `EXPO_PUBLIC_OFFLINE_DOWNLOADS`.) No modo real essas áreas somem da navegação e das telas; um endereço aberto direto responde "Ainda não disponível". Nada fictício aparece para uma conta real. `useFeatures` em `app-core` diz o que a fonte de dados atende, para ligar uma área por vez. (O calendário foi ligado pelo ADR-023, e os planos, pelo ADR-046.)

**Requisições em nome da conta.** Cada adaptador de sessão envia as requisições privadas: no app, com o token de acesso; na web, com os cookies e `X-CSRF-Token` nas escritas. Um 401 renova o acesso uma vez e repete o pedido, o que é seguro porque a recusa acontece antes de qualquer efeito. Se a renovação for recusada, a sessão avisa (`onEnded`) e o app volta à tela de entrada sem os dados da conta.

**Contrato.** A API não mudou. O cliente passa a tratar 412 (evento alterado por outra pessoa) como conflito.

**Telas.** O onboarding exige sessão e mostra a conta em uso, com a saída, para quem ainda não participa de um ministério. A tela de conta do modo real, que só avisava o que faltava, deixa de existir.

**Limites.** Sem calendário litúrgico (DEM-005), o repertório de uma missa mostra todos os momentos, inclusive o Glória, e as sugestões consideram só o momento. A moderação aparece só para contas de moderação, marcadas no banco (`users.is_moderator`); não há tela para conceder esse papel, e o servidor recusa quem não o tem. Sem rede, o app real não abre dados já vistos (DEM-021). Listas não têm paginação, como na API. Ao ser encerrada pelo servidor, a sessão não limpa downloads locais, o que a DEM-021 e a DEM-020 vão tratar.

## ADR-014 — Registro das autorizações de uso (DEM-004)
**Substituída pelo [ADR-036](#adr-036--sem-registro-de-autorização-por-música-dem-047)** em 13/12/2026: o registro, os usos concedidos e a atribuição pública foram retirados. O texto abaixo é o histórico.

Decisão de 2026-12-06, sobre o modelo definido em 05/12/2026 ([decisões](../product/DECISIONS.md)): cada versão publicada tem a autorização de quem a cedeu, registrada pela moderação.

**O que se registra ao aprovar.** Quem autorizou; onde está a autorização escrita (evidência, nunca pública); a atribuição exigida; o território; o prazo (uma data de validade ou "sem prazo", escolhido de forma explícita); e os usos concedidos. A exibição de letra e cifra é a base da publicação, e a moderação a confirma. Transposição, cópia offline e exportação em PDF são concedidas à parte.

**O que o servidor faz com o registro.**
- Recusa aprovar sem algum campo, sem confirmar a exibição, com território fora do formato ou com validade já vencida.
- Aceita a aprovação por quem enviou a cifra, com o mesmo registro de autorização (BR22). O caso de moderação informa que a cifra é de quem a consulta (`ownSubmission`), e as telas mostram um aviso junto ao formulário.
- A cópia offline é entregue só se foi concedida e não venceu: o pacote pedido para download (`?purpose=download`) deixa de fora as versões sem essa concessão. A leitura online do mesmo pacote só exige a exibição.
- Gravar o rascunho de um repertório com tom diferente do original exige a concessão de transposição. Um item que já estava no rascunho com aquele tom continua, como já acontece com músicas retiradas.
- A exportação em PDF usa as autorizações vigentes por versão e inclui a atribuição pública. Veja a seção sobre exportação de repertório.
- A atribuição acompanha a versão e aparece na tela da música. A moderação vê o registro inteiro no caso.

**O que só é registrado, por falta de decisão ou de funcionalidade.**
- Território: o servidor não sabe em que país a pessoa está.
- O que acontece com uma cifra quando a autorização vence, fora da cópia offline.
- O prazo de validade do download pelo menor prazo das músicas (DEM-006), que pede o armazenamento no aparelho (DEM-021).

**Registros anteriores.** A migration só acrescenta colunas. Quem foi aprovado antes mantém o que tinha: exibição e a cópia offline que a confirmação de então cobria, sem transposição nem PDF, que não foram concedidos. Os campos novos ficam vazios nesses registros, e o banco passa a exigi-los em todo registro novo. Uma versão publicada sem registro só tem a exibição.

**Contrato.** Mudança incompatível em `POST /moderation/submissions/{id}/decision`: `coversUse` dá lugar ao registro. Não há consumidor publicado. OpenAPI 0.14.0.

**Pendências.** Obra em domínio público, em que se confere a versão usada (arts. 14 e 45), e as primeiras autorizações, que dependem de terceiros.

## ADR-015 — Validade da cópia offline (DEM-021)
Decisão de 2026-12-06, sobre a política de validade aprovada em 05/12/2026 ([DEM-006](../product/DECISIONS.md)). É a primeira etapa da DEM-021; o armazenamento persistente vem em outra ADR.

**O servidor define o prazo.** O pacote offline informa `manifest.validUntil`: 7 dias depois do pedido, limitados ao fim do dia (UTC) do menor prazo entre as autorizações das músicas que podem ficar no aparelho. A regra é `offlineValidUntil`, do domínio, que o servidor e o mock usam. As músicas deixadas de fora do download não entram na conta.

**O aparelho cumpre o prazo.** A cópia guarda `validUntil`. Até o último instante ela abre sem rede. Depois, não abre: o modo músico lê do servidor e, sem rede, mostra o bloqueio com a data do vencimento; a tela de downloads mostra "Cópia vencida" e oferece renovar. Renovar é baixar de novo, o que traz um prazo novo e pode ser feito antes do vencimento. Uma data que não pode ser lida conta como vencida, e o adaptador HTTP recusa um pacote sem data válida.

**Limite conhecido.** Quem decide é o relógio do aparelho: quem o atrasa mantém a cópia aberta, e sem rede nada impede isso. A revogação continua valendo na próxima conexão (BR12).

**Ponto de extensão.** `PlatformServices.offlineStore` permite a cada plataforma dizer onde guarda as cópias. Sem ele, ficam em memória (modo demonstração).

**Contrato.** OpenAPI 0.15.0: `manifest.validUntil` passa a ser obrigatório na resposta. Mudança compatível para quem ignora o campo.

**Falta na DEM-021.** O armazenamento persistente e o SHA-256 real foram feitos na ADR-016. Faltam: sincronização na abertura e na reconexão (revisão nova, acesso revogado); abrir sem rede com a identidade guardada; o app web carregar sem rede; e o aceite em modo avião, que no mobile exige aparelho ou emulador.

## ADR-016 — Cópias offline no aparelho (DEM-021, etapa 2)
Decisão de 2026-12-06, sobre a ADR-004 e a ADR-015. Vale para a web; o mobile segue a mesma porta na etapa seguinte.

**Onde ficam.** A porta `OfflineStore` ganhou `list` e o horário do download (`downloadedAt`). A web a implementa sobre o IndexedDB do navegador, sem biblioteca. `stage` grava numa área temporária e `commit` a promove numa única transação: uma queda no meio nunca deixa meia cópia, e o que sobra de um download interrompido não aparece. Os casos que todo adaptador cumpre estão em `@missa/sync/testing`, para o SQLite do mobile rodar os mesmos.

**Uma base por conta.** O app abre o armazenamento da conta que está em tela (`missa-offline-<id>`) e nenhum quando não há conta. Assim, outra pessoa que entra no mesmo aparelho, mesmo depois de a sessão terminar sem sair, não vê as cópias da anterior. Sair da conta apaga as cópias dela e só as dela. Se a sessão termina sem sair, as cópias ficam e continuam valendo pelo prazo da ADR-015.

**Ao abrir.** O app lê as cópias da conta no aparelho e mostra cada uma como baixada, com o prazo. O modo músico espera essa leitura antes de decidir entre a cópia e o servidor.

**SHA-256 de verdade.** O servidor entrega o SHA-256 de cada cifra, e o aparelho o confere antes de instalar. `sha256Hex`, em `@missa/sync`, é síncrona e sem dependência, e os testes a comparam com o SHA-256 da plataforma, inclusive com acentos, símbolos e fronteiras de preenchimento. A demonstração continua com o hash do protótipo.

**Opção de build (removida em 06/12/2026).** Os downloads do modo real ficavam atrás de `NEXT_PUBLIC_OFFLINE_DOWNLOADS=true` até o aceite passar. O [e2e de aceite](../../apps/web/e2e-real/offline-acceptance.spec.ts) fecha o navegador de verdade, reabre sem rede, navega, transpõe, bloqueia a cópia vencida e preserva a cópia diante de uma atualização adulterada; com ele verde, a opção saiu e o modo real sempre guarda cópias no IndexedDB. O aceite em aparelhos e em outros navegadores segue pendente (DEM-024).

**Dependência.** `fake-indexeddb` (desenvolvimento, web), para testar o adaptador com as transações reais do IndexedDB.

**Limites.** As cópias ficam em claro no armazenamento do navegador, como qualquer cache; quem controla o aparelho as lê. O navegador pode apagá-las por falta de espaço, e ainda não pedimos armazenamento persistente nem avisamos a pessoa (ADR-004). Sem rede, o app precisava saber quem é a conta; isso veio na [ADR-017](#adr-017--identidade-offline-e-entrada-pelas-cópias-do-aparelho-dem-021-etapa-4).

**Falta na DEM-021.** Armazenamento SQLite no mobile; sincronização na abertura e na reconexão (revisão nova, acesso revogado); o app web carregar sem rede; e o aceite em modo avião. A identidade offline foi feita na ADR-017.

## ADR-017 — Identidade offline e entrada pelas cópias do aparelho (DEM-021, etapa 4)
Decisão de 2026-12-06, sobre a ADR-004, a ADR-015 e a ADR-016. Vale para a web; o mobile segue a mesma porta na etapa do SQLite.

**O problema.** Sem rede, `GET /me` falha e o app não sabe quem é a conta. Sem conta não há base de cópias para abrir (uma por conta, ADR-016), e o shell do app não abre porque depende dos ministérios do servidor.

**O que o aparelho lembra.** `rememberIdentity`, em `@missa/api-client`, decora a sessão e guarda só `id`, `displayName`, `email` e `isModerator`, numa porta `IdentityStore`. Nunca guarda token, cookie ou senha. A web a implementa sobre o `localStorage` (`missa-identity`), valida o formato ao ler e descarta o que não for o esperado.

**Quando vale a identidade lembrada.** Só quando `GET /me` não alcança o servidor (rede ou erro do servidor). Se o servidor responde que ninguém entrou, a identidade é apagada. Entrar, criar conta e entrar com Google gravam. Sair apaga, depois de o servidor confirmar. Uma sessão que termina (`onEnded`) apaga antes de avisar o app. Uma falha do próprio armazenamento é tolerada: o app volta a depender da rede, sem quebrar.

**Falha ao apagar e resposta atrasada (30/12/2026).** Se o aparelho não apaga a conta, o adaptador grava um valor vazio por cima. Se nem isso funciona, ou se a conta nova não pode ser gravada, a anterior não volta enquanto o app estiver aberto. A resposta de um `GET /me` feito antes de entrar ou sair é descartada. Na conta excluída, a identidade é apagada antes das cópias, e a falha de uma não impede a outra.

**Só no modo real.** A composição lembra a identidade no modo real, onde há cópias (ADR-016). Na demonstração, nada é lembrado.

**Entrada sem rede.** Quando o shell não abre por falta de conexão, a mensagem de erro oferece "Abrir as cópias deste aparelho", que leva a `/offline`. Essa tela fica fora do shell e lê só o aparelho: lista os repertórios baixados (título, revisão, validade), abre o modo músico dos que valem e, nos vencidos, pede conexão para renovar (ADR-015). O título do evento passou a ser guardado com a cópia (`eventTitle`) para essa lista não consultar o servidor.

**Limites conhecidos.**
- A identidade lembrada pode estar velha: a pessoa pode ter perdido acesso ou a conta ter mudado. O servidor continua decidindo; ao reconectar, `GET /me` e a API revalidam. O `isModerator` lembrado só define o que aparece na tela, nunca o que o servidor aceita.
- O `localStorage` guarda nome e e-mail em claro, como o restante do navegador; quem controla o aparelho os lê.
- Sem rede o modo músico só lê; as escritas seguem exigindo conexão.
- Sair sem rede não é possível: a saída depende do servidor, e a identidade fica até ela se confirmar.
- Se o aparelho recusa apagar e também gravar, a identidade antiga continua nele e pode reaparecer sem rede depois de reiniciar o app. As cópias offline são apagadas à parte, ao sair.

**Entrada sem rede no navegador.** A ADR-020 acrescenta o service worker para carregar o aplicativo sem rede. O aceite em modo avião em aparelho continua pendente.

**Mobile.** O adaptador de identidade usa `SecureStore` quando a composição recebe um armazenamento de cópias. O adaptador de cópias usa `expo-sqlite` do SDK 58 para persistência nativa e transações exclusivas. Cada conta tem um arquivo, e a cópia temporária vira atual na mesma transação em que sai da área temporária. O contrato de armazenamento roda no Jest com o SQLite do Node e os tipos de Node do catálogo do workspace.

**Composição mobile.** Em Android e iOS, `EXPO_PUBLIC_OFFLINE_DOWNLOADS=true` liga o SQLite no modo real. Uma conta reconhecida que não consegue carregar os ministérios por falha de rede ou servidor vê as cópias do aparelho. Cópias vencidas ficam na lista sem ação de abrir. O retorno ao primeiro plano e os eventos de conectividade do `expo-network` disparam a conferência pelo mesmo caso de uso da web. O módulo Expo fornece os eventos nativos no Android e iOS. Os avisos de cópia removida aparecem acima da tela atual.

**Falta na DEM-021.** Executar o aceite em modo avião em aparelho e remover as opções de build após a validação.

## ADR-018 — Clean Architecture no monorepo e no backend
Decisão de 2026-12-06, sobre a ADR-002, a ADR-006 e a ADR-007. Não muda rotas, respostas, SQL nem comportamento, e não adiciona dependências.

**O problema.** Os serviços do backend misturavam regra de aplicação com detalhes: lançavam exceções HTTP do NestJS, recebiam `Database` e a transação (`tx`) por parâmetro, chamavam `node:crypto` e `new Date()` diretamente e importavam serviços de outros módulos pela classe concreta. Testar um caso de uso exigia banco e HTTP. As camadas da seção 4 dos [padrões de engenharia](../development/ENGINEERING_STANDARDS.md) não eram verificadas, e as regras de import sobre bibliotecas (React, Next.js, Expo fora dos apps) nunca disparavam: o `exclude` do dependency-cruiser tirava do grafo `node_modules` e tudo o que estivesse numa pasta `dist/`.

**A regra de dependência.** O código-fonte só aponta para dentro: detalhes (framework, banco, HTTP, bibliotecas) dependem de políticas (casos de uso, domínio), nunca o contrário. No monorepo:

| Círculo | Onde fica |
|---|---|
| Entidades (regras puras) | `packages/chords`, `packages/domain` |
| Casos de uso | `backend/src/<módulo>/application`; nos clientes, `packages/sync` (puro) e `packages/app-core` (ADR-007) |
| Adaptadores de interface | `backend/src/<módulo>/api` (controllers) e `infrastructure` (PostgreSQL, `argon2`, `jose`, SMTP, `node:crypto`); nos clientes, `packages/api-client` (portas em `src/ports.ts`, adaptadores em `src/http` e `src/mock`) |
| Frameworks e composição | `backend/src/<módulo>/<módulo>.module.ts`, `app.ts`, `main.ts`; `apps/web` e `apps/mobile` (Next.js, Expo, IndexedDB, SQLite) |

**Backend: um módulo por funcionalidade, quatro partes.**
- `application/`: casos de uso em classes simples, sem decorators, e as portas (`ports.ts`) que eles precisam. Não importa NestJS, `pg`, `zod`, `node:*` nem outra biblioteca instalada. Do monorepo, só `@missa/domain`, `@missa/chords` e os tipos públicos de `@missa/api-client`. Lança `ApplicationError`.
- `infrastructure/`: adaptadores das portas (`Postgres*`, `Argon2Passwords`, `JoseAccessTokens`, `SmtpMailer`, `NodeSecrets` e outros). O SQL fica aqui.
- `api/`: controllers, guards, cookies e schemas `zod`. Validam a entrada, chamam o caso de uso e formatam a resposta. Não acessam `infrastructure` nem o banco.
- `<módulo>.module.ts`: a composição. Liga cada porta ao adaptador com `useFactory` e exporta só o que outros módulos podem usar; `index.ts` é a API pública.

**Núcleo comum (`backend/src/kernel`).** `ApplicationError` (tipos `invalid`, `unauthenticated`, `forbidden`, `not-found`, `conflict`, `precondition-failed`, `precondition-required`, `too-many-attempts`, `unavailable`) e `TooManyAttempts` (com `retryAfterSeconds`). As portas `Clock`, `Ids`, `Transactions` e `ErrorLog`, com `SystemClock`, `RandomIds` e `NestErrorLog`. Um filtro global (`ApplicationErrorFilter`) traduz o erro para a mesma resposta HTTP de antes, inclusive o 429 com `Retry-After`; um teste compara cada tradução com a exceção do NestJS que ela substitui.

**Transações sem `tx`.** `Database` implementa `Transactions.run(work)` com `AsyncLocalStorage`: toda consulta feita durante `work`, por qualquer repositório e de qualquer módulo, entra na mesma transação. Um `run` dentro de outro junta-se ao de fora, sem SAVEPOINT: uma falha de dentro capturada pelo de fora não desfaz o que foi gravado. Assim, o caso de uso decide onde a transação começa e termina, e os repositórios não recebem a conexão. Trabalho disparado sem `await` herda o contexto e pode durar mais que a transação; por isso ela é marcada como encerrada antes de a conexão voltar ao pool, e esse trabalho passa a consultar fora dela. Sem isso, uma consulta tardia podia cair na transação de outra requisição, e um teste reproduz o caso.

**Entre módulos.** O caso de uso declara, na própria `application`, a porta de que precisa (por exemplo `MinistryAuthorization` em eventos, `CatalogVersions` em repertórios). A composição liga essa porta à classe pública do outro módulo. Nenhum caso de uso importa outro módulo; a dependência fica visível no `*.module.ts`.

**Verificação automática** (`pnpm deps:check`):
- `backend-application-framework-free`: `application` não importa biblioteca instalada nem módulo do Node. Os testes ao lado (`*.test.ts`) podem importar o `vitest`.
- `backend-application-inward`: `application` só importa a própria `application` e `kernel/application`.
- `backend-application-shared-core-only`: dos pacotes, só `domain`, `chords` e o índice de `api-client`.
- `backend-application-contract-types-only`: de `api-client`, só tipos (`import type`); erros, chaves de cache e o resto do código de cliente não entram no servidor.
- `backend-api-not-to-infrastructure` e `backend-infrastructure-not-to-api`.
- `pure-packages-no-io`: `chords`, `domain` e `sync` não importam biblioteca instalada nem módulo do Node.
- `app-core-no-adapter-runtime`: `app-core` não importa em execução os adaptadores de `api-client` (`http`, `mock`); só os tipos.
- O `exclude` agora só tira as saídas de build do próprio workspace (`^(apps|backend|packages)/<pacote>/dist/` e semelhantes). Antes, ele tirava `node_modules` inteiro, e um padrão solto `/dist/` também escondia as bibliotecas publicadas em `dist/` (`jose`, `nodemailer`, `next-themes`, parte do `next`). As bibliotecas entram no grafo como folhas, sem serem percorridas. Arquivos de sonda confirmaram que `jose`, `nodemailer` e um import de execução de `api-client` em `application` são barrados; nenhuma violação existente apareceu.

**Testes.** Os testes HTTP em `backend/test` continuam cobrindo SQL, travas e respostas. Deles só mudaram caminhos de import e, em `session-cookies.test.ts`, o construtor, que passou a receber os segredos. Casos de uso novos ou alterados ganham teste unitário ao lado do código, com portas falsas em memória; `events/application/events.test.ts` é o modelo. As portas falsas do núcleo (`RecordingTransactions`, `FixedClock`, `SequentialIds` e `refusalOf`) ficam em `kernel/application/fakes.ts`; as de um módulo, no `fakes.ts` da `application` dele, quando mais de um teste as usa. `pnpm --filter @missa/backend test` roda os testes que não precisam de banco e entra no `pnpm verify`; `test:integration` roda todos contra o PostgreSQL. Um teste de integração cobre as transações do `Database`, inclusive transações simultâneas e trabalho que dura mais que a transação.

**Limites conhecidos.**
- Os casos de uso usam os tipos de `@missa/api-client` (como `SongDetail`) como forma de saída. É uma concessão: o contrato HTTP é compartilhado e versionado, e copiá-lo criaria tipos paralelos.
- Alguns repositórios devolvem o relógio do banco (por exemplo, nas sessões e nos convites), porque os instantes comparados foram gravados por ele. Nesses casos, a porta `Clock` não é usada de propósito.
- Nos apps, a regra de composição (só `providers/` cria o adaptador de `api-client`) é de revisão, não automática. As telas de entrada e as ferramentas da demonstração importam `demoUsers` do mock: são dados do modo demonstração e não escolhem adaptador.
- Têm teste unitário os casos de uso com mais caminhos: eventos, sessões, limite de tentativas, convites, membros, revisão da moderação, repertórios e pacote offline. Os demais (catálogo, redefinição de senha, autenticação, sugestões litúrgicas, criação de ministério e o restante da moderação) só mudaram de lugar e seguem cobertos pelos testes HTTP; o teste unitário deles está pendente.
- `config.ts` importa o tipo `AttemptLimits` direto de `identity/application/attempt-limiter`, e não do `index.ts` do módulo: o módulo importa a configuração, e passar pelo `index.ts` criaria um ciclo. A dependência aponta para dentro, e a regra de API pública dos módulos não cobre os arquivos soltos em `src/`.

## ADR-019 — Conferência das cópias com o servidor (DEM-021, etapa 3)
Decisão de 2026-12-06, sobre a ADR-004, a ADR-015, a ADR-016 e a ADR-017. O PRD não dizia se uma revisão nova é baixada sozinha ou só avisada; o usuário decidiu em 06/12/2026: **baixa sozinha**, e a conferência bem-sucedida **renova a validade** ("7 dias desde a última autorização online", DEM-006). Quando o servidor deixa de entregar uma música da cópia, **a cópia inteira é apagada**, com aviso.

**Quando.** Ao abrir o app, depois de ler as cópias da conta, e quando a plataforma avisa pela porta `PlatformServices.syncTriggers`: na web, o evento `online` do navegador; no mobile, a conexão e o primeiro plano (etapa do mobile). Uma conferência por vez; um pedido feito durante ela gera uma nova ao final. Sem rede nada acontece, e o app não cai.

**Como.** Para cada cópia, o app pede `GET /events/{id}/offline-manifest?purpose=download`, a única consulta que responde com autoridade sobre acesso, revisão e conteúdo. Não há rota nova nem mudança no OpenAPI. O custo é o pacote (só texto) de cada cópia a cada conferência; um pedido só do manifesto fica como otimização, se a medição pedir.

**Veredito.** `judgeCopy`, em `@missa/sync`, compara o manifesto da cópia com o do servidor:
- `current` (mesma revisão e mesmas músicas): reinstala, o que renova a validade; o prazo novo é o que o servidor der, mesmo se mais curto.
- `superseded` (revisão mais nova, ou o servidor entrega mais do que a cópia guardou): instala a nova de forma atômica.
- `withdrawn` (o servidor deixou de entregar algo que a cópia tem, na mesma revisão): apaga a cópia e avisa. Uma revisão nova já troca tudo, então não é retirada.
- `ahead` (a cópia é mais nova que o servidor, por exemplo após restaurar um backup): não faz nada.

**Falhas.**
- 403: acesso retirado. Apaga a cópia (armazenamento e tela) e avisa. O 404 não conta, porque também responde uma rota fora do ar; se o evento foi apagado, a cópia fica até a pessoa removê-la.
- Rede, 5xx, 401, 404, 429 e qualquer erro não reconhecido: não provam nada; a cópia fica como estava, sem aviso.
- Hash que não confere, falta de espaço ou falha na troca: a cópia anterior continua, e a tela mostra a falha com a revisão anterior ainda disponível (ADR-004).
- A cópia só é apagada depois de o armazenamento confirmar; se não conseguir, tenta na próxima conferência e não avisa antes.

**Escritas serializadas.** `createExclusive` faz a conferência, "remover" e a limpeza da conta escreverem uma por vez, e a conferência confere se a cópia ainda existe antes de agir. Sem isso, uma renovação em andamento terminava depois do logout e trazia a cópia de volta (RF23); um e2e achou a corrida, e testes determinísticos a reproduzem. A conferência ignora eventos que a pessoa está baixando, e o que chega depois de trocar de conta é descartado.

**Avisos.** O provedor guarda a lista de cópias apagadas (`notices`); a web mostra um aviso acima de qualquer tela, inclusive a das cópias sem rede, com "Entendi". Os textos ficam em `@missa/app-core` (`describeCopyNotice`), para o mobile usar os mesmos.

**Correções no caminho.** O download manual com acesso revogado só zerava a tela, e a cópia voltava ao reabrir; agora também a apaga do aparelho. `installRevision` trata a falha do `commit` como falha de armazenamento e limpa a área temporária. A leitura local do modo músico passou a perceber a renovação da mesma revisão.

**Limites.**
- A pessoa só vê o aviso se o app estiver aberto na conferência: o aviso não é guardado, e depois disso o repertório aparece como "ainda não baixado".
- Um evento apagado (404) não remove a cópia sozinho; ela continua até vencer ou ser removida pela pessoa.
- Não há ação manual de "verificar agora" (a ADR-004 a prevê); entra se a pesquisa de uso pedir.
- Em 06/12/2026, os downloads manuais passaram a compartilhar a fila de escrita com a limpeza do logout. Uma escrita iniciada termina antes da limpeza. Respostas de downloads anteriores à limpeza são descartadas se ainda não começaram a gravar, conforme o teste de regressão de RF23.
- A conferência no mobile e o aceite em modo avião seguem pendentes.

## ADR-020 — Entrada web para repertórios sem rede (DEM-021)

Implementação da ADR-004, com a opção de build da ADR-016. Um service worker na web guarda o documento público de `/offline` e os recursos estáticos do mesmo build. O service worker só usa o documento guardado na falta de rede e redireciona a entrada principal para essa rota. O modo músico aberto por essa tela usa o mesmo documento para qualquer repertório, identificado pela URL. As APIs, a sessão e as cifras ficam fora do Cache Storage. As cifras continuam segregadas no IndexedDB por conta e sujeitas à validade da cópia. A instalação é por build e exige uma visita online em contexto seguro (HTTPS ou localhost). Se o navegador impedir ou apagar o cache, a entrada offline precisa ser instalada novamente com conexão. O aceite em modo avião em aparelho segue pendente.

## ADR-021 — O que o service worker guarda e a proteção do armazenamento (DEM-021)
Decisão de 2026-12-06, sobre a ADR-016 e a ADR-020. Registra as regras que o service worker já cumpre e as testa, e acrescenta o pedido de armazenamento persistente.

**O que entra no Cache Storage.** Só os documentos públicos de `/offline`, de `/tuner` (o afinador, desde a ADR-033) e de `/metronome` (desde 21/12/2026, BR55), os arquivos `/_next/static/` que eles referenciam e o processador do afinador, `/tuner-worklet.js`, buscados sem credenciais. Tudo entra junto ou nada entra. **Nunca** `/api/v1`, a sessão, as cifras ou qualquer coisa de uma conta: o service worker ignora tudo que não seja essa entrada e esses arquivos. As cifras ficam só no IndexedDB, por conta, sob a validade da cópia (ADR-016). O comportamento do worker é testado num escopo de worker simulado ([offline-worker.test](../../apps/web/src/features/downloads/offline-worker.test.ts)).

**Sair da conta.** Como o Cache Storage não guarda nada pessoal, sair não precisa limpá-lo. O e2e [downloads.spec](../../apps/web/e2e-real/downloads.spec.ts) confere, antes e depois de sair, que o cache só tem `/offline`, `/metronome`, `/tuner`, `/tuner-worklet.js` e `/_next/static/`. Se um dia o service worker passar a guardar algo por conta, a limpeza no logout entra na mesma mudança.

**Treino vocal sem rede (DEM-107, 21/12/2026).** `/vocal` continua atrás da sessão e não entra no cache. Sem rede, o service worker leva `/vocal` e os endereços dentro dele para `/offline?vocal=…`: a entrada já guardada abre a lista, os exercícios, as trilhas e a extensão, e os links entre eles ficam nela. O evento do endereço se perde, porque a volta a ele depende do servidor. O cache não ganha nenhum documento nem dado de conta; o documento de `/offline` passa a referenciar também o código do Treino vocal, e `/tuner-worklet.js`, que ouve a voz, é guardado mesmo no build sem afinador. Foi descartado tornar `/vocal` público como o afinador: exigiria tirá-lo do shell com sessão e guardar mais documentos. Como na leitura das cópias, é preciso ter entrado na conta naquele navegador. Aceite em [vocal-offline.spec](../../apps/web/e2e-real/vocal-offline.spec.ts).

**Modo músico sem rede.** A rota `/offline` é um documento estático que lê o evento na URL (`/offline?event=…`) e abre a cópia do IndexedDB. Não há uma página por repertório para guardar, e o `/play/[eventId]` online não é usado offline.

**À mão, não Serwist.** O service worker tem cerca de 80 linhas: instala o documento, apaga as versões antigas de cache e responde à navegação e aos arquivos estáticos. Uma biblioteca de precache (Serwist, Workbox) traria geração de manifesto, estratégias de cache de runtime e uma dependência que acompanha as versões do Next, para guardar um documento e seus arquivos. O risco que ela reduz (mapear cada rota do build) não existe aqui, e o que ela amplia (cache de runtime) é justamente o que não queremos. Reavaliar se o app passar a precisar de mais rotas offline.

**Armazenamento persistente.** O IndexedDB é "melhor esforço": o navegador pode apagá-lo com o aparelho cheio. Quando a tela de downloads abre com uma cópia no aparelho, ou logo depois de um download, ela pede `navigator.storage.persist()` (o Chrome decide por engajamento; o Firefox pode perguntar, e a pergunta pode se repetir a cada visita enquanto a pessoa não responder). O aviso de recusa só aparece nessa tela; quem entra direto por `/offline` não o vê. Se o navegador recusa, a tela avisa que ele pode apagar as cópias e pede que a pessoa confira o repertório antes da missa. Falta do recurso ou erro não geram aviso, porque não provam recusa. Ver `requestPersistentStorage` em `apps/web/src/features/downloads/persistent-storage.ts`.

**Privacidade.** Sem a opção de build, todo login do modo real deixa nome, e-mail e id da conta no `localStorage` (ADR-017), apagados ao sair ou quando o servidor diz que não há sessão. Em computador compartilhado, quem não sair da conta deixa esses dados no navegador.

**Limites.** Safari pode apagar dados de sites sem uso por cerca de sete dias, mesmo com `persist()`. A validade de 7 dias (DEM-006) acompanha isso, mas a cópia pode sumir antes de vencer; o aceite em Safari e Firefox segue no [roteiro manual](../development/OFFLINE_ACCEPTANCE.md).

## ADR-022 — Exclusão de conta (DEM-020)
Decisão de 2026-12-07, sobre a ADR-009, a ADR-013, a ADR-017 e a política aprovada em [DECISIONS.md](../product/DECISIONS.md).

**Pedido.** `POST /me/deletion`, autenticado. Conta com senha confirma a senha, com o mesmo limite de tentativas do login; conta só do Google não tem senha a confirmar. Na mesma transação: os vínculos ativos com ministérios são suspensos, os links de redefinição são inutilizados, todas as sessões são revogadas (`account-deletion`) e fica registrado o prazo de 15 dias. Um pedido repetido mantém o prazo.

**Último administrador (BR02).** O pedido é recusado (`409 last_administrator`) se a conta for a única administradora ativa de um ministério em que há outras pessoas, contando quem pediu exclusão e ainda pode voltar. Quem é o único membro pode sair; os convites pendentes desse ministério são revogados, para ninguém entrar num ministério sem quem o administre. Os dados ficam preservados. Consequência: se a outra pessoa do ministério pediu exclusão primeiro, quem administra só consegue pedir depois de ela ser eliminada ou de convidar outra pessoa para administrar. Vale quando as duas administram juntas e quando a outra não administra.

**Desfazer.** Entrar de novo dentro do prazo, por senha ou Google, cancela o pedido e devolve os vínculos suspensos. Quem administra pode remover o membro durante o prazo, e a remoção vale mesmo que a pessoa volte. Vencido o prazo, o login é recusado, ainda que a eliminação não tenha rodado.

**Concorrência.** Pedido, login e eliminação travam a linha da conta antes de qualquer outra coisa. Assim não sobra sessão aberta numa conta marcada para exclusão, nem há impasse entre login e eliminação.

**Eliminação.** Vencido o prazo, o backend apaga a credencial e os links de redefinição e deixa o registro da conta sem dados pessoais (`Conta excluída`, sem e-mail nem identificador externo). Autoria em repertórios, eventos, músicas, autorizações e moderação continua apontando para esse registro vazio. Roda ao iniciar o backend e a cada hora, uma conta por transação; a falha numa não segura as outras. A mesma rotina apaga os contadores de tentativas antigos, cujas chaves derivam de e-mails e endereços.

**Aviso por e-mail (08/12/2026).** Aceito o pedido, a conta recebe uma mensagem com o prazo, como desistir e o que fazer se não foi ela. O envio acontece depois da resposta: uma falha não desfaz o pedido e é registrada sem o endereço. Como o cadastro não confirma o e-mail, o aviso é limitado a 3 por hora para cada endereço; acima disso o pedido vale, sem mensagem.

**Nos aparelhos.** A renovação de uma sessão revogada pela exclusão responde `401 account_deleted`. O app então apaga as cópias offline e a identidade lembrada daquela conta. Quem pede a exclusão apaga na hora, como ao sair. Aceito o pedido, o backend também retira os cookies de sessão, e a web abre a página pública como documento novo: uma navegação interna seria atravessada pela guarda de rotas, que leva à entrada.

**Fronteira entre módulos.** O caso de uso fica em `identity`, que não pode depender de `ministries` (que já depende dele). `identity` declara a porta `AccountMemberships`, `ministries` a implementa com o SQL das próprias tabelas, e `account-memberships.module.ts` liga as duas na composição da API. A regra do administrador é a do domínio (`leavesOthersWithoutAdmin`).

**Limites.**
- O aviso do pedido não é reenviado se a entrega falhar, e não há aviso quando os dados são eliminados.
- A eliminação acontece na primeira rodada depois do prazo: até uma hora depois dos 15 dias, ou mais se o backend estiver parado. A hospedagem precisa manter ao menos uma instância ligada (DEM-012).
- Durante o prazo, o membro suspenso não aparece na lista de membros; para removê-lo pela tela é preciso esperar ele voltar.
- Num aparelho cuja sessão já venceu, o app não recebe o aviso e as cópias antigas ficam guardadas, sem conta que as abra. O mesmo vale se apagar falhar no aparelho que pediu.
- Sessões encerradas continuam no banco, sem nome nem endereço; são elas que avisam os aparelhos. Não há rotina que as apague.
- Os registros de acesso (6 meses), a expiração de backups (30 dias) e o prazo das evidências (5 anos) dependem do ambiente (DEM-012) ou de rotina ainda não escrita.
- O texto das denúncias e as evidências de autorização podem conter nome da pessoa e são mantidos pelo prazo das evidências.

## ADR-023 — Calendário litúrgico calculado (DEM-005, DEM-017)
Decisão de 2026-12-07, sobre a ADR-005, conforme a aprovação registrada em [DECISIONS.md](../product/DECISIONS.md): calcular o calendário antes da resposta da CNBB, sem textos litúrgicos.

**Fontes.** [Normas Universais sobre o Ano Litúrgico e o Calendário](https://www.liturgyoffice.org.uk/Calendar/Info/GNLY.pdf) (tempos, precedência e transferências); [Instrução Geral do Missal Romano](https://www.vatican.va/roman_curia/congregations/ccdds/documents/rc_con_ccdds_doc_20030317_ordinamento-messale_en.html), nn. 53 (Glória) e 346 (cores); solenidades e festas do [Calendário Geral](https://www.liturgyoffice.org.uk/Calendar/). Os nomes em português são tradução nossa.

**Onde.** Cálculo puro em `packages/domain/src/liturgy`. A API o serve em `/liturgy/days/{data}` e `/liturgy/months/{AAAA-MM}` e o usa nas sugestões, para os clientes receberem correções sem nova versão nas lojas. Cada dia traz a fonte (`calculo-1`, `reviewed: false`) e a região `geral`; as telas dizem que é calculado e não revisado.

**Transferências para domingo.** Epifania, Ascensão e Corpus Christi passam para domingo onde não são dia santo de guarda (n. 7). Quais lugares fazem isso é dado do calendário particular: o cálculo mantém a data geral e avisa, nesses dias e nos domingos correspondentes. Quando a Epifania transferida cai em 7 ou 8 de janeiro, avisa também a segunda-feira do Batismo do Senhor.

**Missa da véspera.** Domingos e solenidades começam na tarde anterior (nn. 3 e 61). O horário do evento não é considerado, porque a hora de corte é decisão pendente: o dia traz `evening` com a celebração da noite, um aviso na tela, e o modelo da missa e as sugestões consideram as duas celebrações (o Glória é oferecido se qualquer uma o tiver). Por isso uma missa de sábado de manhã também vê o momento do Glória.

**Limites.**
- Não há dado do Brasil nem de diocese: transferências, padroeiros e solenidades próprias ficam de fora até serem conferidos contra o Diretório impresso. Por isso algumas datas diferem das celebradas no Brasil.
- Memórias não entram.
- O Glória nos dias da Oitava do Natal segue a prática do Missal, não conferida na fonte.
- Chamar de "festa do Senhor" a Apresentação, a Transfiguração, a Exaltação da Santa Cruz e a Dedicação do Latrão é classificação nossa, a revisar.
- Numa solenidade local em dia de semana, o modelo da missa não oferece o Glória; a música pode ser adicionada sem momento.

## ADR-024 — Homologação na Fly.io (DEM-012)
Decisão de 2026-12-07, conforme a aprovação da hospedagem em [DECISIONS.md](../product/DECISIONS.md). No ar desde 10/12/2026 em `cecilia-homolog.fly.dev`; a última publicação, em 15/12/2026, foi da `develop` a1a5394 (API v28 e web v24). O [roteiro](../development/DEPLOY.md) é do dono da conta, e o que falta conferir está na DEM-012 do [BACKLOG](../BACKLOG.md).

**Forma.** Dois apps e um banco em `gru`. A web é o único ponto público e repassa `/api/v1` à API pela rede privada, mantendo web e API na mesma origem. A API não tem serviço público, então a plataforma não a desliga por falta de tráfego e a rotina de exclusão (ADR-022) segue rodando. As migrações rodam como comando de release e interrompem o deploy se falharem.

**IP de quem chama.** Os limites de tentativas dependem dele. A reescrita do Next repassa os cabeçalhos recebidos, inclusive o `Fly-Client-IP` escrito pelo proxy da plataforma; a API passa a lê-lo quando `CLIENT_IP_HEADER` está definido. Foi preferido ao `X-Forwarded-For`, cuja montagem a documentação não descreve. Só é seguro porque a API não é alcançável sem passar pela web, e o roteiro manda conferir no primeiro deploy que um cabeçalho forjado é sobrescrito e que o IP real chega. Em 15/12/2026 não havia registro dessas duas conferências. A rede privada é da organização: outro app ou túnel dela alcança a API e escolhe o próprio IP, então a organização não deve receber o que não for deste produto. Alternativa descartada: um terceiro app com proxy reverso.

**Impacto.** `node-pg-migrate`, já usado, passa de dependência de desenvolvimento a dependência de execução, para migrar a partir da imagem. A web ganha a saída `standalone`, só na imagem. Nenhuma biblioteca nova.

## ADR-025 — Retiro: vários dias e momentos com nome livre (DEM-036)
Decisão de 2026-12-07, a pedido do usuário ([DECISIONS.md](../product/DECISIONS.md)).

**Evento.** Terceiro tipo, `retreat`, com `endDate`: o último dia no fuso do local, obrigatório no retiro e a partir do dia de início; nos demais tipos é `null`. O `endTime` (HH:MM, também no fuso do local) é o horário do término nesse dia, depois do início; só o retiro o aceita. O retiro aparece em cada dia do período no calendário e fica em andamento do início até o término (BR18). Sem `endTime`, como nos retiros gravados antes do campo, vale até o fim do último dia: por isso a API não o exige, embora os formulários exijam.

**Momentos.** Cada item do repertório ganha `momentName`, texto livre de até 60 caracteres, usado só no retiro e no lugar do `moment` litúrgico. Um momento é o conjunto de itens seguidos com o mesmo nome (sem diferenciar caixa e acentos); o servidor recusa o nome fora de retiro e o mesmo nome em dois trechos. O nome segue para a revisão publicada e para o pacote offline.

**Alternativa descartada.** Uma entidade de momento no repertório, com itens apontando para ela. Permitiria gravar momentos ainda sem música, ao custo de mudar o formato do rascunho, da revisão, do pacote offline e das cópias já gravadas. Reavaliar se a coordenação precisar montar o roteiro antes de escolher as músicas.

**Impacto.** Migrações `1796479200000` (`events.end_date`, `moment_name` nas duas tabelas de itens) e `1796482800000` (`events.end_time`), contrato OpenAPI, adaptadores e telas web e mobile. Na gravação, os campos novos são opcionais, então clientes antigos seguem criando missa e ensaio. Na leitura há incompatibilidade: os clientes novos exigem os campos novos (publicar a API antes), e um app antigo não lê a lista de um ministério que tenha um retiro. Um cliente anterior ao `endTime` que edite um retiro apaga o horário de término. Nenhuma biblioteca nova.

## ADR-026 — Links da música e Modo ensaio (DEM-037)
Decisão de 2026-12-07, a pedido do usuário ([DECISIONS.md](../product/DECISIONS.md)). O app só abre o link no serviço de origem: não toca, incorpora, baixa nem consulta a mídia, e o streaming continua fora do MVP.

**Revisão no mesmo dia.** A primeira forma gravava um link por item do repertório (migração `1796486400000`). O usuário pediu o link na música, como no Cifra Club, para que ele apareça sempre que a música for aberta ou usada. O link por item deixou de existir.

**Onde mora.** Em `songs` (`youtube_url` e `spotify_url`), um de cada, e não na versão da cifra: trocar um link não cria versão (BR06) nem exige novo envio. Vale para todos os ministérios. O repertório não guarda cópia; o pacote offline leva os links que a música tinha ao ser montado.

**Quem altera.** No envio de uma música nova, quem envia pode informar os links, e a moderação os vê ao analisar. Depois disso só a moderação altera (`PUT /moderation/songs/{songId}/links`), com registro `links-changed` na auditoria (RF25). Uma proposta de nova versão não mexe nos links.

**O que é aceito.** `parseMediaReference` e `checkSongLinks`, no domínio, usadas pelo servidor, pelo mock e pelas telas: HTTPS, sem usuário nem porta, até 500 caracteres, e cada campo só o seu serviço. Vídeo do YouTube (`youtu.be`, e em `youtube.com`, `www.`, `m.` e `music.`: `/watch?v=`, `/shorts/`, `/live/`) ou faixa do Spotify (`open.spotify.com/track/`, com ou sem `intl-xx`). Playlists, álbuns, canais e encurtadores como `spotify.link` são recusados. A API não visita o endereço: confere o formato, não se a gravação existe.

**Onde se ouve.** "Abrir no YouTube" e "Abrir no Spotify" aparecem sempre na música da Biblioteca, em cada item do editor de repertório e no caso de moderação. No modo músico aparecem só com o Modo ensaio ligado, inclusive no modo foco. O Modo ensaio é estado da tela: começa desligado, vale até sair dela e não é gravado nem enviado.

**Portas em `PlatformServices`.** `openLink`: na web, aba nova sem `opener`; no app, `Linking.openURL`, que usa o app do serviço ou o navegador. `network` (opcional): na web, `navigator.onLine`; no app, `expo-network`, que já era dependência. Sem informação, vale haver rede.

**Alternativas descartadas.** Link na versão da cifra (cada troca exigiria nova versão e moderação). Link por ministério ou por evento (era a forma anterior). Player incorporado (dependência, termos e rastreamento de terceiros).

**Impacto.** Migração `1796490000000`: cria as colunas em `songs`, **apaga** `reference_url` das duas tabelas de itens, sem levar os links para as músicas, e aceita `links-changed` na auditoria. OpenAPI 0.17.0, com `links` em `Song`, no envio e nos itens do pacote offline. Campo ausente vale "sem link" no envio, nas respostas lidas pelos clientes novos e nas cópias offline antigas. Nenhuma biblioteca nova.

**Limites.**
- `navigator.onLine` e o aviso do aparelho podem dizer que há rede quando a internet não responde; a falha aparece então no navegador ou no app do serviço.
- Na web, uma falha só é percebida quando o navegador não abre a aba.
- Uma cópia offline mantém os links de quando foi baixada, até ser baixada de novo; a troca de um link não avisa que há atualização.

## ADR-027 — Textos da interface e idiomas
Decisão de 2026-12-08, a pedido do usuário: os textos deixam de ficar escritos nas telas, para o idioma poder ser trocado. A interface continua só em pt-BR até haver outro idioma pedido.

**Pacote próprio, `@missa/i18n`.** Um catálogo tipado por idioma (`src/locales/pt-BR.ts`). O tipo `Messages` vem do catálogo em português: outro idioma que não tiver todos os textos não compila. Texto com valores ou plural é uma função. Depende só de `domain` (para os tipos) e não conhece React; é usado pelos apps e pelo backend.

**Como as telas leem.** `useMessages()`, em `app-core`, entrega o catálogo da raiz de composição (`PlatformServices.messages`; sem ele, o idioma da interface). Função pura que produz texto recebe o catálogo como argumento. O domínio não contém texto de interface.

**Fora do catálogo.** Letras, cifras, nomes de músicas e tudo o que as pessoas digitam. Mensagens para quem programa ou configura o app. Os nomes das celebrações e os avisos do calendário são dados litúrgicos, produzidos pelo domínio; traduzi-los está a definir em [DECISIONS](../product/DECISIONS.md).

**Alternativa descartada.** `i18next` ou `react-intl`: arquivos que tradutores editam e seleção de plural prontos, ao custo de dependências novas, chaves em texto sem checagem completa do compilador e, no Android, de `Intl.PluralRules`, que o motor do React Native não traz por inteiro. Reavaliar se a tradução passar a ser feita por quem não programa.

**Etapas.**
1. Pacote, hook e rótulos dos valores do domínio. **Feita.**
2. Textos de `app-core` (erros, validações e avisos). **Feita.**
3. Telas da web e do app, navegação e títulos das páginas, e datas seguindo o idioma. **Feita.**

   Cada área tem um teste que renderiza as telas num pseudo-idioma e recusa texto fora do catálogo. A regra de lint `tooling/eslint-config/ui-texts.js` recusa texto escrito no código dos dois apps; ficam de fora a prévia do sistema de design (`/design-system`) e os erros de configuração do build.
4. E-mail de redefinição de senha e textos que o servidor devolve ou grava. **Feita.**

**No backend.** Passa a depender de `@missa/i18n`, que o build embute no pacote de produção. Infraestrutura e composição leem `interfaceMessages`; a camada de aplicação, que não importa bibliotecas, recebe pela composição os nomes de que precisa. As recusas da API continuam sendo códigos estáveis, traduzidos pelos clientes, e o contrato HTTP não muda. Os nomes dos papéis iniciais ("Coordenação", "Músicos") e o de conta excluída são gravados no banco no idioma do momento: trocar o idioma não reescreve o que já existe.

**Servidor simulado.** Na demonstração, `api-client` escreve os próprios dados fictícios em português, inclusive papéis e "Conta removida": são dados de exemplo, e o pacote só depende de `domain`.

**Idioma da interface.** `interfaceMessages`, em `@missa/i18n`, é o catálogo em uso: telas, páginas de servidor e o `lang` do HTML leem dele, e trocar o idioma é trocar essa linha. `Messages.locale` define o formato de datas, horas e a ordenação feita nas telas. A ordenação de títulos de músicas no domínio e no servidor simulado continua em pt-BR, porque os títulos são conteúdo em português.

## ADR-028 — Espaço pessoal para quem toca sozinho (DEM-038)
**Aceita e implementada** em 2026-12-08. O usuário pediu um perfil individual, aprovou o formato de espaço pessoal e confirmou os três pontos abaixo.

**Problema.** Quem cria a conta e não quer um ministério fica preso nos primeiros passos: `useAccess` só libera o app com ao menos um ministério. Nem a biblioteca abre, contra o RF05. Quem toca sozinho não consegue preparar um repertório.

**Decisão.** O espaço pessoal é um ministério de tipo `personal`, com um único membro, o dono, com todas as capacidades. Eventos, repertórios, locais, pacote offline e autorização continuam como estão. O ministério segue sendo a única unidade de organização ([ADR-010](#adr-010--o-ministério-é-a-única-unidade-de-organização)): muda o tipo, não o modelo.

**Regras, aplicadas no servidor.**
- No máximo um espaço pessoal por conta.
- O espaço pessoal recusa convite, troca ou remoção de membro e mudança de capacidades (`409 personal_space`).
- Criar ou entrar num ministério depois não altera o espaço pessoal, e a pessoa alterna entre eles como já faz entre ministérios.

**Contrato.** `PUT /me/personal-space` cria o espaço ou devolve o que já existe. `Ministry` passa a trazer `kind` (`group` ou `personal`). A mudança só acrescenta.

**Banco.** Uma migration cria `ministries.kind`, com padrão `group`, e um índice único parcial em `created_by` para o tipo `personal`. Os ministérios existentes não mudam. Desfazer a migration transforma os espaços pessoais em ministérios comuns de uma pessoa, sem perder dados.

**Clientes (web e app).**
- Os primeiros passos ganham a opção "Usar sozinho", ao lado de criar e de entrar com convite.
- O seletor mostra "Meu espaço", lido do catálogo de textos pelo tipo, e não o nome gravado.
- Com o espaço pessoal em uso, somem o papel ("Seu papel: …"), os membros e os convites. A área "Ministério" mostra como criar ou entrar em um.
- O servidor simulado de `api-client` segue as mesmas regras.

**Exclusão de conta (complementa a [ADR-022](#adr-022--exclusão-de-conta-dem-020)).** O único membro já pode pedir a exclusão, e hoje os dados do ministério são preservados. No espaço pessoal ninguém mais teria acesso a eles, e títulos e locais são texto que a pessoa digitou. Por isso, vencido o prazo de 15 dias, o backend apaga o espaço com seus eventos, repertórios e locais. Dentro do prazo, entrar de novo devolve tudo. As músicas enviadas ao catálogo não fazem parte do espaço e seguem a ADR-022. Cada módulo apaga os próprios dados, por portas ligadas na composição.

**Alternativas descartadas.**
- Eventos pertencentes direto à pessoa (`ministry_id` opcional): muda autorização, banco, contrato e offline, e cria dois caminhos em cada consulta, sem ganho para quem usa.
- Liberar só a biblioteca a quem não tem ministério: atende o RF05, mas não permite montar repertório.

**Mudança de 08/12/2026, a pedido do usuário: o espaço pessoal vem pronto.** Toda conta tem o espaço pessoal sem escolher nada, e criar um ministério ou entrar por convite fica para quando a pessoa quiser, na área “Ministério”. Substitui, nos clientes, os primeiros passos descritos acima, que deixam de existir.
- O servidor cria o espaço quando a conta lista os ministérios (`GET /ministries`) e ele ainda não existe. Isso cobre cadastro, Google e contas anteriores sem migration nem ligação entre `identity` e `ministries`. O custo é uma leitura que, na primeira vez, grava; o índice único mantém um só espaço.
- `PUT /me/personal-space` continua e é idempotente, mas os apps não o chamam mais.
- Os grupos seguem listados antes do espaço pessoal, então quem participa de um ministério continua abrindo nele.

**Etapas.** (1) Domínio e backend: migration, rota, recusas e eliminação. (2) Contrato, servidor simulado e `app-core`. (3) Telas da web e do app. Junto com a implementação, atualizar RF02, RF05, uma regra nova em BUSINESS_RULES, a jornada e o público do PRD, o DATA_MODEL e o OpenAPI.

**Pontos confirmados.**
1. O nome mostrado é "Meu espaço".
2. Quem já participa de um ministério também pode criar o espaço pessoal.
3. A eliminação da conta apaga o conteúdo do espaço pessoal.

Fica de fora: se o espaço pessoal conta em limites de planos depende da decisão comercial (DEM-022).

## ADR-029 — Google na web, vínculo com conta existente e marca (DEM-030)
**Aceita e implementada** em 2026-12-09, a pedido do usuário, que quis resolver as três limitações do [ADR-012](#adr-012--entrada-com-google-no-app-dem-030): entrar com Google também na web, poder vincular o Google a uma conta que já existe e ter o logotipo no botão.

**Web.** A web usa o botão do próprio Google Identity Services (GIS), que o Google desenha sempre com a marca vigente e que entrega o mesmo token de identidade do app, para o mesmo client ID Web. Nenhuma biblioteca entra no `package.json`: o script oficial (`https://accounts.google.com/gsi/client`) é carregado por um adaptador em `apps/web/src/providers`, atrás de uma porta (`GoogleWeb`) que as telas leem por contexto. `POST /auth/cookie/google` faz o que `/auth/token/google` faz, com a sessão em cookies HttpOnly e o token anti-CSRF, e exige origem permitida como as demais rotas de cookie. O botão aparece nas telas de entrada e de cadastro e no Perfil, só no modo real e com `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (conferido no build; um valor que não termina em `.apps.googleusercontent.com` o interrompe sem repeti-lo).

**Vínculo.** Quem entra com e-mail e senha vincula uma conta Google no Perfil, em web e app: digita a senha e escolhe a conta Google. `POST /me/google` recebe `{ idToken, password }`.
- A **senha** prova que a sessão é do dono da conta: sem ela, uma sessão roubada deixaria um meio de entrada permanente. Vale o mesmo limite de tentativas do login, e uma recusa é 403 `invalid_password`.
- O **token** prova a posse da conta Google. Um token que não confere é 403 `invalid_google_credential` (403, e não 401, porque o app trata 401 como sessão encerrada).
- Cada conta tem no máximo uma conta Google (409 `google_already_in_account`), e cada conta Google serve a uma só conta (409 `google_already_linked`), inclusive a das contas criadas pelo Google.
- O e-mail e o nome da conta não mudam, e o e-mail do Google pode ser outro. O vínculo é pelo `sub`.
- A trava da conta é a mesma da eliminação, então nenhum vínculo nasce numa conta que está sendo apagada.
- `GET /me/sign-in-methods` diz com o que a conta entra (`password`, `google`), para a tela oferecer só o que falta.
- **Redefinir a senha desfaz o vínculo acrescentado à conta** (correção de 01/01/2027). Antes, quem soubesse a senha, ou tivesse cadastrado o e-mail alheio, vinculava o próprio Google e continuava entrando depois de o dono recuperar a conta. O Google com que a conta nasceu (`users.auth_issuer` e `auth_subject`) fica, porque prova quem é o dono. Quem tinha o vínculo legítimo o refaz no Perfil, e a tela da senha trocada diz isso. O vínculo confere a senha de novo na transação que o grava, e a entrada com Google confere o vínculo depois de travar a conta: nenhum dos dois passa no meio de uma redefinição.

**O que continua igual.** Na entrada, um e-mail que já é de outra conta nunca é vinculado automaticamente: o e-mail de uma conta com senha não foi confirmado por quem a criou, e vincular por ele deixaria quem se cadastra primeiro com o e-mail alheio tomar a conta. A resposta segue 409 `email_in_use`, e a mensagem agora diz para entrar com a senha e vincular o Google no Perfil.

**Banco.** A migration `1796500800000` cria `user_google_links (subject PK, user_id UNIQUE, linked_at)` e copia para ela o `sub` das contas que já nasceram pelo Google, para que continuem entrando na mesma conta. `users.auth_issuer` e `auth_subject` seguem como estavam (e protegem o primeiro acesso simultâneo), mas quem manda na entrada é a tabela. A eliminação da conta apaga o vínculo; entrar de novo com aquele Google cria uma conta nova. Desfazer a migration apaga a tabela, e as contas criadas pelo Google continuam entrando, porque guardam o `sub` em `users`; as vinculadas a contas com senha perdem o Google.

**Cliente.** `SessionApi` ganhou `signInWithGoogle`, `signInMethods` e `linkGoogle` (a web e o app implementam; a demonstração não fala com o Google). A porta de plataforma `googleSignIn` virou `googleIdentity`, que só entrega o token e que o app implementa; a web não a tem, porque o botão do Google entrega o token por conta própria. `app-core` compõe os dois (`useSession`, `useGoogleLink`) e traduz as recusas.

**Marca.** Seguimos as [diretrizes do Google](https://developers.google.com/identity/branding-guidelines).
- Web: o botão é o do Google, em tema claro, tamanho grande, formato retangular e texto "Continuar com Google" em português (`locale=pt-BR`).
- App: botão próprio, no tema claro das diretrizes (fundo `#FFFFFF`, contorno `#747775` de 1 px, texto `#1F1F1F`), com o "G" colorido oficial sobre fundo branco, em qualquer tema do app. O "G" foi recortado do pacote de ativos aprovados que o Google publica (`signin-assets.zip`) e guardado em `apps/mobile/assets/google-g.png`, sem alteração de cor nem proporção. O texto é "Continuar com Google", entre os aceitos. O botão tem a altura mínima de toque do app e pesa como os demais.
- Diferença conhecida: as diretrizes pedem Google Sans Medium no botão personalizado; o app usa a fonte dele (Inter). Conferir com o Google na verificação do app, antes de publicar.

**Identificadores do app.** `android.package` e `ios.bundleIdentifier` são `br.com.cecilia`, por decisão do usuário em 16/12/2026 (DEM-080), antes da primeira publicação nas lojas, depois da qual trocá-los não é possível. Até ali eram `br.com.missamusica`, que a decisão do nome Cecília tinha mantido. Com a troca:
- o cliente OAuth Android do Google precisa do pacote novo, com o SHA-1 de cada chave; até lá, "Continuar com Google" falha no app Android;
- o `assetlinks.json` e o `apple-app-site-association` da web passam a nomear o pacote novo, e os links de convite e de repertório compartilhado só abrem no app depois de publicar a web;
- no aparelho, o app novo é outro app: ele não atualiza o antigo, que precisa ser desinstalado, e não herda a sessão nem as cópias offline;
- o `android/` gerado precisa de um `prebuild --clean`.

O esquema e o slug `missa-musica` e os pacotes `@missa/*` continuam os mesmos.

**Privacidade e funcionamento.** O script do Google é carregado quando abre uma tela com o botão (entrada, cadastro e Perfil), mesmo que a pessoa não o use, e o Google recebe o endereço de quem abre a página. Desde a DEM-069, isso deixou de valer no Perfil da web: o script só é carregado quando a pessoa abre "Conectar" ou "Criar senha". Sem rede o botão não aparece, e a tela diz que não foi possível carregar o Google; senha e o restante seguem. O script não roda no modo demonstração nem sem client ID.

**Impacto.** A CSP da web (DEM-040) precisa liberar `accounts.google.com/gsi/` em `script-src`, `frame-src`, `connect-src` e `style-src`. O ADR-012 segue valendo para a validação do token, o app e o limite de tentativas.

**Limitações e pendências.**
- Um token interceptado pode ser reapresentado até vencer (cerca de 1 hora): sem nonce, como no ADR-012.
- Não há como desvincular o Google. Revogar o acesso ou excluir a conta no Google não encerra sessões já abertas.
- O vínculo exige senha: contas só do Google não vinculam outra conta Google e não tinham tela para definir senha (a recuperação de senha resolvia). **A senha no Perfil foi resolvida no [ADR-038](#adr-038--senha-para-a-conta-criada-pelo-google-dem-054).**
- Carregar o script do Google só quando a pessoa tocar na opção evitaria o acesso à toa, mas esconderia a marca. Decisão adiada (DEM-184).

**Alternativas descartadas.**
- Vincular sozinho pelo e-mail na entrada: abre a tomada de conta descrita acima.
- Vincular sem pedir a senha: uma sessão roubada ganharia entrada permanente.
- Fluxo de código de autorização na web: exige client secret no servidor e mais uma rota, sem ganho para quem usa; o ID token já serve ao app.
- Desenhar o botão da web à mão: o GIS mantém a marca vigente sem manutenção nossa.

## ADR-030 — Tabela de artistas
**Aceita** em 2026-12-09, a pedido do usuário, depois da página do artista (RF06), que antes tratava o texto `songs.artist` como identidade: "Coro X" e "Coro X II" são artistas diferentes, e um crédito como "Fulano / Beltrano" vira um artista só. **Decisões do usuário:** aprovada como escrita; o formulário de envio tem um campo por artista, com sugestão dos já cadastrados.

**Modelo.**
- `artists (id UUID, name, search_key UNIQUE)`: um artista por nome, com `search_key` calculada por `artistKey(name)`, sem distinção de caixa, acentos ou espaços repetidos.
- `song_artists (song_id, artist_id, position)`: uma música tem um ou mais artistas, em ordem. A chave primária é `(song_id, artist_id)` e cada posição de 0 a 4 é única por música.
- `songs.artist` continua como o crédito exibido e gravado no ChordPro (BR de atribuição não muda); a tabela é o que liga a música aos artistas para a navegação e a busca.

**Regras.**
- O envio de música recebe a lista de artistas (`artists: string[]`, 1 a 5, cada um de 1 a 200 caracteres, com até 200 caracteres no crédito completo). Cada nome acha o artista pela `search_key` ou o cria, na mesma transação do envio; `songs.artist` passa a ser os nomes unidos por " / ".
- Um artista só aparece na API (busca e página) se tiver ao menos uma música publicada (BR04). Artista de música pendente ou retirada não vaza.
- A página do artista passa a `/artists/{artistId}`; a busca de músicas troca o filtro `artist` (texto) por `artistId`. A busca por texto continua achando pelo nome do crédito.
- Músicas retiradas deixam de contar; o artista não é apagado (o histórico da moderação o referencia pela música).

**Migração.** Cria as tabelas e povoa a partir de `songs.artist`, separando o crédito por "/" e ";". Para cada música, a migração mantém os cinco primeiros nomes distintos na ordem original do crédito e preserva `songs.artist`. A migration é reversível: desfazer apaga só as tabelas novas, e `songs.artist` segue com o crédito completo.

**Cliente.** `CatalogSong` ganha `artists: { id, name }[]`; `ArtistSummary` ganha `id`. O formulário de envio mostra um campo por artista, com sugestão dos já cadastrados. Web e app implementam; o modo demonstração segue o mesmo contrato.

**Implementação** (2026-12-09). `GET /artists` devolve `{ id, name, songCount }` e serve também às sugestões do formulário; `GET /artists/{id}` lê um artista (404 sem música publicada). `GET /songs?artistId=` filtra pelo artista, em qualquer posição do crédito. O formulário tem até cinco campos, um por artista, e os em branco ficam de fora. Novos cadastros preservam a primeira grafia gravada no registro do artista. Variações posteriores a reutilizam para o vínculo e o crédito da música mantém a grafia do envio. A chave do nome da migration cobre as letras acentuadas do português; o domínio normaliza qualquer acento, então um nome com outro diacrítico escrito antes da migration pode gerar um artista a mais. A importação de PDF divide o crédito lido por "/" e ";" nos campos de artista.

**Fora do escopo.** Mesclar ou renomear artistas pela moderação, foto e biografia, e separar créditos que usam " e " ou " & " (ambíguos: "Pedro e Paulo" pode ser uma dupla). Ficam como pendência (DEM a registrar) até haver duplicatas reais.

**Alternativas descartadas.**
- Manter o texto como identidade: não separa créditos nem corrige variações de grafia.
- Coluna `artist_id` única na música: não representa créditos de mais de um artista.
- Separar por " e " na migração: erraria duplas e nomes como "Pedro e Paulo".

## ADR-031 — Papéis globais e administração da plataforma (DEM-042)
**Aceita** em 2026-12-10, a pedido do usuário: um perfil de administrador que, numa aba própria, pesquisa contas e concede ou retira os papéis de moderador e de administrador. Antes, a moderação só era concedida direto no banco.

**Modelo.** Os papéis globais são campos da conta (`users.is_admin` e `users.is_moderator`), independentes entre si e dos papéis de ministério (BR02). `platform_role_changes` registra quem mudou o papel de quem, e quando.

**Regras (BR24).**
- Só quem administra a plataforma busca contas e muda papéis; o servidor decide pelo banco, a cada pedido, e as telas apenas escondem a área.
- A plataforma não fica sem administrador: o servidor recusa retirar o papel do último e recusa o pedido de exclusão dessa conta (`last_platform_administrator`). As duas operações travam primeiro as linhas dos administradores, na mesma ordem, e só então contam, para pedidos simultâneos não se anularem.
- Contas excluídas ou aguardando exclusão não aparecem na busca, não recebem papéis e não contam como administradoras. A eliminação apaga os dois papéis.

**API.** `POST /api/v1/admin/users/search` (paginada; é `POST` para o nome ou o e-mail procurado não ir no endereço, que proxies registram) e `PUT /api/v1/admin/users/{userId}/roles/{role}`. A sessão e `GET /me` passam a informar `isAdmin`.

**Clientes.** A aba “Usuários” aparece na web e no app só para administradores. A concessão ou retirada do papel de administrador pede confirmação. O modo demonstração segue o mesmo contrato.

**Primeiro administrador.** Marcado no banco por quem opera o servidor, depois de a pessoa criar a conta ([backend](../../backend/README.md)). Não há rota nem variável de ambiente que promova alguém sozinho.

**Alternativas descartadas.**
- Tabela de papéis ou permissões configuráveis: há só dois papéis globais.
- Lista de administradores em variável de ambiente: mudaria papéis só com novo deploy e sem auditoria.

## ADR-032 — Preenchimento de links pela plataforma (DEM-043)
**Aceita** em 2026-12-11, a pedido do usuário: o administrador da plataforma pede, no app e na web, que a Biblioteca receba os links do YouTube e do Spotify das músicas que ainda não os têm. Antes, isso era um script de linha de comando (`catalog:enrich`) sobre o banco local, com diário em SQLite e `flock`. Escolhas do usuário: os links aceitos são gravados direto, sem fila de aprovação, e as chaves dos dois serviços ficam em variáveis do servidor.

**Pedido (BR25).** Só quem administra a plataforma pede e acompanha; o servidor decide pelo banco a cada chamada, como na ADR-031. `POST /api/v1/admin/catalog/link-fill` abre um pedido e `GET /api/v1/admin/catalog/link-fill` informa o andamento do último. Há no máximo um pedido aberto: um segundo pedido enquanto há um aberto devolve o mesmo, sem duplicar buscas. O pedido guarda quem o fez, quando, e os totais (músicas sem link, links gravados, sem correspondência segura, pendentes por cota, falhas). Não guarda título, letra nem link nenhum além do que já está em `songs`.

**Execução.** Módulo novo `catalog-links` (ADR-018). Na `application`, as regras de correspondência hoje em `scripts/catalog-enrichment/providers.ts` (título e intérprete conferem sem acento, caixa, “ao vivo” e “feat.”; “Pe.” vale “Padre”; só um intérprete no YouTube; vídeo público, que toca no Brasil e dura de 1 a 15 minutos; canais aceitos) viram funções puras com os mesmos testes, sem `zod` nem `node:*`. As portas são: fonte de músicas sem link, busca no YouTube, busca no Spotify, diário de buscas, relógio e o preenchimento da música. A `infrastructure` tem os clientes HTTP das duas APIs oficiais, o diário em PostgreSQL e a rotina.

**Diário em PostgreSQL.** Substitui o SQLite: guarda a resposta de cada busca, inclusive a vazia, por serviço e música, para uma mudança de regra não gastar cota nem repetir pedido. Migração nova: `catalog_link_requests` (com um índice único que admite só um pedido aberto) e `catalog_link_searches`. A chave é o serviço e a música, e vale para todos os pedidos: a música sem resposta guardada é a única que gasta busca. O conteúdo é a lista de candidatos devolvida pelo serviço (título, canal e endereço públicos), na forma já normalizada, e é apagada junto com a música.

**Rotina.** A mesma ideia da ADR-022: roda ao iniciar o backend, a cada hora e quando um pedido chega, uma rodada por vez, e uma falha não segura a próxima. Quando um serviço fica em espera, a rodada informa quando ele volta e o agendador acorda nessa hora (com 1 s de folga), em vez de esperar a rodada horária; o alarme nunca passa de uma hora, e a rodada horária o refaz. **Cota do YouTube.** A cota de 100 buscas por dia é do projeto Google da chave, não do backend: o contador do backend só conhece as buscas que ele fez. Se outra rotina (como o script local) usa a mesma chave, a cota acaba antes do contador. O YouTube avisa com 403 `quotaExceeded` ou com 429 `rateLimitExceeded` cuja mensagem diz “per day”; os dois pausam o serviço até o próximo dia do Pacífico, e só um 429 sem essa mensagem vira espera curta (`Retry-After`). Cada rodada retoma o pedido aberto até onde a cota do dia deixa: até 100 buscas do YouTube por dia no fuso do Pacífico, e a recusa de cota do Spotify (`Retry-After`) interrompe só aquele serviço até a hora indicada. O pedido termina quando não restam músicas sem resposta; o que ficou pendente por cota continua aberto até lá. A API precisa ficar com uma máquina ligada (ADR-024).

**Gravação.** Pelo caso de uso da moderação, numa operação nova, `fillMissingSongLinks`: na transação da música, com a linha travada, só preenche o campo vazio (se alguém pôs o link no meio-tempo, ele vale) e registra `links-changed` na auditoria, assinada por quem pediu. O módulo `catalog-links` declara a porta e o `*.module.ts` a liga à classe pública de `moderation`. Ser administrador não torna a pessoa moderadora (BR24); a gravação por este caminho é a única exceção, e só por pedido do administrador.

**Segredos.** `YOUTUBE_API_KEY`, `SPOTIFY_CLIENT_ID` e `SPOTIFY_CLIENT_SECRET` ficam no ambiente do servidor. Sem elas, o `GET` informa o serviço como indisponível (`available`) e o `POST` responde `409 link-fill-unavailable`; o Spotify exige o par completo, e meia configuração impede o servidor de subir. Nenhuma chave nem resposta bruta vai a logs. O registro de erro leva só o serviço e o tipo da falha.

**Clientes.** Seção “Preencher links” no alto da área de administração (a aba “Usuários”, BR24), só para administradores, na web e no app: botão, andamento por serviço (sem link, ainda não buscadas, gravadas, espera) e falhas. Não é uma aba nova: já há uma “Biblioteca” (as músicas), e uma sétima aba apertaria a barra inferior. O modo demonstração segue o mesmo contrato, com o preenchimento simulado.

**Alternativas descartadas.**
- Manter o script e o administrador só consultar: não resolve o pedido de a pessoa iniciar pelo app.
- Fila de aprovação por link: o usuário preferiu gravar direto, com a regra de correspondência e a auditoria.
- Rodar a busca no cliente: exporia as chaves e a cota.

**Impacto.** Migração nova; OpenAPI 0.22.0 com as duas rotas; três variáveis de ambiente opcionais; nenhuma biblioteca nova (`fetch` do Node). O script atual continua para uso local até a regra migrar por inteiro.

**Limites.**
- A cota faz o preenchimento levar vários dias para a Biblioteca inteira.
- Uma correspondência errada que passe pela regra grava um link errado; a moderação o troca em `PUT /moderation/songs/{songId}/links`, e a auditoria mostra quem pediu.
- Os resultados dependem de os serviços manterem as APIs e os termos; o app só guarda o endereço e abre no serviço de origem (ADR-026).

## ADR-033 — Afinador de instrumentos na web e no app (DEM-044)
**Aprovada** em 2026-12-11, a pedido do usuário: um afinador na web e no app, inspirado no comportamento público do afinador do Cifra Club ([estudo](../design/TUNER_STUDY.md)). O usuário delegou a Claude as respostas das decisões do fim do ADR e pediu que o baixo entre além do violão. Requisitos: RF31, BR26 e BR27.

**Escopo proposto.**
- Modo cromático: reconhece qualquer nota de Si 0 (B0, 30,9 Hz, a corda mais grave do baixo de cinco cordas) a Dó 7 (C7, 2.093 Hz).
- Modo por instrumento: começa pela afinação padrão do violão e da guitarra, Mi Lá Ré Sol Si Mi (E2 82,4 Hz, A2 110 Hz, D3 146,8 Hz, G3 196 Hz, B3 246,9 Hz, E4 329,6 Hz). A corda-alvo é a mais próxima da nota tocada, e a pessoa pode fixar uma corda tocando nela na tela. Os demais instrumentos, aprovados: **baixo** de quatro cordas (E1 41,2 Hz, A1 55 Hz, D2 73,4 Hz, G2 98 Hz) e de cinco cordas (as quatro mais B0 30,9 Hz), cavaquinho (D4 G4 B4 D5), ukulele (G4 C4 E4 A4) e violino (G3 D4 A4 E5). O baixo é o caso mais difícil: o microfone de um celular atenua muito abaixo de ~100 Hz, e a corda solta de um baixo entrega o harmônico mais forte que a fundamental, o que pede cuidado com o erro de oitava e teste com fundamental fraca ou ausente.
- Lá de referência em 440 Hz. O núcleo recebe a referência como parâmetro. Permitir o ajuste, por exemplo de 430 a 450 Hz, pediria só tela e preferência local.
- Uma nota por vez. Ficam fora o acorde tocado de uma vez, o piano e os instrumentos de inarmonicidade forte.

**(i) Detecção de altura.**

| Método | Como funciona | A favor | Contra |
|---|---|---|---|
| Autocorrelação | Procura o atraso τ que maximiza a soma de x(t)·x(t+τ) | Simples; calculável por FFT | Erra a oitava com facilidade: o pico em 2τ (oitava abaixo) ou o de um harmônico forte disputa com o do período. Sem medida natural de confiança, depende de heurísticas |
| YIN (de Cheveigné e Kawahara, 2002) | Função diferença normalizada pela média acumulada. Escolhe o primeiro mínimo abaixo de um limiar absoluto (0,1 no artigo) e o refina por interpolação parabólica | Poucos erros grosseiros em voz e música; o mínimo normalizado mede a aperiodicidade | A janela cobre o atraso máximo mais a integração, o que a alonga e aumenta a latência nas notas graves; limiar a calibrar |
| McLeod, MPM (McLeod e Wyvill, 2005) | Função de diferença quadrática normalizada (NSDF), entre −1 e 1. Escolhe o primeiro máximo "chave" acima de k vezes o maior e o refina por interpolação parabólica | Feito para instrumentos musicais e funciona com cerca de dois períodos na janela. O valor do pico ("claridade", de 0 a 1) é a confiança da estimativa, e a normalização tolera a queda de volume da corda dentro da janela | A constante k precisa ser calibrada: baixa demais, erra para a oitava acima; alta demais, para a de baixo |

**Recomendação: MPM.**
- A claridade decide se há nota, sem uma segunda métrica, e alimenta o portão de silêncio.
- Pede menos períodos na janela que o YIN, o que reduz a latência no baixo e nas cordas graves.
- Com a autocorrelação calculada por FFT, cada janela custa O(N log N). A NSDF só acrescenta uma soma acumulada de quadrados.
- O código será próprio, em TypeScript puro, com uma FFT radix-2 nossa, como o `sha256Hex` do `sync`. A regra `pure-packages-no-io` não deixa o núcleo importar biblioteca, e o algoritmo cabe em pouco código.
- Os testes verificam o comportamento (frequência e nota certas, sem erro de oitava), não o algoritmo. Se o aceite pedir YIN, a troca não muda os testes.

**Parâmetros propostos**, a calibrar nos testes e no aceite (os valores da etapa 1 estão em "Calibração da etapa 1", no fim do ADR):
- Taxa de amostragem: a que a plataforma entregar (44,1 ou 48 kHz), informada em cada bloco; o núcleo não supõe valor. No app, pedir 48 kHz, mono, `float32`.
- Janela: a potência de 2 que cobre ao menos três períodos da nota mais grave da faixa. A 48 kHz, são 2.048 amostras (43 ms) no violão, cuja corda mais grave tem período de 12 ms. No cromático e no baixo, cuja corda mais grave tem 24 ms (32 ms no B0 do baixo de cinco cordas), são 4.096 (85 ms, 3,5 e 2,6 períodos).
- Salto: uma análise a cada ~20 ms (1.024 amostras a 48 kHz), com janelas sobrepostas. A tela redesenha no máximo uma vez por quadro.
- Faixa: no modo por instrumento, de seis semitons abaixo da corda mais grave a seis acima da mais aguda; no cromático, de B0 a C7. A estimativa fora da faixa é descartada.
- Portão: a estimativa só vale com nível acima de um mínimo (proposta inicial de −50 dBFS) e claridade de ao menos 0,9 (k inicial também 0,9).
- Ataque: descartar ~60 ms depois de uma subida brusca de energia, quando a corda beliscada soa mais aguda.
- Suavização: mediana das últimas cinco estimativas, que elimina um salto isolado de oitava, seguida de média exponencial em cents (α ≈ 0,3). Reinicia na troca de nota e depois de silêncio.
- Desvio: a nota é o arredondamento de 12·log2(f/440) + 69 (número MIDI). O desvio em cents é 1200·log2(f/f_alvo), sendo f_alvo a frequência da nota ou da corda-alvo.
- Histerese de nota: no cromático, a nota só troca quando o desvio passa de 60 cents, embora a fronteira seja 50. No modo por instrumento, a corda-alvo só troca quando outra corda está ao menos 50 cents mais perto.
- Afinado: entra com |desvio| ≤ 5 cents e só sai com |desvio| > 8 cents, para não piscar. O valor em cents fica sempre à vista. Uma precisão mais exigente depende de decisão.
- Silêncio: sem estimativa válida, a última leitura fica marcada como sem som. Depois de 1,5 s, a tela volta a pedir "Toque uma corda" ou "Toque uma nota".

**(ii) Onde fica o código.**

| Parte | Onde | Por quê |
|---|---|---|
| Detecção (MPM e FFT), nota e cents, afinações, janela deslizante e leitura com suavização e histerese | `packages/chords/src/tuner/`, exportado por `@missa/chords` | `chords` já guarda a teoria musical sem dependências (classes de altura, `spellNote`). Não há aresta nova na tabela de dependências, e as regras `pure-packages-no-io` e `pure-packages-no-ui-frameworks` já valem |
| Caso de uso `useTuner`: permissão ao abrir, captura, estados e parada ao sair ou em segundo plano | `packages/app-core/src/tuner/` | Orquestra portas, como os demais hooks (ADR-007) |
| Portas `MicrophoneSource` e `AppVisibility` | `PlatformServices` (`microphone`, `appVisibility`) | São recursos do aparelho, como `network`, `openLink` e `savePdf`. Ficam fora do `api-client` porque o afinador não fala com o servidor |
| Textos | `@missa/i18n` | ADR-027 |
| Adaptadores | `apps/web/src/providers/browser-microphone.ts` e `apps/mobile/src/providers/expo-microphone.ts`, criados só nas raízes de composição | ADR-018 |
| Telas | `apps/web/src/features/tuner/` e `apps/mobile/src/features/tuner/` | Cada plataforma desenha a sua |

Formas propostas, só os tipos; os nomes serão confirmados nos testes:

```ts
// @missa/chords: puro
interface PitchEstimate {
  readonly frequency: number;
  readonly clarity: number;
}
function createPitchDetector(settings: DetectorSettings): (window: Float32Array) => PitchEstimate | null;
function describePitch(frequency: number, referenceA4: number): { midi: number; cents: number };
function nextTunerReading(state: TunerState, input: TunerInput, settings: TunerSettings): TunerState;

// @missa/app-core: portas
/** Mono, com amostras de −1 a 1. */
interface PcmBlock {
  readonly samples: Float32Array;
  readonly sampleRate: number;
}
type MicrophoneFailure = 'denied' | 'blocked' | 'no-microphone' | 'busy' | 'unsupported';
interface MicrophoneSource {
  /** Pede a permissão, se preciso, e passa a entregar blocos contínuos. Nunca grava. */
  start(
    onBlock: (block: PcmBlock) => void,
  ): Promise<{ ok: true; stop: () => void } | { ok: false; failure: MicrophoneFailure }>;
  /** Só no app: abre as configurações do aparelho quando a permissão foi bloqueada. */
  openSettings?: () => Promise<void>;
}
```

Alternativas descartadas:
- `packages/domain`, que guarda as regras da Igreja e dos ministérios e passaria a carregar processamento de sinal.
- Um pacote novo, `packages/tuner`, que pede aresta nova na tabela, no dependency-cruiser e no workspace sem ganho agora. Reavaliar se `chords` crescer demais ou se a análise for para uma thread própria.

Verificação extra proposta para o `deps:check`: a regra `tuner-no-network` proíbe `packages/app-core/src/tuner/` e `apps/*/src/features/tuner/` de importar `@missa/api-client`. Assim, a ferramenta também confere a BR26.

**(iii) Captura do microfone.**

*Web.*
- Pedido: `navigator.mediaDevices.getUserMedia` com `{ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } }`. O tratamento de voz do navegador abafa a nota sustentada e muda o volume. A API só existe em contexto seguro (HTTPS ou localhost); sem ele, o estado é `unsupported`.
- Captura: o som segue para um `AudioWorkletNode`. O processador é um arquivo estático em `apps/web/public/`, escrito à mão como o service worker. Ele junta os quadros de 128 amostras em blocos de 1.024 e os passa à página por `port.postMessage`, transferindo o buffer. Se algum navegador só processar nós ligados ao destino, o nó vai ao destino por um ganho zero; conferir nos três motores.
- A análise roda na thread principal. Se a medição mostrar travamento, ela vai para um Web Worker, sem mudar a porta.
- O `AudioContext` pode nascer suspenso sem um toque da pessoa, como no Safari. Nesse caso a tela mostra "Começar a afinar", e o toque retoma o contexto.
- Parar é chamar `stop()` em cada trilha, o que apaga o indicador de microfone do navegador, e fechar o contexto.
- Recusas: `NotAllowedError` vira `denied`, porque o navegador não diz se o bloqueio é permanente. `NotFoundError` vira `no-microphone`, e `NotReadableError`, `busy`. A falta de `mediaDevices` e o `SecurityError` viram `unsupported`. Na etapa 2 entraram `AbortError` (`busy`) e `NotSupportedError` (`unsupported`), que é como o Chromium sem interface de permissão recusa.
- Cabeçalho `Permissions-Policy: microphone=(self)`, para que nenhum iframe de terceiro, como o do Google (ADR-029), peça o microfone. A CSP da DEM-040 precisa aceitar o worklet da própria origem.
- Sem rede: a página pública `/tuner`, sem dados de conta, é guardada pelo service worker junto com `/offline` e com o arquivo do worklet. A ADR-021 muda só na lista do que é guardado, e continua sem guardar nada de uma conta.

Alternativas descartadas na web:
- O `AnalyserNode` lido a cada quadro entrega a janela mais recente, não um fluxo contínuo, e exigiria um contrato de porta só para a web.
- O `ScriptProcessorNode` está obsoleto.
- O `MediaStreamTrackProcessor` só existe nos navegadores Chromium.

*App (Expo SDK 58, React Native 0.88).* Opções pesquisadas em 11/12/2026:

| Opção | O que entrega | Licença e manutenção | Build | Peso | Riscos |
|---|---|---|---|---|---|
| **`expo-audio`, `AudioStream`** (recomendada) | PCM `float32` ou `int16` em `ArrayBuffer`, mono, na taxa pedida (padrão de 48 kHz), com a taxa real em cada bloco | MIT, mantida pela Expo; a versão acompanha o SDK (`~58.0.12`). O `AudioStream` existe desde a 56.0.0, de maio de 2026 | O módulo nativo ainda não está no app: exige novo build de desenvolvimento. O Expo Go já o traz | Pacote de 1,35 MB. No Android, traz o Media3 (ExoPlayer) para reprodução, que não usamos; o aumento do APK não foi medido | Recurso recente. Algumas correções do `AudioStream` só saíram na 59.0.0 (09/12/2026, SDK 59, ainda `next`). No Android, blocos chegavam depois de reiniciar e a captura vazava quando a parada falhava. No iOS, a captura ficava presa após falha ao iniciar, a permissão voltava negada logo depois de concedida e o carimbo de tempo atrasava. O tamanho do bloco não é documentado |
| `react-native-audio-api` (Software Mansion) | `AudioRecorder.onAudioReady` com `float` e tamanho de bloco configurável; implementa a Web Audio API | MIT, mantida por empresa; versão 1.0.2 | Build nativo | Pacote de 9,2 MB, com motor C++ e FFmpeg embutido por padrão (pode ser desligado) | Compatibilidade com o RN 0.88 não verificada. Traz muito mais do que o necessário (reprodução, efeitos), fora do ciclo do SDK |
| `@siteed/audio-studio` (antes `@siteed/expo-audio-studio`) | PCM em tempo real, com análise e gravação | MIT, com um só mantenedor; o nome antigo foi marcado como obsoleto | Build nativo | Não medido | Depende de uma pessoa e traz gravação, que a BR26 dispensa |
| Módulo Expo próprio (`AudioRecord` em Kotlin, tap do `AVAudioEngine` em Swift) | O que escrevermos | Nossa | Build nativo | Mínimo | Código nativo sem teste no CI, a manter a cada SDK, com sessão de áudio e interrupções que o Expo já trata |
| Detecção nativa (como `react-native-pitchy`) | Só a frequência | Variável | Build nativo | Pequeno | Descartada: app e web leriam por algoritmos diferentes, e o núcleo compartilhado ficaria sem uso |

O antigo `expo-av` foi substituído pelo `expo-audio` e não entrou na comparação.

**Recomendação: `expo-audio`.** É o módulo oficial do SDK em uso, e o `npx expo install` instala a versão que combina com ele. Tem a mesma licença e o mesmo ciclo do `expo-sqlite`, do `expo-network` e do `expo-secure-store`, já usados. O plugin escreve o texto da permissão e não liga captura em segundo plano. A dependência nova se justifica porque o app não tem hoje nenhum acesso ao microfone.

Enquanto o projeto estiver no SDK 58, o adaptador contorna os defeitos conhecidos:
- Cada captura tem um número, e blocos de uma captura encerrada são descartados.
- Depois de pedir a permissão, o adaptador a relê com `getRecordingPermissionsAsync` antes de tratá-la como recusada.
- O carimbo de tempo do bloco não é usado.

A atualização para o SDK 59 traz as correções e entra na DEM-041. Se a medição no aparelho mostrar blocos grandes demais (latência) ou falhas sem contorno, a alternativa é a `react-native-audio-api`, com o FFmpeg desligado, atrás da mesma porta.

Uso previsto:
- Ao abrir o afinador, `getRecordingPermissionsAsync` e, se a pessoa ainda não respondeu, `requestRecordingPermissionsAsync`.
- No iOS, `setAudioModeAsync({ allowsRecording: true })` antes de começar e `false` ao parar.
- `AudioStream` com `{ sampleRate: 48000, channels: 1, encoding: 'float32' }`. O adaptador entrega à porta `new Float32Array(buffer.data)`, com `buffer.sampleRate`.
- `startFileRecordingAsync` nunca é chamado (BR26), e um teste confere isso.

**(iv) Permissões e privacidade.**
- Android: `RECORD_AUDIO`, pedida em execução e declarada pelo plugin (`recordAudioAndroid: true`). O Android não mostra texto nosso no pedido, então a tela do afinador explica o uso ao lado. Sem serviço em primeiro plano: `enableBackgroundRecording: false`. Depois do `prebuild`, conferir no manifesto que nenhuma outra permissão entrou; se entrar, bloqueá-la em `android.blockedPermissions`.
- iOS: `NSMicrophoneUsageDescription`, escrita pelo plugin (`microphonePermission`), com o texto "A Cecília usa o microfone só no afinador, para reconhecer a nota do seu instrumento. O som é analisado no aparelho e nunca é gravado nem enviado." Sem o modo de áudio em segundo plano.
- Web: o navegador faz o pedido, e a tela dá a mesma explicação.
- Momento do pedido: só ao abrir o afinador (BR26). Se a pessoa recusou e ainda é possível perguntar, a tela oferece "Permitir microfone". Se o sistema bloqueou (`canAskAgain` falso), o app oferece "Abrir configurações", e a web explica como liberar o site no navegador. Sem microfone, com o microfone ocupado ou sem suporte, a tela diz o que houve, e o restante do app segue.
- Segundo plano: a captura para quando a pessoa sai da tela, quando o app vai para segundo plano (`AppState`) e quando a aba fica oculta (`visibilitychange`). Ela volta sozinha quando a tela reaparece, sem novo pedido, e o indicador de microfone do sistema se apaga enquanto isso. Nenhuma plataforma captura em segundo plano.
- LGPD: o som captado pode conter voz e conversas, que são dados pessoais. O tratamento é só local, transitório e em memória, limitado a reconhecer a nota (art. 6º, I e III). Nada sai do aparelho, e os erros registram só o tipo da falha.
- Transparência (art. 6º, VI): os textos de permissão dizem o uso. A política de privacidade, ainda não escrita e exigida para o lançamento (PRD), precisa dizer o mesmo.
- Lojas: entendemos que som tratado só no aparelho não é dado coletado, nem na App Store nem na "Segurança dos dados" do Google Play. Conferir os formulários ao publicar. Como nas demais decisões, a leitura jurídica não foi validada.

**(v) Portas, testes, desempenho e acessibilidade.**

*Portas e adaptadores.*
- `MicrophoneSource` entrega blocos contínuos nas duas plataformas. Por isso a janela deslizante fica no núcleo e é testada uma vez.
- `AppVisibility` (`isVisible()` e `subscribe()`) diz quando parar: `document.visibilityState` na web e `AppState` no app.
- Os adaptadores são criados só em `apps/*/src/providers`.
- No modo demonstração vale o microfone de verdade, porque o afinador não tem dado fictício.

*Testes*, escritos antes do código:
- Núcleo (Vitest), com sinais sintéticos gerados no próprio teste:
  - senoides nas cordas do violão e do baixo (de quatro e de cinco cordas), em B0 e em C7, a 44,1 e 48 kHz, com erro de até 1 cent;
  - notas desafinadas em ±7, ±23 e ±49 cents;
  - harmônicos com o segundo mais forte que a fundamental, e a fundamental ausente, sem erro de oitava;
  - uma corda beliscada sintética (Karplus-Strong), que decai;
  - ruído branco de semente fixa, com relação sinal-ruído de 20 dB e erro de até 3 cents;
  - silêncio, ruído puro, deslocamento DC e sinal saturado, que não podem gerar leitura;
  - Lá de referência diferente de 440 Hz.
- Leitura (Vitest):
  - um salto isolado de oitava não aparece;
  - a nota respeita a histerese, e a corda-alvo só troca com folga;
  - o afinado entra e sai nos limiares;
  - o silêncio volta a "Toque uma corda" no tempo certo, com relógio injetado.
- `useTuner` (Vitest), com fonte falsa:
  - a permissão só é pedida com a tela aberta, e cada recusa leva ao seu estado;
  - a captura para ao desmontar e em segundo plano, e volta ao reaparecer;
  - blocos tardios são ignorados;
  - montado o app inteiro sem abrir o afinador, o microfone não é pedido.
- Web:
  - adaptador com `getUserMedia` e Web Audio falsos: restrições, parada das trilhas e tradução das recusas;
  - telas com axe;
  - Playwright no Chromium com o microfone falso alimentado por um WAV gerado no teste (`--use-fake-device-for-media-stream` e `--use-file-for-fake-audio-capture`). 110 Hz mostra A afinado, e 108 Hz manda apertar a corda. O mesmo cenário confere que nenhuma requisição sai durante a afinação e que `/tuner` reabre com a rede cortada.
- App (Jest), com `expo-audio` simulado: opções da captura, pedido e releitura da permissão, `startFileRecordingAsync` nunca chamado, parada em segundo plano e telas com o leitor de tela simulado.
- Aceite com microfone real: ver a DEM-044.

*Desempenho.*
- Um detector é criado para a taxa e o tamanho da janela, com a janela e os buffers de trabalho alocados uma vez. Nada é alocado a cada bloco.
- Metas propostas: analisar uma janela em até 5 ms no Galaxy A34, com o Hermes (não medido); mostrar a leitura em até 250 ms depois de tocar a corda; ao menos 10 atualizações por segundo.
- Se o Hermes não der conta, filtrar e reduzir a taxa por 2 ou 4 antes da análise, o que ainda cobre C7.

*Acessibilidade.*
- O estado nunca depende só da cor. A tela mostra o ponteiro, o desvio com sinal ("−12 cents"), o texto da ação ("Aperte a corda", "Afrouxe a corda", "Afinado") e uma forma (seta para cima, seta para baixo ou marca de afinado). No cromático, a ação é "Abaixo da nota" ou "Acima da nota", porque nem todo instrumento tem corda.
- Leitor de tela: a nota é lida por extenso em português ("Mi 2, 12 cents abaixo. Aperte a corda."). O anúncio só acontece quando muda a nota, a ação ou o afinado, no máximo a cada 1,5 s. Na web, por região viva (`aria-live="polite"`); no app, por `AccessibilityInfo.announceForAccessibility`.
- Alvos de toque de 44 px ou mais nos seletores de modo, de afinação e de corda.
- Contraste pelos tokens do design system. O ponteiro não se anima quando o sistema pede movimento reduzido, e os textos crescem com o tamanho de fonte do sistema.

**Impacto.**
- Dependência nova só no app: `expo-audio` (`~58.0.12`), com o plugin no `app.json` e um novo build de desenvolvimento.
- Web e pacotes: nenhuma biblioteca nova.
- `PlatformServices` ganha `microphone` e `appVisibility`, opcionais: sem eles, o afinador não aparece.
- O catálogo de textos ganha a seção do afinador.
- O service worker guarda mais um documento público e o arquivo do worklet (ADR-021).
- Backend, banco e OpenAPI não mudam.

**Chave de build da web (12/12/2026).** `NEXT_PUBLIC_TUNER=off` desliga o afinador só na web: `/tuner` responde 404, as entradas somem e o service worker (`?tuner=off`) deixa de guardar a página e o worklet. Desde 20/12/2026, a homologação usa `on` no `fly.toml`. Não é recurso por usuário nem por servidor: muda com um novo build.

**Limites conhecidos.**
- A precisão depende do microfone e do ruído do lugar. Além do portão, não há filtro de ruído.
- Com fone Bluetooth, a entrada pode passar para o microfone do fone, de qualidade menor.
- O Safari pode aplicar tratamento de voz mesmo com as restrições desligadas (não verificado).
- O desempenho no Hermes e o tamanho do bloco do `AudioStream` só serão conhecidos no aparelho.

**Decisões do usuário (2026-12-11).** O usuário pediu que Claude respondesse, com o baixo incluído além do violão. Valem os padrões propostos.
1. Entra no lançamento, com prioridade P3 provisória (o PRD não prevê o afinador; a ordem entre as demandas continua do usuário).
2. Instrumentos: violão e guitarra, baixo (quatro e cinco cordas), cavaquinho, ukulele e violino, além do modo cromático.
3. O Lá de referência é ajustável de 430 a 450 Hz, com 440 Hz de início, guardado como preferência local.
4. Tolerância de ±5 cents, sem modo mais exigente.
5. Onde fica a entrada. Na web, a proposta é a página pública `/tuner`, sem conta, para abrir sem rede como `/offline`, com atalhos no Início, no modo músico e na tela das cópias. No app, uma tela fora das abas, aberta pelo Início, pelo modo músico e pela tela das cópias sem rede.
6. O afinador é gratuito, fora de qualquer plano (BR14).
7. A tela fica acesa durante a afinação: `expo-keep-awake`, que já é dependência, no app, e a Screen Wake Lock API na web.
8. Aprovado o `expo-audio`, no SDK 58 e com os contornos no adaptador. Atualizar para o SDK 59 fica para outra demanda.

**Calibração da etapa 1 (2026-12-11).** Valores fixados pelos testes do núcleo, com sinais sintéticos (`packages/chords/src/tuner/`). Os que mudaram em relação à proposta estão marcados.
- Janela: a potência de 2 que cobre 2,5 períodos da nota mais grave do modo (a corda mais grave; B0 no cromático), com mínimo de 1.024 amostras. *Mudou*: a proposta dizia três períodos, mas os seus próprios números (4.096 para o B0) já davam 2,6. Ficam 2.048 no violão, 4.096 no baixo e no cromático e 1.024 no cavaquinho, no ukulele e no violino, a 44,1 e a 48 kHz.
- Salto: 20 ms exatos (960 amostras a 48 kHz, 882 a 44,1 kHz), nunca maior que a janela. *Mudou*: a proposta citava 1.024 amostras.
- Faixa: no cromático, de meio semitom abaixo de B0 a meio acima de C7, ou seja, as notas de B0 a C7 com qualquer desvio. *Mudou*: a proposta não dizia a folga. No modo por instrumento, seis semitons além das cordas extremas, como proposto. O período mais longo lido é metade da janela: no baixo de cinco cordas a 48 kHz, a leitura vai até cerca de 23 Hz, e a folga abaixo do B0 fica em quatro semitons e meio.
- Detecção: MPM com k = 0,9, como proposto. *Acrescentado*: o vértice do pico é ajustado por mínimos quadrados sobre o 1% mais alto do pico, porque, com três pontos, o ruído de 20 dB deslocava em até 6,5 cents os picos largos das notas graves; e o período é medido de novo no maior múltiplo que cabe na janela, o que divide o erro das notas agudas. O deslocamento DC é retirado antes da análise.
- Portão: nível RMS das amostras mais novas (o último salto), sem o DC, de ao menos −50 dBFS, e claridade de ao menos 0,9, como proposto.
- Ataque: a subida de 6 dB ou mais entre duas análises descarta 60 ms. *Acrescentado*: a proposta não dava o limiar.
- Suavização: mediana das últimas cinco estimativas e média exponencial dos cents com α = 0,3, como proposto. *Acrescentado*: nada aparece antes de três estimativas, e a mediana usa sempre uma quantidade ímpar (três ou cinco), para que uma estimativa errada no início também não apareça.
- Histerese da nota (60 cents), da corda (50 cents) e do afinado (±5 e ±8 cents), como proposto. Uma corda fixada que não existe na afinação é ignorada.
- Silêncio: a leitura fica marcada como sem som na primeira análise sem estimativa válida e volta a pedir uma nota 1,5 s depois do último som, como proposto. O som seguinte recomeça a mediana, a média e as histereses.
- Tempo: contado pelas amostras recebidas. O núcleo não precisa de relógio.
- Resultados medidos: senoides de B0 a C7 com até 0,26 cent de erro; seis formas de harmônicos (segundo harmônico mais forte, fundamental 10 dB abaixo do segundo, fundamental fraca como no baixo, fundamental ausente, só harmônicos ímpares) com até 0,13 cent, sem erro de oitava; ruído branco a 20 dB, até 1,1 cent por janela; ruído puro com claridade de no máximo 0,09. Uma janela de 4.096 amostras levou cerca de 1,4 ms no Node (V8) do computador de desenvolvimento; no Hermes ainda não foi medido.
- Nomes confirmados. `@missa/chords`: `createTuner` (recebe `PcmBlock` e devolve `TunerReading`), `TunerMode`, `TunerSettings`, `createPitchDetector`, `describePitch`, `noteName`, `TUNINGS` e `isReferenceA4`. A leitura ficou dentro de `createTuner`, que junta janela, detector, nível e leitura, em vez de `nextTunerReading` público. `@missa/app-core`: `useTuner`, `useTunerAvailable`, `describeTunerReading` e `describeMicrophoneFailure`, com as portas `MicrophoneSource` e `AppVisibility` em `PlatformServices`. *Acrescentado*: a falha `needs-gesture`, para o navegador que só libera o som depois de um toque; a tela oferece "Começar a afinar", e `retry` precisa ser chamado dentro desse toque.
- `deps:check`: a regra `tuner-no-network` cobre `packages/app-core/src/tuner/` e `apps/*/src/features/tuner/`, inclusive importações só de tipos.

**Etapa 2, web (2026-12-11).** Feita com testes antes do código; o que a proposta não fixava ou mudou:
- Adaptador em `apps/web/src/providers/browser-microphone.ts`. O `AudioContext` nasce dentro do toque, antes de pedir o microfone, e o `resume()` tem 2 s; sem resposta, a falha é `needs-gesture`. Erro desconhecido do navegador não é traduzido: o contexto fecha e o erro segue para o caso de uso. O nó vai sempre ao destino por um ganho zero; conferido no Chromium e no Firefox, falta o Safari (etapa 4).
- Processador em `apps/web/public/tuner-worklet.js` (`tuner-capture`): junta quadros de qualquer tamanho em blocos de 1.024 e transfere o buffer.
- `AppVisibility` pela Page Visibility API (`browserVisibility`, em `browser-media.ts`). O microfone de verdade vale também no modo demonstração.
- Anúncios: `useTunerAnnouncement`, em `app-core`, entrega o texto da região viva, só para nota com som, no máximo a cada 1,5 s, com o último valor guardado para o fim do intervalo. O silêncio limpa o texto.
- `MIN_REFERENCE_A4` e `MAX_REFERENCE_A4` saíram de `@missa/chords`, para a tela listar o Lá de referência sem repetir os limites.
- Instrumento e Lá de referência: o Lá é lembrado no aparelho (`localStorage`, chave `missa-tuner-reference-a4`); o instrumento começa em violão e guitarra a cada visita, porque a decisão 3 só pede o Lá.
- O `useWakeLock` saiu do modo músico para `features/wake-lock` e passou a aceitar `active`: a tela fica acesa só enquanto o afinador escuta.
- O modo músico abre o afinador com `?back=` para a mesma música (`/play/<evento>?item=N`, ou `/offline?event=<id>&item=N` nas cópias, que agora aceita `item`). O "Voltar" só aceita caminho da própria origem.
- Service worker: ver ADR-021. A navegação para `/tuner`, com qualquer `back`, vai à rede e, sem ela, entrega a página guardada; o worklet vem do aparelho.
- `Permissions-Policy: microphone=(self)` em todas as páginas.
- Testes com axe: o projeto já roda o axe pelo `@axe-core/playwright`, nas jornadas e na página `/design-system`. Para não acrescentar `jest-axe` ou `vitest-axe`, as telas do afinador passam pelo axe no Playwright, nas cinco larguras e nos dois modos, e os estados da leitura estão em `/design-system`. Nenhuma dependência nova.
- Playwright no Chromium (`e2e/tuner.spec.ts`, modo demonstração): 110 Hz no violão é A2 afinado; 108 Hz pede "Aperte a corda" com −32 cents; 41,2 Hz no baixo de quatro cordas é E1 afinado; o microfone recusado mostra o aviso; nenhuma requisição sai durante a afinação, nem ao trocar o instrumento e o Lá. O Chromium sem interface recusa o microfone com `NotSupportedError`; os testes ligam `--use-fake-ui-for-media-stream` (`=deny` para a recusa).
- Sem rede, no modo real com o backend de verdade (`e2e-real/tuner.spec.ts`), no Chromium e no Firefox: uma visita com rede instala a entrada; com o navegador reiniciado e sem rede, o `/tuner` abre e escuta (no Firefox, o tom falso do navegador, no cromático). O modo músico sem rede abre o afinador e volta à mesma música (`e2e-real/downloads.spec.ts`). Com o service worker anterior, o cenário falha onde a página deveria estar guardada. O service worker só é registrado no modo real; o modo demonstração não abre sem rede.
- Medido no modo real: ao carregar `/tuner`, o provedor de sessão do layout raiz faz um `GET /api/v1/me`, com ou sem conta, como em qualquer página. O afinador em si não consulta nada, e nada sai durante a afinação. Ver "Pendências da etapa 2".
- Não feito na etapa 2: o microfone desconectado durante a afinação (trilha encerrada) não vira falha, e o aceite com microfone real fica para a etapa 4.

**Decisões da etapa 2 (2026-12-11, por delegação do usuário).**
- A consulta da sessão (`/api/v1/me`) ao abrir `/tuner` é aceita. Ela não leva som nem dados do afinador, não é necessária para afinar e, sem rede, falha sem impedir a afinação (a jornada sem rede passa). A BR27 foi reescrita para dizer isso. Um layout raiz próprio para `/tuner` mudaria a composição da web (ADR-018) por um ganho que a regra não exige; se o usuário quiser a consulta zerada, é uma demanda à parte.
- O service worker continua só no modo real. Abrir sem rede no modo demonstração não é um caso de uso; o demo é ferramenta de desenvolvimento.
- Os testes de ruído do núcleo (centenas de análises cada) ganharam prazo explícito de 30 s, porque a verificação em paralelo estourava os 5 s do padrão do Vitest. Nenhuma asserção mudou.

**Etapa 3, app (2026-12-11).** Feita com testes antes do código, só com Jest e `expo-audio` simulado; nada foi conferido em aparelho. O que a proposta não fixava ou mudou:
- Dependência: `expo-audio` 58.0.12 (`npx expo install`). API usada, lida no pacote instalado: `new AudioModule.AudioStream({ sampleRate: 48000, channels: 1, encoding: 'float32' })`, `addListener('audioStreamBuffer', …)`, `start()`, `stop()` e `release()`, `getRecordingPermissionsAsync` e `requestRecordingPermissionsAsync`. O bloco chega como `{ data: ArrayBuffer, sampleRate, channels, timestamp }`. No Android, o código nativo lê blocos de 100 ms (4.800 amostras a 48 kHz); no iOS, o tap do `AVAudioEngine` pede 0,1 s. Medir na etapa 4.
- Plugin: `microphonePermission` com o texto aprovado, `recordAudioAndroid: true`, `enableBackgroundRecording: false` e `enableBackgroundPlayback: false`. *Acrescentado*: o padrão do plugin é `enableBackgroundPlayback: true`, que poria o modo de áudio em segundo plano no iOS e o serviço de reprodução em primeiro plano no Android. Além disso, o plugin e o manifesto da biblioteca declaram `MODIFY_AUDIO_SETTINGS`, que só serve à reprodução, por isso ela entrou em `android.blockedPermissions`. Um `prebuild` numa cópia descartada (as pastas `android/` e `ios/` não são versionadas) mostrou só estas diferenças: `RECORD_AUDIO`, a remoção de `MODIFY_AUDIO_SETTINGS` (`tools:node="remove"`) e `NSMicrophoneUsageDescription` com o texto aprovado, sem `UIBackgroundModes` e sem serviço. O manifesto final, depois da fusão do Gradle, não foi conferido, porque não houve build nativo.
- *Mudou*: não se chama `setAudioModeAsync`. O `AudioStream` do iOS já põe a sessão em `.record` com o modo `.measurement`, que desliga o tratamento de voz. Além disso, no SDK 58, um modo parcial volta `playsInSilentMode` a falso e trocaria a categoria por uma que não grava.
- Adaptador `createExpoMicrophone`, em `apps/mobile/src/providers/expo-microphone.ts`. Ele lê a permissão e, se ainda dá para perguntar, faz o pedido; o sistema fechado (`canAskAgain` falso) vira `blocked`. Contornos do SDK 58, todos testados:
  - depois do diálogo, a permissão é relida e vale a releitura;
  - cada captura tem um `AudioStream` e um ouvinte próprios, removidos ao parar, e por isso blocos de uma captura encerrada nunca chegam à seguinte (*mudou*: no lugar do número por captura);
  - a captura que falha ao iniciar é parada e liberada;
  - `release()` roda mesmo quando `stop()` lança, o que contorna em parte o vazamento do Android, porque o gravador nativo fica para o coletor;
  - o carimbo de tempo não é usado.
- Falhas ao iniciar, pelo código do módulo nativo: `ERR_AUDIO_PERMISSIONS` vira `denied`; `ERR_AUDIO_STREAM_INITIALIZATION` (Android) e `ERR_UNEXPECTED` (erro nativo genérico do iOS) viram `busy`; `ERR_AUDIO_STREAM` (iOS sem entrada) vira `no-microphone`; `ERR_AUDIO_STREAM_UNSUPPORTED_CONFIG` e `ERR_MICROPHONE_USAGE_DESCRIPTION` viram `unsupported`. Outro erro segue para o caso de uso. Tratar `ERR_UNEXPECTED` como ocupado é uma suposição, a confirmar no iPhone. "Abrir configurações" chama `Linking.openSettings()`.
- `AppVisibility` pelo `AppState` (`app-state-visibility.ts`). Só `background` esconde o app, porque no iOS `inactive` (central de controle, alertas) ainda é o app na tela. *Acrescentado*: no Android, o diálogo de permissão é outra Activity, e o `AppState` passa a `background` enquanto a pessoa responde. Sem cuidado, o caso de uso cancelava o próprio pedido e perguntava de novo. Por isso a visibilidade fica de pé enquanto o sistema pergunta e até o app voltar.
- O microfone e a visibilidade são criados em `mobile-providers.tsx`, nos modos demonstração e real. O Lá de referência é guardado no `expo-secure-store`, já usado pela aparência, com a chave `missa.tuner.referenceA4`. Não é segredo, mas assim o app não ganha outro armazenamento. É uma preferência do aparelho e continua depois de sair da conta, como na web.
- Tela em `apps/mobile/src/features/tuner` e rota `/tuner` fora das abas. É uma rota de membro sem área, porque no app toda a pilha pede sessão. As entradas são três:
  - no Início, para todos os papéis;
  - no modo músico, por um ícone na barra de cima, fora do modo foco. Ele empilha o afinador, e "Voltar" devolve a mesma música;
  - nas cópias sem rede. Sem rede, a pilha do roteador não existe, então a própria tela das cópias alterna entre a lista, o modo músico e o afinador, e volta à mesma cópia e ao mesmo item.
- Acessibilidade no app:
  - a leitura é um só elemento para o leitor de tela;
  - `AccessibilityInfo.announceForAccessibility` fala cada texto novo de `useTunerAnnouncement` e cada falha;
  - o papel `alert` fica no texto da falha, porque na caixa inteira os botões deixariam de ser tocáveis;
  - as cordas são botões de alternância de 44 × 66 pt. A medida fica selecionada, com borda grossa; a fixada fica marcada, com fundo e alfinete;
  - a nota cresce com a fonte do sistema até 1,5 vez;
  - o ponteiro não se anima.
- A tela fica acesa só enquanto escuta (`useKeepAwake` num componente montado só nesse estado).
- Testes: adaptador (21), visibilidade (8), composição (4), Lá de referência (15), leitura (13), tela (29) e entradas (Início, modo músico, cópias sem rede e rota). Depois de cada teste do adaptador, confere-se que `startFileRecordingAsync` não foi chamado. Mutações manuais: 41 no adaptador e na visibilidade (as 4 sobreviventes eram código morto ou caso sem teste, ambos corrigidos), 3 na composição, 9 no Lá, 8 na leitura (1 sobrevivente, o ícone trocado, levou o teste a conferir a forma desenhada), 18 na tela e 11 nas entradas, todas pegas no fim.
- Bundles exportados com `expo export`: Android (Hermes, 3.997 módulos) e iOS (4.002 módulos), os dois com o adaptador e a tela.
- Não feito na etapa 3:
  - build de desenvolvimento, aceite no Galaxy A34 e no iPhone e afinar depois de reiniciar em modo avião (etapa 4);
  - o microfone desconectado durante a afinação não vira falha, como na web;
  - depois de "Abrir configurações", a volta ao app não religa sozinha: a pessoa toca em "Tentar de novo", porque depois de uma recusa só o toque pede de novo (etapa 1).

## ADR-034 — Links propostos com a nova versão (DEM-045)
**Aceita** em 2026-12-12, a pedido do usuário: quem propõe uma nova versão pode propor também o link do YouTube e o do Spotify, e o link só vale na música quando a moderação aprova a versão. Escolhas do usuário: a moderação mantém a troca direta (`PUT /moderation/songs/{songId}/links`) e o preenchimento do administrador (ADR-032) segue gravando em campo vazio.

**Onde o link fica.** Na própria versão, que é imutável (BR06): duas colunas novas em `song_versions` (`proposed_youtube_url`, `proposed_spotify_url`, mesmos limites de `songs`). O link da música continua em `songs` e vale para todas as versões (ADR-026). A versão é só o pedido de troca.

**Regra.** No domínio, `reviewVersion` aplica os links propostos à música apenas quando a decisão é aprovar: serviço a serviço, e um serviço sem link na proposta não muda o que a música já tem. Recusar descarta os links com a versão. A aprovação já exige o registro de autorização (BR05) e vale a BR22 para quem da moderação enviou a versão. O caso de uso `Moderation.review` grava o link na mesma transação e registra `links-changed` na auditoria, com a versão e os endereços na anotação; sem mudança real (o link proposto já é o da música), nada é gravado nem registrado.

**Contrato.** `POST /songs/{songId}/versions` aceita `links` (o mesmo `SongLinks` do envio de música nova); um link que não é do serviço responde 400. `SongVersion` ganha `proposedLinks`, ausente quando a versão não propôs nenhum. Visibilidade é a da versão: a pessoa que a enviou e a moderação, até a decisão. OpenAPI 0.23.0.

**Clientes.** O editor de nova versão passa a mostrar os dois campos, em branco (em branco, o link atual não muda), com a mesma validação da música nova. Na análise, a moderação vê os links propostos como botões que abrem o serviço, com o aviso de que só valem se ela aprovar. Web, app e modo demonstração seguem o mesmo contrato.

**Alternativas descartadas.**
- Tirar a troca direta da moderação: o usuário preferiu mantê-la.
- Gravar o link na música ao propor e reverter na recusa: o link apareceria para todos antes da aprovação.
- Uma fila de aprovação de links separada das versões: duplicaria a análise; a versão já é o que a moderação revisa.

**Impacto.** Migração nova (duas colunas, sem backfill); OpenAPI 0.23.0; nenhuma biblioteca nova.

**Limites.**
- Não há como propor a retirada de um link por versão; quem retira é a moderação, pela troca direta.
- Propor só o link, sem mudar a cifra, ainda exige uma versão com cifra e a declaração de autorização.

## ADR-035 — Finalizar o evento no lugar da duração fixa (DEM-046)
**Aceita** em 2026-12-12, a pedido do usuário: o evento de um dia (missa, ensaio, louvor e adoração) deixa de valer como "em andamento" por um tempo fixo; fica em andamento até a equipe finalizar. Escolhas do usuário: sem ninguém finalizar, ele continua em andamento; quem pode editar o evento pode finalizá-lo.

**Revisão de 2027-01-01 (DEM-187), a pedido do usuário.** O evento de um dia que ninguém finalizou sai sozinho na virada do dia, no fuso dele, e nunca antes de quatro horas do início. `eventPhase` calcula isso pela hora; `finishedAt` continua nulo, sem rotina no servidor, migração nem mudança de contrato, e os eventos antigos esquecidos passam para os anteriores assim que a versão entra. O servidor aplica a mesma regra ao convite de quem toca e à escala. Um app ou uma aba anterior mostra o evento em andamento até ser atualizado. Vale no lugar de "sem ninguém finalizar, ele continua em andamento", da alternativa descartada da meia-noite e do primeiro limite abaixo.

**Dado.** Coluna nova `events.finished_at` (`timestamptz`, nula); `MinistryEvent.finishedAt` é opcional no cliente, para cópias guardadas antes do campo, e vale como `null`. Não é um novo `status`: o evento finalizado continua agendado e editável (BR10 só trava o cancelado), e cancelar segue definitivo.

**Regra.** No domínio, `eventPhase` dá "em andamento" ao evento de um dia desde o início até `finishedAt`. Um `finishedAt` anterior ao início não vale (`isEventFinished`): é de antes de o evento ser remarcado, e assim a edição não precisa apagá-lo. `checkEventFinish` aceita só evento agendado, de um dia e já iniciado; o retiro tem término próprio. O instante vem do relógio do servidor (porta `Clock`), nunca do cliente.

**Contrato.** `POST /events/{eventId}/finish` (`manage_events`, sem corpo): 200 com o evento e o `ETag` novos, e a versão sobe, como no cancelamento. Repetir devolve o mesmo evento. 400 `event-not-started` ou `event-finish-not-allowed`; 409 `event-cancelled`. `Event.finishedAt` é obrigatório na resposta. OpenAPI 0.24.0.

**Dados antigos.** A migração marca como finalizados, às duas horas depois do início, os eventos agendados de um dia que a regra anterior já daria como passados; do contrário todos apareceriam em andamento de uma vez.

**Clientes.** O caso de uso `useFinishEvent` (app-core) diz se há o que finalizar e grava o resultado no cache; web e app mostram "Finalizar evento", com confirmação, na tela do evento de quem gerencia e só enquanto ele está em andamento. O modo demonstração segue o mesmo contrato.

**Alternativas descartadas.**
- Três horas fixas: era o pedido anterior, trocado pelo usuário porque as celebrações terminam em momentos distintos.
- Duração escolhida ao criar o evento: obriga a adivinhar o fim; a equipe sabe quando acaba.
- Encerrar sozinho à meia-noite: o usuário preferiu que só a equipe encerre.

**Impacto.** Migração nova (uma coluna, com ajuste dos eventos antigos); OpenAPI 0.24.0; nenhuma biblioteca nova.

**Limites.**
- Uma missa que ninguém finaliza fica em "Em andamento" indefinidamente.
- Não há como desfazer a finalização; editar o horário de início para depois dela a faz perder o efeito.

## ADR-036 — Sem registro de autorização por música (DEM-047)
**Aceita** em 2026-12-13, a pedido do usuário: as permissões por música (exportar PDF e as demais) saem do sistema, e toda música que entra na biblioteca já tem tudo isso. Escolhas dele: remover o registro inteiro (quem autorizou, evidência, atribuição, território, prazo e usos) e valer para todas as músicas, inclusive as já publicadas. Substitui o [ADR-014](#adr-014--registro-das-autorizações-de-uso-dem-004).

**Regra.** Aprovar uma versão é só decidir: `ReviewDecision` de aprovação não carrega mais autorização, e `reviewVersion` não recebe mais data. Transposição, cópia offline e exportação em PDF não consultam concessão: o rascunho aceita qualquer tom, o pacote offline inclui toda cifra publicada, e o PDF sai com cifra ou só letra para toda música. Na falta de um tom válido do evento, o PDF usa o tom original. A cópia offline vale sempre 7 dias (DEM-006).

**Dados.** A migração remove a tabela `rights_records`; os registros gravados são descartados (a descida recria a tabela vazia). O registro da auditoria de uma aprovação passa a ter a nota fixa "Versão aprovada." no idioma do servidor, porque antes a nota era a evidência.

**Contrato.** `POST /moderation/submissions/{versionId}/decision` aprova com `{ kind: approve }`; o corpo antigo, com `rights`, é recusado (400). Saem `ModerationCase.rights` e `SongVersion.attribution`. `GET /events/{id}/offline-manifest` aceita `purpose` e o ignora, porque versões anteriores do app ainda o enviam. OpenAPI 0.25.0.

**Clientes.** A análise do moderador perde o formulário de autorização e a seção "Autorização registrada"; a tela da música deixa de mostrar a atribuição; o PDF deixa de imprimir a atribuição. O modo demonstração segue o mesmo contrato.

**Alternativas descartadas.**
- Manter o registro e só liberar os usos: o usuário preferiu remover o registro inteiro.
- Valer só para as músicas novas: exigiria manter o código que consulta os usos.

**Impacto.** Migração nova que apaga dados; OpenAPI 0.25.0; nenhuma biblioteca nova. Os direitos autorais deixaram o projeto em 23/12/2026 ([decisões](../product/DECISIONS.md)).

**Limites.**
- O sistema não guarda mais de onde veio a autorização de uma cifra nem a atribuição exigida pelo titular.
- Versões anteriores do app que ainda mostram o formulário de autorização na moderação não conseguem aprovar até atualizar.

## API inicial
O [contrato OpenAPI](../../backend/openapi.yaml) descreve as rotas entregues em `/api/v1`. A lista abaixo inclui as rotas que ainda precisam ser detalhadas.

POST /auth/{cookie,token}/{signup,login,refresh,logout}; POST /auth/{cookie,token}/google; GET /me/sign-in-methods; POST /me/google; POST /auth/password-reset; POST /auth/password-reset/confirm; GET /me; POST /admin/users/search; PUT /admin/users/{userId}/roles/{role}; GET/POST /ministries; GET /ministries/{id}; POST /ministries/{id}/invitations; POST /ministries/{id}/invitations/{invitationId}/revoke; POST /invitations/accept; PATCH /ministries/{id}/members/{memberId}; PUT /ministries/{id}/roles/{roleId}/capabilities; GET /songs; GET /artists; GET /artists/{id}; POST /songs/submissions; GET /songs/{id}; POST /songs/{id}/versions; GET /songs/{id}/versions/{versionId}; POST /songs/{id}/reports; GET /moderation/queue; GET /moderation/songs/{id}; POST /moderation/submissions/{id}/decision; POST /moderation/songs/{id}/take-down; POST /moderation/songs/{id}/dismiss-reports; GET/POST /ministries/{id}/events; GET /ministries/{id}/locations?search=; GET/PATCH /events/{id}; POST /events/{id}/dates; POST /events/{id}/cancel; GET /events/{id}/setlist; PUT /events/{id}/setlist/draft; POST /events/{id}/setlist/publish; GET /events/{id}/setlist/{pdf|pptx}/{draft|published}; GET /events/{id}/offline-manifest; GET /liturgy/days/{data}; GET /liturgy/months/{AAAA-MM}; GET /liturgy/suggestions?date=&moment=; GET /me/entitlements. Paginação, erros padronizados, If-Match para concorrência e idempotência de publicação.


## Exportação de repertório em PDF

O repertório também sai em PowerPoint, pela mesma leitura e as mesmas permissões: veja o ADR-045.

Web e mobile perguntam se o arquivo deve sair com cifra ou somente letra. A opção
`format=lyrics` mantém os títulos, com a letra sem acordes, tom e anotações
da cifra. Sem o parâmetro, a API
continua gerando o PDF com cifra.

`GET /events/{eventId}/setlist/pdf/{draft|published}` gera um arquivo A4 com o template da
Cecília. O servidor lê o rascunho persistido, restrito a quem pode editá-lo, ou a última revisão
publicada, disponível aos membros com acesso ao evento. A exportação usa a sequência e as
versões gravadas no repertório. Cada música começa em uma página própria. Quando uma cifra
ocupa mais de uma página, as páginas seguintes indicam a continuação. Cifras retiradas do catálogo aparecem como indisponíveis na posição original. Toda cifra
publicada é exportável (ADR-036); se o tom do evento não for um tom válido, ela aparece no tom original.

O PDFKit fica no adaptador de infraestrutura do módulo de repertórios e incorpora as fontes
Inter e JetBrains Mono usadas pelo app. A geração usa a mesma
seleção autorizada para web, Android e iOS. A resposta autenticada é binária e não é armazenada em
cache. O navegador baixa o arquivo. O app usa Expo Sharing para entregar um arquivo temporário
ao sistema, o que requer um build nativo com o módulo instalado. A exportação depende do servidor
e está disponível no modo real.

## Links de convite de ministério

A jornada de convite usa o mesmo aceite autenticado do código digitado (RF03, BR13, ADR-047).
O link compartilhado aponta para `/invite#code=…`. O fragmento mantém o código fora do pedido
HTTP da página. A tela preserva o convite enquanto a pessoa entra ou cria uma conta. Com uma
sessão, mostra o ministério e o papel, e só entra quando a pessoa confirma (BR49). Em aparelhos com associação de domínio
verificada, o mesmo endereço pode abrir a tela nativa. Nos demais, a web atende o convite.

## Transferência de eventos entre ministérios

A transferência mantém o ID do evento e as referências ao rascunho e às revisões publicadas.
O criador precisa continuar autorizado a gerenciar eventos na origem e no destino. O servidor
valida a versão do evento e vincula o local ao cadastro do destino na mesma transação.
As outras datas do evento vão junto, cada uma com o seu local (ADR-040).
Transferência, cancelamento e gravação do repertório usam a trava da linha do evento para
ordenar as operações que dependem de quem pode gerenciá-lo. A URL do evento permanece
válida para quem tem acesso ao destino. Cópias offline de quem perdeu acesso são invalidadas
quando o cliente voltar a consultar o servidor, conforme BR12.

## ADR-037 — Playlists pessoais, com modo músico e cópia offline (DEM-053)
**Proposta** em 2026-12-14, a pedido do usuário: uma lista de músicas comuns da Biblioteca, como as do Cifra Club, numa aba nova; poder criar eventos com ela, baixá-la para uso sem rede e percorrê-la no modo músico. Regras em BR33 a BR36.

**De quem é.** A playlist é da conta, não do ministério: quem toca sozinho e quem toca em vários ministérios tem a mesma lista, e nenhuma permissão de ministério (BR02) entra na conta. Só a dona a lê ou muda; para as demais contas a rota responde `404`, como se não existisse. Uma playlist de ministério, compartilhada, fica para quando pedirem.

**Dados.** Migração `playlists`: `playlists (id, owner_id, name, revision, created_at, updated_at)` e `playlist_songs (playlist_id, song_id, position, sound_key, capo)`, com chave primária composta (a música não se repete), posição única por playlist e `ON DELETE CASCADE` da playlist para as músicas. A `revision` começa em 1 e sobe uma unidade a cada mudança de nome ou de músicas, na mesma transação; é ela que o app compara (concorrência otimista e conferência da cópia). A playlist guarda a música, não a versão (BR33): ao ler, resolve-se a versão publicada mais recente. Limites no domínio (`playlist-rules`): 80 caracteres, 200 músicas, 50 playlists por conta; o servidor os aplica.

**Módulo.** `backend/src/playlists`, com `application` (casos de uso e portas), `infrastructure` (SQL) e `api` (controller sem regra), como as demais (ADR-018). Do catálogo ele precisa só da porta `PublishedSongs`, que devolve, por música, a versão publicada vigente, o título, o crédito e o tom original; `catalog` a implementa (`CatalogReferences.currentOfSongs`). Rotas, todas autenticadas: `GET /playlists`, `POST /playlists`, `GET /playlists/{id}`, `PUT /playlists/{id}` (nome, músicas na ordem e `revision` esperada; `409 stale_revision` se mudou), `POST /playlists/{id}/songs` (acrescenta uma música ao fim, sem repetir, para o botão da Biblioteca), `DELETE /playlists/{id}` e `GET /playlists/{id}/offline-manifest`.

**Exclusão da conta.** `identity` ganha a porta `AccountContent` (`erase(userId)`), ligada em `account-memberships.module.ts` como já são as demais; `playlists` a implementa e a eliminação da conta (ADR-022) apaga as playlists dela. `SpaceContent` não serve, porque é por espaço, e a playlist é por conta.

**Offline.** Reaproveita a porta `OfflineStore`, os adaptadores IndexedDB e SQLite, a validade de 7 dias, a conferência na abertura e na reconexão e a tela de cópias, sem armazenamento novo. O manifesto ganha `kind: 'event' | 'playlist'` (ausente nas cópias antigas, que são de evento). Para a playlist, `eventId` e `eventTitle` carregam o id e o nome dela: renomear os campos exigiria migrar as cópias já guardadas nos aparelhos, e fica como dívida de nomenclatura. Cada item tem `itemKey = "<playlistId>:<songId>"` (estável, o tom pessoal por música se apoia nele), `eventKey` igual ao tom salvo ou ao original e sem momento. A conferência muda para a playlist, porque o conteúdo dela pode mudar sem a revisão subir (uma versão nova de uma música): `judgeCopy` trata qualquer diferença, na revisão igual, como cópia a trocar, e troca a cópia inteira, o que tira do aparelho a música retirada. Uma revisão do servidor menor que a da cópia continua sendo `ahead`. `404` da playlist apaga a cópia (BR12). O download usa a rota nova; a conferência escolhe a rota pelo `kind` da cópia.

**Ajustes por música em 18/12/2026.** A migração `1796572800000_playlist-arrangements.sql` estende a tabela da ADR-037. O pedido autenticado `POST /playlists/{id}/songs` aceita, além de `songId`, o objeto opcional `arrangement` com `key` e `capo` e a revisão esperada `revision`. Exemplo de corpo para soar em Ré usando posições de Dó.

```json
{ "songId": "b0594578-702b-4c86-93d3-32661ff0d84f", "arrangement": { "key": "D", "capo": 2 }, "revision": 3 }
```

A API verifica a conta, a versão publicada, a validade do tom e a casa inteira entre 0 e 12. Uma revisão informada e desatualizada resulta em 409. Sem ajuste enviado, adicionar novamente mantém o existente. Remover a música descarta seu ajuste. Renomear e reordenar preservam os valores pelo ID da música. O detalhe inclui `songs[].arrangement` quando salvo. O manifesto transporta o tom de execução em `eventKey`, mantém `originalKey` e admite `capo` opcional. A função `shapeKey` deriva a tonalidade de leitura antes de transpor a cifra uma única vez. O conteúdo do catálogo e o hash da cifra permanecem intactos.

Aplique a migração antes da API e atualize a API antes dos clientes. Linhas antigas continuam com ambos os campos nulos. Para reverter, preserve os dados antes de retirar as colunas, pois a migração descendente descarta os ajustes. A jornada `apps/web/e2e-real/capo.spec.ts` cobre a gravação, a retirada do capotraste, a recarga e a reprodução com API e PostgreSQL de teste.

**Modo músico.** `usePlayableSetlist` e a tela do modo músico recebem a origem (`event` ou `playlist`) e só mudam o que depende dela: a rota (`/play/playlist/{id}` na web), o link de saída, os textos e o título. O restante, navegação, tom, fonte, tema, acordes, Modo ensaio e afinador, é o mesmo código.

**Evento a partir da playlist.** Os clientes copiam; o servidor não ganha rota nova. No editor de um repertório vazio e editável de evento de lista livre, "Usar uma playlist" busca a playlist e preenche o rascunho local (`reuseFromPlaylist`, no padrão do RF29). Criar o evento "com a playlist" cria o evento e grava o rascunho em seguida; se a gravação falhar, o evento existe com a lista vazia e a tela avisa, porque a pessoa ainda pode usar a playlist pelo editor. As duas etapas não são atômicas, por escolha: não vale uma rota que cruze `events`, `setlists` e `playlists` por esse ganho.

**Limites.** Criar e editar playlist exige rede (BR11). A cópia offline fica em claro no aparelho, como as demais (ADR-016). Uma playlist de uma música é o único jeito de ter uma música avulsa sem rede (BR28). A playlist não é compartilhável.

**Alternativas descartadas.** Playlist por ministério: mistura permissão com gosto pessoal. Armazenamento offline próprio para playlist: duplicaria os adaptadores e as regras de validade. Versão fixa por música na playlist: pede ação manual a cada versão nova, e a cópia offline já fixa a versão no que importa.

## ADR-038 — Senha para a conta criada pelo Google (DEM-054)
**Proposta** em 2026-12-14, a pedido do usuário: quem se cadastrou com o Google quer poder entrar também com e-mail e senha. Resolve a pendência do [ADR-029](#adr-029--google-na-web-vínculo-com-conta-existente-e-marca-dem-030) ("contas só do Google não têm tela para definir senha") e a parte "definir senha" do item 1 do DEM-184.

**Fluxo.** No Perfil, na seção "Entrar com Google" do app ou, na web, em "Criar senha", dentro de "Como você entra" (DEM-069), a conta que só entra pelo Google encontra o formulário: digita a senha nova duas vezes e escolhe de novo a conta Google. `POST /me/password` recebe `{ idToken, password }` e responde 204. Depois disso a conta entra com o e-mail dela e essa senha, além do Google. O e-mail é o que veio do Google no cadastro (ADR-012), e a tela o mostra antes e depois de criar a senha.

**Por que o Google confirma.** Uma senha nova é um meio de entrada permanente: só com a sessão, quem a roubasse ficaria com a conta mesmo depois de a sessão acabar. É o raciocínio do vínculo (ADR-029), invertido: lá a senha prova a conta para vincular o Google; aqui o Google prova a conta para criar a senha.
- O token precisa ser da conta Google vinculada a esta conta (o `sub` em `user_google_links`). Token de outra conta Google é 403 `other_google_account`; token que não confere, 403 `invalid_google_credential` (403, e não 401, porque o app trata 401 como sessão encerrada).
- Conta que já tem senha recebe 409 `password_already_set`: trocar a senha continua sendo pela recuperação, que prova a posse do e-mail.
- A senha segue as regras do cadastro (`passwordProblem`), conferidas no cliente e no servidor.
- Conta no limite de entrada com Google por endereço (ADR-012).
- A senha só é gravada se a credencial ainda não tiver uma (`password_hash IS NULL`), sob a trava da conta usada na eliminação: de dois pedidos simultâneos só um grava, e nenhuma senha nasce numa conta que está sendo apagada.
- As sessões abertas continuam: nada foi trocado, só acrescentado.

**Banco.** Sem migração: a conta criada pelo Google já tem a credencial com o e-mail e a senha nula, que passa a ser preenchida.

**Cliente.** `SessionApi.createPassword({ idToken, password })` na web e no app; a demonstração recusa com `password_already_set`, porque todas as contas dela entram por senha. `app-core` ganha `useGooglePassword` e `describePasswordCreationError`. Na web, o botão do Google entrega o token depois que a pessoa preencheu as senhas, como no vínculo, e as senhas são conferidas quando ele responde. No app, as senhas são conferidas antes de abrir a lista de contas do Google.

**O que continua igual.** "Esqueci a senha" segue servindo para criar a senha provando o e-mail. A entrada com Google nunca vincula por e-mail (ADR-029). A conta que entra só pelo Google continua pedindo a exclusão sem senha (ADR-022); depois de criar a senha, a exclusão passa a pedi-la.

**Limitações e pendências.**
- Nenhum e-mail avisa que uma senha foi criada, como também não avisa a troca pela recuperação.
- Desvincular o Google continua pendente (DEM-184).
- Se a pessoa mudar o e-mail no Google, a conta continua com o e-mail do cadastro (ADR-012), e é com ele que se entra por senha.

**Alternativas descartadas.**
- Criar a senha só com a sessão: a sessão roubada viraria acesso permanente.
- Só mandar para "Esqueci a senha": já existe e continua, mas obriga a sair do app e abrir o e-mail para algo que a pessoa prova na hora com o Google.
- Pedir também um código por e-mail: o Google já confirmou o e-mail (`email_verified`) e a posse da conta; seria um passo a mais sem ganho.

## ADR-039 — Marcações propostas com a nova versão, e a página da música sem editores (DEM-062)
**Aceita** em 2026-12-14, a pedido do usuário: a página da música na Biblioteca deixa de editar os links do YouTube e do Spotify e as marcações (momentos, tempos litúrgicos e categorias), nem para a moderação, porque qualquer mudança nos dados da música deve passar por "Propor nova versão". Escolhas do usuário: as marcações entram na proposta e só valem quando a moderação aprova a versão, como os links (ADR-034); a correção direta da moderação, de links e de marcações, continua, mas só na tela de análise.

**Onde fica.** Na própria versão, que é imutável (BR06), como os links: três colunas novas em `song_versions` (`proposed_moments`, `proposed_seasons`, `proposed_themes`, `text[]`, com os valores aceitos na música). O banco garante que as três vêm juntas ou nenhuma, que momento e tempo só existem com a categoria `mass` (BR23) e que `fellowship` é exclusiva (BR29).

**Regra.** No domínio, `proposedSongTags` põe a proposta na ordem da liturgia e do catálogo, aplica a BR23 e a BR29 e devolve `null` quando ela não muda nada; a versão só guarda a proposta que muda. `reviewVersion` troca as marcações da música pelas propostas apenas quando a decisão é aprovar, mantendo as celebrações (DEM-005); recusar descarta a proposta com a versão. O caso de uso `Moderation.review` grava na mesma transação e registra `tags-changed` na auditoria, com a versão; sem mudança real, nada é gravado nem registrado. A proposta substitui as marcações inteiras: se a moderação corrigir direto depois da proposta e aprovar a versão, ficam as da versão.

**Contrato.** `POST /songs/{songId}/versions` aceita `tags` (`SongTagging`: `moments`, `seasons`, `themes`); um valor fora da lista responde 400. `SongVersion` ganha `proposedTags`, ausente quando a versão não propôs mudança. `PUT /moderation/songs/{songId}/tags` passa a usar o mesmo `SongTagging`, que agora documenta `themes`, já exigido pelo servidor. Visibilidade é a da versão: a pessoa que a enviou e a moderação, até a decisão. OpenAPI 0.27.0.

**Clientes.** O editor de nova versão, na web e no app, mostra categorias, momentos e tempos já marcados como estão na música, com o aviso de que só mudam quando a moderação aprovar; `useSongSubmission` (app-core) envia as marcações com a versão. Na análise, a moderação vê as marcações propostas à parte, com o mesmo aviso dos links propostos. A página da música deixa de mostrar os editores de links e de marcações e continua com os botões de ouvir. Os editores ficam só na análise. O modo demonstração segue o mesmo contrato.

**Alternativas descartadas.**
- Marcações só pela correção da moderação, fora da proposta: o usuário quis que toda mudança de dados passe pela nova versão.
- Tirar também os editores da análise: sem eles a moderação não retira um link quebrado, porque a proposta só troca link (ADR-034).
- Propor só o que se acrescenta e o que se retira: a revisão conferiria uma diferença, e não as marcações que a música terá.

**Impacto.** Migração nova (três colunas e três restrições, sem backfill); OpenAPI 0.27.0; nenhuma biblioteca nova.

**Limites.**
- A análise só se abre pela fila, por uma versão em análise ou por uma denúncia aberta. Numa música publicada sem caso aberto, a correção direta da moderação depende de uma denúncia; a mudança pela nova versão, de quem enviou a música ou da moderação (BR06, desde 15/12/2026). Como a versão pode não ser de quem enviou a música, a moderação pergunta ao catálogo quem criou cada versão (`creatorsOf`, lido de `song_versions.created_by`), sem que esse dado vá para os clientes junto com a versão.
- Propor só marcações, sem mudar a cifra, ainda exige uma versão com cifra e a declaração de autorização, como os links.
- O servidor não distingue em que tela a moderação corrige: a página sem editores é dos clientes. Um app anterior a esta versão ainda mostra os editores à moderação na página da música, e a troca continua aceita e registrada, porque a permissão é a mesma da análise. Esse app também envia a nova versão sem `tags`, o que não muda as marcações.

## ADR-040 — O mesmo evento em várias datas, com um repertório só (DEM-066)
**Proposta** em 2026-12-15, a pedido do usuário: criar o mesmo evento para várias datas com o mesmo repertório, como o retiro que se repete no ano e a missa de sábado à noite, que é a mesma de domingo de manhã. Regras em BR39.

**Decisão.** Cada data continua sendo um evento, com ID, tela, início, término, fuso, local, situação e versão próprios. As datas do mesmo evento apontam para a primeira (`events.series_id`), e o repertório é o dela: rascunho, revisões publicadas e pacote offline são um só, lidos e gravados por qualquer uma.

**Por que assim.** Andamento, finalização, cancelamento, agenda, calendário, dia litúrgico e fuso já são de uma data. Com uma linha por data, nada disso muda. Um app anterior a esta versão mostra cada data como um evento comum e com o repertório certo, porque as rotas do repertório aceitam o ID de qualquer data.

**Banco.** Migração `event-dates`: `events.series_id`, nulo no evento de uma data só e na primeira, com chave estrangeira composta (`series_id`, `ministry_id`, `type`). Quem lê o repertório é quem participa do ministério, e o tipo define os momentos dele; por isso o banco não aceita datas do mesmo evento em ministérios ou tipos diferentes. `setlists`, `setlist_draft_items` e `setlist_revisions` guardam em `event_id` o ID da primeira data. Sem backfill. O retorno da migração para enquanto houver evento com mais de uma data, porque só a primeira ficaria com o repertório.

**Regra.** No domínio, `seriesIdOf` dá o ID que une as datas: o da primeira, ou o próprio. É também o ID do repertório e o da cópia no aparelho. `checkEventDates` e `checkAnotherEventDate` limitam a 50 datas e recusam duas no mesmo instante ao criar, acrescentar ou remarcar; as canceladas não contam. O título novo vai para todas, também as canceladas, e avança a versão delas. A transferência leva todas num comando só.

**Travas.** Toda escrita trava antes a primeira data do evento, que serve de trava para todas. Sem essa ordem, gravar o repertório por uma data enquanto outra é renomeada ou transferida acaba em impasse no PostgreSQL. Num teste de carga de 15/12/2026, com 1.280 escritas em datas diferentes do mesmo evento, 32 por vez, 306 terminaram em impasse sem a trava e nenhuma com ela. Os testes de integração guardam a ordem com uma carga menor.

**Contrato.** `Event` ganha `seriesId`. `POST /ministries/{id}/events` aceita `otherDates`: entram todas as datas ou nenhuma, e a resposta é a primeira. `POST /events/{id}/dates` acrescenta uma data com o título, o tipo, o fuso, o local e o criador da indicada, e recusa com 409 `event-cancelled` se a indicada foi cancelada. Data repetida e mais de 50 datas respondem 400 (`duplicate-event-date`, `too-many-event-dates`). OpenAPI 0.28.0.

**Clientes.** Usam `seriesIdOf` no que é do repertório (consulta, edição, cópia offline e modo músico) e o ID da data no resto (tela, edição do evento e PDF, que imprime a data). A cópia baixada numa data vale nas outras, e os Downloads listam o evento uma vez. Na web, `/play/{repertório}?event={data}` guarda a data de onde a pessoa veio, para a saída voltar a ela, também depois do afinador. A edição do repertório ainda não salva é da tela, e não do repertório: ao trocar de data com ela pendente, os dois clientes perguntam antes. O modo demonstração segue o mesmo contrato.

**Alternativas descartadas.**
- Um evento com uma lista de datas: andamento, cancelamento, local e dia litúrgico passariam a ser da data dentro do evento, o que muda todas as telas, e os apps já instalados mostrariam uma data só.
- Copiar o repertório para cada data: deixaria de ser o mesmo. Quem quer repertórios que seguem separados já tem o RF29.
- Regra de repetição ("todo sábado"): não foi pedida, e as datas de um retiro não seguem regra.
- Um ID próprio para o repertório, sem o de um evento: trocaria as chaves das três tabelas sem ganho hoje.

**Impacto.** Migração nova, sem backfill; OpenAPI 0.28.0; nenhuma biblioteca nova.

**Limites.**
- Mudar o repertório muda também o que as datas passadas mostram. Quem precisa guardar o que foi tocado num dia cria outro evento.
- Não há ação para separar uma data do evento.
- A cópia que um app anterior baixou por uma data que não é a primeira continua valendo naquele aparelho, mas o app novo não a reconhece como a do evento e oferece baixar de novo.

## ADR-041 — Repertório compartilhado por link (DEM-067)
**Aceita** em 2026-12-15, a pedido do usuário: um ministério que tocou um repertório num evento deve poder passá-lo a outro, de evento passado, em andamento ou futuro. Escolhas do usuário: um link, e não um envio a um ministério escolhido ("pode ser um link e quem recebe pode ver ou integrar"); só o publicado; quem recebe vê, toca, copia para um evento e guarda numa playlist, também no espaço pessoal. Regras em BR40 e RF41.

**Exceção ao isolamento.** O link é a única forma de uma conta de fora ler algo de um ministério (BR03). Ele abre só a última revisão publicada, com o nome, o tipo, a data e o fuso do evento e o nome de quem compartilhou; nunca o local, os membros, o rascunho, as revisões anteriores ou o ID do evento. `GET /events/{id}` e o repertório do evento continuam respondendo `403` a quem só tem o link.

**Dados.** Migração `setlist-shares`: `setlist_shares (id, event_id, ministry_id, code_hash, created_by, created_at)`. O código tem 24 bytes aleatórios em base64url (32 caracteres) e só aparece na resposta que o cria; o banco guarda o SHA-256, como no convite (BR13). Cada "Gerar link" cria uma linha, e as anteriores continuam valendo: quem já recebeu um link não o perde quando outro é gerado. "Parar de compartilhar" apaga todas as do evento. A linha guarda o ministério do evento no momento em que foi gerada; se o evento passa a outro ministério (BR03), o link deixa de abrir, porque quem o gerou falava pelo ministério de origem. Evento cancelado também não abre, e o servidor responde a todos esses casos como a um código que nunca existiu (`404 share-not-found`), sem dizer o motivo. Apagar o evento ou o ministério apaga os links.

**Módulos.** `setlists` ganha o caso de uso `SetlistShares` (situação, gerar, parar e abrir), com as portas `SetlistShareRepository`, `ShareCodes`, `SharedEvents` e `SharingSources`. Gerar e parar exigem `publish_setlists` no ministério do evento; a situação, ser membro. `events` ganha `findBehindShareLink`, a única leitura de evento sem conferir participação, usada só depois que o código foi achado; `ministries` ganha `sharingName`, que dá o nome do ministério ou, no espaço pessoal, o da pessoa. O pacote que o link abre fica em `sync` (`SharedSetlistPackages`), que já monta o conteúdo do repertório para o modo offline a partir do catálogo: as músicas retiradas ficam de fora (BR12) e cada item leva o `songId`, para a playlist. Rotas: `GET`, `POST` e `DELETE /events/{eventId}/setlist/share` e `GET /shared-setlists/{code}`, este para qualquer conta com sessão e sem cache. O formato do código é conferido antes de ir ao banco. O registro de requisições grava o padrão da rota, nunca o código. OpenAPI 0.29.0.

**Evento em várias datas (ADR-040).** O link é gerado numa data e mostra o dia, o horário e o título dela, mas o repertório que abre é o do evento, guardado na primeira data (`seriesIdOf`), como em todo o resto. Cada data tem os próprios links: "Parar de compartilhar" numa data não fecha os gerados em outra, e cancelar uma data fecha só os links dela.

**O link.** `/shared-setlist#code=…`, com o código no fragmento, como o convite: o navegador não o envia ao servidor da web nem no `Referer`. A página do link pede a entrada ou o cadastro ali mesmo, sem perder o código, e abre o modo músico nela mesma, sem navegar. A navegação interna do Next.js duplica o fragmento ao voltar a uma rota já visitada, e o modo músico perderia o código. O afinador volta à página do link com o item no fragmento (`#code=…&item=2`), num carregamento completo. Criar um evento com o repertório passa o código na consulta interna (`/events/new?shared=…`), já com a sessão aberta. No app, `/shared-setlist` é uma rota que abre sem sessão, como `/invite`. O Android (filtro de intenção) e o iOS (`apple-app-site-association`) a reconhecem, e o filtro novo só vale num build nativo novo.

**Clientes.** No `app-core`: `useSetlistShare` gera, conta e para links; `useSharedSetlist` lê o que o link abre, sem tentar de novo um link que não abre; `useSharedPlayableSetlist` entrega o repertório ao modo músico, lido do servidor a cada abertura e sem cópia no aparelho. `useSaveSharedAsPlaylist` cria a playlist com o nome do evento e as músicas na ordem, sem repetir e até 200. Se a gravação das músicas falhar, apaga a playlist vazia. No editor, `reuseFromShared` copia para um repertório vazio do mesmo tipo de evento. `useApplySharedSetlist` faz o mesmo uma vez no evento criado a partir do link. Os dois seguem o padrão do RF29 e da playlist (BR34): o cliente copia para o rascunho local, e o servidor não ganha rota. O tipo de `PlayableRevision` passa a ser só o que o modo músico lê, sem prazo nem ID de evento. Na web e no app, a seção "Compartilhar o repertório" fica na tela do evento publicado e não cancelado, para quem publica. O repertório vazio ganha "Usar um repertório compartilhado", onde se cola o link. A demonstração já traz um link da Missa das 10h, para a jornada abrir o link depois de recarregar a página.

**Alternativas descartadas.**
- Enviar a um ministério escolhido: o usuário preferiu o link. Também pediria uma lista de ministérios visível para qualquer conta.
- Um link só por evento, guardado em claro para ser mostrado de novo: o banco teria o código, e trocá-lo desfaria todos os envios.
- Fixar a revisão no link: quem recebeu veria um repertório que o ministério já corrigiu.
- Copiar no servidor: cruzaria `setlists`, `events` e `playlists` numa rota, e a cópia pelo cliente já existe.

**Impacto.** Migração nova, sem dados a migrar; OpenAPI 0.29.0; nenhuma biblioteca nova. A web e o app ganham uma rota pública cada. O filtro de intenção do Android e o `apple-app-site-association` passam a incluir `/shared-setlist`.

**Limites.**
- O link é um segredo ao portador: quem o tiver abre o repertório até alguém parar de compartilhar. Não há prazo nem contagem de aberturas.
- O repertório compartilhado não fica no aparelho: sem rede, não abre. Quem quiser tocar sem rede copia para um evento ou guarda numa playlist e baixa.
- As duas etapas de "Salvar como playlist" (criar e gravar as músicas) não são atômicas. Se a segunda falhar e a remoção também, sobra uma playlist vazia.
- A pessoa que só tem o papel de quem toca vê quantos links estão ativos, mas não os gera nem para.

## ADR-042 — Observabilidade operacional com recursos gratuitos (DEM-023)

**Proposta.** Usar um registro de métricas por aplicação no backend e uma porta HTTP separada para coleta privada pela Fly.io. Instrumentar as fronteiras HTTP e os agendadores, sem acoplar o domínio à hospedagem. Preservar o eco de X-Request-Id por compatibilidade, mas emitir um identificador aleatório do servidor para diagnóstico e persistir apenas esse identificador. Compartilhar a descrição de falhas entre os clientes. Exportar ao Loki Free somente metadados selecionados, de forma opcional, assíncrona e limitada. Sonda externa e e-mail pelo UptimeRobot Free. A rota pública `/api/v1/health/operations` revela só o estado agregado. Mantê-la separada da prontidão evita remover uma máquina saudável do roteamento em caso de lentidão ou falha de coleta.

**Impacto.** Sem tabela nova, serviço público de métricas ou SDK de rastreamento. Contadores reiniciam com o processo. Descartar telemetria sob pressão preserva as jornadas musicais e impede garantia de auditoria. A ativação externa exige contas gratuitas, segredo de escrita, validação de privacidade e controle do tráfego. Sem histórico mensal garantido pelos planos gratuitos. [Operação e aceite](../development/OBSERVABILIDADE.md).

## ADR-043 — Eventos recorrentes, cada ocorrência com o próprio repertório (DEM-071)
**Aceita** em 2026-12-15: proposta e aprovada pelo usuário no mesmo dia, a pedido dele: quem toca sempre no mesmo dia e horário, como toda sexta às 17h ou todo domingo às 9h, quer esses eventos na agenda e no calendário mesmo antes de haver repertório. A repetição deve ser flexível como a do Google Agenda, porque a mesma pessoa toca todo primeiro domingo num lugar, toda sexta noutro e numa quarta por mês num terceiro. Regras em BR42 e BR43; requisito RF42.

**Diferença das várias datas (ADR-040).** Lá as datas dividem um repertório. Aqui cada ocorrência é um evento à parte, com repertório, publicação, cópia offline, links e lembretes próprios: a missa desta sexta não é a da sexta que vem. A ADR-040 descartou a regra de repetição porque ela não tinha sido pedida; esta a cria para o outro caso.

**Decisão.** A repetição é uma regra guardada à parte (`event_recurrences`). A partir dela, o servidor gera eventos comuns para as ocorrências dos próximos 90 dias e sempre para a próxima, para que uma repetição anual também apareça. Cada ocorrência gerada é uma linha de `events` com `recurrence_id` e `recurrence_date`, a data local que a regra deu. Criar ou mudar a regra gera as ocorrências na hora, e uma rotina de hora em hora estende o horizonte. A regra guarda até onde já gerou (`generated_until`: o horizonte ou, além dele, a próxima ocorrência) e se não há mais nenhuma por vir (`complete`). Assim, a rotina só volta a ela quando o horizonte passa dessa data. A regra que falha na rotina não segura as outras: ela volta na rodada seguinte, e o registro guarda só o tipo do erro. Depois do horizonte, o calendário mostra as ocorrências previstas, calculadas pela mesma função do domínio, sem tela própria.

**Por que assim.** Repertório, andamento, finalização, cancelamento, dia litúrgico, links, cópias e lembretes já pertencem a uma linha de `events`. Gerar as ocorrências mantém tudo isso como está, e um app anterior a esta versão mostra cada uma como um evento comum. Limitar a geração a um horizonte evita milhares de linhas para regras sem fim e mantém a agenda, que lista todos os eventos sem paginação, num tamanho parecido com o de hoje.

**A regra.** É o "Personalizar" do Google Agenda, um subconjunto da RFC 5545:
- frequência diária, semanal, mensal ou anual, a cada 1 a 99 unidades;
- na semanal, um ou mais dias da semana;
- na mensal, um dia do mês (1 a 31) ou uma posição (primeira, segunda, terceira, quarta ou última) com o dia da semana;
- na anual, o dia e o mês da primeira data;
- fim: nunca, numa data ou depois de 1 a 500 ocorrências;
- horário de início (HH:MM), fuso e local, como no evento, e a primeira data (`starts_on`).

O mês que não tem o dia escolhido, como 31 em abril, fica sem ocorrência, como na RFC 5545 e no Google Agenda, e o formulário avisa. O horário local vira UTC em cada data, no fuso da regra, e por isso a hora continua certa onde há horário de verão. A hora que não existe no dia em que ele começa vale com o deslocamento de antes do salto, como na RFC 5545, e cai logo depois dele (DEM-087). A ocorrência só muda de dia onde o salto cruza a meia-noite, como em Nuuk, na Groenlândia.

**Tipos.** Missa, ensaio, louvor e adoração e resenha/fraternidade. O retiro tem vários dias e término, e a novena já é um evento de nove datas (BR41), então os dois ficam de fora.

**Mudanças (BR43).** As ocorrências futuras são tratadas uma a uma:
- "Só esta data" é a edição, a finalização e o cancelamento de hoje. Quando mudam o título, o horário ou o local, a ocorrência fica marcada como separada da regra (`recurrence_detached`) e não muda mais com ela.
- "Esta e as seguintes" encerra a regra na véspera e cria uma nova a partir da data. Cada ocorrência futura da regra antiga é tratada assim:
  - se cai num dia da regra nova, passa para ela com o mesmo ID e o mesmo repertório, e recebe o título, o horário e o local novos se não estiver separada;
  - se não cai e está intocada (sem repertório, nem rascunho nem publicação, sem links e sem estar separada), é apagada;
  - se não cai e tem algo, vira um evento avulso (`recurrence_id` nulo), e a tela diz quantas ficaram.
- "Encerrar a repetição" encerra a regra na véspera, sem criar uma nova, e trata as ocorrências futuras da mesma forma.
- As duas mudanças partem da data que a regra deu à ocorrência aberta (`recurrence_date`), e não do dia em que ela está: a sexta que "Só esta data" levou ao sábado continua sendo a sexta da regra.
- O passado nunca muda. A ocorrência que já começou fica como está; se cai num dia da regra nova, passa para ela sem mudar nada, e assim aquele dia não ganha um segundo evento. A data cancelada não é recriada, porque o par (`recurrence_id`, `recurrence_date`) é único.
- Na regra que termina depois de N ocorrências, a regra nova fica com as que ainda faltavam, e o formulário já começa com esse número.

**Quantidade.** Até 30 regras ativas por ministério. A criação trava o ministério (`pg_advisory_xact_lock`) antes de contar, para que pedidos ao mesmo tempo não passem do limite. Cada regra tem no máximo as ocorrências de 91 dias à frente, de hoje ao horizonte; a diária, que é a maior, tem 91.

**Outras ações.** A ocorrência ligada à regra não ganha outras datas (BR39) nem muda de ministério (BR03): o servidor responde `409 recurring-event`. O evento avulso não tem essa trava.

**Permissões.** Criar, mudar e encerrar a regra exige `manage_events` no ministério, conferido no servidor. Ler exige participar do ministério (BR03).

**Módulos.** A regra e as ocorrências ficam no módulo de eventos. Para saber se uma ocorrência que sai da regra tem repertório, e para apagar o repertório vazio dela, o caso de uso usa a porta `OccurrenceSetlists`. O módulo de repertórios a implementa sobre as próprias tabelas (`PostgresOccurrenceSetlists`). O módulo global `EventOccurrencesModule` liga os dois pelo token `OCCURRENCE_SETLISTS`, como `AccountMembershipsModule` faz com as contas, e nenhum módulo lê as tabelas do outro. A rotina (`RecurrenceSchedule`) registra só o tipo do erro e a métrica `event_recurrences`.

**Banco.** Migração `event-recurrences`:
- `event_recurrences`: `id`, `ministry_id`, `type`, `title`, `timezone`, `location`, `location_id`, `start_time`, `starts_on`, `frequency`, `repeat_interval`, `weekdays`, `month_day`, `month_week`, `weekday`, `until_date`, `occurrence_count`, `generated_until`, `complete`, `ended_at`, `created_by`, `created_at` e `version`;
- `events`: `recurrence_id`, `recurrence_date` e `recurrence_detached`, com unicidade de (`recurrence_id`, `recurrence_date`) e chave estrangeira para (`id`, `ministry_id`, `type`) da regra, para a ocorrência ficar no ministério e no tipo dela;
- restrições: cada campo da regra só com a frequência que o usa, `until_date` e `occurrence_count` nunca juntos, e `series_id` nulo quando há `recurrence_id`.

A exclusão do espaço pessoal (ADR-022) apaga também as regras dele. Ela trava o espaço antes de apagar, e toda ocorrência nova trava o mesmo espaço pela chave estrangeira: a rotina e a exclusão não se intercalam. No raro cruzamento em que cada uma espera a outra, o PostgreSQL desfaz uma delas, que volta na rodada seguinte.

Sem backfill.

**Domínio.** `events/recurrence.ts` traz funções puras:
- `checkRecurrenceRule`, que também recusa a regra sem nenhuma data em 10 anos;
- `occurrenceDates(regra, de, até)`, em datas locais;
- `generationHorizon` e `occurrencesDue`, com as ocorrências que já devem existir; a próxima é procurada até dez anos à frente por unidade do intervalo (DEM-089);
- `detachesFromRule`, que diz se a edição de "Só esta data" separa a ocorrência da regra (DEM-088);
- `endingBefore` e `continuingFrom`, para dividir a regra numa data.

`localDateOf`, `localTimeOf` e `toUtcIso` descem de `app-core` para `domain`, porque o servidor passa a converter datas locais. `app-core` monta as opções do "Repetir" e a frase "Toda semana na sexta-feira, às 17:00", com o catálogo de textos (`repeat-choice.ts`). Ele também calcula as datas previstas do calendário (`projected-occurrences.ts`): só as que passam do horizonte, porque antes dele as ocorrências já existem, e uma data remarcada ou cancelada não volta como prevista.

**Contrato.** `Event` ganha `recurrenceId` e `recurrenceDate`, a data que a regra deu. As rotas:
- `GET /ministries/{id}/recurrences`: as regras ativas, para o calendário prever as próximas datas;
- `POST /ministries/{id}/recurrences`: cria a regra e gera as ocorrências; a resposta traz a regra e a primeira ocorrência;
- `GET /recurrences/{id}`;
- `POST /recurrences/{id}/changes`: "esta e as seguintes", com `fromDate` e a regra nova; a resposta diz quantas ocorrências viraram avulsas;
- `POST /recurrences/{id}/end`: "encerrar a repetição", com `fromDate`.

As duas últimas usam `If-Match` com a versão da regra. Novos erros:
- `400`: `invalid-recurrence`, `recurrence-without-occurrences` (nenhuma data por vir), `event-type-not-recurring` e `recurrence-change-in-past` (`fromDate` antes de hoje no fuso da regra);
- `409`: `recurring-event`, `too-many-recurrences` e `recurrence-ended` (a regra já foi encerrada ou trocada);
- `412 stale-recurrence` e `428` sem `If-Match`.

OpenAPI 0.31.0.

**Clientes.** No formulário do evento novo, o campo "Repetir" segue o Google Agenda, nos tipos que se repetem. As opções são calculadas da data escolhida: "Não se repete", "Toda semana na sexta-feira", "Todo mês na terceira sexta-feira", "Todo mês no dia 18", "Todos os dias", "Todo ano em 18 de dezembro" e "Personalizar…". A quinta semana do mês vira "a última". Quando a data é o quarto e também o último daquele dia da semana no mês, o modo mensal do "Personalizar…" oferece os dois, como o Google Agenda; se a data muda depois, a escolha passa para a que a nova data oferece. Sem data, só há "Não se repete". "Personalizar…" abre, no próprio formulário, o intervalo, a frequência, os dias, o modo mensal e o fim. Escolher uma repetição esconde "Adicionar outra data".

A tela da ocorrência mostra "Toda semana na sexta-feira, às 17:00" junto dos detalhes. Para quem gerencia eventos, ela oferece "Mudar a repetição" e "Encerrar a repetição", e deixa de oferecer outra data e a transferência. As três escolhas do BR43 ficam assim:
- "Só esta data" é a edição, a finalização e o cancelamento da ocorrência, como em qualquer evento. A edição avisa que a data deixa de seguir a repetição, e o cancelamento, que só esta data é cancelada.
- "Esta e as seguintes" é a tela "Mudar a repetição" (`/events/[id]/recurrence`). Ela começa com a regra vista daquela data, sem a opção "Não se repete". Se alguma data ficou avulsa, a tela diz quantas antes de voltar.
- "Encerrar a repetição" pede confirmação e volta à agenda quando a data aberta sai dela.

Assim, nenhuma edição pergunta o alcance no meio do caminho. O calendário marca com um traço vazado as datas previstas e lista as do dia como "Prevista", sem link. O modo demonstração segue o mesmo contrato.

**Alternativas descartadas.**
- Só calcular as ocorrências e guardar a regra com as exceções, como o Google Agenda: repertório, links, cópias e lembretes precisam de um evento com ID, e todas as telas e os apps instalados mudariam.
- Gerar todas as ocorrências de uma vez: regra sem fim não tem última data, e a agenda sem paginação cresceria sem limite.
- Usar as várias datas (ADR-040): o repertório seria o mesmo em todas as semanas.
- Biblioteca `rrule`: o subconjunto é pequeno, e o domínio ainda precisaria do fuso e da divisão da regra.
- Guardar a regra como texto RRULE: com colunas, a validação e as restrições do banco ficam mais simples.

**Impacto.** Migração nova, sem backfill. OpenAPI 0.31.0. Nenhuma biblioteca nova. Uma rotina de hora em hora no backend, com métrica como as do ADR-042. `localDateOf`, `localTimeOf` e `toUtcIso` mudam de pacote. A rota nova do app foi declarada entre as de quem participa de um ministério.

**Limites.**
- As ocorrências além de 90 dias só aparecem como previstas no calendário e não aceitam repertório até serem geradas.
- A ocorrência ligada à regra não muda de ministério nem ganha outras datas, e a regra não muda de ministério.
- Exceções como "toda sexta, menos na Semana Santa" se fazem cancelando essas datas.
- A regra só muda para a frente. Datas passadas não são alteradas.

## ADR-044 — Lembretes por notificação push (DEM-072)
**Aceita** em 2026-12-15: proposta e aprovada pelo usuário no mesmo dia, a pedido dele. Em 16/12/2026 o servidor e o canal do Android foram implementados, e em 20/12/2026, o Web Push; o APNs ainda não (veja "Implementação"). São dois avisos:
- lembrar de terminar e publicar o repertório do próximo evento, a partir da antecedência e na frequência escolhidas no Perfil;
- avisar que um evento vai começar, como às 16h para a missa das 17h.

Escolhas do usuário:
- push enviado pelo servidor;
- os dois avisos para todos os membros ativos do ministério (no espaço pessoal, a própria pessoa);
- antecedência é quando o lembrete começa, e frequência é de quanto em quanto tempo ele se repete até a publicação ou o início.

Regras em BR44 e BR45; requisitos RF43 e RF44.

**Decisão.** O servidor decide e envia. A cada minuto, uma rotina procura os eventos agendados que começam nos próximos 8 dias e calcula o aviso devido a cada membro ativo, com as preferências dele. Antes de enviar, grava o envio em `notification_deliveries`, única por pessoa, evento, tipo e instante previsto. Com isso, duas máquinas ou uma rodada repetida não mandam o mesmo aviso duas vezes. Como a decisão é tomada na hora do envio, ela já considera o repertório publicado, o evento cancelado, finalizado ou remarcado, o membro revogado e a preferência mudada.

**Quando.**
- **Repertório:** o primeiro aviso sai em `início − antecedência` e se repete a cada intervalo da frequência até antes do início, enquanto o evento não tiver revisão publicada. Nas várias datas (BR39), publicar numa vale para todas. Antecedência: 1, 2, 3, 5 ou 7 dias (padrão: 3). Frequência: uma vez, a cada 12 horas, todo dia (padrão) ou a cada 2 dias.
- **Início:** um aviso só, em `início − antecedência`: 15 min, 30 min, 1 h (padrão), 2 h, 3 h ou 1 dia.
- **Atrasos:** só sai o último instante previsto que já passou, e nunca depois do início. Se o servidor ficou fora do ar, a pessoa recebe um aviso, não uma fila deles.
- **Evento novo:** os instantes anteriores à criação do evento não contam. Um evento criado para daqui a dois dias não dispara o aviso de três dias antes.
- Vale para todos os eventos, recorrentes ou não.

**Canais.**
- **Celular:** o `expo-notifications` pede a permissão e dá o token do aparelho (`getDevicePushTokenAsync`): do FCM no Android e do APNs no iOS. O backend envia direto ao FCM HTTP v1 e ao APNs, sem o serviço de push da Expo, porque o app não usa o EAS e assim há um intermediário a menos com os dados.
- **Navegador:** Web Push (RFC 8030), com VAPID (RFC 8292) e conteúdo cifrado (RFC 8291), pelo service worker que já existe (ADR-020). No iPhone, a web só recebe se estiver adicionada à Tela de Início (iOS 16.4 ou mais novo).

**Sem biblioteca nova no backend.** Os tokens da conta de serviço do Google, do APNs e do VAPID são JWT assinados com o `jose`, que o backend já usa. O APNs fala HTTP/2 pelo `node:http2`. A cifra do Web Push usa ECDH P-256, HKDF e AES-128-GCM do `node:crypto` e é testada contra o exemplo da RFC 8291.

**Inscrição do aparelho.** Ativar é sempre um gesto da pessoa no Perfil ("Ativar neste aparelho"), que então pede a permissão do sistema. Como no microfone (BR26), nunca na instalação, no cadastro ou noutra tela.

A tabela é `push_subscriptions` (`id`, `user_id`, `session_id`, `platform` entre `android`, `ios` e `web`, token ou endpoint com as chaves, `created_at` e `last_used_at`). A inscrição pertence à sessão: sair, a sessão encerrada pelo servidor, a troca de senha e a exclusão da conta a apagam, para o aparelho de outra pessoa não receber avisos da conta. Também é apagada quando o FCM, o APNs ou o navegador dizem que o token não vale mais (`404`, `410`, `UNREGISTERED`, `BadDeviceToken`).

**Preferências.** São da conta e valem em todos os aparelhos. Ficam em `notification_preferences` (`user_id`, `setlist_enabled`, `setlist_lead_days`, `setlist_repeat_hours`, `start_enabled`, `start_lead_minutes`, `updated_at`); sem linha, valem os padrões. No Perfil, "Sua conta" ganha a seção "Notificações", com os dois avisos, e "Neste aparelho" ganha ativar e desativar.

**O que a notificação leva.** Só o título do evento, o dia e a hora no fuso do local e o tipo de aviso, por exemplo:
- "Missa das 17h começa em 1 hora";
- "O repertório de Missa de sexta, 19 de dezembro, às 17h ainda não foi publicado".

Ficam de fora o local, as músicas, os membros e o nome do ministério. Tocar no aviso abre a tela do evento (`/events/{id}`), que confere a sessão e a participação como sempre. O texto vem do catálogo `@missa/i18n`. Logs e métricas registram o tipo e o resultado, nunca o token, o endpoint ou o texto.

**Módulo.** `notifications` no backend, com:
- os casos de uso `ReminderDispatch` (a rodada), `NotificationPreferences` e `PushSubscriptions`;
- as portas `ReminderCandidates` (leitura em SQL de eventos, membros ativos e publicação, sem importar o interior dos outros módulos), `DeliveryLog`, `PushSender` (um adaptador por canal) e o relógio do `kernel`.

A conta dos instantes fica no domínio (`reminderSlots`, `dueReminder`), testada sem relógio real.

**Configuração.** São segredos na Fly:
- `FCM_SERVICE_ACCOUNT`, o JSON da conta de serviço do Firebase;
- `APNS_KEY`, `APNS_KEY_ID`, `APNS_TEAM_ID` e `APNS_TOPIC`;
- `WEB_PUSH_PUBLIC_KEY`, `WEB_PUSH_PRIVATE_KEY` e `WEB_PUSH_SUBJECT`.

O canal sem configuração fica desligado, e a inscrição nele responde `503 push-unavailable`. O script `push:keygen` gera o par VAPID. O build nativo do Android precisa do `google-services.json` do mesmo projeto Firebase, e o iOS precisa da capacidade de push no perfil da Apple.

**Contrato.**
- `GET` e `PUT /me/notification-preferences`;
- `GET /push/config`: a chave pública VAPID e os canais ligados;
- `POST /push/subscriptions`: registra ou renova a inscrição do aparelho, ligada à sessão;
- `DELETE /push/subscriptions/current`.

OpenAPI 0.32.0.

**Alternativas descartadas.**
- Notificação local agendada no aparelho: não existe na web e lembraria de publicar um repertório que outra pessoa já publicou.
- Serviço de push da Expo: exige conta e projeto no EAS, que o projeto não usa, e põe mais um intermediário com os dados.
- E-mail: chega tarde para "começa em 1 hora". Pode vir depois, se for pedido.
- Biblioteca `web-push`: resolveria a cifra e o VAPID, mas traz cinco dependências próprias, e o `node:crypto` e o `jose` fazem o mesmo, com o exemplo da RFC como teste. Se a revisão preferir a biblioteca, basta trocar o adaptador.
- Central de avisos dentro do app: não foi pedida.

**Impacto.** Duas migrações e OpenAPI 0.32.0. O app ganha `expo-notifications` (mantida pela Expo), o que exige um build nativo novo e o `google-services.json` no build do Android. A Fly ganha segredos novos. São necessárias uma conta gratuita no Firebase e, para o iOS, a chave de push da Apple. Os avisos passam pelo Google, pela Apple e pelos serviços de push dos navegadores, e a política de privacidade precisa dizer isso (RNF02).

**Limites.**
- Sem rede, o aparelho recebe o aviso quando reconectar, se ainda valer: ele expira no início do evento.
- No iPhone, a web só recebe se estiver instalada na Tela de Início, e o app depende da conta de desenvolvedor da Apple.
- O sistema do aparelho pode atrasar ou agrupar avisos, como faz a economia de bateria do Android.
- Não há silêncio por ministério nem horário de não perturbar.
- Cada aparelho inscrito na mesma conta recebe o próprio aviso.

**Implementação (16/12/2026, DEM-072).** O que o código decidiu além do texto acima:
- Uma migração só (`1796569200000_notifications`), com as três tabelas. `push_subscriptions` aceita `android` e `ios`; as chaves do Web Push entram com o canal do navegador, numa migração e numa versão do contrato próprias.
- O caso de uso das preferências se chama `NotificationSettings`, porque `NotificationPreferences` é o tipo do domínio.
- A sessão encerrada não é apagada, só marcada (`revoked_at`). Por isso a consulta da rodada só considera aparelhos de sessões ativas, e a rodada apaga no início as inscrições de sessões encerradas ou vencidas. A mesma regra cobre sair, a sessão encerrada pelo servidor, a troca de senha e a exclusão da conta, sem o módulo de identidade conhecer o de avisos.
- A rodada só grava o envio se algum aparelho da pessoa pode recebê-lo, e pula o que ela já recebeu sem tentar gravar de novo. O relógio da rodada é o do banco, o mesmo que gravou a criação do evento.
- No Android, a mensagem vai ao canal `reminders`, com `ttl` até o início do evento (sem rede, o aviso expira nele) e `tag` por evento e tipo, para um lembrete novo substituir o anterior na bandeja. Os dados levam só `eventId` e `kind`.
- O token de acesso do Google sai de uma asserção JWT assinada com a chave da conta de serviço (RS256, `jose`) e é renovado 5 minutos antes de vencer. Um `401` do FCM pede um token novo uma vez. `404` ou `UNREGISTERED` marcam a inscrição como vencida; outro erro a mantém.
- `FCM_SERVICE_ACCOUNT` é o JSON da chave numa linha. O `project_id` dela decide o projeto do envio, e uma chave que não é de conta de serviço impede a API de subir.
- A métrica `cecilia_push_deliveries_total` conta os envios por tipo e resultado. A rodada usa a rotina periódica comum do `kernel` (`PeriodicRounds`), que pula o tique enquanto a rodada anterior não termina. As rotinas de hora em hora (exclusão de contas e repetições) passaram a usá-la; antes, enfileiravam as rodadas.
- No cliente HTTP, o `503` chega como `ApiError` do tipo `server`, com a mensagem `push-unavailable`, como os demais `503` da API. A demonstração guarda as preferências e não tem canal de push.
- O app pergunta ao servidor se o aparelho desta sessão recebe (`GET /push/subscriptions/current`, OpenAPI 0.33.0): o token não basta, porque o mesmo aparelho numa sessão nova começa desativado.
- No app, a porta `PushDevice` do `app-core` dá a plataforma, o token sob o gesto da pessoa e os toques nos avisos; o adaptador `expo-notifications` só existe no modo real e no aparelho. O canal `reminders` é criado antes de pedir a permissão, porque o Android 13 só pergunta depois de o app ter um canal. Com o app aberto, o aviso aparece sem som.
- Ao abrir o app com o aparelho ativo, ele manda de novo o token, que o sistema pode ter trocado, e desativa o aparelho se a permissão foi retirada nas configurações. Se o sistema não der o token naquela vez, nada muda.
- O toque num aviso abre `/events/{id}` só com as rotas da conta montadas. O toque que abriu o app vale uma vez: se a pessoa estava fora da conta, o evento abre depois de entrar.
- Com o app aberto, quem monta a notificação é o `expo-notifications`, sem a `tag` do FCM: um aviso novo não substitui o anterior na bandeja. Em segundo plano e com o app fechado, o sistema substitui. Visto no aparelho em 16/12/2026; não foi corrigido.
- O ícone pequeno do Android é a silhueta branca do logotipo (`assets/notification-icon.png`), tirada do ícone adaptativo, com o dourado dele na cor do aviso.

**Implementação do Web Push (20/12/2026, DEM-090).** Operação, navegadores e testes em [WEB_PUSH.md](../development/WEB_PUSH.md). O que o código decidiu além do texto acima:
- A migração `1796583600000_web-push` acrescenta `endpoint`, `p256dh` e `auth` a `push_subscriptions`. O app tem token; o navegador, endereço e chaves; nunca os dois. O endereço é único, para o mesmo navegador não receber em dobro.
- O endereço vem do navegador, e o servidor faz um pedido a ele. Contra SSRF, uma lista fechada de serviços de push (Google, Mozilla, Microsoft e Apple) é conferida na inscrição e a cada envio. Nenhuma variável de ambiente a afrouxa; os testes trocam a porta.
- `GET /push/config` (OpenAPI 0.35.0) dá a chave pública em `webPushPublicKey` e não põe `web` em `channels`: os apps já instalados recusam a resposta com uma plataforma que não conhecem, e deixariam de oferecer a ativação.
- O aviso leva título, corpo, `eventId` e `kind`, sem endereço: quem monta `/events/{id}` é o service worker. O `Topic` é um resumo do evento e do tipo, para um lembrete novo substituir o que ainda não foi entregue.
- `cecilia_push_deliveries_total` ganhou o canal, e há duas métricas novas para as inscrições.
- A porta `PushDevice` do `app-core` é a mesma do app: dá o endereço deste aparelho, seja o token ou a inscrição, e recebe a configuração do servidor. O navegador diz de antemão quando está bloqueado ou não tem suporte.
- Os ouvintes `push` e `notificationclick` ficam no `offline-worker.js`. Um segundo service worker disputaria o escopo com a entrada offline (ADR-020). O clique só reaproveita uma aba em que nada se perde (Início, Eventos, Calendário, Biblioteca e Downloads); nas outras, que podem ter texto não salvo ou estar no modo músico, abre uma aba nova.
- Ativar sempre faz uma inscrição nova, porque o serviço de push pode ter encerrado a antiga sem o navegador saber. A renovação, ao abrir, só troca a inscrição se a chave do servidor mudou ou se o serviço de push recusou o endereço.
- Um endereço recusado (404 ou 410) marca a inscrição como vencida (`expired_at`), em vez de apagá-la: a pessoa não desativou os avisos, e a próxima abertura dá o endereço novo. A regra vale também para o app.
- Renovar (`PUT /push/subscriptions/current`) é diferente de ativar (`POST /push/subscriptions`): só vale para a sessão que ainda tem inscrição. As mudanças de uma sessão entram em fila pela linha dela no banco. Sem isso, a renovação de uma aba desfaria o "Desativar" de outra.
- Entrar numa conta encerra a sessão que o cookie do navegador tinha. Antes ela continuava valendo no servidor, e os avisos dela chegariam a quem entrou.
- Sem `pushsubscriptionchange`: a inscrição trocada ou perdida com a web fechada volta a valer quando a pessoa a abre.

## ADR-045 — Repertório em PowerPoint, escrito sem biblioteca (DEM-084)
**Aceita** em 2026-12-16, a pedido do usuário, que perguntou se dava para exportar o repertório em PowerPoint além do PDF. Escolhas dele: vale para toda música da biblioteca, como o PDF (BR05); com cifra ou somente letra; fundo preto e texto branco; a forma de gerar o arquivo, a critério da implementação. Regra em BR46; requisito RF45.

**Decisão.**
- `GET /events/{eventId}/setlist/pptx/{draft|published}?format=chords|lyrics` usa o mesmo caso de uso do PDF, `SetlistExport` (antes `SetlistPdf`), que lê o repertório e confere o acesso. Só o desenho muda. Um controller, `SetlistFilesController`, atende `pdf` e `pptx`, com `Cache-Control: private, no-store` e o nome `cecilia-repertorio-{evento}-{fonte}[-letra].{pdf|pptx}` no cabeçalho. Desde 31/12/2026, a web e o app gravam o arquivo com um nome legível, montado por `setlistFileName` no `app-core`: `{título} - {DD-MM-AAAA} - {Com cifra|Somente letra}[ - Rascunho].{pdf|pptx}`.
- `planSlides`, puro, decide os slides do BR46. `presentationFiles` escreve as partes do formato aberto do Office (ECMA-376): um mestre de fundo preto, um leiaute em branco, o tema e um slide por item. `zipArchive` empacota com o `node:zlib` (deflate e CRC-32) e data fixa, para o mesmo repertório dar os mesmos bytes.
- Fontes Arial e Courier New, sem incorporação: o arquivo costuma abrir no computador da igreja, que pode não ter as fontes do app. O tamanho da letra vem da linha mais longa do slide, entre 48 e 28 pt; a cifra usa 28 pt, que cabem 52 colunas de Courier New. O acorde fica em âmbar e negrito; o nome da parte e as anotações, em cinza.
- A cifra é dividida pelo mesmo `sheetRows` do PDF, que agora quebra a linha longa no último espaço sem acorde em cima, e não no meio da palavra. O PDF também ganhou essa quebra.
- Clientes: `exportFile(eventId, file, source, content)` no `api-client`, no lugar de `exportPdf`, e `setlistFileTypes`, o tipo de mídia de cada arquivo, que o servidor também usa. No `app-core`, `useSetlistExport` e a porta `saveFile(file, filename, type)`. A web mostra os dois arquivos num diálogo, cada um num grupo com nome. O app faz duas perguntas, o arquivo e depois o conteúdo, porque o alerta do Android mostra no máximo três botões.

**Alternativas.**
- `pptxgenjs` (MIT): resolveria o formato, mas traz o `jszip` e o pacote `https@1.0.0`, de mantenedor desconhecido, para a árvore do servidor. O que o repertório usa do formato (texto, cor e fundo) cabe em pouco código, testado parte a parte.
- Gerar no aparelho: duplicaria o desenho na web e no app, e o PDF já é gerado no servidor.
- Slides como imagens do PDF: o texto deixaria de ser editável, e a equipe costuma ajustar o slide antes da missa.
- Google Apresentações: exige conta Google e a API deles, e nem toda igreja usa.

**Impacto.** OpenAPI 0.34.0, sem migração e sem dependência nova. O erro do repertório vazio passou de `setlist-pdf-empty` a `setlist-export-empty`; nenhum cliente o lia. O botão "PDF" virou "Exportar".

**Limites.**
- Conferido com leitores de ZIP e XML e no LibreOffice 25.2, convertido em imagens. Não foi aberto no Microsoft PowerPoint, no Keynote nem no Google Apresentações.
- A largura da letra é estimada pela média da Arial: uma linha com muitas letras largas pode quebrar em duas no slide.
- Sem ZIP64: até 65 535 partes e 4 GiB, muito acima de um repertório.
- Sem anotações do apresentador, transições ou imagem de fundo.
- No aparelho, o arquivo vai para a folha de compartilhamento; abrir depende de um app que leia PowerPoint.

## ADR-046 — Plano e direitos da conta decididos no servidor, sem cobrança (DEM-022, DEM-027)
**Proposta** em 2026-12-16, para o usuário aprovar no pull request. O PRD aprova o freemium e pede direitos modelados mesmo sem cobrança; o RF24 pede que a API os diferencie sem confiar no cliente. Hoje nada disso existe no servidor: o cliente real responde "indisponível" para os planos, as telas somem no modo real, e só a demonstração mostra planos, com uma lista própria que contradiz as decisões (põe a exportação e a rolagem automática só num "Premium (proposta)", quando as duas valem para todos). Não há decisão de preço, limite, recurso Premium, período de avaliação, titular nem cobrança. Regras em BR47 e BR48; estado e evolução em [ENTITLEMENTS.md](../development/ENTITLEMENTS.md). Substitui o trecho do [ADR-013](#adr-013--modo-real-ministérios-e-eventos-pela-api-dem-010) que deixava os planos fora do modo real.

**Decisão.**
- **Regra no domínio.** `packages/domain/src/plans` ganha a lista `ENTITLEMENTS` e `entitlementsOf(planId)`: o que cada plano libera. Enquanto não houver decisão comercial, todo plano libera todos os direitos (BR47). O servidor e a demonstração usam a mesma função.
- **Servidor como autoridade.** Módulo `entitlements` no backend, com `GET /me/entitlements`: exige sessão, responde `{ planId, entitlements }` da conta da sessão e `Cache-Control: no-store`. O caso de uso `Entitlements` pede o plano da conta à porta `AccountPlans` e aplica `entitlementsOf`. O adaptador de hoje, `FreePlanForEveryAccount`, responde `free` para toda conta, sem tabela: ninguém tem assinatura.
- **Sem verificação nos outros módulos, por ora.** Nenhum recurso está restrito por decisão. Uma verificação que sempre passa acoplaria a exportação, o pacote offline e as demais rotas a este módulo e criaria um caminho de recusa que não dá para testar sem inventar um plano. Quando uma decisão restringir um recurso, o módulo dono dele declara a porta na própria `application` e a composição a liga a `Entitlements` (como `MinistryAuthorization` em eventos), com recusa `forbidden` e código `entitlement-required`.
- **Clientes.** `PlansApi.mine()` devolve `{ planId, entitlements }`; sai `PlansApi.list()`, porque não há outro plano a oferecer. O adaptador HTTP confere o plano e ignora direitos que esta versão do app ainda não conhece. A demonstração responde `entitlementsOf('free')`. O `app-core` ganha `useMyPlan()`, usado pelas telas de Planos da web e do app, e `useFeatures().plans` passa a valer também no modo real. Nomes de plano e de direito vêm de `@missa/i18n`.
- **Falha não tira acesso (BR48).** Nada no cliente consulta o plano para liberar um recurso. Se a consulta falhar ou faltar rede, só a tela de Planos avisa e oferece tentar de novo. Quando houver restrição no cliente, a falta de resposta conta como liberado; quem recusa é o servidor.

**Alternativas.**
- Tabelas `plans`, `entitlements` e `subscriptions` já agora: toda conta teria a mesma linha; ficam para quando houver cobrança e titular decididos.
- Manter a regra no cliente: o aparelho seria a autoridade, o que o RF24 proíbe.
- Rota `GET /plans` com o catálogo: só listaria o gratuito, e mostrar um Premium sem decisão prometeria recurso pago.
- Direitos por ministério: depende de quem será o titular da assinatura, ainda sem decisão. `GET /me/entitlements` já constava da [API inicial](#api-inicial).

**Impacto.** OpenAPI 0.36.0, só com a rota nova. Sem migração e sem dependência nova. A demonstração deixa de mostrar o "Premium (proposta)". A tela de Planos aparece no modo real, pelo Perfil e pela barra lateral.

**Limites.**
- O plano não fica no aparelho: sem rede, a tela de Planos mostra o erro, e o resto do app segue igual.
- `premium` existe no código e ninguém está nele. O nome que a tela mostraria é provisório, e não há preço nem lista própria de direitos.
- A organização em escala e a personalização, propostas no PRD, ficam fora da lista de direitos até terem recurso definido: a tela não mostra o que o app não oferece. O cliente ignora direito desconhecido, e por isso acrescentá-las depois não quebra os apps instalados.

## ADR-047 — Convite como link de grupo, com confirmação (DEM-100, DEM-101)

**Estado.** Decidido pelo usuário em 20/12/2026: o convite não vence nem se gasta por pessoa, como o link de um grupo de mensagens, e quem o recebe confirma antes de entrar. Substitui, na BR13, o prazo e o uso único. Os detalhes abaixo são da implementação.

**Decisão.**
- **Link reutilizável.** Aceitar não muda o convite. Ele vale até `manage_members` o revogar. `expires_at` passa a aceitar nulo, que é "não vence".
- **Um papel por link**, como antes. O papel é escolhido ao gerar, e a tela avisa que qualquer pessoa com o link entra com ele.
- **Código só como hash.** Um link perdido não é mostrado de novo: gera-se outro. Podem existir vários ao mesmo tempo, e a lista diz quando cada um foi criado.
- **Quem saiu não volta sozinho.** Com uso único, o código de quem foi removido já estava gasto. Com o link de grupo, remover alguém não adiantaria. `ministry_members.left_at` guarda a remoção, e só um link criado depois dela readmite a pessoa (`409 left`). Os dois instantes vêm de `clock_timestamp()`: `now()` é o início da transação, antes da espera pela trava.
- **Ver antes de entrar.** `POST /invitations/preview` responde o ministério, o papel e se a conta já participa, com as mesmas recusas do aceite. É `POST`, com o código no corpo, para ele não ficar em endereços nem em logs. Não revela mais do que o aceite já revelava a quem tem o código.

**Apps já instalados.** Eles exigem uma data em `expiresAt` e recusariam o detalhe inteiro do ministério com um nulo. Para eles, a API responde `9999-12-31T23:59:59.000Z` no link que não vence, e o cliente novo lê essa data como "sem prazo". Eles continuam aceitando o convite sem perguntar, até serem atualizados.

**Alternativas.**
- Contar usos ou limitar pessoas por link: ninguém pediu, e a revogação já o encerra.
- Revogar os links ao remover alguém: mataria, sem aviso, o link que está no grupo da equipe.
- Guardar o código para mostrá-lo de novo: quem lesse o banco entraria em qualquer ministério.

**Impacto.** Migração `1796587200000_group-invitation-links`. Ela vem depois de `1796583600000_web-push` (DEM-090): aplicada antes, a outra seria recusada por chegar fora de ordem. Publique o Web Push primeiro ou renumere a que entrar por último. OpenAPI 0.37.0, com a rota nova e `createdAt` no convite. Publique a API antes da web e do app: eles usam os dois. Os convites já criados mantêm o prazo, e o que ainda vale passa a servir para mais de uma pessoa até lá.

**Limites.**
- Um link com papel de coordenação dá todas as permissões a quem o tiver. A tela avisa, mas não impede.
- Quem foi removido antes desta entrega não tem a data da saída guardada. A migração conta a partir do dia em que roda: os links daquele dia não readmitem essas pessoas.
- A recusa é por conta. Quem foi removido e guardou um link entra com outra conta enquanto ele valer. Ao remover, a tela avisa e manda revogar os links.
- Mudar as permissões de um papel muda o que os links dele dão, e a tela de papéis não avisa.

## ADR-048 — Análise e som do Treino vocal (DEM-105 a DEM-109)
**Proposta** em 2026-12-21. O uso do microfone no Treino vocal foi aprovado pelo usuário no mesmo dia; o restante aguarda revisão. A análise e o retorno nas trilhas foram implementados no mesmo dia (DEM-109), com validação só por voz sintética. Estudo completo em [Estúdio Vocal](../vocal-studio/09-arquitetura.md).

**Contexto.** O afinador já detecta altura no aparelho (ADR-033). Medido com voz sintética, o detector serve para canto, mas os parâmetros do afinador não: a janela de 4.096 amostras do modo cromático perde de 22% a 100% das leituras de uma voz com vibrato, e a faixa de ±5 cents nunca aceita um vibrato comum.

**Decisão proposta.**
- Manter o MPM próprio, sem biblioteca, com janela de 1.024 amostras e portão de claridade de 0,7 para voz. Quando a janela curta não lê, a de 2.048, com o mesmo meio, tenta: é o que alcança as notas graves. O afinador não muda.
- A análise de voz fica em `packages/chords`, separada da leitura do afinador; a captura do microfone vira um caso de uso comum em `app-core`.
- Som sintetizado no aparelho pela mesma função na web e no app.
- Alternar som e microfone, "ouça, depois cante", porque sem fone o app escutaria a si mesmo.
- Nenhuma rota nova até haver a extensão da melodia. A regra `tuner-no-network` cobre também a captura e o retorno pela voz.

**Alternativas.** Rede neural (CREPE, SwiftF0): só se a validação com voz real falhar. `react-native-audio-api`: reavaliar quando houver partes com volume separado. Essentia.js e aubio: licenças AGPL e GPL.

**Implementação.**
- `chords/voice`: `createVoiceReader` (altura a cada 20 ms), `assessNotes` (mediana do meio de cada nota, procurando o atraso de 0 a 400 ms que melhor explica o conjunto) e `measureHeldNote` (firmeza e vibrato, pelo ajuste de uma onda de 3,5 a 8,5 Hz). Notas de menos de 0,4 s não são julgadas.
- `app-core`: `useMicrophoneCapture`, extraído do afinador sem mudar os testes dele; `useVoiceFeedback`, que só guarda leituras na vez de cantar e as descarta depois de medir.
- Com voz sintética, com ruído a 5 dB e vibrato de ±60 cents: ao menos 85% de leitura e p95 abaixo de 20 cents; erro por nota abaixo de 10 cents com ruído a 15 dB; velocidade do vibrato com erro abaixo de 0,3 Hz e largura abaixo de 20%.
- No iOS, o `AudioStream` do SDK 58 põe a sessão em `.record`, e o app não toca nada enquanto escuta. O adaptador declara `silencesPlayback`, e o Treino vocal não oferece o microfone aí (DEM-111).

**Limites.** Nada foi medido em aparelho nem com voz real. A validação está em [Testes e validação](../vocal-studio/15-testes-e-validacao.md).

## ADR-049 — Cópia diária do banco, criptografada e fora dele
**Aceita** em 23/12/2026. O usuário escolheu a cópia automática na Fly.

**Contexto.** O plano Developer do banco guarda uma cópia por 1 dia, no próprio serviço. Um erro percebido depois disso, ou a perda do cluster, não teria volta.

**Decisão.**
- Uma máquina agendada da Fly (`appcecilia-backup`) roda uma vez por dia [backup.sh](../../ops/backup/backup.sh): `pg_dump`, conferência do arquivo, criptografia com `age` e envio a um bucket privado do Tigris.
- A máquina só conhece a chave pública. A privada fica com o usuário, fora da Fly e do repositório: sem ela, ninguém lê as cópias, nem ele.
- As cópias com mais de 30 dias saem só depois de um envio que deu certo, dentro do prazo da DEM-006.

**Alternativas.** Plano Basic do banco: guarda 10 dias, mas custa US$ 38 por mês e fica no mesmo fornecedor. Artefatos do GitHub: o repositório é público. Computador do usuário: só copia quando está ligado.

**Impacto.** App e bucket novos na Fly, sem mudança na API. As ferramentas `age` e `rclone` entram só na imagem da rotina. Custo esperado perto de zero: 5 GB gratuitos no Tigris e poucos minutos de máquina por dia.

**Limites.**
- A Fly não garante o horário, e uma falha da rotina não avisa ninguém: confira a data da última cópia no bucket.
- O bucket não fica preso a São Paulo. Por isso a cópia sai criptografada.
- Quem pede a exclusão da conta ainda aparece nas cópias por até 30 dias. Depois de restaurar uma cópia, as exclusões feitas desde então precisam ser refeitas.
- A Fly hospeda também as cópias: perder a conta dela é perder tudo. Baixe uma cópia de tempos em tempos.

## ADR-050 — Relatório de uso em totais, a partir do que já é gravado (BR57)
**Aceita** em 25/12/2026. O usuário aprovou uma primeira versão só com totais.

**Contexto.** Não se sabia se os ministérios voltam ao app. O administrador da plataforma não tem acesso aos ministérios (BR24), e a ligação de uma pessoa a um evento religioso é dado sensível.

**Decisão.**
- O módulo `usage` calcula o relatório a cada consulta em `GET /admin/usage`. Não tem tabela própria nem rastreia telas ou cliques.
- Cada módulo entrega só identificadores e datas do que é seu (`AccountActivity`, `MinistryActivity`, `EventActivity`, `SetlistActivity`), ligados na composição. Nenhum módulo lê a tabela de outro. A resposta traz só contagens.
- `users.created_at` e `ministry_members.joined_at` são novos. A data das contas antigas vem da primeira sessão. A das entradas antigas não existe, e a semana sem registro aparece como `null`, não como zero.
- Quem administra ou modera fica fora da contagem. As contas de teste entram em `USAGE_EXCLUDED_EMAILS`, variável do servidor, porque o repositório é público.

**Alternativas.** Histórico de ações por pessoa: exporia quem fez o quê e quebraria a BR24. Serviço externo de analytics: levaria dado sensível a terceiros. Tabela de eventos de uso: só se for preciso medir a leitura de cifras.

**Limites.**
- Lê todos os eventos, publicações e participações a cada consulta. Serve para milhares; com muito mais, somar no banco.
- Abrir uma cifra ou tocar no modo músico não fica no servidor: quem só lê parece inativo.
- O que foi apagado do banco sai também das semanas passadas. Mudar uma repetição em "esta e as seguintes" cria outra regra, que conta como evento novo.
- Quem ganha um papel da plataforma sai da contagem, inclusive do passado.

## ADR-051 — Música principal e versões dela (BR58, DEM-124)
**Aceita** em 27/12/2026, a pedido do usuário: toda música da Biblioteca é principal ou versão de outra. A versão pode ser de outro artista, simplificada ou só o riff.

**Contexto.** A mesma música aparece mais de uma vez na Biblioteca, por artistas diferentes ou com cifras diferentes, sem nada que as ligue (DEM-057).

**Decisão.**
- `songs.main_song_id` aponta para a principal, e `songs.version_kind` diz o que a versão traz: `complete`, `simplified` ou `riff`. Sem os dois, a música é a principal, e assim fica tudo o que já existe.
- Cada versão é uma música inteira, com artista, tom, links, marcações, revisões e denúncias próprios. O repertório, a playlist, o PDF e a cópia sem internet não mudam: a pessoa escolhe a música que quer.
- O grupo tem um nível só. Associar a uma versão leva à principal dela; a principal que vira versão leva junto as suas; escolher uma versão própria como principal troca as duas de lugar. A regra é `associate`, no domínio. O servidor faz uma associação por vez, com uma trava no banco, para duas simultâneas não formarem versão de versão.
- `Song.versionOf` diz de qual música ela é versão, na busca e na página. `SongDetail.otherVersions` traz as outras do grupo, só as publicadas. Se a principal sai da Biblioteca, `main` vem nulo e as versões continuam juntas.
- Quem envia escolhe no formulário; a moderação corrige em `PUT /moderation/songs/{id}/version-of`. A mudança entra no registro como `tags-changed`, com a associação na nota, porque um app instalado antes desta mudança recusa uma ação que não conhece.
- "Só a letra" não é gravada: o cliente a tira da cifra.
- O texto "versão N", que contava as correções de uma cifra, passa a "revisão N".

**Alternativas.** Vários tipos de cifra dentro da mesma música: não atende artistas diferentes, e uma busca não acharia a versão pelo intérprete. Associar sozinho pelo título e pela letra: há muitas músicas diferentes com o mesmo nome, e o erro apareceria para todos.

**Limites.**
- As músicas repetidas que já existem continuam sem associação até a moderação associá-las.
- A tablatura não é transposta. O riff avisa em que tom foi escrito na página da música e no modo músico dela; no modo músico de um evento não há esse aviso.
- Desfazer a migração perde as associações; as músicas continuam.

## ADR-052 — Repertório por link sem conta (BR40, DEM-120)
**Aceita** em 27/12/2026, a pedido do usuário. Muda o [ADR-041](#adr-041--repertório-compartilhado-por-link-dem-067), que pedia uma sessão para abrir o link.

**Contexto.** O link é enviado em grupos de mensagem, e quem o recebia precisava criar uma conta para ver a lista. A sessão não protegia o conteúdo: qualquer pessoa cria uma conta, e o código já era a credencial.

**Decisão.**
- `GET /shared-setlists/{code}` passa a ser público. O que ele devolve não muda: só a última publicação, sem local, membros, rascunho nem identificador do evento. As outras rotas do evento seguem com 401 sem sessão.
- O servidor não lê a sessão nessa rota. Uma sessão vencida no aparelho não fecha o link, e a abertura não fica ligada a uma conta.
- `AuthorizedRequests.sendPublic`, no cliente, pede sem renovar nem encerrar a sessão. Sem isso, o app respondia 401 a si mesmo antes de falar com o servidor.
- Quem não tem conta vê e toca. "Criar evento com este repertório" e "Salvar como playlist" dão lugar ao convite para entrar ou criar a conta, na mesma página, sem perder o código.
- No app, o afinador fica fora do modo músico de quem não tem sessão, porque a rota dele pede uma. Na web, ele é público (BR27).

**Alternativas.** Mostrar só os títulos sem conta: não serviria a quem vai tocar. Exigir conta só nos links antigos: pediria uma coluna e duas regras, e o código já vale para quem o tiver.

**Limites.**
- Os links gerados antes também abrem sem conta. Quem não quiser isso usa "Parar de compartilhar".
- Quem tem o link pode encaminhá-lo, como antes. Não há prazo nem contagem de aberturas.
- A rota não tem limite de pedidos por endereço. O código tem 24 bytes aleatórios e não se acha por tentativa, mas um link muito divulgado gera leitura no banco a cada abertura.
- Um app anterior à v1.2.0 continua pedindo a entrada.

OpenAPI 0.40.0. Sem migração e sem biblioteca nova.

## ADR-053 — Listas públicas de músicas, montadas no servidor da web (RF50, DEM-119)
**Aceita** em 28/12/2026. O usuário pediu as páginas públicas; o desenho é de Claude.

**Contexto.** Os buscadores leem o HTML, e a Biblioteca só existe depois de entrar. As telas da web buscam os dados no navegador, com a sessão.

**Decisão.**
- Duas rotas sem conta no `catalog`: `GET /public-songs/lists` diz quais momentos e tempos têm música, e `GET /public-songs` traz uma lista por vez, em páginas de 100. A resposta tem só título, artista e tom, sem identificador, cifra nem quem enviou. Pedir sem momento nem tempo é recusado: a rota não entrega o acervo de uma vez.
- `PublicSongsApi` fica fora do `ApiClient`, porque não tem sessão e só a web a usa. `providers/public-songs.ts` escolhe o adaptador: a API ou, na demonstração, as músicas fictícias.
- As páginas são componentes de servidor. A web fala com a API pela rede interna, no endereço já fixado no build (`API_PROXY_TARGET`), sem cookie, e guarda a resposta por 10 minutos.
- Os endereços são em português, porque aparecem no resultado da busca. Trocar um deles quebra links já indexados.
- Se a API falha, a página responde 500 com uma mensagem, e o buscador tenta depois. O endereço que não é de uma lista responde 404.

**Alternativas.** Abrir `GET /songs` sem conta: exporia busca, identificadores, links e marcações. Gerar as páginas no build: a API não está ao alcance do build, e uma música retirada ficaria no ar até a próxima publicação.

**Limites.**
- Uma música retirada da Biblioteca some das listas em cerca de 10 minutos, e no buscador só quando ele ler a página de novo.
- Quem quiser copiar os títulos consegue, uma lista por vez.
- A API precisa ser publicada antes da web, ou as listas e o sitemap respondem erro até ela subir.

## ADR-054 — Escala de músicos por data, com avisos pela rotina que já existe (BR59, BR60, DEM-145)
**Aceita** em 28/12/2026. O usuário aprovou as regras; o desenho é de Claude.

**Contexto.** O ministério combinava quem toca fora do app. A escala depende dos eventos, dos membros e dos avisos, que já são módulos separados.

**Decisão.**
- Módulo novo `rosters`, com a tabela `roster_entries` (evento e pessoa como chave). Ele usa `Events` e `MinistryAccess`, e não lê as tabelas deles. O nome vem de quem participa hoje: quem saiu some da escala.
- Uma pessoa por pedido (`PUT` e `DELETE /events/{id}/roster/{userId}`), em vez de trocar a escala inteira: duas pessoas da coordenação podem montá-la ao mesmo tempo sem uma apagar o que a outra fez. Toda escrita devolve a escala como ficou.
- As funções da lista são códigos, traduzidos no app; as criadas são texto e ficam à parte. O app sugere as que a mesma pessoa já criou.
- O servidor tira o motivo da resposta para quem não pode lê-lo. As respostas saem com `no-store`, e o motivo nunca vai para logs nem avisos.
- `GET /me/roster-invitations` junta o que falta responder em todos os ministérios. Sem ele, quem não ativou os avisos não saberia, porque a conta abre sempre no espaço pessoal (BR20).
- Os avisos seguem o ADR-044: uma rodada por minuto decide na hora, e `notification_deliveries` garante um envio só. É uma rotina à parte (`roster_notices`), para uma falha nela não segurar os lembretes. Quem entra e sai da escala no mesmo minuto não recebe nada.
- `OccurrenceRosters` diz ao módulo de eventos quais ocorrências têm alguém escalado, para a repetição não as apagar (BR43).
- Sair do ministério apaga a pessoa das escalas dele, e transferir o evento apaga a escala (ajuste de 28/12/2026). Antes, as linhas só ficavam escondidas: a coordenação do destino lia o motivo dado à da origem, e quem voltava reaparecia com a resposta antiga. As portas são `EventRosters`, no módulo de eventos, e `MemberRosters`, no de ministérios, ligadas na composição para não haver ciclo. A saída temporária por exclusão de conta (ADR-022) não apaga nada até a exclusão valer.
- Um nome escrito à mão igual ao de uma função da lista vira a função da lista. O formulário faz isso, porque os nomes são da tradução.
- Mudar a data, o horário ou o término de um evento por vir pede as respostas de novo (ajuste de 28/12/2026). A regra é `rosterAnswersExpire`, no domínio, usada pelo servidor, pela simulação e pelas telas, que avisam antes de salvar. Quem fez a mudança mantém a própria resposta. `rescheduled_at` guarda o instante, e `announces_reschedule` marca de onde sai o aviso `roster-rescheduled`: numa mudança de várias datas, só da primeira de cada pessoa, para ela não receber um aviso por data.
- O motivo é apagado 30 dias depois do evento, por uma rotina de hora em hora (`roster_reason_purge`). As funções e as respostas ficam, como histórico do ministério.
- Um app anterior à escala grava as preferências de avisos sem a escolha dela, e o servidor mantém a que estava.

**Alternativas.** Guardar a escala no evento: mudaria a versão dele e daria conflito com quem o edita. Enviar o aviso no próprio pedido: um serviço de push lento seguraria a tela, e um erro perderia o aviso. Escala copiada para as datas seguintes: não foi pedida.

**Limites.**
- A escala pede conexão: não entra na cópia offline.
- Dois "Não posso" no mesmo evento substituem um ao outro na bandeja do Android. A tela do evento mostra todos.
- Um servidor desfeito para antes desta migração perde as escalas.

OpenAPI 0.42.0. Migrações `1796601600000_event-rosters` e `1796688000000_roster-rescheduled`. Sem biblioteca nova.

## ADR-055 — Convidados de um evento, sem entrar no ministério (BR62, DEM-147)
**Aceita** em 28/12/2026, a pedido do usuário; o desenho é de Claude.

**Contexto.** Até aqui, só quem participa do ministério lia um evento (BR03). O link do repertório (ADR-041) mostra as músicas, mas não põe a pessoa no evento: ela não o encontra na agenda nem o baixa.

**Decisão.**
- O convidado é um conceito do módulo `events`, em `event_guests` e `event_guest_links`. Não é um membro com papel: assim nenhuma consulta de membros, escala, avisos ou capacidades precisa saber dele.
- `Events.get` continua exigindo participação no ministério. Só `Events.open` aceita o convidado, e só quatro leituras o usam: o evento, o repertório, a cópia offline e o arquivo do repertório publicado. Uma rota nova fica fechada ao convidado até alguém escolher `open`.
- No repertório, o convidado não tem capacidade nenhuma: recebe o publicado, nunca o rascunho.
- O acesso é guardado pela primeira data do evento e pelo ministério que convidou. Vale para todas as datas (BR39) e deixa de valer se o evento mudar de ministério, sem precisar apagar nada na transferência.
- O link segue os outros: 24 bytes aleatórios, só o hash no banco, código no fragmento do endereço. `GET /event-invitations/{code}` é público, como no ADR-052; aceitar pede sessão.
- Ao abrir a tela de compartilhar, um link novo é gerado, porque o servidor não sabe mostrar de novo um anterior.
- A ocorrência de uma repetição com convidado ou link não é apagada quando a regra muda (BR43).

**Alternativas.** Um papel "Convidado" no ministério: abriria os outros eventos e a lista de membros. Pôr o convidado na escala: ela é de quem participa do ministério, e o convite não diz a função. Reaproveitar o link do repertório: ele é aberto a qualquer pessoa e não registra quem aceitou.

**Limites.**
- Quem tem o link pode encaminhá-lo, e não há limite de quantas pessoas aceitam. A coordenação vê quem entrou e pode tirar.
- O link mostra o local do evento a quem o tiver, ao contrário do link do repertório.
- A coordenação não é avisada quando alguém aceita, e o convidado não recebe os lembretes do evento.
- Tirar alguém não alcança a cópia offline num aparelho sem rede, como no BR12.
- Os apps instalados antes desta versão abrem o convite no navegador.
- Um servidor desfeito para antes desta migração perde os convidados e os links.

OpenAPI 0.43.0. Migração `1796691600000_event-guests`. Sem biblioteca nova.

## ADR-057 — Código da liturgia e calendário do Brasil (DEM-017)
Proposta de 2026-12-29, a partir do pedido do usuário de ligar as músicas à liturgia. Amplia o [ADR-023](#adr-023--calendário-litúrgico-calculado-dem-005-dem-017). O ADR-056 está reservado na proposta de montar o repertório.

**Código da liturgia.** Domingos, solenidades, festas e os dias próprios da Semana Santa trazem `liturgy: { celebration, cycle }`, no dia e na Missa da noite. `celebration` é um código fixo (`ordinary-17`, `pentecost`), porque o nome muda com a tradução e a data muda de ano para ano. `cycle` é A, B ou C, e nulo quando as leituras são as mesmas todos os anos. Dia de semana sem celebração própria não traz o campo. Código publicado não muda: as músicas vão se ligar a ele.

**Brasil.** `computeLiturgicalDay` e `computeLiturgicalMonth` aceitam a região `BR`. Epifania, Ascensão, São Pedro e São Paulo, Assunção e Todos os Santos passam para o domingo, e entra Nossa Senhora Aparecida. Quando a Epifania cai em 7 ou 8 de janeiro, o Batismo do Senhor vai para a segunda-feira. Quando 2 de novembro é domingo, Todos os Santos fica no dia 1º.

**Ligado na API.** `CALENDAR_REGION`, no módulo de liturgia, passa a `BR`. A lista das cinco transferências é a do Diretório da CNBB, lida em documentos que o reproduzem, e não na edição de 2027. As datas foram comparadas com o [GCatholic](https://gcatholic.org/calendar/2027/BR-pt) em datas de 2025 e de 2027 a 2029, fonte secundária. Em 29/12/2026 o usuário decidiu ligar com essas fontes, sem esperar a conferência no Diretório impresso ([decisões](../product/DECISIONS.md)); ela continua recomendada. O dia continua com `reviewed: false`, porque falta a revisão do resto do ano e da diocese.

**Fora.** Calendários de diocese, padroeiros, memórias e festas próprias de santos no Brasil.

**Compatibilidade.** Campo novo e opcional na OpenAPI 0.45.0. App antigo o ignora; app novo aceita resposta sem ele e códigos que ainda não conhece.

## ADR-058 — Anotações por música: da equipe no repertório, particulares na conta (BR71, BR72, DEM-161)
**Aceita** em 29/12/2026: o usuário escolheu ter as duas e dirigir as da equipe às funções da escala; o desenho é de Claude.

**Contexto.** O músico precisava anotar no papel ou no WhatsApp o que faz em cada música. O repertório já leva tom e capotraste por item até a revisão publicada e a cópia offline.

**Decisão.**
- As da equipe ficam no item do repertório, em `notes` (jsonb) do rascunho e da revisão. Assim seguem a publicação, a concorrência por versão e a cópia offline que já existem.
- Cada uma aponta `everyone` ou um código de `ROSTER_FUNCTIONS`, não uma pessoa: trocar quem toca não exige reescrevê-las.
- Item gravado sem o campo mantém as anotações salvas dele; a lista vazia as apaga. Um app instalado antes desta versão não as perde.
- As particulares ficam no módulo novo `song-notes`, tabela `song_notes` (pessoa e música como chave), em `/me/song-notes`, sem cache.
- O pacote offline de evento leva `notes`, o `personalNote` da própria pessoa e `ownFunctions`, o que ela faz na escala; o de playlist, só o `personalNote`. Nada disso muda a revisão: a conferência das cópias reinstala o pacote e atualiza esses campos.
- O pacote do link compartilhado não leva as da equipe.

**Alternativas.** Tabela à parte para as da equipe: exigiria versão, publicação e cópia próprias. Guardar as particulares só no aparelho: seriam perdidas ao reinstalar e ficariam à vista de outra conta. Dirigir a uma pessoa: exporia um recado pessoal a toda a equipe.

**Limites.**
- Funções criadas pelo ministério não são público de anotação; vale escrever para todos, começando pelo nome da função.
- Depois de mudar o lembrete, a cópia baixada só o recebe na próxima conferência com rede.
- Duas telas mudando o mesmo lembrete: vale a última gravação.
- Um servidor desfeito para antes desta migração perde as anotações.

OpenAPI 0.47.0. Migração `1796698800000_song-notes`. Sem biblioteca nova.

## ADR-059 — Momentos sem música e templates de momentos (BR73 a BR75, DEM-162, DEM-163)
**Aceita** em 29/12/2026, a pedido do usuário; o desenho é de Claude. Amplia o [ADR-025](#adr-025--retiro-vários-dias-e-momentos-com-nome-livre-dem-036). A [especificação](../product/TEMPLATES_DE_MOMENTOS.md) traz as etapas; esta decisão cobre as cinco.

**Contexto.** O momento de nome livre só existia como campo da música. Uma lista de momentos aplicada de um template sumiria ao salvar.

**Decisão.**
- `SetlistDraft` ganha `moments`, a lista ordenada dos nomes, com e sem música. O item continua com `momentName`, e a ordem das músicas é a dos itens; se as duas listas discordarem, valem os itens.
- O banco guarda a lista em `setlists.draft_moments` (`text[]`), na mesma linha e na mesma versão do rascunho. A leitura completa a lista com os momentos dos itens, e por isso os rascunhos anteriores não são migrados.
- A revisão publicada não muda. Modo músico, cópia offline, PDF, PowerPoint e link leem só os itens, e nenhum deles mostra um momento vazio.
- As regras ficam em `packages/domain` e valem igual no servidor, no mock e no editor.
- O template é uma cópia: aplicado, vira edição local do rascunho, sem vínculo com o original.

**Alternativas.** Uma tabela de momentos com chave para os itens: mudaria o item, a revisão imutável e a cópia offline, sem ganho para quem usa. Um item sem música: obrigaria cada leitor do repertório a ignorá-lo.

**Compatibilidade.** `moments` é opcional na OpenAPI 0.48.0.
- App antigo ignora o campo na leitura e grava sem ele. O servidor entende e mantém os momentos vazios. O momento que perdeu as músicas nesse app não volta.
- App novo manda sempre a lista, mesmo vazia, para o servidor distinguir os dois casos. O servidor anterior recusa o campo: **publicar o servidor antes dos clientes**.
- Um servidor desfeito para antes da migração perde os momentos sem música.

Migração `1796702400000_draft-moments`. Sem biblioteca nova.

**Templates privados (DEM-163, 30/12/2026).** Módulo novo `moment-templates`, no molde de `playlists` (ADR-037): dono único, limite conferido sob trava por conta e `revision` contra gravação sobre mudança alheia. Os momentos ficam em `text[]`, porque são só nomes. Aplicar não tem rota: o cliente copia os nomes para o rascunho (`apply-moments`) e o salvamento comum os valida. O formulário do template usa o mesmo reducer do repertório, com a lista de músicas vazia. Um cliente ignora, na lista, templates de tipos que não conhece, para a missa poder entrar depois. A exclusão da conta os apaga (`ACCOUNT_CONTENTS`). OpenAPI 0.49.0. Migração `1796788800000_moment-templates`. Um servidor desfeito para antes dela perde os templates; os eventos não mudam. Sem biblioteca nova.

**Ensaio com momentos (DEM-164, 30/12/2026).** `SetlistDraft` e `SetlistRevision` ganham `momentsType` (`mass`, `retreat` ou `wedding`), só no ensaio; nos outros eventos, o tipo do evento decide (`momentsTypeOf`). Com `mass`, `moments` guarda os códigos do rito, e as mesmas funções os leem na ordem dele. O tipo vai na revisão, e não só no rascunho, porque a cópia por link e a transformação em evento (DEM-165) partem do que foi publicado.
- Colunas `moments_type` em `setlists` e `setlist_revisions`; `moment_templates.type` passa a aceitar `mass`. Migração `1796792400000_rehearsal-moments`.
- App antigo grava sem `momentsType`, e o servidor mantém o que havia. App novo manda sempre o campo; `null` volta à lista livre.
- Um servidor desfeito para antes da migração perde a divisão dos ensaios e os templates de missa; as músicas ficam.
- `HAS_CONTENT`, que decide se uma ocorrência que sai da repetição é apagada (BR43), passa a contar os momentos sem música.

OpenAPI 0.50.0. Sem biblioteca nova.

**Do ensaio ao evento (DEM-165, 01/01/2027).** `POST /events/{id}/conversion`, com `If-Match`, recebe os campos editáveis. O tipo sai do rascunho, no servidor.
- O caso de uso fica em `events`, que confere quem pode, trava o evento e as datas e muda o tipo. O repertório responde pela porta `RehearsalSetlists`, ligada na composição como as das repetições (ADR-043), na mesma transação: uma recusa desfaz tudo.
- O tipo do evento passa a dizer os momentos. Por isso `moments_type` volta a nulo no rascunho e nas publicações do evento; número, músicas, autor e data de cada revisão não mudam. Deixá-lo na revisão faria a missa parecer ter mudança por publicar, e a cópia por link levaria um campo que a missa recusa.
- "Criar a partir" não tem rota: usa a criação de evento e a cópia do repertório, que o domínio adapta ao tipo de destino (`setlistCopyFor`).
- A cópia offline não guarda o tipo do evento: na reconexão, recebe o título novo.

OpenAPI 0.54.0. Sem migração nem biblioteca nova. **Publicar o servidor antes dos clientes.** Um app anterior abre o evento já transformado, porque conhece os três tipos.

**Templates de todos (DEM-166, 01/01/2027).** O que é público é uma cópia, em `moment_template_submissions`, e não o template: assim, editar não muda o que foi aprovado. A lista de todos traz o `id` do envio, que não diz de qual template nem de quem saiu.
- O módulo `moment-templates` guarda os envios e as regras de transição. A moderação decide pela porta `TemplatesForReview`, na transação que também grava a auditoria, como faz com o catálogo.
- Quem decide trava o template antes do envio, na mesma ordem de quem edita, cancela ou exclui. Os índices parciais garantem um envio em análise e um aprovado por template.
- `GET /moderation/moment-templates` traz fila, lista pública e histórico dos templates. O histórico não entra em `/moderation/queue`, porque os apps instalados recusam a fila inteira diante de uma ação desconhecida. O cliente novo ignora ações e tipos que não conhece.
- `audit_events` passa a ser de uma música ou de um envio, com `CHECK`. O registro não tem chave para o envio: ele continua, sem o nome, se o autor excluir o template.
- Na eliminação da conta, a cópia aprovada perde o vínculo com o template, que é apagado. Não há coluna com o autor no envio; quem decidiu está na auditoria.
- Diferenças da especificação: dois estados a mais (`replaced` e `taken-down`), sem `reviewer_id`, e o template é apagado em vez de ficar sem dono.

OpenAPI 0.56.0. Migração `1796803200000_template-submissions`. Sem biblioteca nova. **Publicar o servidor antes dos clientes:** o servidor anterior ignora `scope=public` e devolve os da própria conta. Um servidor desfeito para antes da migração perde os templates compartilhados e as decisões sobre eles; os das contas ficam.

## ADR-060 — Avisos de contas novas a quem administra a plataforma (BR85, DEM-179)
**Aceita** em 30/12/2026, a pedido do usuário; o desenho é de Claude. Amplia o [ADR-044](#adr-044--lembretes-por-notificação-push-dem-072).

**Contexto.** Quem administra só sabia das contas novas pelos totais do relatório de uso (BR57). O cadastro não pode ficar mais lento nem falhar por causa do aviso.

**Decisão.**
- O cadastro não muda. Duas rotinas do módulo `notifications` leem `users.created_at`: `signup_notices`, a cada minuto, e `signup_digest`, a cada hora.
- Os canais, os aparelhos e o registro de falhas são os dos lembretes. `DeviceDelivery` separa o envio aos aparelhos do registro por evento, que aqui não existe.
- `signup_notices` guarda de quem cada administrador já foi avisado, gravado antes do envio: duas máquinas não repetem um aviso. As contas da mesma rodada saem juntas. Só valem as da última hora, e as linhas são apagadas depois de um dia.
- `signup_digests` guarda um resumo por pessoa e dia. Se o servidor de e-mail recusar, o registro é desfeito, e a rodada seguinte tenta de novo.
- A escolha fica em `signup_notice_preferences`, com rota própria em `/admin/signup-notices`, e não nas preferências de avisos: só interessa a administradores, e os apps instalados mandam aquelas inteiras.
- O nome é livre e aparece na tela bloqueada e no e-mail. Saem só letras, com o primeiro nome cortado em 20, para ele não virar um link.
- O módulo `identity` exporta o adaptador de e-mail, `MAILER`, atrás da porta `SignupDigestMailer`.

**Alternativas.** Avisar dentro do cadastro: um serviço lento seguraria a tela, e uma falha perderia o aviso. Um e-mail por conta: gastaria o limite diário do Gmail, que também envia a recuperação de senha.

**Limites.**
- Não há confirmação de e-mail no cadastro: contas falsas também geram aviso.
- Se o servidor ficar parado por mais de uma hora, as contas desse período aparecem só no resumo. Se ficar parado das 8h à meia-noite, o resumo daquele dia não sai.
- Num app Android anterior, o toque só abre o app.

OpenAPI 0.52.0. Migração `1796799600000_signup-notices`. Sem biblioteca nova. **Publicar o servidor antes dos clientes.**

## ADR-061 — Importação de músicas em lote (BR89, RF70, DEM-186)
**Aceita** em 2027-01-01, a pedido do usuário: o trabalho de buscar, converter, enviar e aprovar cifras, feito por fora do app com automação do navegador, passa a ser uma seção do Cecília, para quem modera ou administra.

**Onde roda.** A conversão é pura e fica no cliente, em `packages/chords`: `readVideoSheet` lê a descrição de um vídeo e `estimateKey` deduz o tom. O texto de uma descrição é alinhado a olho na fonte do YouTube, proporcional; por isso o acorde é posto pela largura desenhada, com uma tabela das larguras da Roboto, e não pela coluna. A tabela evita medir no navegador com uma fonte que a página do Cecília não tem. O lote fica em memória, em `app-core` (`useSongImport`).

**Servidor.** Módulo novo `song-import`. `POST /api/v1/song-imports` confere repetidas, envia pelo caso de uso do catálogo e aprova pelo da moderação, numa transação só, com a trava das associações: dois pedidos iguais ao mesmo tempo não duplicam, e uma falha não deixa música pela metade. `POST /api/v1/song-imports/video-texts` lê a descrição pela API oficial, com a `YOUTUBE_API_KEY` da ADR-032 (1 unidade da cota por vídeo). Nada da descrição é guardado nem vai a logs. Não há migração nem dependência nova.

**Acesso.** O guard `SongImportersOnly` aceita moderador ou administrador. Os papéis seguem independentes (BR24): o administrador não ganha a fila, só a aprovação do que importou neste pedido.

**Alternativas descartadas.** Ler o Cifra Club pelo servidor: o site recusa leitura automatizada com HTTP 403, e a recusa é respeitada; a pessoa copia e cola. Abrir toda a moderação ao administrador: contraria o BR24. Enviar e aprovar em chamadas separadas do cliente: uma queda entre elas deixaria música enviada sem publicar.

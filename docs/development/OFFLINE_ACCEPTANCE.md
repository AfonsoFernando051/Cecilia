# Aceite offline em aparelho (DEM-021, DEM-024)

Roteiro **manual** para Android e iOS reais (ou emulador/simulador) e para os navegadores além dos cobertos pelo aceite automatizado. O aceite automatizado da web (Chromium e, desde 08/12/2026, Firefox; API real) está em [`offline-acceptance.spec.ts`](../../apps/web/e2e-real/offline-acceptance.spec.ts). Em 06/12/2026, **este roteiro ainda não foi executado**: nenhum aparelho ou emulador estava disponível (`adb devices` vazio). Não declare o offline mobile pronto antes de preencher a tabela do fim.

## Preparação

O aceite exige uma **versão de release**. O development build (e o Expo Go) busca o código do app no computador: reiniciado em modo avião, ele não abre, e o teste não prova nada. Ele serve só para experimentar as telas com a rede ligada.

1. API com **HTTPS** no ar, porque a versão de release recusa `http://`. Serve a homologação do [DEPLOY.md](DEPLOY.md), que ainda precisa ser publicada. Nela o endereço público é o da web (`missa-musica-homolog.fly.dev`); a API não tem endereço próprio.
2. `apps/mobile/.env`, lido na hora da compilação: `EXPO_PUBLIC_API_MODE=real`, `EXPO_PUBLIC_API_URL=https://<endereço-da-API>/api/v1` e `EXPO_PUBLIC_OFFLINE_DOWNLOADS=true`.
3. Instale a versão de release: `pnpm --filter @missa/mobile exec expo run:android --variant release` ou, num Mac (aparelho real pede assinatura), `pnpm --filter @missa/mobile exec expo run:ios --configuration Release`.
4. Duas contas: a **coordenação** (na web, cria ministério, evento, publica um repertório com 2 músicas e gera um convite) e o **músico** (no aparelho, entra pelo convite).

## Roteiro

Anote o resultado de cada passo (passou, falhou, observação).

1. **Baixar.** No aparelho, entre como músico, abra *Downloads* e baixe o repertório. Esperado: "Baixado · revisão 1" e a validade de 7 dias.
2. **Fechar de verdade.** Remova o app da lista de recentes (deslize para fechar). Não basta ir para o segundo plano.
3. **Modo avião.** Ative o modo avião (Wi-Fi e dados desligados). Confira que o navegador do aparelho também não abre nada.
4. **Reabrir.** Abra o app. Esperado: ele abre sem travar e leva às *Cópias neste aparelho*, com o repertório e "Vale até …".
5. **Navegar e transpor.** Abra o modo músico, vá para a próxima música, suba meio tom e volte. Esperado: "Cópia baixada", sem aviso de servidor, acordes e tom pessoal corretos.
6. **Vencida.** Ainda offline, adiante a data do aparelho em 8 dias e reabra o app. Esperado: a cópia aparece como vencida, com "Conecte-se para renovar", **sem** ação de abrir. Volte a data ao normal depois.
7. **Atualização que falha.** Com a rede de volta, mas a API inalcançável (na homologação, `fly machine stop -a missa-musica-api-homolog`), reabra o app. Esperado: a cópia anterior continua aberta, sem aviso de erro que a apague.
8. **Renovação.** Religue a API (`fly machine start -a missa-musica-api-homolog`) e volte ao primeiro plano. Esperado: a validade é renovada sozinha (e, se a coordenação publicou a revisão 2, o app baixa a nova).
9. **Acesso revogado.** Com o músico offline e a cópia aberta, a coordenação o remove do ministério. Ligue a rede no aparelho. Esperado: a cópia é apagada, o aviso "Seu acesso a … foi retirado" aparece e as *Cópias neste aparelho* ficam vazias.
10. **Sair da conta.** Em *Perfil*, saia da conta. Esperado: nenhuma cópia nem identidade restam; outra conta entrando em seguida não vê o repertório.

## Navegadores (web)

Repita os passos 1 a 6 e 9 em Safari e Edge (e em Chrome Android e Safari iOS), com `pnpm --filter @missa/web build` em modo real e HTTPS ou `localhost`. O passo 2 é fechar o navegador inteiro; o 3, desligar a rede do sistema. Em *Downloads*, confira o aviso de armazenamento quando o navegador negar o pedido de armazenamento persistente.

## Registro

| Data | Aparelho / navegador | Versão do SO | Passos 1–10 | Quem executou | Observações |
|------|----------------------|--------------|-------------|---------------|-------------|
|      |                      |              |             |               |             |

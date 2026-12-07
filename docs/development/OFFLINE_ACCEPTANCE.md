# Aceite offline em aparelho (DEM-021, DEM-024)

Roteiro **manual** para Android e iOS reais (ou emulador/simulador) e para os navegadores além do Chromium. O aceite automatizado da web (Chromium, API real) está em [`offline-acceptance.spec.ts`](../../apps/web/e2e-real/offline-acceptance.spec.ts). Em 06/12/2026, **este roteiro ainda não foi executado**: nenhum aparelho ou emulador estava disponível (`adb devices` vazio). Não declare o offline mobile pronto antes de preencher a tabela do fim.

## Preparação

1. Backend e PostgreSQL no ar (ver [backend/README.md](../../backend/README.md)), com `HOST=0.0.0.0` para o aparelho alcançar a API.
2. `apps/mobile/.env`: `EXPO_PUBLIC_API_MODE=real`, `EXPO_PUBLIC_API_URL=http://<IP-da-máquina>:3001/api/v1` e `EXPO_PUBLIC_OFFLINE_DOWNLOADS=true`.
3. Instale um **development build** (o Expo Go não traz todos os módulos nativos): `pnpm --filter @missa/mobile exec expo run:android` ou `run:ios`.
4. Duas contas: a **coordenação** (na web, cria ministério, evento, publica um repertório com 2 músicas e gera um convite) e o **músico** (no aparelho, entra pelo convite).

## Roteiro

Anote o resultado de cada passo (passou, falhou, observação).

1. **Baixar.** No aparelho, entre como músico, abra *Downloads* e baixe o repertório. Esperado: "Baixado · revisão 1" e a validade de 7 dias.
2. **Fechar de verdade.** Remova o app da lista de recentes (deslize para fechar). Não basta ir para o segundo plano.
3. **Modo avião.** Ative o modo avião (Wi-Fi e dados desligados). Confira que o navegador do aparelho também não abre nada.
4. **Reabrir.** Abra o app. Esperado: ele abre sem travar e leva às *Cópias neste aparelho*, com o repertório e "Vale até …".
5. **Navegar e transpor.** Abra o modo músico, vá para a próxima música, suba meio tom e volte. Esperado: "Cópia baixada", sem aviso de servidor, acordes e tom pessoal corretos.
6. **Vencida.** Ainda offline, adiante a data do aparelho em 8 dias e reabra o app. Esperado: a cópia aparece como vencida, com "Conecte-se para renovar", **sem** ação de abrir. Volte a data ao normal depois.
7. **Atualização que falha.** Com a rede de volta, mas a API inalcançável (derrube o backend), reabra o app. Esperado: a cópia anterior continua aberta, sem aviso de erro que a apague.
8. **Renovação.** Suba o backend de novo e volte ao primeiro plano. Esperado: a validade é renovada sozinha (e, se a coordenação publicou a revisão 2, o app baixa a nova).
9. **Acesso revogado.** Com o músico offline e a cópia aberta, a coordenação o remove do ministério. Ligue a rede no aparelho. Esperado: a cópia é apagada, o aviso "Seu acesso a … foi retirado" aparece e as *Cópias neste aparelho* ficam vazias.
10. **Sair da conta.** Em *Perfil*, saia da conta. Esperado: nenhuma cópia nem identidade restam; outra conta entrando em seguida não vê o repertório.

## Navegadores (web)

Repita os passos 1 a 6 e 9 em Firefox e Safari (e em Chrome Android e Safari iOS), com `pnpm --filter @missa/web build` em modo real e HTTPS ou `localhost`. O passo 2 é fechar o navegador inteiro; o 3, desligar a rede do sistema. Em *Downloads*, confira o aviso de armazenamento quando o navegador negar o pedido de armazenamento persistente.

## Registro

| Data | Aparelho / navegador | Versão do SO | Passos 1–10 | Quem executou | Observações |
|------|----------------------|--------------|-------------|---------------|-------------|
|      |                      |              |             |               |             |

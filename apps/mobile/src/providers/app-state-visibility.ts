import type { AppVisibility } from '@missa/app-core';
import { AppState } from 'react-native';

export interface AppStateVisibility {
  /** O app à vista, para o afinador desligar o microfone em segundo plano (BR26). */
  readonly visibility: AppVisibility;
  /**
   * Roda `ask`, que abre um diálogo do sistema sobre o app, como o pedido do microfone. Enquanto
   * ele está aberto, e até o app voltar ao primeiro plano depois dele, o app segue à vista.
   */
  whileSystemAsks<T>(ask: () => Promise<T>): Promise<T>;
}

/**
 * O app à vista pelo `AppState`. O `inactive` do iOS (central de controle, alerta do sistema)
 * ainda é o app na tela; só o segundo plano o tira de vista.
 *
 * O diálogo de permissão do Android é outra Activity, e o `AppState` o vê como segundo plano: sem
 * a exceção do diálogo, o afinador cancelaria o próprio pedido e perguntaria de novo ao voltar.
 */
export function createAppStateVisibility(): AppStateVisibility {
  let openDialogs = 0;
  let returningFromDialog = false;

  const inBackground = () => AppState.currentState === 'background';

  /**
   * A resposta do diálogo chega antes de o app voltar ao primeiro plano. A mudança seguinte do
   * `AppState` é a volta: depois de um segundo plano, o sistema só avisa o retorno.
   */
  function awaitReturn() {
    if (!inBackground()) return;
    returningFromDialog = true;
    const subscription = AppState.addEventListener('change', () => {
      returningFromDialog = false;
      subscription.remove();
    });
  }

  const visibility: AppVisibility = {
    isVisible: () => openDialogs > 0 || returningFromDialog || !inBackground(),
    subscribe(listener) {
      const subscription = AppState.addEventListener('change', listener);
      return () => subscription.remove();
    },
  };

  async function whileSystemAsks<T>(ask: () => Promise<T>): Promise<T> {
    openDialogs += 1;
    try {
      return await ask();
    } finally {
      openDialogs -= 1;
      awaitReturn();
    }
  }

  return { visibility, whileSystemAsks };
}

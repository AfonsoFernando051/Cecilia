import type { NetworkStatus } from '@missa/app-core';
import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from 'expo-network';

/** Sem informação, vale haver rede: só se bloqueia o que se sabe que não vai abrir. */
const reachable = (state: NetworkState) =>
  state.isConnected !== false && state.isInternetReachable !== false;

export function createExpoNetworkStatus(): NetworkStatus {
  let online = true;
  return {
    isOnline: () => online,
    subscribe(listener) {
      let active = true;
      let changed = false;
      const apply = (state: NetworkState) => {
        if (!active) return;
        online = reachable(state);
        listener();
      };
      const subscription = addNetworkStateListener((state) => {
        changed = true;
        apply(state);
      });
      getNetworkStateAsync().then(
        // Um aviso que chegou antes é mais novo que a primeira leitura.
        (state) => {
          if (!changed) apply(state);
        },
        () => {},
      );
      return () => {
        active = false;
        subscription.remove();
      };
    },
  };
}

import { addNetworkStateListener } from 'expo-network';
import { AppState } from 'react-native';

/** Confere as cópias na volta da rede e ao retornar ao app (ADR-019). */
export function onMobileCopySync(listener: () => void): () => void {
  let reachable = false;
  const network = addNetworkStateListener((state) => {
    const wasReachable = reachable;
    reachable = state.isConnected === true && state.isInternetReachable !== false;
    if (reachable && !wasReachable) listener();
  });
  const app = AppState.addEventListener('change', (state) => {
    if (state === 'active') listener();
  });
  return () => {
    network.remove();
    app.remove();
  };
}

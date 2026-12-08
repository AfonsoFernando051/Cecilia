/** Rede do aparelho nos testes: mude `state` antes de renderizar. */
export const network = {
  state: { isConnected: true, isInternetReachable: true },
};

export const getNetworkStateAsync = () => Promise.resolve(network.state);
export const addNetworkStateListener = () => ({ remove: () => {} });

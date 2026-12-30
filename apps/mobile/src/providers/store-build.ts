import Constants from 'expo-constants';

/**
 * O build da loja (`CECILIA_STORE_BUILD=1`), gravado no app pelo `app.config.cjs`. Nele não há
 * pedido de apoio por Pix (BR83).
 */
export function isStoreBuild(): boolean {
  return Constants.expoConfig?.extra?.storeBuild === true;
}

import { BackHandler } from 'react-native';

/**
 * Enquanto inscrito, o voltar do Android chama `goBack` e não segue para a navegação. Serve às
 * telas trocadas por estado, que não estão na pilha do roteador. Devolve o cancelamento.
 */
export function onAndroidBack(goBack: () => void): () => void {
  const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
    goBack();
    return true;
  });
  return () => subscription.remove();
}

import { useEffect, useRef } from 'react';
import { AccessibilityInfo, type TextInstance } from 'react-native';

/**
 * Leva o leitor de tela ao título do que acabou de abrir na tela, como um painel escolhido num
 * menu: sem isso, ele ficaria no botão que já sumiu.
 */
export function useFocusOnOpen() {
  const target = useRef<TextInstance>(null);
  useEffect(() => {
    if (target.current) AccessibilityInfo.sendAccessibilityEvent(target.current, 'focus');
  }, []);
  return target;
}

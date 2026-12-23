import {
  useAutoScroll,
  usePreferences,
  type AutoScrollController,
  type AutoScrollTarget,
} from '@missa/app-core';
import { useEffect, useRef, useState, type RefObject } from 'react';
import type {
  GestureResponderEvent,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollViewInstance,
} from 'react-native';

/** O que a `ScrollView` da cifra precisa para a rolagem automática. */
interface SheetScrollProps {
  readonly ref: RefObject<ScrollViewInstance | null>;
  readonly testID: string;
  readonly scrollEventThrottle: number;
  readonly onLayout: (event: LayoutChangeEvent) => void;
  readonly onContentSizeChange: (width: number, height: number) => void;
  readonly onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  readonly onTouchStart: (event: GestureResponderEvent) => void;
  readonly onTouchEnd: (event: GestureResponderEvent) => void;
  readonly onTouchCancel: () => void;
  readonly onScrollBeginDrag: () => void;
  readonly onScrollEndDrag: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
}

/** Um dedo na cifra: onde ele pousou e onde a leitura estava. */
interface Touch {
  readonly pageY: number | null;
  readonly offset: number;
}

/**
 * Rolagem automática da área da cifra (BR38). Com o dedo na cifra a rolagem espera; um toque
 * (no modo foco, por exemplo) a deixa seguir. Arrastar de verdade retoma a leitura à mão: a
 * rolagem para e, ligada de novo, segue de onde a pessoa deixou.
 *
 * O Android avisa "começou a arrastar" já no toque quando a área está em movimento, por isso a
 * decisão é pela distância que o dedo e a leitura andaram, e não por esse aviso.
 */
export function useSheetAutoScroll(resetKey: string): {
  readonly autoScroll: AutoScrollController;
  readonly sheetProps: SheetScrollProps;
} {
  const { autoScrollSpeed, fontSize } = usePreferences();
  const view = useRef<ScrollViewInstance>(null);
  // Medidas da área, em pixels: onde a leitura está, a altura visível e a da cifra inteira.
  const sheet = useRef({ offset: 0, visible: 0, content: 0 });
  const [target] = useState<AutoScrollTarget>(() => ({
    scrollBy(pixels) {
      const { visible, content } = sheet.current;
      const offset = Math.min(sheet.current.offset + pixels, Math.max(0, content - visible));
      sheet.current.offset = offset;
      view.current?.scrollTo({ y: offset, animated: false });
    },
    atEnd() {
      const { offset, visible, content } = sheet.current;
      return offset + visible >= content - 1;
    },
  }));
  const autoScroll = useAutoScroll({ target, level: autoScrollSpeed, fontSize, resetKey });

  // Outra música abre do topo.
  useEffect(() => {
    sheet.current.offset = 0;
  }, [resetKey]);

  const { active, hold, release } = autoScroll;
  const touch = useRef<Touch | null>(null);
  const begin = (pageY: number | null) => {
    if (touch.current) return;
    touch.current = { pageY, offset: sheet.current.offset };
    hold();
  };
  const end = (pageY: number | null) => {
    const started = touch.current;
    if (!started) return;
    touch.current = null;
    const finger = pageY !== null && started.pageY !== null ? pageY - started.pageY : 0;
    const reading = sheet.current.offset - started.offset;
    release(Math.max(Math.abs(finger), Math.abs(reading)));
  };
  return {
    autoScroll,
    sheetProps: {
      ref: view,
      testID: 'sheet',
      scrollEventThrottle: 16,
      onLayout: (event) => {
        sheet.current.visible = event.nativeEvent.layout.height;
      },
      onContentSizeChange: (_width, height) => {
        sheet.current.content = height;
      },
      // Enquanto rola sozinha, a posição é a que ela mesma pediu; os eventos chegam atrasados.
      // Com o dedo na cifra, quem move é a pessoa.
      onScroll: (event) => {
        if (!active || touch.current) sheet.current.offset = event.nativeEvent.contentOffset.y;
      },
      onTouchStart: (event) => begin(event.nativeEvent.pageY),
      onTouchEnd: (event) => end(event.nativeEvent.pageY),
      onTouchCancel: () => end(null),
      onScrollBeginDrag: () => begin(null),
      onScrollEndDrag: (event) => {
        sheet.current.offset = event.nativeEvent.contentOffset.y;
        end(null);
      },
    },
  };
}

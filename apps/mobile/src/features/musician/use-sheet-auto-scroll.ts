import {
  useAutoScroll,
  usePreferences,
  type AutoScrollController,
  type AutoScrollTarget,
} from '@missa/app-core';
import { useEffect, useRef, useState, type RefObject } from 'react';
import type {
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
  readonly onScrollBeginDrag: () => void;
}

/**
 * Rolagem automática da área da cifra (BR38). Arrastar a cifra retoma a leitura à mão: a
 * rolagem para e, ligada de novo, segue de onde a pessoa deixou.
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

  const { active, stop } = autoScroll;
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
      onScroll: (event) => {
        if (!active) sheet.current.offset = event.nativeEvent.contentOffset.y;
      },
      onScrollBeginDrag: stop,
    },
  };
}

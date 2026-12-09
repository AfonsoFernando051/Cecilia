/** Imagens do app, que o Metro empacota e o `Image` aceita como fonte. */
declare module '*.png' {
  import type { ImageSourcePropType } from 'react-native';
  const source: ImageSourcePropType;
  export default source;
}

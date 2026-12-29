import { shareBrands, type ShareBrand } from '@missa/app-core';
import Svg, { Path } from 'react-native-svg';
import type { ButtonIcon } from './button';

/** O ícone de uma rede, sempre na cor dela. Decorativo: o rótulo do botão já diz o nome. */
function brandIcon(brand: ShareBrand): ButtonIcon {
  const { color, path } = shareBrands[brand];
  return function BrandIcon({ size }) {
    return (
      <Svg testID={`brand-${brand}`} width={size} height={size} viewBox="0 0 24 24">
        <Path d={path} fill={color} />
      </Svg>
    );
  };
}

export const WhatsAppIcon = brandIcon('whatsApp');
export const TelegramIcon = brandIcon('telegram');
export const InstagramIcon = brandIcon('instagram');

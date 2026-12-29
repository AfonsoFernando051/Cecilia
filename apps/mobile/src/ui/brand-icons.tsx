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

export const brandIcons: Readonly<Record<ShareBrand, ButtonIcon>> = {
  whatsApp: brandIcon('whatsApp'),
  telegram: brandIcon('telegram'),
  instagram: brandIcon('instagram'),
  facebook: brandIcon('facebook'),
  youtube: brandIcon('youtube'),
  spotify: brandIcon('spotify'),
};

export const WhatsAppIcon = brandIcons.whatsApp;
export const TelegramIcon = brandIcons.telegram;
export const InstagramIcon = brandIcons.instagram;

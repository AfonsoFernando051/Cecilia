import { shareBrands, type ShareBrand } from '@missa/app-core';

/** O ícone de uma rede, na cor dela. Decorativo: o nome fica escrito ao lado. */
export function BrandIcon({ brand }: { readonly brand: ShareBrand }) {
  const { color, path } = shareBrands[brand];
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill={color}>
      <path d={path} />
    </svg>
  );
}

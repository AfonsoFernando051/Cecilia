import type { ShareBrand } from './sharing/share-brands';

interface OfficialProfile {
  readonly brand: ShareBrand;
  readonly name: string;
  readonly url: string;
}

/** Os perfis públicos do Cecília, mostrados na apresentação e no Perfil. */
export const officialProfiles: readonly OfficialProfile[] = [
  {
    brand: 'instagram',
    name: 'Instagram',
    url: 'https://www.instagram.com/appcecilia2027/',
  },
  {
    brand: 'facebook',
    name: 'Facebook',
    url: 'https://www.facebook.com/profile.php?id=61598331233967',
  },
];

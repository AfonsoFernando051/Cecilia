const STORE_PAGE = 'https://play.google.com/store/apps/details?id=br.com.cecilia';
/** Só releases do repositório público de APKs (o do código é privado): endereço errado no build não vira download. */
const RELEASE_APK =
  /^https:\/\/github\.com\/AfonsoFernando051\/Cecilia-APKS\/releases\/(?:latest\/download|download\/v\d+\.\d+\.\d+)\/[\w.-]+\.apk$/;

export type AndroidApp =
  | { readonly from: 'store'; readonly url: string }
  | { readonly from: 'apk'; readonly url: string }
  | { readonly from: 'nowhere' };

/** De onde se instala o app Android. Com a ficha na Google Play, o APK deixa de ser oferecido. */
export function androidApp(storeUrl?: string, apkUrl?: string): AndroidApp {
  if (storeUrl === STORE_PAGE) return { from: 'store', url: storeUrl };
  if (apkUrl && RELEASE_APK.test(apkUrl)) return { from: 'apk', url: apkUrl };
  return { from: 'nowhere' };
}

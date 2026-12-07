import { paletteNames } from '@missa/design-tokens';

export const PALETTE_STORAGE_KEY = 'mm.palette';

/**
 * Vai no `<head>` e roda antes da primeira pintura, para a página não piscar na paleta padrão.
 * Sem armazenamento disponível, vale a padrão.
 */
export const paletteScript = `try{var p=localStorage.getItem(${JSON.stringify(PALETTE_STORAGE_KEY)});if(${JSON.stringify(paletteNames)}.indexOf(p)>=0)document.documentElement.dataset.palette=p}catch(e){}`;

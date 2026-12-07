/**
 * Abre o endereço como um documento novo, sem aproveitar o que o app tem em memória. Usado
 * quando a conta deixa o aparelho: uma navegação interna disputaria com a guarda de rotas.
 */
export const openDocument = (path: string): void => window.location.replace(path);

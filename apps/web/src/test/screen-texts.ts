/** Conteúdo, e não interface: a cifra, os nomes dos acordes desenhados, a inicial do nome da pessoa, o que ela digitou e o que não aparece na tela. */
const CONTENT = 'script, style, textarea, .chord-sheet, .chord-diagram-name, .capital';

/** Tudo o que a página mostra ou anuncia: textos e os atributos lidos por quem usa. */
export function screenTexts(root: Element = document.body): string[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts: string[] = [];
  while (walker.nextNode()) {
    if (walker.currentNode.parentElement?.closest(CONTENT)) continue;
    texts.push(walker.currentNode.textContent ?? '');
  }
  const attributes = ['aria-label', 'placeholder', 'alt', 'title'];
  for (const element of root.querySelectorAll('*')) {
    // O campo em si tem rótulo e dica; só o que está dentro dele é conteúdo.
    if (element.closest('.chord-sheet')) continue;
    for (const name of attributes) {
      const value = element.getAttribute(name);
      if (value) texts.push(value);
    }
  }
  return texts;
}

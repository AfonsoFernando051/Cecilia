/** Tudo o que a página mostra ou anuncia: textos e os atributos lidos por quem usa. */
export function screenTexts(root: Element = document.body): string[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts: string[] = [];
  while (walker.nextNode()) {
    // O conteúdo de um script não é texto da tela.
    if (walker.currentNode.parentElement?.closest('script, style')) continue;
    texts.push(walker.currentNode.textContent ?? '');
  }
  const attributes = ['aria-label', 'placeholder', 'alt', 'title'];
  for (const element of root.querySelectorAll('*')) {
    for (const name of attributes) {
      const value = element.getAttribute(name);
      if (value) texts.push(value);
    }
  }
  return texts;
}

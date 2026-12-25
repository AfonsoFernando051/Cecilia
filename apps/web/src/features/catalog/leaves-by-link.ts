/** O clique leva esta aba a outro endereço: um link comum, sem a tecla que o abre em outra aba. */
export function leavesByLink(event: MouseEvent): boolean {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return false;
  }
  const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
  return link !== null && link.getAttribute('target') !== '_blank';
}

import { describe, expect, it } from 'vitest';
import { ptBR } from './index';

/** Convidados de um evento no aviso de privacidade (BR62, ADR-055). */
describe('event guests in the privacy notice', () => {
  const textOf = (title: string) =>
    ptBR.legal.privacy.sections.find((section) => section.title === title)?.paragraphs.join('\n') ??
    '';

  it('says what is kept about a guest and why', () => {
    expect(textOf('O que usamos e para quê')).toMatch(/Convidados de um evento: .*quem aceitou/);
  });

  it('says that whoever has the link sees the host and the place, even without an account', () => {
    const text = textOf('Quem pode ver');
    expect(text).toMatch(/link de convite para tocar num evento, mesmo sem conta, vê .*local/);
    expect(text).toMatch(/nome aparece para quem gerencia os eventos/);
  });

  it('says when a guest is forgotten', () => {
    expect(textOf('Por quanto tempo guardamos')).toMatch(/convidado.*a data da retirada/s);
  });
});

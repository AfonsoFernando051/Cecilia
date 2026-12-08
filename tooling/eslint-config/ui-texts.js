/**
 * Nas telas já migradas, texto de interface vem do catálogo de `@missa/i18n` (ADR-027), não do
 * componente. A lista de arquivos cresce até cobrir os dois apps.
 */
const message = 'Texto de interface vai no catálogo de @missa/i18n e é lido por useMessages().';

const LETTERS = '/\\p{L}/u';
/** Duas letras seguidas: num texto montado, uma só pode ser unidade ou separador. */
const WORD = '/\\p{L}{2}/u';
const ANNOUNCED =
  '/^(label|title|placeholder|alt|aria-label|accessibilityLabel|accessibilityHint|eyebrow|hint|message|description|submitLabel|pendingLabel)$/';

/** Onde um texto pode estar dentro de `{}`: sozinho, num `?:`, num `&&` ou montado. */
const inBraces = (container) => [
  `${container} > Literal[value=${LETTERS}]`,
  `${container} > ConditionalExpression > Literal[value=${LETTERS}]`,
  `${container} > LogicalExpression > Literal[value=${LETTERS}]`,
  `${container} > TemplateLiteral > TemplateElement[value.raw=${WORD}]`,
  `${container} > ConditionalExpression > TemplateLiteral > TemplateElement[value.raw=${WORD}]`,
];

const selectors = [
  `JSXText[value=${LETTERS}]`,
  `JSXAttribute[name.name=${ANNOUNCED}] > Literal[value=${LETTERS}]`,
  ...inBraces(`JSXAttribute[name.name=${ANNOUNCED}] > JSXExpressionContainer`),
  ...inBraces('JSXElement > JSXExpressionContainer'),
  // Acento denuncia português em qualquer outro lugar do arquivo.
  'Literal[value=/[À-ÿ]/]',
  'TemplateElement[value.raw=/[À-ÿ]/]',
];

export function uiTextsFromCatalog(files) {
  return {
    files,
    ignores: ['**/*.test.tsx'],
    rules: {
      'no-restricted-syntax': ['error', ...selectors.map((selector) => ({ selector, message }))],
    },
  };
}

/** Substituto do `expo-router` nos testes: as telas só usam o roteador. */
export const router = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
};

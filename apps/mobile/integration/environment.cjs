const NativeEnvironment = require('jest-expo/src/preset/nativeEnvironment');

const Base = NativeEnvironment.default ?? NativeEnvironment;

/** O ambiente do React Native troca o `fetch` por um simulado; aqui a rede é de verdade. */
module.exports = class extends Base {
  async setup() {
    await super.setup();
    this.global.nodeFetch = fetch;
  }
};

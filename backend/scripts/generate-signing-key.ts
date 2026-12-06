/** Imprime uma chave nova para `AUTH_SIGNING_KEY`. Guarde a saída como segredo. */
import { exportJWK, generateKeyPair } from 'jose';

const { privateKey } = await generateKeyPair('ES256', { extractable: true });
process.stdout.write(`AUTH_SIGNING_KEY='${JSON.stringify(await exportJWK(privateKey))}'\n`);

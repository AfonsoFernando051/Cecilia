/** Imprime um par VAPID novo para o Web Push (ADR-044). Guarde a saída como segredo. */
import { generateVapidKeys } from '../src/notifications/infrastructure/vapid-keys';

const { publicKey, privateKey } = generateVapidKeys();
process.stdout.write(`WEB_PUSH_PUBLIC_KEY=${publicKey}\nWEB_PUSH_PRIVATE_KEY=${privateKey}\n`);

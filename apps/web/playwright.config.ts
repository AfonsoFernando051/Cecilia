import { MOCK_IDS } from '@missa/api-client/mock';
import { defineConfig } from '@playwright/test';

const url = 'http://127.0.0.1:3100';

export default defineConfig({
  testDir: './e2e',
  // As demais jornadas começam em um navegador que já viu a apresentação e, em cada conta da
  // demonstração, o tour do Início.
  use: {
    baseURL: url,
    storageState: {
      cookies: [],
      origins: [
        {
          origin: url,
          localStorage: [
            { name: '@app:onboarding:welcome:v1', value: 'seen' },
            ...Object.values(MOCK_IDS.users).map((id) => ({
              name: `@app:onboarding:home:v1:${id}`,
              value: 'seen',
            })),
          ],
        },
      ],
    },
  },
  webServer: {
    command: 'pnpm exec next start --hostname 127.0.0.1 --port 3100',
    url,
  },
});

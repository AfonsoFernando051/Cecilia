/** Permite repetir as jornadas com Chrome ou Edge instalados, inclusive com perfil persistente. */
export function chromiumLaunch(browserName: string) {
  const executablePath = process.env.E2E_CHROMIUM_PATH;
  return browserName === 'chromium' && executablePath ? { executablePath } : {};
}

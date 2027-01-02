/** BR82: o pedal lê a cifra até o fim antes de trocar de música, que abre no alto. */
import { expect, test } from '@playwright/test';
import { chooseMinistry } from './choose-ministry';
import { useDemoClock } from './demo-clock';

for (const { name, width, height } of [
  { name: 'phone', width: 390, height: 500 },
  { name: 'phone on its side', width: 844, height: 390 },
]) {
  test(`reads each song to the end with the pedal on a ${name}`, async ({ page }) => {
    await useDemoClock(page);
    await page.setViewportSize({ width, height });
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Ana Ribeiro/ }).click();
    await chooseMinistry(page);
    // Por "Eventos": o destaque do Início depende da hora, e o título do evento, não.
    await page
      .getByRole('navigation', { name: 'Seções' })
      .getByRole('link', { name: 'Eventos' })
      .click();
    await page
      .getByRole('main')
      .getByRole('link', { name: /Missa das 10h/ })
      .first()
      .click();
    await page.getByRole('link', { name: 'Abrir modo músico' }).click();
    const title = page.getByRole('heading', { level: 1 });
    await expect(title).toHaveText('Luz da Manhã');

    const place = () =>
      page.evaluate(() => {
        const header = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
        const controls = document.querySelector('footer')?.getBoundingClientRect().top ?? 0;
        // Com o celular deitado os controles ficam ao lado, e a cifra vai até o pé da tela.
        const bottom = controls > header ? controls : window.innerHeight;
        return {
          top: Math.round(window.scrollY),
          left: document.documentElement.scrollHeight - window.innerHeight - window.scrollY,
          visible: bottom - header,
        };
      });
    let before = await place();
    expect(before.left).toBeGreaterThan(1);
    while (before.left > 1) {
      await page.keyboard.press('PageDown');
      const after = await place();
      await expect(title).toHaveText('Luz da Manhã');
      expect(after.top).toBeGreaterThan(before.top);
      // Nenhuma linha fica sem ser mostrada entre uma tela e outra.
      expect(after.top - before.top).toBeLessThanOrEqual(before.visible);
      before = after;
    }

    await page.keyboard.press('PageDown');
    await expect(title).toHaveText('Perdão, Senhor (exemplo)');
    // A rolagem do navegador, se viesse, seria suave: espera o bastante para ela aparecer.
    await page.waitForTimeout(400);
    expect((await place()).top).toBe(0);

    await page.keyboard.press('PageUp');
    await expect(title).toHaveText('Luz da Manhã');
  });
}

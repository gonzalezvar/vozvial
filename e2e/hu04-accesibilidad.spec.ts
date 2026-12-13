// HU-04 · Ver y escuchar con comodidad. CA-04.1 (tamaño de letra) y CA-04.2 (botón "Escuchar").
// SIMULACION declarada en CA-04.2: speechSynthesis.speak y cancel se reemplazan para registrar lo que la app
// pide leer (el Chromium de las pruebas no tiene voces). La lectura real se muestra en el video.
import { expect, test, type Page } from '@playwright/test';

import { TAMANOS_LETRA } from '../src/ui/tema';
import { capturar, crearCuentaYEntrar, escribirPinYEntrar } from './utilidades';

const NOMBRE_ESCUCHAR = 'Escuchar: leer en voz alta esta pantalla';
const NOMBRE_DETENER = 'Detener la lectura de esta pantalla';

function baseDe(nombre: string): number {
  const tamano = TAMANOS_LETRA.find((t) => t.nombre === nombre);
  if (!tamano) throw new Error(`No existe el tamaño de letra "${nombre}"`);
  return tamano.base;
}

/** Tamaño en px, medido con getComputedStyle, del texto base que va bajo el título h1 de la pantalla. */
async function tamanoTextoBase(page: Page): Promise<number> {
  const descripcion = page.getByRole('heading', { level: 1 }).locator('xpath=following-sibling::*[1]');
  return descripcion.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
}

/** Tamaño en px de la muestra de Ajustes ("Así se ve el texto"). */
async function tamanoMuestra(page: Page): Promise<number> {
  return page.getByTestId('muestra-letra').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
}

async function abrirAjustes(page: Page): Promise<void> {
  await page.getByTestId('ir-ajustes').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Ajustes' })).toBeVisible();
}

test('CA-04.1 "Grande" y "Muy grande" cambian el texto base a 22 y 26 px y la elección se conserva al volver a entrar', async ({
  page,
}) => {
  await crearCuentaYEntrar(page);
  expect(await tamanoTextoBase(page)).toBe(baseDe('Normal'));
  await abrirAjustes(page);
  expect(await tamanoMuestra(page)).toBe(baseDe('Normal'));

  const medidas: string[] = [];
  for (const nombre of ['Grande', 'Muy grande']) {
    const esperado = baseDe(nombre);
    await page.getByRole('radio', { name: nombre, exact: true }).click();
    await expect(page.getByRole('radio', { name: nombre, exact: true })).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('muestra-letra')).toContainText(`(${esperado} px)`);
    expect(await tamanoMuestra(page)).toBe(esperado);
    expect(await tamanoTextoBase(page)).toBe(esperado);
    medidas.push(`${nombre}: ${await tamanoMuestra(page)} px`);
  }

  // Toda la app cambia: el inicio también queda en 26 px.
  await page.getByRole('button', { name: 'Volver a la pantalla anterior' }).click();
  await expect(page).toHaveURL(/\/inicio$/);
  expect(await tamanoTextoBase(page)).toBe(baseDe('Muy grande'));

  // Volver a entrar: recargar cierra la sesión; la pantalla de entrar ya sale con la letra elegida.
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Entrar' })).toBeVisible();
  expect(await tamanoTextoBase(page)).toBe(baseDe('Muy grande'));
  await escribirPinYEntrar(page);
  await expect(page).toHaveURL(/\/inicio$/, { timeout: 15_000 });
  expect(await tamanoTextoBase(page)).toBe(baseDe('Muy grande'));
  await abrirAjustes(page);
  await expect(page.getByRole('radio', { name: 'Muy grande', exact: true })).toHaveAttribute('aria-checked', 'true');
  expect(await tamanoMuestra(page)).toBe(baseDe('Muy grande'));

  test.info().annotations.push({
    type: 'observado',
    description: `getComputedStyle del texto base: Normal 18 px, ${medidas.join(', ')}. Tras recargar y entrar con el PIN sigue en 26 px.`,
  });
  await capturar(page, 'CA-04.1');

  // Se deja la letra normal para no afectar otras pruebas que reutilicen el navegador.
  await page.getByRole('radio', { name: 'Normal', exact: true }).click();
  expect(await tamanoMuestra(page)).toBe(baseDe('Normal'));
});

interface LecturaRegistrada {
  texto: string;
  idioma: string;
}

interface RegistroLectura {
  lecturas: LecturaRegistrada[];
  cancelaciones: number;
}

/**
 * SIMULACION: reemplaza speechSynthesis.speak y cancel. speak guarda texto e idioma y deja la lectura
 * "en curso" hasta que se cancela o se llama window.terminarLecturaPrueba(), que dispara el evento end.
 */
async function simularLecturaVoz(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    const registro = { lecturas: [] as { texto: string; idioma: string }[], cancelaciones: 0 };
    w.__lecturaVoz = registro;
    let actual: SpeechSynthesisUtterance | null = null;
    const terminar = () => {
      const enCurso = actual;
      actual = null;
      if (enCurso) setTimeout(() => enCurso.dispatchEvent(new Event('end')), 0);
    };
    w.terminarLecturaPrueba = terminar;
    const sintesis = window.speechSynthesis;
    Object.defineProperty(sintesis, 'speak', {
      configurable: true,
      value: (u: SpeechSynthesisUtterance) => {
        registro.lecturas.push({ texto: u.text, idioma: u.lang });
        actual = u;
        setTimeout(() => u.dispatchEvent(new Event('start')), 0);
      },
    });
    Object.defineProperty(sintesis, 'cancel', {
      configurable: true,
      value: () => {
        registro.cancelaciones += 1;
        terminar();
      },
    });
  });
}

async function leerRegistro(page: Page): Promise<RegistroLectura> {
  return page.evaluate(() => (window as unknown as { __lecturaVoz: RegistroLectura }).__lecturaVoz);
}

/** Toca "Escuchar" en la pantalla actual y comprueba el cambio a "Detener" y lo que se pidió leer. */
async function probarEscuchar(page: Page, titulo: string): Promise<LecturaRegistrada> {
  const antes = (await leerRegistro(page)).lecturas.length;
  await page.getByRole('button', { name: NOMBRE_ESCUCHAR, exact: true }).click();
  const detener = page.getByRole('button', { name: NOMBRE_DETENER, exact: true });
  await expect(detener).toBeVisible();
  await expect(detener).toHaveText(/Detener/);
  const { lecturas } = await leerRegistro(page);
  expect(lecturas.length).toBe(antes + 1);
  const lectura = lecturas[lecturas.length - 1]!;
  expect(lectura.idioma).toMatch(/^es(-CO)?$/);
  expect(lectura.texto.trim().length).toBeGreaterThan(0);
  expect(lectura.texto).toContain(titulo);
  return lectura;
}

test('CA-04.2 "Escuchar" lee la pantalla en español (es-CO) y el botón cambia a "Detener"', async ({ page }) => {
  await simularLecturaVoz(page);
  await crearCuentaYEntrar(page);
  const titulo = (await page.getByRole('heading', { level: 1 }).innerText()).trim();

  // Inicio: Escuchar -> Detener, con texto en español de la pantalla.
  const lectura = await probarEscuchar(page, titulo);
  expect(lectura.texto).toContain('Me pararon');
  await capturar(page, 'CA-04.2');

  // "Detener" corta la lectura y el botón vuelve a "Escuchar".
  const cancelacionesAntes = (await leerRegistro(page)).cancelaciones;
  await page.getByRole('button', { name: NOMBRE_DETENER, exact: true }).click();
  await expect(page.getByRole('button', { name: NOMBRE_ESCUCHAR, exact: true })).toBeVisible();
  expect((await leerRegistro(page)).cancelaciones).toBeGreaterThan(cancelacionesAntes);

  // Cuando la lectura termina sola, el botón también vuelve a "Escuchar".
  await probarEscuchar(page, titulo);
  await page.evaluate(() => (window as unknown as { terminarLecturaPrueba: () => void }).terminarLecturaPrueba());
  await expect(page.getByRole('button', { name: NOMBRE_ESCUCHAR, exact: true })).toBeVisible();

  // Otra pantalla principal: Ajustes.
  await abrirAjustes(page);
  const lecturaAjustes = await probarEscuchar(page, 'Ajustes');
  expect(lecturaAjustes.texto).toContain('Tamaño de letra');
  await page.getByRole('button', { name: NOMBRE_DETENER, exact: true }).click();

  test.info().annotations.push({
    type: 'observado',
    description: `speechSynthesis.speak recibió idioma "${lectura.idioma}" y ${lectura.texto.length} caracteres que empiezan por "${lectura.texto.slice(0, 40)}". El botón pasó a "Detener" y volvió a "Escuchar" al detener y al terminar.`,
  });
});

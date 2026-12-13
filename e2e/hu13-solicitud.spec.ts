// HU-13 · Solicitud de audiencia en PDF. El PDF se genera en el navegador con pdf-lib y se lee aquí
// con pdf-parse. La fecha del navegador se fija con page.clock; la foto es un PNG generado en la prueba.
import { expect, test, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { PDFParse } from 'pdf-parse';

import { registrarManual, sinViolacionesSerias } from './comparendo-comun';
import { generarPNG } from './evidencias-comun';
import { capturar, CUENTA, crearCuentaYEntrar } from './utilidades';

const NUMERO = '99000000001301';
const NOTA = 'El agente no me dejó explicar que estaba recogiendo a mi esposa.';
const DATOS = {
  direccion: 'Carrera de prueba 10 # 20-30',
  ciudad: 'Bogotá',
  organismo: 'Secretaría Distrital de Movilidad de prueba',
  hechos: 'Me detuve un minuto frente a mi casa para recoger a mi esposa. No dejé el carro solo.',
};
const sha256 = (datos: Buffer | string) => createHash('sha256').update(datos).digest('hex');

/**
 * Pone el reloj del navegador en el martes 17 de noviembre de 2026 al mediodía y lo deja correr. No se usa
 * fijarFecha (setFixedTime): con el reloj congelado todos los guardados del caso llevan la misma marca de tiempo,
 * el servidor no acepta la versión nueva por no ser "más reciente" y el caso pierde las evidencias recién agregadas.
 */
async function iniciarRelojEn17Noviembre(page: Page): Promise<void> {
  await page.clock.setSystemTime(new Date('2026-11-17T12:00:00-05:00'));
}

/** Cuenta nueva, comparendo en la vía del 13/11/2026, una foto y una nota. Termina en la solicitud. */
async function prepararCaso(page: Page): Promise<{ foto: Buffer }> {
  // El comparendo del viernes 13 sigue en plazo el martes 17.
  await iniciarRelojEn17Noviembre(page);
  await crearCuentaYEntrar(page);
  const id = await registrarManual(page, { numero: NUMERO, fecha: '13/11/2026', placa: 'TST130', codigo: 'C02', tipo: 'via' });
  await page.getByRole('link', { name: 'Ver el caso completo' }).click();
  await expect(page).toHaveURL(new RegExp(`/casos/${id}$`));

  const foto = generarPNG();
  const [selector] = await Promise.all([page.waitForEvent('filechooser'), page.getByTestId('boton-tomar-foto').click()]);
  await selector.setFiles({ name: 'foto-prueba.png', mimeType: 'image/png', buffer: foto });
  await expect(page.getByTestId('evidencia-foto')).toHaveCount(1, { timeout: 10_000 });
  await page.getByTestId('boton-agregar-nota').click();
  await page.getByLabel('Tu nota', { exact: true }).fill(NOTA);
  await page.getByTestId('boton-guardar-nota').click();
  await expect(page.getByTestId('evidencia-nota')).toHaveCount(1);

  await page.getByRole('link', { name: 'Generar solicitud de audiencia' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Solicitud de audiencia' })).toBeVisible();
  return { foto };
}

/** Llena los campos que no vienen del perfil. Si se pasa `sinCedula`, deja la cédula vacía. */
async function llenarDatos(page: Page, opciones: { sinCedula?: boolean } = {}): Promise<void> {
  // Nombre y celular vienen del perfil de la cuenta.
  await expect(page.getByTestId('campo-nombre')).toHaveValue(CUENTA.nombre);
  if (!opciones.sinCedula) await page.getByTestId('campo-cedula').fill(CUENTA.cedula);
  await page.getByTestId('campo-direccion').fill(DATOS.direccion);
  await page.getByTestId('campo-ciudad').fill(DATOS.ciudad);
  await page.getByTestId('campo-organismo').fill(DATOS.organismo);
  await page.getByTestId('campo-hechos').fill(DATOS.hechos);
}

async function textoDelPDF(bytes: Uint8Array): Promise<{ texto: string; paginas: number }> {
  // Copia: pdf.js transfiere el buffer a su worker y lo deja vacío para quien lo use después.
  const parser = new PDFParse({ data: new Uint8Array(bytes) });
  try {
    const resultado = await parser.getText();
    return { texto: resultado.text.replace(/\s+/g, ' '), paginas: resultado.total };
  } finally {
    await parser.destroy();
  }
}

/** Ancho en píxeles de la imagen de cada página del PDF que queda como evidencia. */
const ANCHO_IMAGEN_PAGINA_PX = 1100;

/**
 * Guarda evidencias/CA-13.3-pdf-pagina-<n>.png con cada página del PDF descargado, dibujada con pdf.js.
 * Así la evidencia muestra el PDF real aunque el Chromium de las pruebas no tenga visor de PDF.
 */
async function guardarImagenesDelPDF(bytes: Uint8Array): Promise<number> {
  // Copia: pdf.js transfiere el buffer a su worker y lo deja vacío para quien lo use después.
  const parser = new PDFParse({ data: new Uint8Array(bytes) });
  try {
    const { pages } = await parser.getScreenshot({ desiredWidth: ANCHO_IMAGEN_PAGINA_PX, imageBuffer: true });
    const carpeta = path.join(__dirname, '..', 'evidencias');
    mkdirSync(carpeta, { recursive: true });
    for (const pagina of pages) writeFileSync(path.join(carpeta, `CA-13.3-pdf-pagina-${pagina.pageNumber}.png`), pagina.data);
    return pages.length;
  } finally {
    await parser.destroy();
  }
}

test('CA-13.1 con el caso completo, "Generar solicitud" muestra la vista previa del PDF con mis datos, el comparendo, las evidencias y la norma', async ({
  page,
}) => {
  test.setTimeout(150_000);
  await prepararCaso(page);
  await expect(page.getByText(/Simulación|Ejemplo/)).toHaveCount(0);
  await llenarDatos(page);
  await page.getByTestId('generar-solicitud').click();

  const vista = page.getByTestId('vista-previa');
  await expect(vista).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('datos-faltantes')).toHaveCount(0);
  // En Chromium sin visor de PDF (headless) se ve el mismo texto del documento; con visor, además el iframe.
  const texto = page.getByTestId('texto-solicitud');
  await expect(texto).toContainText(`Solicitud de audiencia pública de impugnación del comparendo No. ${NUMERO}`);
  await expect(texto).toContainText(`Cédula de ciudadanía: ${CUENTA.cedula}.`);
  await expect(texto).toContainText(`Dirección para recibir notificaciones: ${DATOS.direccion}, ${DATOS.ciudad}.`);
  await expect(texto).toContainText('Señores');
  await expect(texto).toContainText(DATOS.organismo);
  await expect(texto).toContainText('Descripción de la infracción, según el artículo 131 de la Ley 769 de 2002: “Estacionar un vehículo en sitios prohibidos.”');
  await expect(texto).toContainText('Fecha límite para presentarme ante la autoridad de tránsito, según el cálculo de VozVial: lunes 23 de noviembre de 2026');
  await expect(texto).toContainText(DATOS.hechos);
  await expect(texto).toContainText('Ley 769 de 2002, artículo 136');
  await expect(texto.getByRole('listitem').filter({ hasText: 'Huella SHA-256' })).toHaveCount(2);
  await expect(texto).toContainText('VozVial informa y organiza. No reemplaza a un abogado.');
  const visor = await page.evaluate(() => (navigator as Navigator & { pdfViewerEnabled?: boolean }).pdfViewerEnabled === true);
  await expect(page.getByTestId(visor ? 'visor-pdf' : 'sin-visor-pdf')).toBeVisible();

  test.info().annotations.push({
    type: 'observado',
    description: `Vista previa generada con el PDF real (${visor ? 'iframe con blob:' : 'texto del documento; este Chromium no tiene visor de PDF'}): número ${NUMERO}, cédula, organismo, art. 131 (descripción), fecha límite 23 nov 2026, hechos, art. 136 y 2 pruebas con huella SHA-256.`,
  });
  await vista.scrollIntoViewIfNeeded();
  await capturar(page, 'CA-13.1');
  await sinViolacionesSerias(page);
});

test('CA-13.2 si falta la cédula no se genera, la app dice qué falta y lleva al campo', async ({ page }) => {
  test.setTimeout(150_000);
  await prepararCaso(page);
  await llenarDatos(page, { sinCedula: true });
  await page.getByTestId('generar-solicitud').click();

  const alerta = page.getByTestId('datos-faltantes');
  await expect(alerta).toBeVisible({ timeout: 10_000 });
  await expect(alerta).toContainText('Falta un dato');
  await expect(alerta).toContainText('Falta tu número de cédula.');
  await expect(page.getByTestId('vista-previa')).toHaveCount(0);

  await page.getByTestId('ir-a-cedula').click();
  await expect(page.getByTestId('campo-cedula')).toBeFocused();
  test.info().annotations.push({
    type: 'observado',
    description: 'Sin cédula: no hay vista previa, la alerta dice "Falta tu número de cédula." y "Ir a: Tu cédula" deja el foco en el campo.',
  });
  await capturar(page, 'CA-13.2');
  await sinViolacionesSerias(page);

  // Al completarla, ya se genera.
  await page.getByTestId('campo-cedula').fill(CUENTA.cedula);
  await page.getByTestId('generar-solicitud').click();
  await expect(page.getByTestId('vista-previa')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('datos-faltantes')).toHaveCount(0);
});

test('CA-13.3 "Descargar PDF" baja solicitud-audiencia-<numero>.pdf con el número, la cédula, el artículo y las evidencias', async ({
  page,
}) => {
  test.setTimeout(150_000);
  const { foto } = await prepararCaso(page);
  await llenarDatos(page);
  await page.getByTestId('generar-solicitud').click();
  await expect(page.getByTestId('vista-previa')).toBeVisible({ timeout: 20_000 });

  const nombreEsperado = `solicitud-audiencia-${NUMERO}.pdf`;
  const [descarga] = await Promise.all([
    page.waitForEvent('download', (d) => d.suggestedFilename() === nombreEsperado),
    page.getByTestId('descargar-solicitud').click(),
  ]);
  expect(descarga.suggestedFilename()).toBe(nombreEsperado);
  const bytes = new Uint8Array(readFileSync((await descarga.path())!));
  expect(Buffer.from(bytes.subarray(0, 5)).toString('latin1')).toBe('%PDF-');

  const { texto, paginas } = await textoDelPDF(bytes);
  expect(texto).toContain(NUMERO);
  expect(texto).toContain(`Cédula de ciudadanía: ${CUENTA.cedula}.`);
  expect(texto).toContain(`C.C. ${CUENTA.cedula}`);
  expect(texto).toContain('Ley 769 de 2002, artículo 136');
  // Lista de evidencias: la foto y la nota con la huella SHA-256 de sus bytes y de su texto.
  expect(texto).toMatch(/1\. Foto del martes 17 de noviembre de 2026 a las \d{1,2}:\d{2} [ap]\. m\. Huella SHA-256:/);
  expect(texto).toContain(`Huella SHA-256: ${sha256(foto)}`);
  expect(texto).toContain(`Huella SHA-256: ${sha256(NOTA)}`);
  expect(texto).toContain('VozVial informa y organiza. No reemplaza a un abogado.');
  expect(texto).toContain(`Página 1 de ${paginas}`);
  expect(texto).not.toMatch(/ejemplo|simulaci/i);
  expect(await guardarImagenesDelPDF(bytes)).toBe(paginas);

  await expect(page.getByTestId('aviso-solicitud')).toContainText(`Descargaste ${nombreEsperado}.`);
  test.info().annotations.push({
    type: 'observado',
    description: `Archivo ${descarga.suggestedFilename()} de ${bytes.length} bytes y ${paginas} página(s). El texto leído con pdf-parse trae el número, la cédula, el art. 136 y las 2 pruebas con la huella SHA-256 que coincide con la foto y la nota.`,
  });
  await capturar(page, 'CA-13.3');
});

// Capturas finales de las pantallas principales para docs/trazabilidad.md (entrega final).
// No verifica criterios de aceptación: esos están en las pruebas hu*.spec.ts. Por eso el nombre no lleva "CA-".
// Datos ficticios: la cuenta de e2e/utilidades.ts, números de comparendo que empiezan por 99 y placas TST.
// El micrófono es el dispositivo falso de Chromium y la foto es un PNG generado en la prueba (simulación declarada).
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { PDFParse } from 'pdf-parse';

import { preguntarEscribiendo, abrirAsistente, preguntaVerificada } from './asistente-comun';
import { llenarManual, registrarManual } from './comparendo-comun';
import { generarPNG, tocarMePararon, terminarMePararon } from './evidencias-comun';
import { capturar, CUENTA, escribirPinYEntrar, llenarRegistro, volverAlInicio } from './utilidades';

const CARPETA_FINAL = path.join(__dirname, '..', 'evidencias', 'final');
/** Fecha fija del navegador: el plazo de las capturas no depende del día en que se corra. */
const AHORA = new Date('2026-12-13T10:00:00-05:00');
const BOGOTA = { latitude: 4.6097, longitude: -74.0817, accuracy: 15 };
const NUMERO_VIA = '99000000002026';
const NUMERO_FOTODETECCION = '99000000002027';
const NOTA = 'El agente no me mostró la orden de inmovilización.';
const DATOS_SOLICITUD = {
  direccion: 'Calle de prueba 1 # 2-03',
  ciudad: 'Bogotá',
  organismo: 'Secretaría Distrital de Movilidad de prueba',
  hechos: 'Me detuve un momento para dejar a mi nieta en el colegio. No dejé el carro solo.',
};
/** Segundos de grabación que se dejan correr antes de capturar "Me pararon". */
const ESPERA_GRABACION_MS = 2500;
/** Ancho en píxeles de la imagen de la primera página del PDF. */
const ANCHO_PAGINA_PDF_PX = 1100;

test.use({ colorScheme: 'light', permissions: ['microphone', 'geolocation'], geolocation: BOGOTA });

/** Guarda evidencias/final/<nombre>.png con la pantalla completa (reutiliza capturar). */
async function capturarFinal(page: Page, nombre: string): Promise<void> {
  mkdirSync(CARPETA_FINAL, { recursive: true });
  await capturar(page, `final/${nombre}`);
}

/** El build e2e cierra la sesión tras 5 s sin toques: se simula uno antes de esperas largas. */
async function tocar(page: Page): Promise<void> {
  await page.evaluate(() => document.dispatchEvent(new Event('pointerdown'))).catch(() => undefined);
}

async function volver(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Volver a la pantalla anterior' }).click();
}

async function capturarBienvenidaYGuia(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'VozVial' })).toBeVisible();
  await capturarFinal(page, '01-bienvenida');
  await page.getByTestId('ir-guia').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cómo funciona VozVial' })).toBeVisible();
  await capturarFinal(page, '15-guia-recorrido');
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'VozVial' })).toBeVisible();
}

/** Registro con la cuenta ficticia de utilidades.ts. Termina en /inicio. */
async function capturarRegistro(page: Page): Promise<void> {
  await page.getByTestId('ir-registro').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Crear mi cuenta' })).toBeVisible();
  await llenarRegistro(page);
  await capturarFinal(page, '02-registro');
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Tu código de recuperación' })).toBeVisible({ timeout: 30_000 });
  await capturarFinal(page, '02b-codigo-recuperacion');
  await page.getByRole('link', { name: /^Ya lo guardé/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: `Hola, ${CUENTA.nombre}` })).toBeVisible();
  await capturarFinal(page, '04-inicio');
}

async function capturarAsistente(page: Page): Promise<void> {
  await abrirAsistente(page);
  await preguntarEscribiendo(page, preguntaVerificada('PV-005').pregunta);
  // Las citas quedan cerradas: el texto literal del art. 136 alarga la captura a más de 17 000 px.
  await expect(page.getByTestId('tarjeta-cita').first()).toBeVisible();
  await capturarFinal(page, '05-asistente');
  await volverAlInicio(page);
}

/** "Me pararon" desde el inicio. Termina en el detalle del caso nuevo. */
async function capturarMePararon(page: Page): Promise<void> {
  await tocarMePararon(page);
  await page.waitForTimeout(ESPERA_GRABACION_MS);
  await tocar(page);
  await capturarFinal(page, '06-me-pararon');
  await terminarMePararon(page);
  await expect(page.getByTestId('evidencia-audio')).toHaveCount(1, { timeout: 15_000 });
}

/** Desde el detalle del caso: registra el comparendo a mano, captura el formulario y el plazo, y vuelve. */
async function capturarComparendoYPlazo(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Registrar el comparendo de este caso' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Registrar un comparendo' })).toBeVisible();
  await page.getByRole('button', { name: 'Escribir los datos del comparendo a mano' }).click();
  await llenarManual(page, { numero: NUMERO_VIA, fecha: '11/12/2026', placa: 'TST202', codigo: 'C02', tipo: 'via' });
  await capturarFinal(page, '08-comparendo');
  await page.getByRole('button', { name: 'Guardar el comparendo' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Tu comparendo' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('fecha-limite')).toBeVisible();
  await page.getByRole('button', { name: /^¿De dónde sale este plazo\?/ }).click();
  await capturarFinal(page, '09-plazos');
  await volver(page);
  await expect(page.getByRole('heading', { level: 1, name: `Comparendo ${NUMERO_VIA}` })).toBeVisible();
}

async function capturarEvidencias(page: Page): Promise<void> {
  const [selector] = await Promise.all([page.waitForEvent('filechooser'), page.getByTestId('boton-tomar-foto').click()]);
  await selector.setFiles({ name: 'foto-prueba.png', mimeType: 'image/png', buffer: generarPNG() });
  await expect(page.getByTestId('evidencia-foto')).toHaveCount(1, { timeout: 10_000 });
  await page.getByTestId('boton-agregar-nota').click();
  await page.getByLabel('Tu nota', { exact: true }).fill(NOTA);
  await page.getByTestId('boton-guardar-nota').click();
  await expect(page.getByTestId('evidencia-nota').filter({ hasText: NOTA })).toBeVisible();
  await expect(page.getByTestId('lista-evidencias').locator('[data-testid^="evidencia-"]')).toHaveCount(3);
  await capturarFinal(page, '07-evidencias');
}

/** Dibuja la primera página del PDF descargado con pdf.js (el Chromium de las pruebas no tiene visor). */
async function guardarPrimeraPaginaPDF(bytes: Uint8Array): Promise<void> {
  // Copia: pdf.js transfiere el buffer a su worker y lo deja vacío.
  const parser = new PDFParse({ data: new Uint8Array(bytes) });
  try {
    const { pages } = await parser.getScreenshot({ desiredWidth: ANCHO_PAGINA_PDF_PX, imageBuffer: true, first: 1 });
    writeFileSync(path.join(CARPETA_FINAL, '12b-solicitud-pdf-pagina-1.png'), pages[0]!.data);
  } finally {
    await parser.destroy();
  }
}

/** Desde el detalle: llena la solicitud, la genera, descarga el PDF y vuelve al detalle. */
async function capturarSolicitud(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Generar solicitud de audiencia' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Solicitud de audiencia' })).toBeVisible();
  await page.getByTestId('campo-cedula').fill(CUENTA.cedula);
  await page.getByTestId('campo-direccion').fill(DATOS_SOLICITUD.direccion);
  await page.getByTestId('campo-ciudad').fill(DATOS_SOLICITUD.ciudad);
  await page.getByTestId('campo-organismo').fill(DATOS_SOLICITUD.organismo);
  await page.getByTestId('campo-hechos').fill(DATOS_SOLICITUD.hechos);
  await page.getByTestId('generar-solicitud').click();
  await expect(page.getByTestId('vista-previa')).toBeVisible({ timeout: 20_000 });
  await tocar(page);
  const [descarga] = await Promise.all([page.waitForEvent('download'), page.getByTestId('descargar-solicitud').click()]);
  await guardarPrimeraPaginaPDF(new Uint8Array(readFileSync((await descarga.path())!)));
  await tocar(page);
  await page.getByTestId('vista-previa').scrollIntoViewIfNeeded();
  await capturarFinal(page, '12-solicitud-pdf');
  await volver(page);
  await expect(page.getByTestId('detalle-caso')).toBeVisible();
}

/** Muestra el aviso de exportar (archivo sin cifrar) y lo cancela: no descarga nada. */
async function capturarExportar(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Exportar este caso' }).click();
  const aviso = page.getByTestId('aviso-exportar');
  await expect(aviso).toBeVisible();
  await aviso.scrollIntoViewIfNeeded();
  await capturarFinal(page, '13-exportar-aviso');
  await aviso.getByRole('button', { name: 'No, cancelar la exportación' }).click();
}

/** Segundo caso (fotodetección) para que "Mis casos" muestre el orden por plazo. */
async function capturarMisCasos(page: Page): Promise<void> {
  await volverAlInicio(page);
  await registrarManual(page, {
    numero: NUMERO_FOTODETECCION,
    fecha: '01/12/2026',
    placa: 'TST203',
    codigo: 'C29',
    tipo: 'fotodeteccion',
    notificacion: '10/12/2026',
  });
  await volverAlInicio(page);
  await page.getByTestId('ir-casos').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mis casos' })).toBeVisible();
  await expect(page.getByTestId('lista-casos').getByRole('listitem')).toHaveCount(2);
  await capturarFinal(page, '10-mis-casos');
  await volverAlInicio(page);
}

/** Ajustes con letra "Grande" y la pantalla "Acerca del prototipo". Deja la letra en "Normal". */
async function capturarAjustesYAcerca(page: Page): Promise<void> {
  await page.getByTestId('ir-ajustes').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Ajustes' })).toBeVisible();
  await page.getByRole('radio', { name: 'Grande', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Grande', exact: true })).toHaveAttribute('aria-checked', 'true');
  await capturarFinal(page, '11-ajustes-letra');
  await page.getByRole('radio', { name: 'Normal', exact: true }).click();
  await page.getByRole('link', { name: /Acerca del prototipo/ }).click();
  await expect(page).toHaveURL(/\/acerca$/);
  await capturarFinal(page, '14-acerca');
}

/** Cargar la app de nuevo cierra la sesión: "Entrar" pide solo el PIN porque la cuenta está en este navegador. */
async function capturarEntrar(page: Page): Promise<void> {
  await page.goto('/entrar');
  await expect(page.getByRole('heading', { level: 1, name: 'Entrar' })).toBeVisible();
  await capturarFinal(page, '03-entrar');
  await escribirPinYEntrar(page);
  await expect(page).toHaveURL(/\/inicio$/, { timeout: 15_000 });
}

test('Capturas finales de las pantallas principales (Pixel 7, modo claro)', async ({ page }) => {
  test.setTimeout(300_000);
  await page.clock.setSystemTime(AHORA);
  await capturarBienvenidaYGuia(page);
  await capturarRegistro(page);
  await capturarAsistente(page);
  await capturarMePararon(page);
  await capturarComparendoYPlazo(page);
  await capturarEvidencias(page);
  await capturarSolicitud(page);
  await capturarExportar(page);
  await capturarMisCasos(page);
  await capturarAjustesYAcerca(page);
  await capturarEntrar(page);
});

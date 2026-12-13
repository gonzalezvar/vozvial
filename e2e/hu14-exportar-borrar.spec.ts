// HU-14 CA-14.2 exportar un caso a ZIP y CA-14.3 borrar un caso de forma definitiva (dispositivo y servidor).
// La foto es un PNG generado en la prueba y el audio sale del microfono falso de Chromium.
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import JSZip from 'jszip';
import { readFile } from 'node:fs/promises';
import { PDFParse } from 'pdf-parse';

import { irAlInicio, llenarManual, reabrirApp, sinViolacionesSerias } from './comparendo-comun';
import { FIRMA_PNG_BASE64, FIRMA_WEBM_BASE64, generarPNG, tocarMePararon, terminarMePararon } from './evidencias-comun';
import { capturar, CUENTA, crearCuentaYEntrar, escribirPinYEntrar, leerIndexedDB } from './utilidades';

const NUMERO = '99000000001402';
const NOTA = 'El agente no me mostró el equipo de medición';
/** Precision de la hora de una entrada de ZIP (formato DOS): 2 segundos. */
const PRECISION_ZIP_MS = 2000;
const ESPERA_SERVIDOR_MS = 20_000;
/** Datos que la solicitud exige además del perfil (HU-13, CA-13.2). */
const DATOS_SOLICITUD = {
  direccion: 'Calle de prueba 14 # 2-03',
  ciudad: 'Bogotá',
  organismo: 'Secretaría Distrital de Movilidad de prueba',
  hechos: 'El agente no me dejó explicar que estaba bien estacionado.',
};

test.use({ permissions: ['microphone'] });

interface EvidenciaJSON {
  id: string;
  tipo: 'audio' | 'foto' | 'nota';
  creadaEn: string;
  texto: string | null;
  archivo: string | null;
}

interface RegistroIndexedDB {
  id: string;
  casoId?: string;
}

/** "2026-12-13": fecha de hoy en Colombia, como la usa el nombre del ZIP. */
function hoyEnColombia(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    new Date(),
  );
}

/**
 * El build e2e cierra la sesion tras 5 s sin toques. Mientras la prueba espera al servidor,
 * se simula un toque para que la sesion siga abierta.
 */
async function mantenerSesion(page: Page): Promise<void> {
  await page.evaluate(() => document.dispatchEvent(new Event('pointerdown'))).catch(() => undefined);
}

/** Guarda el ultimo token de sesion que la app manda a /api/: con el se consulta el servidor como la app. */
function capturarToken(page: Page): () => string {
  let token: string | null = null;
  page.on('request', (r) => {
    const cabecera = r.headers().authorization;
    if (r.url().includes('/api/') && cabecera?.startsWith('Bearer ')) token = cabecera;
  });
  return () => {
    expect(token, 'la app no envio ningun token al servidor').toBeTruthy();
    return token!;
  };
}

async function api<T>(request: APIRequestContext, ruta: string, token: string): Promise<{ estado: number; cuerpo: T | null }> {
  const r = await request.get(ruta, { headers: { Authorization: token } });
  const texto = await r.text();
  return { estado: r.status(), cuerpo: texto && r.headers()['content-type']?.includes('json') ? (JSON.parse(texto) as T) : null };
}

/** Desde el detalle de un caso sin comparendo: lo registra a mano y vuelve al detalle. */
async function registrarComparendoDelCaso(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Registrar el comparendo de este caso' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Registrar un comparendo' })).toBeVisible();
  await page.getByRole('button', { name: 'Escribir los datos del comparendo a mano' }).click();
  await llenarManual(page, { numero: NUMERO, fecha: '12/12/2026', placa: 'TST142', codigo: 'C02', tipo: 'via' });
  await page.getByRole('button', { name: 'Guardar el comparendo' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Tu comparendo' })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Volver a la pantalla anterior' }).click();
  await expect(page.getByTestId('detalle-caso')).toBeVisible();
  // El detalle se vuelve a leer al recibir el foco: ya muestra el comparendo recien guardado.
  await expect(page.getByRole('heading', { level: 1, name: `Comparendo ${NUMERO}` })).toBeVisible();
}

async function agregarFoto(page: Page): Promise<void> {
  const [selector] = await Promise.all([page.waitForEvent('filechooser'), page.getByTestId('boton-tomar-foto').click()]);
  await selector.setFiles({ name: 'foto-prueba.png', mimeType: 'image/png', buffer: generarPNG() });
  await expect(page.getByTestId('evidencia-foto')).toHaveCount(1, { timeout: 10_000 });
}

async function agregarNota(page: Page): Promise<void> {
  await page.getByTestId('boton-agregar-nota').click();
  await page.getByLabel('Tu nota', { exact: true }).fill(NOTA);
  await page.getByTestId('boton-guardar-nota').click();
  await expect(page.getByTestId('evidencia-nota').filter({ hasText: NOTA })).toBeVisible();
}

/** Cuenta nueva y un caso de "Me pararon" con audio, comparendo, foto y nota. Termina en el detalle. */
async function prepararCasoConEvidencias(page: Page): Promise<string> {
  await crearCuentaYEntrar(page);
  await tocarMePararon(page);
  await page.waitForTimeout(1500);
  const id = await terminarMePararon(page);
  await expect(page.getByTestId('evidencia-audio')).toHaveCount(1, { timeout: 15_000 });
  await registrarComparendoDelCaso(page);
  await agregarFoto(page);
  await agregarNota(page);
  await expect(page.getByTestId('lista-evidencias').locator('[data-testid^="evidencia-"]')).toHaveCount(3);
  return id;
}

/**
 * Desde el detalle: completa los datos de la solicitud, la genera (así quedan guardados en el caso)
 * y vuelve al detalle. Con el caso completo, el ZIP debe llevar solicitud-audiencia.pdf.
 */
async function completarSolicitud(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Generar solicitud de audiencia' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Solicitud de audiencia' })).toBeVisible();
  await page.getByTestId('campo-cedula').fill(CUENTA.cedula);
  await page.getByTestId('campo-direccion').fill(DATOS_SOLICITUD.direccion);
  await page.getByTestId('campo-ciudad').fill(DATOS_SOLICITUD.ciudad);
  await page.getByTestId('campo-organismo').fill(DATOS_SOLICITUD.organismo);
  await page.getByTestId('campo-hechos').fill(DATOS_SOLICITUD.hechos);
  await page.getByTestId('generar-solicitud').click();
  await expect(page.getByTestId('vista-previa')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Volver a la pantalla anterior' }).click();
  await expect(page.getByTestId('detalle-caso')).toBeVisible();
}

async function textoDelPDF(bytes: Uint8Array): Promise<string> {
  // Copia: pdf.js transfiere el buffer a su worker y lo deja vacío.
  const parser = new PDFParse({ data: new Uint8Array(bytes) });
  try {
    return (await parser.getText()).text.replace(/\s+/g, ' ');
  } finally {
    await parser.destroy();
  }
}

test('CA-14.2 Exportar descarga un ZIP con caso.json, las evidencias con su fecha y LEEME.txt, tras avisar que no va cifrado', async ({
  page,
}) => {
  test.setTimeout(150_000);
  const id = await prepararCasoConEvidencias(page);
  await completarSolicitud(page);

  // Antes de descargar, la app avisa que el archivo queda sin cifrar y pide confirmar.
  await page.getByRole('button', { name: 'Exportar este caso' }).click();
  const aviso = page.getByTestId('aviso-exportar');
  await expect(aviso).toBeVisible();
  await expect(aviso).toContainText('El archivo queda sin cifrar');
  await expect(aviso).toContainText('Guárdalo en un lugar seguro');
  await expect(aviso.getByRole('button', { name: 'No, cancelar la exportación' })).toBeVisible();
  await capturar(page, 'CA-14.2-aviso');
  await sinViolacionesSerias(page);

  // Cancelar no descarga nada y vuelve a mostrar el boton.
  await aviso.getByRole('button', { name: 'No, cancelar la exportación' }).click();
  await expect(aviso).toHaveCount(0);
  await page.getByRole('button', { name: 'Exportar este caso' }).click();

  const [descarga] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Sí, exportar el caso sin cifrar' }).click(),
  ]);
  const nombre = descarga.suggestedFilename();
  expect(nombre).toBe(`vozvial-caso-${NUMERO}-${hoyEnColombia()}.zip`);
  await expect(page.getByTestId('resultado-exportar')).toContainText(`Se descargó ${nombre}`);

  const zip = await JSZip.loadAsync(await readFile((await descarga.path())!));
  const archivos = Object.values(zip.files).filter((f) => !f.dir).map((f) => f.name);

  // caso.json: datos descifrados y legibles, con la ruta de cada evidencia dentro del ZIP.
  const caso = JSON.parse(await zip.file('caso.json')!.async('string')) as {
    id: string;
    comparendo: { numero: string; placa: string };
    evidencias: EvidenciaJSON[];
  };
  expect(caso.id).toBe(id);
  expect(caso.comparendo).toMatchObject({ numero: NUMERO, placa: 'TST142' });
  expect(caso.evidencias.map((e) => e.tipo).sort()).toEqual(['audio', 'foto', 'nota']);

  // evidencias/: cada archivo original, nombrado con orden, tipo y fecha, y fechado como la evidencia.
  for (const evidencia of caso.evidencias) {
    expect(evidencia.archivo, `archivo de ${evidencia.tipo}`).toMatch(
      new RegExp(`^evidencias/\\d{2}-${evidencia.tipo}-\\d{4}-\\d{2}-\\d{2}-\\d{2}-\\d{2}-\\d{2}\\.(webm|ogg|m4a|png|jpg|txt)$`),
    );
    expect(archivos).toContain(evidencia.archivo);
    const entrada = zip.file(evidencia.archivo!)!;
    expect(Math.abs(entrada.date.getTime() - Date.parse(evidencia.creadaEn))).toBeLessThan(PRECISION_ZIP_MS);
  }
  const porTipo = (tipo: EvidenciaJSON['tipo']) => zip.file(caso.evidencias.find((e) => e.tipo === tipo)!.archivo!)!;
  const foto = await porTipo('foto').async('nodebuffer');
  expect(foto.equals(generarPNG())).toBe(true);
  expect(foto.toString('base64').startsWith(FIRMA_PNG_BASE64)).toBe(true);
  const audio = await porTipo('audio').async('nodebuffer');
  expect(audio.toString('base64').startsWith(FIRMA_WEBM_BASE64)).toBe(true);
  expect(await porTipo('nota').async('string')).toBe(NOTA);

  // LEEME.txt en lenguaje sencillo. Con los datos de la solicitud completos, el ZIP lleva el PDF real
  // (el caso sin datos completos lo cubre tests/unit/services/ExportacionConSolicitud.test.ts).
  const leeme = await zip.file('LEEME.txt')!.async('string');
  expect(leeme).toContain('NO está cifrado');
  expect(leeme).toContain('Guárdalo en un lugar seguro');
  expect(leeme).toContain('caso.json');
  expect(leeme).toContain('solicitud-audiencia.pdf: la solicitud de audiencia');
  expect(archivos).toContain('solicitud-audiencia.pdf');
  const pdf = await zip.file('solicitud-audiencia.pdf')!.async('uint8array');
  expect(Buffer.from(pdf.subarray(0, 5)).toString('latin1')).toBe('%PDF-');
  const textoPDF = await textoDelPDF(pdf);
  expect(textoPDF).toContain(NUMERO);
  expect(textoPDF).toContain(CUENTA.cedula);
  expect(textoPDF).toContain('Ley 769 de 2002, artículo 136');

  test.info().annotations.push({
    type: 'observado',
    description:
      `Descargó ${nombre} con ${archivos.sort().join(', ')}. caso.json legible con 3 evidencias; foto idéntica a la original, ` +
      'audio webm y nota en texto, cada entrada con la fecha de su evidencia. Incluye solicitud-audiencia.pdf (empieza por %PDF-) ' +
      'con el número del comparendo, la cédula y el art. 136 de la Ley 769 de 2002.',
  });
  await capturar(page, 'CA-14.2');
});

test('CA-14.3 Borrar un caso lo quita de la lista, de IndexedDB y del servidor', async ({ page, request }) => {
  test.setTimeout(150_000);
  const token = capturarToken(page);
  const id = await prepararCasoConEvidencias(page);

  // Antes de borrar: el caso y sus dos archivos (audio y foto) estan en IndexedDB y ya llegaron al servidor.
  const antes = await leerIndexedDB(page);
  const idsEvidencias = (antes.evidencias as RegistroIndexedDB[]).filter((e) => e.casoId === id).map((e) => e.id);
  expect(idsEvidencias).toHaveLength(2);
  expect((antes.casos as RegistroIndexedDB[]).map((c) => c.id)).toContain(id);
  await expect
    .poll(
      async () => {
        await mantenerSesion(page);
        const casos = await api<{ casos: { id: string; borrado: boolean }[] }>(request, '/api/casos', token());
        const evidencias = await api<{ evidencias: { id: string; casoId: string }[] }>(request, '/api/evidencias', token());
        const caso = casos.cuerpo?.casos.find((c) => c.id === id);
        return { borrado: caso?.borrado ?? null, evidencias: (evidencias.cuerpo?.evidencias ?? []).filter((e) => e.casoId === id).length };
      },
      { timeout: ESPERA_SERVIDOR_MS },
    )
    .toEqual({ borrado: false, evidencias: 2 });

  // Borrar pide confirmacion y avisa que no se puede deshacer.
  await page.getByRole('button', { name: 'Borrar este caso' }).click();
  await expect(page.getByText('Se borra para siempre, con todas sus evidencias. No se puede deshacer.')).toBeVisible();
  await capturar(page, 'CA-14.3-confirmar');
  await page.getByRole('button', { name: 'Sí, borrar el caso' }).click();

  // Ya no aparece en Mis casos.
  await expect(page.getByRole('heading', { level: 1, name: 'Mis casos' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId(`caso-${id}`)).toHaveCount(0);

  // IndexedDB: ni el caso ni el contenido de sus evidencias. Solo queda la marca de borrado (id y fecha, sin datos).
  const despues = await leerIndexedDB(page);
  expect((despues.casos as RegistroIndexedDB[]).map((c) => c.id)).not.toContain(id);
  const evidenciasRestantes = (despues.evidencias as RegistroIndexedDB[]).filter((e) => e.casoId === id || idsEvidencias.includes(e.id));
  expect(evidenciasRestantes).toEqual([]);
  for (const marca of despues.borrados ?? []) expect(Object.keys(marca as object).sort()).toEqual(['actualizadoEn', 'id']);

  // Servidor: el caso queda solo como marca de borrado sin datos cifrados y sus evidencias desaparecen.
  await expect
    .poll(
      async () => {
        await mantenerSesion(page);
        const caso = await api<{ borrado: boolean; iv: string; datos: string }>(request, `/api/casos/${id}`, token());
        const evidencias = await api<{ evidencias: { casoId: string }[] }>(request, '/api/evidencias', token());
        return {
          borrado: caso.cuerpo?.borrado ?? null,
          iv: caso.cuerpo?.iv ?? null,
          datos: caso.cuerpo?.datos ?? null,
          evidencias: (evidencias.cuerpo?.evidencias ?? []).filter((e) => e.casoId === id).length,
        };
      },
      { timeout: ESPERA_SERVIDOR_MS },
    )
    .toEqual({ borrado: true, iv: '', datos: '', evidencias: 0 });
  for (const idEvidencia of idsEvidencias) {
    expect((await api(request, `/api/evidencias/${idEvidencia}`, token())).estado, `evidencia ${idEvidencia}`).toBe(404);
  }
  await capturar(page, 'CA-14.3');
  await sinViolacionesSerias(page);

  // Al volver a entrar y sincronizar, el caso no vuelve a aparecer.
  await reabrirApp(page, escribirPinYEntrar);
  await page.getByTestId('ir-casos').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mis casos' })).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.getByTestId(`caso-${id}`)).toHaveCount(0);
  expect(((await leerIndexedDB(page)).casos as RegistroIndexedDB[]).map((c) => c.id)).not.toContain(id);
  await irAlInicio(page);

  test.info().annotations.push({
    type: 'observado',
    description:
      'Tras confirmar, el caso desaparece de Mis casos; en IndexedDB no quedan el caso ni el contenido de sus 2 evidencias ' +
      '(solo la marca de borrado con id y fecha). En el servidor el caso queda como marca { borrado: true } sin iv ni datos, ' +
      'para que los otros dispositivos también lo borren, y sus evidencias responden 404. Al volver a entrar no reaparece.',
  });
});

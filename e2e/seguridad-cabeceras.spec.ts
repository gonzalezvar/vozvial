// Seguridad: las cabeceras del servidor (src/servidor/CabecerasSeguridad.ts) no rompen lo que la app usa
// en el navegador: workers y wasm de tesseract.js, blobs de evidencias, iframe del PDF, micrófono y ubicación.
import { expect, test, type Frame, type Page } from '@playwright/test';

/** Origen del visor de PDF integrado de Google Chrome, que se abre dentro del iframe con el blob. */
const URL_VISOR_PDF_CHROME = 'chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/';
/** Espera máxima para que el iframe cargue el PDF o el navegador lo descargue. */
const ESPERA_IFRAME_MS = 5000;

/** PDF mínimo de una página, para simular la vista previa de la solicitud sin depender de otra pantalla. */
const PDF_MINIMO = [
  '%PDF-1.4',
  '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj',
  '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj',
  '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj',
  'trailer<</Root 1 0 R>>',
  '%%EOF',
].join('\n');

/** Módulo WebAssembly vacío (cabecera "\0asm" y versión 1): compilarlo exige 'wasm-unsafe-eval'. */
const WASM_VACIO = [0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00];

/** Guarda en window.__violacionesCsp cada bloqueo de la CSP que ocurra en la página. */
async function registrarViolacionesCsp(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __violacionesCsp: string[] };
    w.__violacionesCsp = [];
    document.addEventListener('securitypolicyviolation', (e) => {
      w.__violacionesCsp.push(`${e.violatedDirective} ${e.blockedURI}`);
    });
  });
}

function violacionesCsp(marco: Page | Frame): Promise<string[]> {
  return marco.evaluate(() => (window as unknown as { __violacionesCsp?: string[] }).__violacionesCsp ?? []);
}

test('seguridad: la app y el API envían las cabeceras de seguridad', async ({ request }) => {
  for (const ruta of ['/bienvenida', '/api/cuentas/parametros?celular=3001112233']) {
    const h = (await request.get(ruta)).headers();
    expect(h['x-content-type-options'], ruta).toBe('nosniff');
    expect(h['x-frame-options'], ruta).toBe('DENY');
    expect(h['referrer-policy'], ruta).toBe('no-referrer');
    expect(h['strict-transport-security'], ruta).toContain('max-age=31536000');
    expect(h['cross-origin-opener-policy'], ruta).toBe('same-origin');
    expect(h['permissions-policy'], ruta).toContain('microphone=(self)');
    expect(h['content-security-policy'], ruta).toContain("frame-ancestors 'none'");
    expect(h['content-security-policy'], ruta).toContain("frame-src 'self' blob:");
  }
});

test('seguridad: con la CSP carga la app y funcionan wasm, workers de blob y el iframe del PDF', async ({ page }) => {
  await registrarViolacionesCsp(page);
  await page.goto('/bienvenida');
  await expect(page.getByRole('heading', { name: 'VozVial' })).toBeVisible();

  // Sin visor de PDF (chromium-headless-shell de Playwright, Android) el navegador no pinta el PDF en el
  // iframe: lo baja como descarga y el evento load no llega. Esa descarga también prueba que la CSP dejó
  // pedir el blob, porque una navegación bloqueada por frame-src no se descarga.
  const descarga = page.waitForEvent('download', { timeout: ESPERA_IFRAME_MS }).catch(() => null);
  const resultado = await page.evaluate(
    async ({ pdf, wasm, espera }) => {
      await WebAssembly.compile(new Uint8Array(wasm));

      const codigoWorker = URL.createObjectURL(new Blob(['postMessage("listo")'], { type: 'text/javascript' }));
      const mensajeWorker = await new Promise<string>((resolve, reject) => {
        const worker = new Worker(codigoWorker);
        worker.onmessage = (e) => resolve(String(e.data));
        worker.onerror = () => reject(new Error('worker bloqueado'));
      });

      const urlPdf = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
      const iframe = document.createElement('iframe');
      iframe.title = 'Vista previa del PDF';
      const cargado = new Promise<boolean>((resolve) => {
        iframe.addEventListener('load', () => resolve(true));
        setTimeout(() => resolve(false), espera);
      });
      iframe.src = urlPdf;
      document.body.appendChild(iframe);
      const visor = (navigator as Navigator & { pdfViewerEnabled?: boolean }).pdfViewerEnabled === true;
      return { mensajeWorker, srcIframe: iframe.src, cargado: await cargado, visor, urlPdf };
    },
    { pdf: PDF_MINIMO, wasm: WASM_VACIO, espera: ESPERA_IFRAME_MS },
  );

  expect(resultado.mensajeWorker).toBe('listo');
  expect(resultado.srcIframe).toMatch(/^blob:/);
  expect(await violacionesCsp(page)).toEqual([]);
  if (!resultado.visor) {
    const archivo = await descarga;
    expect(archivo?.url(), 'sin visor de PDF, el blob del iframe se descarga en vez de bloquearse').toBe(resultado.urlPdf);
    test.info().annotations.push({
      type: 'observado',
      description: 'Este navegador no tiene visor de PDF: el iframe pidió el blob y el PDF se descargó sin violaciones de CSP.',
    });
    return;
  }
  expect(resultado.cargado, 'con visor de PDF el iframe debe cargar el blob').toBe(true);
  const marcoPdf = page.frames().find((f) => f.url().startsWith('blob:'));
  expect(marcoPdf, 'el iframe con el PDF debe navegar al blob y no a una página de error').toBeDefined();
  expect(await violacionesCsp(marcoPdf!)).toEqual([]);
  // Solo Google Chrome trae el visor de PDF (una extensión interna); el chromium de Playwright no lo tiene.
  if (test.info().project.use.channel === 'chrome') {
    await expect.poll(() => page.frames().some((f) => f.url().startsWith(URL_VISOR_PDF_CHROME))).toBe(true);
  }
});

test('seguridad: la Permissions-Policy deja micrófono, grabación y ubicación al propio origen', async ({ page, context, baseURL }) => {
  await context.grantPermissions(['geolocation', 'microphone'], { origin: baseURL });
  await context.setGeolocation({ latitude: 4.711, longitude: -74.0721 });
  await registrarViolacionesCsp(page);
  await page.goto('/bienvenida');

  const resultado = await page.evaluate(async () => {
    // Chrome expone la política como document.featurePolicy; el estándar nuevo la llama permissionsPolicy.
    type Politica = { allowsFeature(funcion: string): boolean };
    const doc = document as unknown as { permissionsPolicy?: Politica; featurePolicy?: Politica };
    const politica = doc.permissionsPolicy ?? doc.featurePolicy;
    const flujo = await navigator.mediaDevices.getUserMedia({ audio: true });
    const grabador = new MediaRecorder(flujo);
    const trozo = new Promise<number>((resolve) => grabador.addEventListener('dataavailable', (e) => resolve(e.data.size)));
    grabador.start();
    await new Promise((r) => setTimeout(r, 300));
    grabador.stop();
    const bytesAudio = await trozo;
    flujo.getTracks().forEach((t) => t.stop());
    const latitud = await new Promise<number>((resolve, reject) =>
      navigator.geolocation.getCurrentPosition((p) => resolve(p.coords.latitude), reject),
    );
    return {
      microfono: politica?.allowsFeature('microphone'),
      camara: politica?.allowsFeature('camera'),
      ubicacion: politica?.allowsFeature('geolocation'),
      pagos: politica?.allowsFeature('payment'),
      bytesAudio,
      latitud,
    };
  });

  expect(resultado).toMatchObject({ microfono: true, camara: true, ubicacion: true, pagos: false, latitud: 4.711 });
  expect(resultado.bytesAudio).toBeGreaterThan(0);
  expect(await violacionesCsp(page)).toEqual([]);
});

test('seguridad: otro sitio no puede incrustar VozVial en un iframe (frame-ancestors)', async ({ page, baseURL }) => {
  await page.setContent(`<iframe title="intento" src="${baseURL}/bienvenida"></iframe>`);
  const marco = page.frames()[1];
  if (!marco) throw new Error('No se creó el iframe de prueba');
  // El navegador bloquea la carga y deja el iframe en su página de error interna.
  await expect.poll(() => marco.url()).toMatch(/^chrome-error:/);
  await expect(marco.getByRole('heading', { name: 'VozVial' })).toHaveCount(0);
});

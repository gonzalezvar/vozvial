import { ErrorVoz, MOTIVO_SIN_RECONOCIMIENTO, ProveedorVozWeb } from '../../../src/services/ProveedorVozWeb';

type Resultado = { transcript: string }[];

/** Reconocedor falso con la forma mínima de la Web Speech API; la prueba dispara sus eventos. */
class ReconocedorFalso {
  static ultimo: ReconocedorFalso | null = null;
  lang = '';
  continuous = true;
  interimResults = false;
  maxAlternatives = 0;
  onresult: ((evento: { results: Resultado[] }) => void) | null = null;
  onerror: ((evento: { error?: string }) => void) | null = null;
  onend: (() => void) | null = null;

  constructor() {
    ReconocedorFalso.ultimo = this;
  }

  start(): void {}
  stop(): void {
    this.onend?.();
  }
  abort(): void {
    this.onend?.();
  }
}

const ventana = globalThis as unknown as { window?: Record<string, unknown> };

function instalarReconocedor(constructor: unknown): void {
  ventana.window = ventana.window ?? (globalThis as unknown as Record<string, unknown>);
  ventana.window.SpeechRecognition = constructor;
}

describe('ProveedorVozWeb', () => {
  afterEach(() => {
    instalarReconocedor(undefined);
    ReconocedorFalso.ultimo = null;
  });

  test('configura una sola frase en es-CO y une los resultados parciales y finales', async () => {
    instalarReconocedor(ReconocedorFalso);
    const parciales: string[] = [];
    const promesa = new ProveedorVozWeb().escuchar({ alParcial: (t) => parciales.push(t) });
    const reconocedor = ReconocedorFalso.ultimo!;

    expect(reconocedor.lang).toBe('es-CO');
    expect(reconocedor.continuous).toBe(false);
    expect(reconocedor.interimResults).toBe(true);
    expect(reconocedor.maxAlternatives).toBe(1);

    reconocedor.onresult?.({ results: [[{ transcript: 'me pararon' }], [{ transcript: '  en la vía ' }]] });
    reconocedor.onend?.();

    await expect(promesa).resolves.toBe('me pararon en la vía');
    expect(parciales).toEqual(['me pararon   en la vía']);
  });

  test('sin resultados rechaza con sin_voz', async () => {
    instalarReconocedor(ReconocedorFalso);
    const promesa = new ProveedorVozWeb().escuchar();
    ReconocedorFalso.ultimo!.onend?.();

    await expect(promesa).rejects.toMatchObject({ causa: 'sin_voz' });
  });

  test('sin Web Speech API rechaza con no_disponible y el motivo para mostrar', async () => {
    instalarReconocedor(undefined);
    const error = await new ProveedorVozWeb().escuchar().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ErrorVoz);
    expect(error).toMatchObject({ causa: 'no_disponible', message: MOTIVO_SIN_RECONOCIMIENTO });
  });
});

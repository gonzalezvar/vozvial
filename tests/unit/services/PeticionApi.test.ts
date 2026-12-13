import { ClienteApiBase, ErrorApiDatos, type Fetch } from '../../../src/services/PeticionApi';

/** Subclase minima solo para probar la base abstracta: expone peticion y peticionJson. */
class ClienteDePrueba extends ClienteApiBase {
  leer<T>(ruta: string, token?: string): Promise<T> {
    return this.peticionJson<T>({ metodo: 'GET', ruta, token });
  }

  enviar(ruta: string, json: unknown): Promise<Response> {
    return this.peticion({ metodo: 'POST', ruta, json });
  }

  leerOpcional<T>(ruta: string): Promise<T | null> {
    return this.nuloSiNoExiste(this.peticionJson<T>({ metodo: 'GET', ruta }));
  }
}

const ESTADO_OK = 200;
const ESTADO_NO_AUTORIZADO = 401;
const ESTADO_NO_ENCONTRADO = 404;
const ESTADO_ERROR_INTERNO = 500;
const ESTADO_PUERTA_ENLACE = 502;
const TIEMPO_MAXIMO_CORTO_MS = 5;

function respuestaJson(estado: number, cuerpo: unknown): Response {
  return new Response(JSON.stringify(cuerpo), { status: estado, headers: { 'Content-Type': 'application/json' } });
}

async function capturarError(promesa: Promise<unknown>): Promise<ErrorApiDatos> {
  try {
    await promesa;
  } catch (e) {
    if (e instanceof ErrorApiDatos) return e;
    throw e;
  }
  throw new Error('Se esperaba un ErrorApiDatos');
}

describe('ClienteApiBase (abstracta, probada con una subclase)', () => {
  test('arma la URL, la cabecera Authorization y el cuerpo JSON sin cookies ni referer', async () => {
    const llamadas: { url: string; init: RequestInit }[] = [];
    const fetchFalso: Fetch = async (url, init) => {
      llamadas.push({ url, init });
      return respuestaJson(ESTADO_OK, { ok: true });
    };
    const cliente = new ClienteDePrueba({ baseUrl: 'https://api.ejemplo/', fetch: fetchFalso, enLinea: () => true });

    await expect(cliente.leer('/api/casos', 'tok')).resolves.toEqual({ ok: true });
    await cliente.enviar('/api/x', { a: 1 });

    expect(llamadas[0]?.url).toBe('https://api.ejemplo/api/casos');
    expect((llamadas[0]?.init.headers as Record<string, string>).Authorization).toBe('Bearer tok');
    expect(llamadas[0]?.init.credentials).toBe('omit');
    expect(llamadas[0]?.init.referrerPolicy).toBe('no-referrer');
    expect((llamadas[1]?.init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
    expect(llamadas[1]?.init.body).toBe('{"a":1}');
  });

  test('sin conexion falla con sin_conexion antes de llamar al servidor', async () => {
    const fetchFalso = jest.fn<ReturnType<Fetch>, Parameters<Fetch>>();
    const cliente = new ClienteDePrueba({ fetch: fetchFalso, enLinea: () => false });

    const error = await capturarError(cliente.leer('/api/casos'));

    expect(error.causa).toBe('sin_conexion');
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  test('traduce el codigo de error del servidor y conserva los intentos restantes', async () => {
    const cliente = new ClienteDePrueba({
      fetch: async () =>
        respuestaJson(ESTADO_NO_AUTORIZADO, { error: 'credenciales_invalidas', mensaje: 'PIN errado', intentosRestantes: 2 }),
      enLinea: () => true,
    });

    const error = await capturarError(cliente.leer('/api/cuentas/entrar'));

    expect(error.causa).toBe('credenciales_invalidas');
    expect(error.message).toBe('PIN errado');
    expect(error.estado).toBe(ESTADO_NO_AUTORIZADO);
    expect(error.intentosRestantes).toBe(2);
    expect(error.msRestantes).toBeNull();
  });

  test('un codigo desconocido o un cuerpo ilegible se reportan como error del servidor', async () => {
    const desconocido = new ClienteDePrueba({
      fetch: async () => respuestaJson(ESTADO_ERROR_INTERNO, { error: 'otro' }),
      enLinea: () => true,
    });
    const ilegible = new ClienteDePrueba({
      fetch: async () => new Response('no es json', { status: ESTADO_PUERTA_ENLACE }),
      enLinea: () => true,
    });

    expect((await capturarError(desconocido.leer('/x'))).causa).toBe('servidor');
    expect((await capturarError(ilegible.leer('/x'))).causa).toBe('servidor');
  });

  test('nuloSiNoExiste convierte no_encontrado en null y deja pasar los demas errores', async () => {
    const noExiste = new ClienteDePrueba({
      fetch: async () => respuestaJson(ESTADO_NO_ENCONTRADO, { error: 'no_encontrado', mensaje: 'No está.' }),
      enLinea: () => true,
    });
    const caido = new ClienteDePrueba({
      fetch: async () => respuestaJson(ESTADO_ERROR_INTERNO, { error: 'bd_no_disponible' }),
      enLinea: () => true,
    });

    await expect(noExiste.leerOpcional('/api/casos/x')).resolves.toBeNull();
    expect((await capturarError(caido.leerOpcional('/api/casos/x'))).causa).toBe('bd_no_disponible');
  });

  test('si el servidor no responde a tiempo falla con tiempo_agotado', async () => {
    const fetchColgado: Fetch = (_url, init) =>
      new Promise((_resolver, rechazar) => {
        init.signal?.addEventListener('abort', () => rechazar(new Error('abortado')));
      });
    const cliente = new ClienteDePrueba({ fetch: fetchColgado, enLinea: () => true, tiempoMaximoMs: TIEMPO_MAXIMO_CORTO_MS });

    expect((await capturarError(cliente.leer('/x'))).causa).toBe('tiempo_agotado');
  });
});

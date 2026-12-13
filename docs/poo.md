# Programación orientada a objetos en VozVial

Este documento muestra cómo apliqué la programación orientada a objetos (POO) en el código de VozVial. Cada ejemplo es un fragmento copiado del archivo, con su ruta y su línea, para que se pueda abrir y comprobar. Las cifras salen de un script que cuenta los elementos con la API del compilador de TypeScript. El comando y la salida están en la sección 4.

- Fecha de la medición: 2026-12-13, sobre `main` en el commit `a35bd1f` (las seis ramas de la entrega final ya integradas). El conteo de la sección 4 se repitió en `87e6df3`, después de seis refactors pequeños que no cambian el comportamiento.
- Diagrama de clases: [`docs/img/diagrama-clases.png`](img/diagrama-clases.png), con su fuente Mermaid en [`docs/img/diagrama-clases.mmd`](img/diagrama-clases.mmd).
- Documentos relacionados: [manual técnico (README)](../README.md), [buenas prácticas](buenas-practicas.md), [calidad ISO/IEC 25010:2023](calidad-iso25010.md).

## 1. Lenguaje: TypeScript

### 1.1 Por qué TypeScript es orientado a objetos

TypeScript es JavaScript con tipos estáticos. Trae las construcciones de la POO y el compilador (`tsc`) las revisa antes de ejecutar el programa. Esta tabla muestra dónde uso cada una en VozVial.

| Construcción | Para qué sirve | Ejemplo real |
|---|---|---|
| `class` | Junta datos y comportamiento en un objeto | `export class Caso {` en `src/core/Caso.ts:102` |
| `interface` | Contrato sin implementación | `export interface ProveedorRespuesta {` en `src/core/ProveedorRespuesta.ts:43` |
| `private` | Miembro que solo ve la propia clase | `private fallos = 0;` en `src/core/ControlIntentos.ts:34` |
| `protected` | Miembro que ven la clase y sus subclases | `protected readonly baseUrl: string;` en `src/services/PeticionApi.ts:84` |
| `readonly` | Atributo que no cambia después del constructor | `readonly id: string;` en `src/core/Caso.ts:103` |
| `#campo` | Campo privado también en tiempo de ejecución | No lo uso: 0 en `src/` (sección 4). Uso `private` y, donde hace falta inmutabilidad real, `Object.freeze` (`src/core/Caso.ts:133`) |
| `extends` | Herencia entre clases | `ClienteSincronizacion extends ClienteApiBase` en `src/services/ClienteSincronizacion.ts:53` |
| `implements` | La clase declara que cumple una interfaz | `FestivosColombia implements CalendarioFestivos` en `src/core/FestivosColombia.ts:119` |
| `abstract` | Clase que no se puede instanciar | `export abstract class ClienteApiBase {` en `src/services/PeticionApi.ts:83` |
| `static` | Método de la clase, no del objeto (fábricas) | `static crear(datos: DatosCaso): Caso {` en `src/core/Caso.ts:136` |
| Constructor privado | Obliga a crear el objeto por una fábrica que valida | `private constructor(datos: {` en `src/core/Caso.ts:113` |
| Tipado estático estricto | Errores de tipo antes de ejecutar | `"strict": true,` y `"noUncheckedIndexedAccess": true,` en `tsconfig.json:4-5` |

La versión del compilador es TypeScript 6.0.3 (`"typescript": "~6.0.3"` en `package.json:74`; `node_modules/.bin/tsc --version` imprime `Version 6.0.3`).

### 1.2 El compilador detecta los errores antes de ejecutar

Para comprobarlo escribí un archivo de prueba fuera del repositorio que viola tres reglas: instancia la clase abstracta, toca un atributo privado y lee una posición de un arreglo como si siempre existiera. Muestro sus líneas 4 a 8; las líneas 1 y 2 importan `ClienteApiBase` y `ControlIntentos` desde el repositorio y la 3 está vacía (por eso la salida cita las líneas 4, 6 y 8).

```ts
const cliente = new ClienteApiBase();
const control = new ControlIntentos();
control.fallos = 0;
const dias: number[] = [1, 2];
const primero: number = dias[0];
```

Comando (desde la carpeta del archivo de prueba, con las mismas opciones `strict` y `noUncheckedIndexedAccess` del proyecto):

```bash
"/home/juan/Desktop/voz vial/node_modules/.bin/tsc" --noEmit --strict --noUncheckedIndexedAccess \
  --skipLibCheck --target es2022 --module esnext --moduleResolution bundler --types node \
  --typeRoots "/home/juan/Desktop/voz vial/node_modules/@types" demo.ts
```

Salida:

```
demo.ts(4,17): error TS2511: Cannot create an instance of an abstract class.
demo.ts(6,9): error TS2341: Property 'fallos' is private and only accessible within class 'ControlIntentos'.
demo.ts(8,7): error TS2322: Type 'number | undefined' is not assignable to type 'number'.
  Type 'undefined' is not assignable to type 'number'.
```

Las tres fallas se detectan al compilar, sin abrir la app. En el proyecto, `npm run typecheck` (`tsc --noEmit`) termina con 0 errores (`docs/evaluacion/salidas/typecheck.txt`).

### 1.3 Por qué lo elegí

1. **Es el mismo stack de la formulación.** En la actividad 2 definí una app móvil con React Native (Expo), como dice `CLAUDE.md`. Expo trabaja con TypeScript, así que no tuve que cambiar de tecnología entre la formulación, el prototipo (actividad 4) y la entrega final. Las dependencias lo muestran: `"expo": "~58.0.23"` y `"react-native": "0.88.1"` (`package.json:25` y `:43`); la web se genera con `expo export -p web` (`npm run build:web`).
2. **El mismo dominio corre en el celular y en el servidor.** Las clases de `src/core/` no importan React ni APIs de plataforma: `grep -rn "from 'react" src/core` no devuelve nada. Por eso las reutilizan tres capas sin copiar código. Lo medí con grep:
   - `grep -rlE "src/core/" app | wc -l`: 11 pantallas de `app/`.
   - `grep -rlE "from '\.\./core/" src/services | wc -l`: 16 servicios de `src/services/`.
   - `grep -rlE "from '(\.\./)+(src/)?core/" src/servidor api | sort | wc -l`: 10 archivos del servidor (`src/servidor/` y `api/asistente.ts`).

   Un ejemplo concreto: el servidor arma el asistente con `AsistenteNormativo` y `ProveedorVerificado`, que son clases de `src/core/` (`src/servidor/crearAsistenteServidor.ts:10` y `:14`).
3. **El compilador detecta errores antes de ejecutar.** Con `strict` y `noUncheckedIndexedAccess` (`tsconfig.json:4-5`) cada `null` y cada acceso a un arreglo se revisa al compilar (sección 1.2). En una app que calcula plazos legales y cifra datos, prefiero que estos errores salgan al compilar y no en el celular de un adulto mayor.

## 2. Los cuatro pilares

### 2.1 Encapsulamiento

Encapsular es ocultar el estado interno y dejar que solo cambie por métodos que cuidan las reglas.

**Ejemplo 1: `ControlIntentos` (bloqueo del PIN, HU-02).** `src/core/ControlIntentos.ts:30-35`:

```ts
export class ControlIntentos {
  readonly maxIntentos: number;
  readonly bloqueoMs: number;
  private readonly reloj: () => Date;
  private fallos = 0;
  private bloqueadoHasta: number | null = null;
```

`src/core/ControlIntentos.ts:50-58`:

```ts
  registrarFallo(): EstadoIntentos {
    this.liberarSiVencio();
    if (this.bloqueadoHasta !== null) return this.estado();
    this.fallos += 1;
    if (this.fallos >= this.maxIntentos) {
      this.bloqueadoHasta = this.ahora() + this.bloqueoMs;
    }
    return this.estado();
  }
```

El contador de fallos y la hora del bloqueo son `private`: ninguna pantalla puede ponerlos en cero para saltarse el bloqueo. La única forma de cambiarlos es `registrarFallo()` o `registrarExito()`, que aplican la regla de CA-02.3 (5 intentos y 5 minutos de bloqueo). Además, el constructor rechaza valores inválidos con `RangeError` (`src/core/ControlIntentos.ts:41-46`). La sección 1.2 muestra que el compilador rechaza `control.fallos = 0`.

**Ejemplo 2: `Caso`, inmutable y con constructor privado.** El constructor es `private` (`src/core/Caso.ts:113`), así que todo caso nace en `Caso.crear()` (`:136`), que valida los datos. Al final del constructor, `Object.freeze(this)` (`:133`) congela el objeto también en tiempo de ejecución. Los cambios devuelven un caso nuevo por medio de un método privado, `src/core/Caso.ts:263-276`:

```ts
  private con(cambios: Partial<DatosCaso>): Caso {
    return Caso.crear({
      id: this.id,
      creadoEn: this.creadoEn,
      ubicacion: this.ubicacion,
      motivoSinUbicacion: this.motivoSinUbicacion,
      evidencias: this.evidencias,
      comparendo: this.comparendo,
      conductor: this.conductor,
      estado: this.estado,
      hechos: this.hechos,
      ...cambios,
    });
  }
```

Los métodos públicos (`agregarEvidencia`, `conComparendo`, `terminarRegistro`, etc.) pasan por `con()` y por lo tanto por `crear()`. Así ningún caso con datos inválidos llega al almacén cifrado. Todos los atributos son `readonly` (`src/core/Caso.ts:103-111`).

### 2.2 Herencia

Heredar es crear una clase a partir de otra para reutilizar lo común y especializar lo propio.

**Ejemplo 1: `ClienteSincronizacion extends ClienteApiBase`.** `src/services/ClienteSincronizacion.ts:53-65`:

```ts
export class ClienteSincronizacion extends ClienteApiBase implements PuertoSincronizacion {
  private readonly obtenerToken: () => string | null;

  constructor(opciones: OpcionesClienteSincronizacion) {
    super(opciones);
    this.obtenerToken = opciones.obtenerToken;
  }

  /** Todos los casos de la cuenta, con marcas de borrado. Con "desde", solo los cambiados despues. */
  async listarCasos(desde?: string): Promise<{ casos: CasoRemoto[]; ahora: string }> {
    const consulta = desde ? `?desde=${encodeURIComponent(desde)}` : '';
    return this.peticionJson({ metodo: 'GET', ruta: `/api/casos${consulta}`, token: this.token() });
  }
```

La subclase llama a `super(opciones)` y usa `peticionJson()`, un método `protected` que hereda de la base (`src/services/PeticionApi.ts:135`). Todo lo común vive una sola vez en `ClienteApiBase`: el tiempo máximo, la petición sin cookies ni referer y la traducción de errores HTTP a `ErrorApiDatos`. `ClienteCuentas` hereda de la misma base (`src/services/ClienteCuentas.ts:53`).

**Ejemplo 2: jerarquía de errores de plazos.** `ErrorParametroPlazo extends Error` (`src/core/ParametrosPlazos.ts:46`) agrega el atributo `idParametro`. Una subclase más específica se declara en `src/core/ParametrosPlazos.ts:57-62`:

```ts
export class ErrorParametroNoVerificado extends ErrorParametroPlazo {
  constructor(idParametro: string) {
    super(idParametro, `El parámetro "${idParametro}" no está verificado. No se puede calcular el plazo con él.`);
    this.name = 'ErrorParametroNoVerificado';
  }
}
```

Quien llama puede atrapar toda la familia con la clase padre. Así lo hace `src/services/ServicioSolicitud.ts:141-148`:

```ts
  private plazo(comparendo: Comparendo): PlazoParaSolicitud | null {
    try {
      return this.deps.plazos.calcular(comparendo);
    } catch (error) {
      if (error instanceof ErrorParametroPlazo) return null;
      throw error;
    }
  }
```

Con un parámetro sin verificar, la solicitud sale sin fecha límite en vez de inventar una (regla 1 de `CLAUDE.md`). Cualquier otro error se relanza. En `src/` hay 27 errores propios que heredan de `Error` o de otro error propio (sección 4).

### 2.3 Abstracción

Abstraer es mostrar solo lo esencial de un concepto y esconder cómo se hace.

**Ejemplo 1: `ClienteApiBase` es abstracta.** Lo verifiqué con `grep -rn "abstract " src app api`: la única coincidencia es `src/services/PeticionApi.ts:83`. Fragmento `src/services/PeticionApi.ts:83-94`:

```ts
export abstract class ClienteApiBase {
  protected readonly baseUrl: string;
  private readonly tiempoMaximoMs: number;
  private readonly fetchFn: Fetch;
  private readonly enLinea: () => boolean;

  constructor(opciones: OpcionesApi = {}) {
    this.baseUrl = (opciones.baseUrl ?? URL_API_PREDETERMINADA).replace(/\/+$/, '');
    this.tiempoMaximoMs = opciones.tiempoMaximoMs ?? TIEMPO_MAXIMO_API_MS;
    this.fetchFn = opciones.fetch ?? ((url, init) => globalThis.fetch(url, init));
    this.enLinea = opciones.enLinea ?? (() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  }
```

La clase representa la idea general de "cliente del API de VozVial". Como no es un cliente concreto, no se puede instanciar: el compilador lo rechaza con `TS2511` (sección 1.2). La convertí en abstracta en el commit `7e3df9c`. Su prueba usa una subclase propia, `class ClienteDePrueba extends ClienteApiBase` (`tests/unit/services/PeticionApi.test.ts:4`). Una precisión honesta: no declara métodos `abstract`. Comparte comportamiento con métodos `protected` y deja que cada subclase exponga sus propias operaciones.

**Ejemplo 2: interfaces del dominio.** Tres contratos que el dominio usa sin conocer la implementación:

`src/core/ProveedorRespuesta.ts:43-46`:

```ts
export interface ProveedorRespuesta {
  readonly modo: ModoAsistente;
  responder(pregunta: string): Promise<RespuestaAsistente>;
}
```

`src/core/ProveedorVoz.ts:24-29`:

```ts
export interface ProveedorVoz {
  disponible(): Promise<DisponibilidadVoz>;
  /** Resuelve con el texto reconocido; rechaza si se niega el micrófono o no se entiende nada. */
  escuchar(opciones?: OpcionesEscucha): Promise<string>;
  detener(): void;
}
```

`src/core/FestivosColombia.ts:42-49` define `CalendarioFestivos`, y `CalculadoraPlazos` depende de esa interfaz, no de la clase concreta (`src/core/CalculadoraPlazos.ts:56-64`):

```ts
export class CalculadoraPlazos {
  constructor(
    private readonly festivos: CalendarioFestivos,
    private readonly parametros: ParametrosPlazos,
  ) {}

  esDiaHabil(fecha: FechaCivil): boolean {
    return !fecha.esFinDeSemana() && !this.festivos.esFestivo(fecha);
  }
```

La calculadora solo necesita saber si un día es festivo. No le importa si el dato sale del algoritmo de Pascua de `FestivosColombia` o de un calendario de prueba. La prueba unitaria aprovecha esto con un calendario sin festivos, `const sinFestivos: CalendarioFestivos = {` (`tests/unit/core/CalculadoraPlazos.test.ts:83`). Es el principio de inversión de dependencias (la D de SOLID).

### 2.4 Polimorfismo

Polimorfismo es que el mismo mensaje (la misma llamada a un método) produzca el comportamiento de cada clase concreta.

**Ejemplo 1: `AsistenteNormativo` llama `responder()` sin saber qué proveedor tiene.** `src/core/AsistenteNormativo.ts:49-60`:

```ts
    let respuesta: RespuestaAsistente;
    try {
      respuesta = await this.proveedor.responder(limpia);
    } catch {
      // Un fallo del proveedor nunca se convierte en una respuesta sin sustento.
      return crearAbstencion(this.proveedor.modo, 0);
    }

    if (respuesta.tipo === 'respuesta' && !this.citasValidas(respuesta.citas)) {
      return crearAbstencion(this.proveedor.modo, respuesta.puntaje);
    }
    return { ...respuesta, aviso: AVISO_LEGAL };
```

`this.proveedor` es de tipo `ProveedorRespuesta` (`src/core/AsistenteNormativo.ts:25`). En tiempo de ejecución es una de tres clases:

- `ProveedorVerificado`, que busca con MiniSearch (`src/core/ProveedorVerificado.ts:146`).
- `ProveedorLLM`, para un endpoint compatible con OpenAI (`src/core/ProveedorLLM.ts:63`).
- `ProveedorClaude`, con la API de Anthropic (`src/servidor/ProveedorClaude.ts:198`).

Las fábricas eligen la clase según el entorno: `crearProveedor()` en `src/core/cargarDatos.ts:52-57` y `crearAsistenteServidor()` en `src/servidor/crearAsistenteServidor.ts:56-64`. Gracias a esto, la regla "ninguna respuesta sin cita" se escribe una sola vez y vale para los tres modos. Además, `ProveedorClaude` recibe su respaldo como otro `ProveedorRespuesta` (`private readonly respaldo: ProveedorRespuesta,` en `src/servidor/ProveedorClaude.ts:208`): si Claude falla, responde otro objeto polimórfico.

**Ejemplo 2: `ProveedorVozWeb` y `ProveedorTexto` detrás de `ProveedorVoz`.** `src/services/ProveedorTexto.ts:23-27`:

```ts
/** Proveedor de voz del navegador si existe la Web Speech API; si no, la alternativa de escribir. */
export function crearProveedorVoz(): ProveedorVoz {
  const w = typeof window !== 'undefined' ? (window as unknown as Record<string, unknown>) : {};
  return w.SpeechRecognition || w.webkitSpeechRecognition ? new ProveedorVozWeb() : new ProveedorTexto();
}
```

La pantalla del asistente pide un `ProveedorVoz` (`app/(app)/asistente.tsx:76`) y llama a `proveedor.disponible()` (`:79`) y a `proveedor.escuchar(...)` (`:119`) sin preguntar cuál le tocó. Con Web Speech API escucha en `es-CO`. Sin ella, `ProveedorTexto.disponible()` devuelve `{ ok: false, motivo }` y la pantalla muestra el campo para escribir. Las dos clases declaran `implements ProveedorVoz` (`src/services/ProveedorVozWeb.ts:81`, `src/services/ProveedorTexto.ts:9`).

### 2.5 Composición frente a herencia

Usé la herencia poco y a propósito. De las 29 relaciones `extends`, 27 son errores propios. Las otras dos son los clientes del API. Para armar comportamientos preferí la composición con dependencias inyectadas por el constructor:

- `ServicioSolicitud` crea dentro de sí `GeneradorSolicitud`, `HuellaDigital` y `FundamentoSolicitud` (`src/services/ServicioSolicitud.ts:51-59`). El PDF lo recibe como dependencia opcional (`:60`).
- `ServicioExportacion` recibe un `LectorContenidoEvidencia` y una `FuentePDFSolicitud` (`src/services/ServicioExportacion.ts:95-100`). En la app se conecta con `new ServicioExportacion({ lector: obtenerRepositorioCasos(), fuentePDF: crearServicioSolicitud() })` (`src/state/servicios.ts:108`).
- `ServicioCuenta` crea su `GestorClaves` y su `ServicioCredenciales` (`src/services/ServicioCuenta.ts:158-159`).

Estas piezas se pueden cambiar en las pruebas por objetos falsos, sin heredar de nada.

## 3. Diagrama de clases

![Diagrama de clases de VozVial](img/diagrama-clases.png)

Fuente: [`docs/img/diagrama-clases.mmd`](img/diagrama-clases.mmd). El PNG se generó así (mermaid-cli 12.2.0, que cambió la opción `-w` por `--size`):

```bash
npx -y @mermaid-js/mermaid-cli -i docs/img/diagrama-clases.mmd -o docs/img/diagrama-clases.png --size 2400 -b white
```

Qué muestra y cómo leerlo:

- **Grupos.** Caso y evidencias, Plazos, Asistente, Voz, Cuenta y cifrado, Clientes del API, y Solicitud y exportación. Incluye `GeneradorSolicitud`, `ServicioPDFSolicitud`, `ServicioSolicitud` y `ServicioExportacion`, que llegaron en la entrega final.
- **Visibilidad.** `+` es público, `-` es `private`, `#` es `protected` y el subrayado es `static`.
- **Herencia** (flecha continua con triángulo):
  - `Error`, `ErrorParametroPlazo` y `ErrorParametroNoVerificado`.
  - `ClienteApiBase` con `ClienteCuentas` y `ClienteSincronizacion`.
- **Implementación de interfaz** (punteada con triángulo):
  - `ProveedorRespuesta` con sus tres proveedores.
  - `ProveedorVoz` con `ProveedorVozWeb` y `ProveedorTexto`.
  - `CalendarioFestivos` con `FestivosColombia`.
  - `FuentePDFSolicitud` con `ServicioSolicitud`, `LectorContenidoEvidencia` con `RepositorioCasos` y `PuertoSincronizacion` con `ClienteSincronizacion`. Estas tres se declaraban solo por su forma; desde el commit `3b5c116` escriben `implements` y el diagrama se regeneró sin la etiqueta "estructural".
- **Composición** (rombo lleno): `Caso` con sus `Evidencia` y su `Comparendo`; `ServicioSolicitud` y `ServicioCuenta` con las piezas que crean en su constructor.
- **Agregación** (rombo vacío): dependencias inyectadas, como `CalculadoraPlazos` con `CalendarioFestivos` y `ParametrosPlazos`, o `AsistenteNormativo` con `ProveedorRespuesta`.

El diagrama no muestra las 101 clases. Muestra el dominio y los servicios principales, con sus atributos y métodos clave.

## 4. Cifras medidas

Las conté con `scripts/contar-poo.ts`, que recorre `src/` con la API del compilador de TypeScript (no con expresiones regulares). Lo ejecuté por primera vez el 2026-12-13 sobre `main` integrado (commit `a35bd1f`) y lo repetí ese mismo día después de los refactors pequeños (commit `87e6df3`). Esta es la salida del segundo conteo:

```bash
npx tsx scripts/contar-poo.ts
```

Salida (resumen; la lista completa de relaciones está en `docs/evaluacion/salidas/bp-contar-poo.txt`):

```
Carpeta: src (134 archivos .ts/.tsx)

| Elemento | Cantidad |
|---|---|
| Clases | 101 |
| Clases abstractas | 1 |
| Interfaces | 228 |
| Herencia entre clases (extends) | 29 (27 de errores propios) |
| Herencia entre interfaces (extends) | 11 |
| Implementaciones de interfaz (implements) | 11 |
| Miembros private | 332 |
| Campos privados #campo | 0 |
| Miembros protected | 4 |
| Miembros readonly | 225 |
| Miembros static | 115 |
```

Las 11 implementaciones que lista el script son:

- `FestivosColombia implements CalendarioFestivos` (`src/core/FestivosColombia.ts:119`).
- `ProveedorLLM`, `ProveedorVerificado` y `ProveedorClaude` `implements ProveedorRespuesta` (`src/core/ProveedorLLM.ts:63`, `src/core/ProveedorVerificado.ts:146`, `src/servidor/ProveedorClaude.ts:198`).
- `ProveedorTexto` y `ProveedorVozWeb` `implements ProveedorVoz` (`src/services/ProveedorTexto.ts:9`, `src/services/ProveedorVozWeb.ts:81`).
- `BaseDatosPg` y `BaseDatosPglite` `implements BaseDatos` (`src/servidor/bd/conexion.ts:47` y `:85`).
- `ServicioSolicitud implements FuentePDFSolicitud` (`src/services/ServicioSolicitud.ts:50`).
- `RepositorioCasos implements LectorContenidoEvidencia` (`src/services/RepositorioCasos.ts:27`).
- `ClienteSincronizacion implements PuertoSincronizacion` (`src/services/ClienteSincronizacion.ts:53`).

Cómo leer estas cifras:

- **Interfaces (228).** Incluye contratos de comportamiento, como `ProveedorRespuesta`, y también formas de datos, como `DatosCaso`, opciones de constructores y props de componentes. No todas son abstracciones de comportamiento.
- **Herencia (29).** La mayoría son errores propios. Fue una decisión (sección 2.5), no una falta de clases.
- **Implementaciones (11).** Solo cuentan las que escriben `implements`. En el primer conteo eran 8: `ServicioSolicitud`, `RepositorioCasos` y `ClienteSincronizacion` cumplían su interfaz solo por su forma. Al declarar `implements` subieron a 11.
- **Static (115).** Uno más que en el primer conteo (114) por `ValidadorRegistro.esCelularValido` (`src/core/ValidadorRegistro.ts:77`), que reemplazó la expresión regular del celular repetida en las pantallas de entrar y recuperar.
- **Comparación con antes del refactor.** Según la salida del agente de refactor, en `main` antes de la entrega final (`2142cf1`) había 82 clases, 0 abstractas y 242 miembros `private`.

Las pruebas unitarias de las clases citadas pasan: `npx jest tests/unit/core/AsistenteNormativo.test.ts tests/unit/core/CalculadoraPlazos.test.ts tests/unit/services/PeticionApi.test.ts tests/unit/core/ControlIntentos.test.ts tests/unit/core/Caso.test.ts tests/unit/core/ParametrosPlazos.test.ts tests/unit/servidor/ProveedorClaude.test.ts` dio `Test Suites: 7 passed, 7 total` y `Tests: 118 passed, 118 total`. La suite completa está en `docs/evaluacion/salidas/cobertura.txt`.

## 5. Lo que no cumple o cumple a medias

- **Sin campos `#privados`.** `private` de TypeScript protege solo al compilar. En el JavaScript que corre en el navegador, el atributo sigue siendo accesible. Lo compensé con `Object.freeze` en las entidades inmutables (`Caso`, `src/core/Caso.ts:133`), pero `ControlIntentos` no está congelado.
- **Una sola clase abstracta, sin métodos abstractos.** `ClienteApiBase` impide que se instancie y comparte comportamiento. No obliga a las subclases a implementar nada.
- **Implementaciones sin `implements` explícito (corregido).** En el primer conteo, `ServicioSolicitud`, `RepositorioCasos` y `ClienteSincronizacion` cumplían `FuentePDFSolicitud`, `LectorContenidoEvidencia` y `PuertoSincronizacion` solo por su forma. Desde el commit `3b5c116` lo declaran con `implements` y el compilador lo revisa en la declaración de la clase. El diagrama de clases se regeneró con esas tres relaciones como `implements`.
- **Clases grandes.** `scripts/medir-funciones.ts` encuentra 6 archivos de más de 400 líneas (`docs/evaluacion/salidas/bp-medir-funciones.txt`). Entre ellos están `src/services/ServicioCuenta.ts` (573) y `src/core/GeneradorSolicitud.ts` (459). `ServicioCuenta` junta registro, entrada, recuperación y borrado de la cuenta. Partirlo por responsabilidad acercaría el código al principio de responsabilidad única (la S de SOLID).
- **Un error genérico (corregido).** `ServicioSolicitud.crear()` lanzaba `new Error(...)` si el navegador no trae WebCrypto. Desde el commit `cc2edb7` lanza `ErrorHuella`, el error propio de `HuellaDigital` (`src/services/ServicioSolicitud.ts:70`), con su prueba en `tests/unit/services/ServicioSolicitud.test.ts`.

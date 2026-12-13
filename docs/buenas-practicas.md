# Buenas prácticas de programación en VozVial

Entrega final (actividad 6) del curso Proyecto de Software. Medí todo el 2026-12-13 sobre `main` en el commit `a35bd1f`, con las seis ramas del bloque A ya integradas. Cada cifra sale de un comando y la salida queda guardada en `docs/evaluacion/salidas/` con el prefijo `bp-`. En cada archivo está el comando que lo produjo.

Este documento cubre las prácticas que pidió la docente: nombres, convenciones, funciones pequeñas, DRY, KISS, YAGNI, SOLID, números mágicos, excepciones, comentarios, pruebas, TDD, refactorización, commits y calidad estática. La relación con ISO/IEC 25010:2023 y los cuatro pilares de la POO no se tratan aquí.

## Lista de chequeo

| # | Práctica | Cómo la apliqué | Evidencia | Estado |
|---|---|---|---|---|
| 1 | Nombres claros y del dominio | Las clases llevan el nombre del concepto jurídico o del dominio (`CalculadoraPlazos`, `Comparendo`, `GeneradorSolicitud`, `ErrorParametroNoVerificado`). Corregí los nombres débiles que encontró la regla de nombres. | `ls src/core` (un archivo por clase, con el nombre del concepto); commits `39721e6` (`[N, r, p]` pasa a `[costo, bloque, paralelismo]`, `Tesseract` pasa a `tesseract`) y `b71fe9e` (`__terminarLectura` pasa a `terminarLecturaPrueba`) | Cumple |
| 2 | Convenciones de nombres | PascalCase en clases, interfaces y tipos; camelCase en variables, funciones y métodos; UPPER_SNAKE_CASE en constantes de módulo; kebab-case en las rutas de `app/`. ESLint lo exige como error. | `eslint.config.js:32` y `:37` (regla `@typescript-eslint/naming-convention` en `error`); `eslint.config.js:52` (`reglasNombres`); `npm run lint` con exit 0 (`bp-lint.txt`); prueba de que la regla dispara: 4 errores (`bp-lint-regla-nombres.txt`) | Cumple |
| 3 | Funciones pequeñas | Medí con un script propio y partí las funciones largas de `src/core` y `src/services`. | `npx tsx scripts/medir-funciones.ts` (`bp-medir-funciones.txt`): 38 funciones de más de 50 líneas y 6 archivos de más de 400; refactor en `e6c7617` y `3b4d7ff` | Parcial |
| 4 | DRY | Medí la duplicación con jscpd y saqué a funciones compartidas los duplicados reales. | `npx --yes jscpd@4 src --min-lines 8`: 0,26 % de líneas duplicadas, 1 clon en `src/ui` (`bp-jscpd-detalle.txt`); refactor en `c70ac85` | Cumple |
| 5 | KISS y YAGNI | No construí lo que la formulación no pedía: el modelo propio quedó como un adaptador apagado, no hay red de abogados y los recordatorios no usan notificaciones push. | `src/core/cargarDatos.ts:52` (LLM solo si el entorno lo configura); `tests/unit/core/AsistenteNormativo.test.ts:64`; `README.md:133` ("no hay notificaciones push") | Cumple |
| 6.S | Responsabilidad única | `CalculadoraPlazos` solo calcula días hábiles; `ServicioPlazos` arma la calculadora con los parámetros verificados y el reloj, y decide el nivel de alerta. | `src/core/CalculadoraPlazos.ts:56`; `src/services/ServicioPlazos.ts:45` | Cumple, con dos excepciones (ver detalle) |
| 6.O | Abierto/cerrado | Para agregar un proveedor de respuestas basta con implementar `ProveedorRespuesta`; `AsistenteNormativo` no cambia. Así entró `ProveedorClaude`. | `src/core/ProveedorRespuesta.ts:43`; `src/servidor/ProveedorClaude.ts:198` (`implements ProveedorRespuesta`) | Cumple |
| 6.L | Sustitución de Liskov | `ProveedorVerificado`, `ProveedorLLM` y `ProveedorClaude` cumplen el mismo contrato y la fábrica devuelve cualquiera de ellos sin que el asistente lo note. | `src/core/cargarDatos.ts:52-57`; `tests/unit/core/AsistenteNormativo.test.ts:64` (cambia de modo con la misma clase); `tests/unit/servidor/ProveedorClaude.test.ts:126` (Claude pasa por `AsistenteNormativo`) | Cumple |
| 6.I | Segregación de interfaces | Interfaces de uno a tres métodos para cada dependencia de plataforma. | `src/services/RegistroMePararon.ts:7` (`Grabador`) y `:13` (`FuenteUbicacion`); `src/core/ProveedorVoz.ts:24`; `src/services/ServicioExportacion.ts:15` (`FuentePDFSolicitud`) | Cumple |
| 6.D | Inversión de dependencias | `AsistenteNormativo` recibe un `ProveedorRespuesta` inyectado; `CalculadoraPlazos` recibe un `CalendarioFestivos`; `RepositorioCuentas` recibe un `Consultor` y funciona con Postgres o PGlite. | `src/core/AsistenteNormativo.ts:24-28`; `src/core/CalculadoraPlazos.ts:57-60`; `src/servidor/bd/RepositorioCuentas.ts:61`; `src/servidor/bd/conexion.ts:10` | Cumple |
| 7 | Sin números mágicos | Pasé tiempos, límites y tamaños a constantes UPPER_SNAKE_CASE con JSDoc. | Commit `4e38f84`; con el grep de `bp-numeros-magicos.txt`, de 155 a 109 líneas con literales en ese commit, 104 hoy | Parcial |
| 8 | Manejo de excepciones | 27 clases de error propias en `src`, `catch` que recuperan con un valor seguro y explican por qué, y ningún `catch` vacío. | `bp-excepciones.txt`; `src/core/AsistenteNormativo.ts:52`; commit `dbae4b4` | Parcial |
| 9 | Comentarios y JSDoc | JSDoc en las clases e interfaces exportadas de `src/core`, y comentarios solo donde explican una razón. | `npx tsx scripts/contar-jsdoc.ts` (`bp-contar-jsdoc.txt`): clases 36/43, interfaces 69/82, 20 sin JSDoc | Parcial |
| 10 | Pruebas unitarias | Jest con pruebas por clase de dominio y por servicio. | `npx jest --silent` (`bp-jest.txt`): 59 suites, 645 pruebas, todas pasan; cobertura de `src/core`: 97,28 % sentencias, 87,97 % ramas, 98,99 % funciones, 99,25 % líneas (`cobertura-core.txt`) | Cumple |
| 11 | TDD | No fue TDD estricto: escribí las pruebas junto con el código, por criterio de aceptación. Hoy sí hice un ciclo rojo-verde-refactor completo en `GeneradorSolicitud`. | Commits `f16f85c` (rojo), `e386479` (verde), `3b4d7ff` (refactor); `docs/evaluacion/tdd-rojo.txt` (2 fallan, 9 pasan) | Parcial |
| 12 | Refactorización | Refactoricé con pruebas en verde antes y después, en commits `refactor:` separados. | `a66b9ba`, `7e3df9c`, `e6c7617`, `c70ac85`, `4e38f84`, `dbae4b4`, `3b4d7ff`, `b71fe9e` | Cumple |
| 13 | Control de versiones | 86 commits, todos con tipo convencional; 47 llevan además alcance. La historia temprana tiene commits muy grandes. | `git rev-list --count HEAD` y conteos en `bp-git.txt`; etiqueta v1.0.0: se crea con `git tag -a v1.0.0` al cerrar la entrega | Parcial |
| 14 | Calidad estática | TypeScript estricto y ESLint sin errores. | `npm run typecheck` exit 0 (`bp-typecheck.txt`); `npm run lint` exit 0 (`bp-lint.txt`) | Cumple |

Las rutas de evidencia sin carpeta (`bp-*.txt`, `cobertura-core.txt`) están en `docs/evaluacion/salidas/`.

---

## 1. Nombres claros y del dominio

Los nombres de las clases salen de los conceptos del dominio. Así se entienden sin leer el cuerpo:

- `CalculadoraPlazos`, `FestivosColombia`, `ParametrosPlazos`: plazos legales.
- `Comparendo`, `Caso`, `Evidencia`, `GeneradorSolicitud`, `OpcionesPagoMulta`: el expediente del conductor.
- `ErrorParametroNoVerificado`, `ErrorSolicitudIncompleta`, `ErrorAnioNoSoportado`: cada error dice qué falló.

Los identificadores técnicos genéricos van en inglés cuando no hay un concepto de dominio detrás (`fetchFn`, `baseUrl`). Así lo pide `CLAUDE.md`.

**Nombres débiles corregidos** (diff del commit `39721e6`, `git show 39721e6`):

```
-    const [N, r, p] = partes.slice(1, 4).map(Number);
-    if (!N || !r || !p) return false;
+    const [costo, bloque, paralelismo] = partes.slice(1, 4).map(Number);
+    if (!costo || !bloque || !paralelismo) return false;
```

En el mismo commit, `Tesseract` pasó a `tesseract` en `src/services/ServicioOCR.ts` y, en las pruebas, `OK` pasó a `respuestaOk` y `ART135` a `idArticulo135`. En `b71fe9e`, `__terminarLectura` pasó a `terminarLecturaPrueba` en `e2e/hu04-accesibilidad.spec.ts`.

**Nombres débiles que quedan.** En dos funciones que implementan algoritmos publicados dejé los nombres de una o tres letras del original: `diasDesdeEpoca` en `src/core/FechaCivil.ts:55` (`yoe`, `doe`, `doy`) y `FestivosColombia.domingoDePascua` en `src/core/FestivosColombia.ts:132` (`a`, `b`, `c`...). Los mantuve para que se puedan comparar línea por línea con la fuente del algoritmo, que está citada en el JSDoc (`src/core/FestivosColombia.ts:131`: "algoritmo gregoriano anónimo (Meeus/Jones/Butcher)"). Son nombres poco expresivos y lo declaro.

## 2. Convenciones de nombres

La convención es un error de lint, no una recomendación (`eslint.config.js:30-33`):

```js
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: { '@typescript-eslint/naming-convention': ['error', ...reglasNombres({ componentes: false })] },
  },
```

`reglasNombres` (`eslint.config.js:52`) define:

- PascalCase en `typeLike`, es decir clases, interfaces, tipos y enums.
- camelCase por defecto.
- UPPER_CASE solo en constantes `const` globales y en `static readonly`.
- En `.tsx`, también PascalCase en funciones y variables, porque los componentes de React lo exigen (`eslint.config.js:37`).

Las propiedades de objetos aceptan también snake_case, porque son claves que define otro sistema: los JSON de `data/`, las columnas de Postgres y los parámetros de Anthropic. La razón está en el JSDoc de `eslint.config.js:41-51`.

- **Resultado hoy.** `npm run lint` termina con exit 0 y sin mensajes (`bp-lint.txt`).
- **La regla sí dispara.** Le pasé por stdin un archivo con nombres mal formados y dio 4 errores: `mala_clase`, `datosCaso`, `MiVariable` y `Hacer_algo` (`bp-lint-regla-nombres.txt`).
- **Excepciones en línea.** Hay 2, y cada una explica su razón: `src/services/GrabadorAudio.ts:91` y `src/services/ProveedorVozWeb.ts:100` ("guarda un constructor (se usa con new)").
- **kebab-case en `app/`.** Todas las rutas siguen kebab-case o la convención de Expo Router: `me-pararon.tsx`, `codigo-recuperacion.tsx`, `[id].tsx`, `_layout.tsx` y `+not-found.tsx`. Lo comprobé con `find app -name "*.tsx"`.

## 3. Funciones pequeñas

Mido con `scripts/medir-funciones.ts`. Usa la API de TypeScript y tiene los umbrales `MAXIMO_LINEAS_FUNCION = 50` y `MAXIMO_LINEAS_ARCHIVO = 400`. El script lo hice en el commit `45878b9`.

| Momento | Funciones de más de 50 líneas | Archivos de más de 400 líneas | Fuente |
|---|---|---|---|
| Antes del refactor (main en `2142cf1`) | 41 | 6 | Informe del agente refactor-calidad (salida de `medir-funciones` en su rama) |
| Rama del refactor, al terminar | 37 | 5 | Mismo informe |
| Hoy, con todo integrado (`a35bd1f`) | 38 | 6 | `bp-medir-funciones.txt` |

Los números subieron un poco al integrar porque las otras ramas agregaron pantallas y clases nuevas: `SeccionEvidencias`, `AccionExportar` y el crecimiento de `GeneradorSolicitud.ts`.

**Lo que refactoricé hoy:**

- Commit `e6c7617`:
  - `ProveedorVerificado.constructor`, de 99 líneas: construir el índice pasó a la clase nueva `ConstructorIndiceVerificado` (`src/core/IndiceVerificado.ts:63`). El constructor ya no aparece en la lista (`src/core/ProveedorVerificado.ts:169`).
  - `Comparendo.crear`, de 67 líneas: se partió en `validarNumero`, `validarPlaca`, `validarCodigo`, `validarNotificacion` y `validarConfirmados` (`src/core/Comparendo.ts:109`, `:131`, `:143`, `:152`, `:164` y `:178`).
  - `ServicioCuenta.crearCuenta`, de 69 líneas, y `ProveedorVozWeb.escuchar`, de 56.
- Commit `3b4d7ff`: las validaciones de la solicitud pasaron a `revisarCampo`, `revisarConductor` y `revisarComparendo`, con patrones con nombre (`src/core/GeneradorSolicitud.ts:170-199` y `:248-265`). `GeneradorSolicitud.armarContenido`, que tenía 76 líneas, ya no está en la lista: se reorganizó en `7e6b45d` en métodos de una sección cada uno (`seccionSolicitante`, `:340`, y `seccionComparendo`, `:351`).

**Lo que queda, y por qué:**

- **En `src/core`.** Solo `FestivosColombia.calcularAnio`, con 59 líneas (`src/core/FestivosColombia.ts:170`). Es la tabla de festivos de la Ley 51 de 1983. No la partí porque está cubierta por los 50 casos contra un oráculo independiente (`tests/unit/core/plazos-50-casos.test.ts`) y preferí no tocar el cálculo legal el mismo día de la entrega.
- **En `src/servidor`.**
  - `sembrarDemo`, con 128 líneas (`src/servidor/semillaDemo.ts:100`), y `documentoUsuariosDemo`, con 70 (`:261`): son guiones lineales de siembra.
  - `ProveedorClaude.consultar`, con 51 líneas (`src/servidor/ProveedorClaude.ts:298`).
- **Componentes de React.** Quedan 33 en `app/` y `src/ui`, con funciones de más de 50 líneas. La mayor es `NuevoComparendo`, con 368 líneas (`app/(app)/comparendo/nuevo.tsx:49`). Es la deuda más grande de esta práctica: habría que extraer subcomponentes y ganchos. No lo hice porque cada pantalla tiene sus pruebas e2e por criterio de aceptación y el riesgo de romperlas antes de la entrega era alto.
- **Archivos de más de 400 líneas.**
  - `src/services/ServicioCuenta.ts`: 573.
  - `src/core/GeneradorSolicitud.ts`: 459.
  - `src/servidor/rutas.ts`: 456.
  - `src/servidor/ProveedorClaude.ts`: 440.
  - `src/services/SincronizadorCasos.ts`: 437.
  - `app/(app)/comparendo/nuevo.tsx`: 417.

Por eso el estado es **Parcial**.

## 4. DRY

Comando de hoy (`bp-jscpd.txt` y, con la tabla, `bp-jscpd-detalle.txt`):

```
npx --yes jscpd@4 src --min-lines 8 --reporters console --silent
Duplications detection: Found 1 exact clones with 46(0.26%) duplicated lines in 166 (3 formats) files.
```

| Medición | Antes (informe de refactor-calidad, main `2142cf1`) | Después, en la rama | Hoy, integrado |
|---|---|---|---|
| `jscpd src --min-lines 8`: líneas duplicadas | 0,30 % | 0,29 % | 0,26 % (46 de 17.812) |
| Clones con 8 líneas | 1 | 1 | 1 |
| `jscpd src/core src/services --min-lines 5 --min-tokens 40` | 5 clones | 2 clones | 2 clones, 11 líneas, 0,12 % (`bp-jscpd-core-services-5.txt`) |

- **El clon que queda con 8 líneas** es `src/ui/CampoTexto.tsx` [78-124] con `src/ui/Casilla.tsx` [58-68]: estilos de componentes de interfaz.
- **Los 2 clones finos** son las opciones de `fetch` en `ClienteAsistente.ts:62` frente a `PeticionApi.ts:110`, y una lectura de IndexedDB en `AlmacenCifrado.ts:222` frente a `SincronizadorCasos.ts:373`.
- **Lo que corregí** (`c70ac85`): la derivación de verificadores estaba copiada en `ClienteCuentas` y en `ServicioCuenta`. Ahora vive en `DerivadorVerificador.verificadoresRegistro` (`src/core/DerivadorVerificador.ts:62`). El "null si no existe" estaba repetido en `ClienteSincronizacion`; ahora es `ClienteApiBase.nuloSiNoExiste` (`src/services/PeticionApi.ts:145`).

jscpd no está en `package.json`: `npx --yes` lo descarga del registro de npm la primera vez.

## 5. KISS y YAGNI

Lo que no hice, a propósito:

- **Modelo propio en RunPod.** La formulación lo planteaba como opción. Quedó como el adaptador `ProveedorLLM`, que implementa el mismo contrato que los demás, pero la fábrica solo lo crea si el entorno trae `LLM_BASE_URL` y `LLM_MODELO` (`src/core/cargarDatos.ts:52-57`):

  ```ts
  export function crearProveedor(opciones: OpcionesAsistente = {}): ProveedorRespuesta {
    const base = obtenerBaseNormativa();
    const configLLM = opciones.env ? ProveedorLLM.configDesdeEntorno(opciones.env) : null;
    if (configLLM && opciones.fetch) return new ProveedorLLM(base, configLLM, opciones.fetch);
    return new ProveedorVerificado(PREGUNTAS_VERIFICADAS, base, { umbral: opciones.umbral });
  }
  ```

  La prueba `tests/unit/core/AsistenteNormativo.test.ts:64` comprueba que, sin esas variables, el modo es `verificado` y no se llama a la red. `docs/despliegue.md:114` indica no definirlas al desplegar. La prueba de concepto en RunPod no se hizo: desde el 2026-12-13, `docs/historias-usuario.md:195` dice que la meta de 4 s con LLM se mide con el asistente con Claude.
- **Red de abogados.** No construí un directorio ni un contacto con abogados. Cuando el asistente no sabe algo, sugiere fuentes generales sin nombres, enlaces ni teléfonos (`src/core/ProveedorRespuesta.ts:10-11`, `SUGERENCIA_ABSTENCION`). `ValidadorRedaccion` descarta enlaces y teléfonos en las respuestas de Claude.
- **Notificaciones push.** Los recordatorios de HU-12 se muestran dentro de la app al abrirla (CA-12.1 y CA-12.2 en `docs/historias-usuario.md:151-157`). No hay servicio de notificaciones ni `expo-notifications` en `package.json`. Así lo declara `README.md:133`.
- **Un solo `ClienteApiBase` abstracto** para los dos clientes HTTP (`src/services/PeticionApi.ts:83`) en lugar de una librería de cliente HTTP.

## 6. SOLID

**S, responsabilidad única.**

- `CalculadoraPlazos` (`src/core/CalculadoraPlazos.ts:56`) solo sabe contar días hábiles con un calendario y unos parámetros.
- `ServicioPlazos` (`src/services/ServicioPlazos.ts:45`) arma la calculadora con `parametros.json` y el reloj inyectado, y traduce los días restantes a un nivel de alerta (`vencido`, `hoy`, `urgente`, `en_tiempo`).
- Si cambia la regla de alerta, no se toca el cálculo legal.

Hay dos excepciones que reconozco: `ServicioCuenta` (573 líneas, 10 métodos públicos y un getter para crear, entrar, conectar, recuperar y borrar) y `src/servidor/rutas.ts` (456 líneas) concentran demasiado. Están en la lista de pendientes.

**O, abierto/cerrado.** El contrato es pequeño (`src/core/ProveedorRespuesta.ts:43-46`):

```ts
export interface ProveedorRespuesta {
  readonly modo: ModoAsistente;
  responder(pregunta: string): Promise<RespuestaAsistente>;
}
```

`ProveedorClaude` se agregó en la segunda iteración implementando esta interfaz (`src/servidor/ProveedorClaude.ts:198`). `AsistenteNormativo`, que valida las citas, no cambió para recibirlo.

**L, sustitución de Liskov.** Tres clases implementan el contrato: `ProveedorVerificado` (`src/core/ProveedorVerificado.ts:146`), `ProveedorLLM` (`src/core/ProveedorLLM.ts:63`) y `ProveedorClaude`. Hay pruebas que lo muestran:

- `tests/unit/core/AsistenteNormativo.test.ts:64`: `crearAsistente` devuelve el mismo `AsistenteNormativo` en modo `verificado` o en modo `llm` según el entorno.
- `tests/unit/servidor/ProveedorClaude.test.ts:126`: Claude pasa por la misma validación de citas de `AsistenteNormativo`.
- `tests/unit/core/AsistenteNormativo.test.ts:6`: un doble de prueba (`proveedorFijo`) sustituye al proveedor real.
- `src/servidor/crearAsistenteServidor.ts:54-64`: `ProveedorVerificado` sirve de respaldo de `ProveedorClaude` sin adaptación.

Lo que no tengo es una única batería de contrato que corra las mismas pruebas contra los tres proveedores; cada uno tiene su propio archivo de pruebas.

**I, segregación de interfaces.** Cada dependencia de plataforma es una interfaz pequeña (`src/services/RegistroMePararon.ts:7-15`):

```ts
export interface Grabador {
  iniciar(): Promise<void>;
  detener(): Promise<AudioGrabado | null>;
  cancelar(): void;
}

export interface FuenteUbicacion {
  obtener(): Promise<ResultadoUbicacion>;
}
```

Siguen el mismo patrón:

- `ProveedorVoz` (`src/core/ProveedorVoz.ts:24`), con tres métodos.
- `FuentePDFSolicitud` (`src/services/ServicioExportacion.ts:15`), con un método: la exportación del ZIP solo necesita "dame el PDF de este caso" y no conoce `ServicioSolicitud`.
- `CalendarioFestivos` (`src/core/FestivosColombia.ts:42`).

**D, inversión de dependencias.**

- `AsistenteNormativo` recibe sus dependencias en el constructor (`src/core/AsistenteNormativo.ts:23-28`):

  ```ts
  export class AsistenteNormativo {
    constructor(
      private readonly proveedor: ProveedorRespuesta,
      private readonly detector: DetectorTema | null = new DetectorTema(),
      private readonly base: BaseNormativa | null = null,
    ) {}
  ```

- `CalculadoraPlazos` depende de la interfaz `CalendarioFestivos`, no de `FestivosColombia` (`src/core/CalculadoraPlazos.ts:57-60`).
- En el servidor, `RepositorioCuentas` recibe un `Consultor` (`src/servidor/bd/RepositorioCuentas.ts:61`, interfaz en `src/servidor/bd/conexion.ts:10`). La misma clase funciona con `BaseDatosPg` en producción y con `BaseDatosPglite` en local y en pruebas (`conexion.ts:47` y `:85`).
- El reloj también se inyecta (`ServicioPlazos`), y por eso las e2e controlan la fecha con `page.clock`.

## 7. Sin números mágicos

**Antes y después, en el commit `4e38f84`** (`git show 4e38f84 -- src/services/PeticionApi.ts`):

```
+/** Tiempo maximo de una peticion al API de cuentas y datos (subir una evidencia incluida). */
+const TIEMPO_MAXIMO_API_MS = 20_000;
-    this.tiempoMaximoMs = opciones.tiempoMaximoMs ?? 20_000;
+    this.tiempoMaximoMs = opciones.tiempoMaximoMs ?? TIEMPO_MAXIMO_API_MS;
```

Hoy está en `src/services/PeticionApi.ts:52` y `:91`. El commit tocó 19 archivos de `src/core`, `src/services` y `src/servidor`.

**Medición reproducible.** El grep completo está en la cabecera de `bp-numeros-magicos.txt`. Cuenta las líneas con literales de dos o más cifras en `src/core`, `src/services` y `src/servidor`, sin comentarios, sin constantes UPPER_SNAKE_CASE y sin cifras dentro de cadenas. Lo corrí sobre el árbol de cada commit, extraído con `git archive`:

| Commit | Líneas con literales |
|---|---|
| `4e38f84~1` (antes) | 155 |
| `4e38f84` (después) | 109 |
| `a35bd1f` (hoy) | 104 |
| `87e6df3` (hoy, después de los refactors pequeños) | 103 |

El agente refactor-calidad reportó "59 antes, 13 después" con otro grep que excluía los archivos que no podía tocar. Ese grep no quedó guardado, así que no lo puedo reproducir. Las cifras de esta sección son las del mío.

**Lo que quedaba en las 104 líneas de `a35bd1f`** (lista completa en `bp-numeros-magicos.txt`):

- **Algoritmos publicados**, donde la cifra es parte de la fórmula:
  - el cálculo de la Pascua en `FestivosColombia.ts:133-146`;
  - la conversión de fechas civiles en `FechaCivil.ts:46-73`;
  - los desplazamientos de bits de `CodificacionBase64.ts`.
- **Tablas de datos:** los festivos fijos y móviles (`FestivosColombia.ts:86-100` y `:103-109`), el diccionario de palabras a números de `ValidadorRedaccion.ts:44-51` y los meses de `ParserComparendo.ts:69-82`.
- **Códigos de estado HTTP** en `src/servidor/rutas.ts` (37 líneas: 400, 404, 409, 413, 429...). Los dejé como literales porque son el estándar, pero una tabla de constantes (`HTTP_NO_ENCONTRADO`) se leería mejor.
- `new Uint8Array(12)` en `src/servidor/semillaDemo.ts:211`: es el largo del IV de AES-GCM y ya existía como constante en otros archivos (`LARGO_IV_BYTES`). Era un número mágico real que se me pasó. Lo corregí en `b0ea1be`: `GestorClaves` exporta `LARGO_IV_BYTES` y la semilla la usa; por eso la cuenta bajó a 103.
- **Fuera de la medición:** no medí ni traté los literales de estilo de `src/ui` y `app/` (tamaños de icono, márgenes).

Por eso el estado es **Parcial**.

## 8. Manejo de excepciones

Inventario completo en `bp-excepciones.txt`.

- **Catch vacíos.** `grep -rnE "catch *(\([^)]*\))? *\{ *\}" src app api scripts` no encuentra nada (exit 1).
- **Bloques `catch`.** Hay 90 en `src`, `app`, `api` y `scripts`.
- **Jerarquía de errores propios.**
  - En `src` hay 27 clases de error (`npx tsx scripts/contar-poo.ts`, en `bp-contar-poo.txt`): 26 extienden `Error`.
  - `ErrorParametroNoVerificado` extiende `ErrorParametroPlazo` (`src/core/ParametrosPlazos.ts:57`). Así se puede atrapar cualquier error de plazo o solo el de parámetro sin verificar, que es el que impide calcular con una norma no confirmada.
  - Hay 2 más en `scripts/`.
- **Recuperar con un valor seguro y decir por qué** (`src/core/AsistenteNormativo.ts:50-55`):

  ```ts
      try {
        respuesta = await this.proveedor.responder(limpia);
      } catch {
        // Un fallo del proveedor nunca se convierte en una respuesta sin sustento.
        return crearAbstencion(this.proveedor.modo, 0);
      }
  ```

- **Razón en los catch que no relanzan.** En `dbae4b4` agregué un comentario con la razón a 17 `catch` de `src/core` y `src/services` que convertían un error en un valor sin explicarlo. Ejemplo: `src/core/PrioridadCasos.ts:40`, "Si el plazo de un caso no se puede calcular, se ordena como "sin plazo" y la lista no se rompe."

**Lo que no cumple del todo.** Hay 5 promesas con `.catch(() => undefined)`:

- 2 son correctas:
  - `src/servidor/bd/conexion.ts:73` hace `ROLLBACK` y relanza el error original en la línea siguiente.
  - `src/services/SincronizadorCasos.ts:195` mantiene viva la fila de tareas, pero devuelve la promesa original con su error.
- 3 descartan el error en silencio y sin comentario:
  - `src/state/cuenta.ts:45`: conectar con el servidor en segundo plano.
  - `app/(app)/comparendo/nuevo.tsx:86`: precargar el comparendo al editar.
  - `app/(app)/me-pararon.tsx:117`: guardar el audio al salir sin tocar "Terminar".

  El último es el más delicado: si falla, el usuario no se entera de que el audio no se guardó.

Por eso el estado es **Parcial**.

## 9. Comentarios y JSDoc

`npx tsx scripts/contar-jsdoc.ts` (`bp-contar-jsdoc.txt`) cuenta las clases e interfaces exportadas de `src/core` que no tienen un `/** */` justo antes:

| Momento | Clases con JSDoc | Interfaces con JSDoc | Sin JSDoc |
|---|---|---|---|
| main antes del refactor (informe de refactor-calidad) | 22/37 | 22/69 | 62 |
| Rama del refactor (`ac4a184`) | 34/38 | 64/73 | 13 |
| Hoy, integrado | 36/43 | 69/82 | **20** |

Las 20 que faltan están en `CalculadoraPlazos.ts` (3, incluida la clase `CalculadoraPlazos`), `FestivosColombia.ts` (4), `GeneradorSolicitud.ts` (6), `HuellaDigital.ts` (2), `OpcionesPagoMulta.ts` (3), `DerechosClave.ts` (1) y `FundamentoSolicitud.ts` (1). Son archivos que no podía tocar el agente de refactor, o clases nuevas de las ramas de HU-13 y descuentos. La lista con línea está en la salida.

Los comentarios dentro del código explican razones y no repiten lo que el código dice. Ejemplos: `src/core/AsistenteNormativo.ts:53`, `src/core/PrioridadCasos.ts:40` y el JSDoc de `reglasNombres` en `eslint.config.js:41-51`, que explica por qué se aceptan propiedades en snake_case.

Hay una excepción de lint sin razón escrita: `src/ui/guia/OfertaRecorrido.tsx:22` desactiva `react-hooks/exhaustive-deps` sin explicar por qué.

Por eso el estado es **Parcial**.

## 10. Pruebas unitarias

```
$ npx jest --silent 2>&1 | tail -8
Test Suites: 59 passed, 59 total
Tests:       645 passed, 645 total
```

(`bp-jest.txt`. Al empezar esta iteración eran 503 pruebas en 44 suites: `docs/ciclo-vida.md:265`.)

**Cobertura** (`docs/evaluacion/salidas/cobertura-core.txt` y `cobertura.txt`, `npx jest --coverage`):

| Alcance | Sentencias | Ramas | Funciones | Líneas |
|---|---|---|---|---|
| `src/core` | 97,28 % | 87,97 % | 98,99 % | 99,25 % |
| Global (archivos cargados por alguna prueba) | 89,66 % | 78,36 % | 91,86 % | 92,32 % |

La cifra global tiene un límite: Jest no tiene `collectCoverageFrom`, así que las pantallas de `app/` que ninguna prueba unitaria carga no cuentan. Esas pantallas se prueban con Playwright. La primera corrida completa de hoy dio 67 pruebas: 66 pasaron y 1 falló por un defecto de la prueba, que se corrigió (`e2e.txt`). La corrida final, con todos los refactors, dio 68 de 68 (`e2e-final.txt`).

Algunas pruebas usan un oráculo independiente. `tests/unit/core/plazos-50-casos.test.ts` compara 50 casos de plazos con `date-holidays` (`docs/evaluacion/plazos-50-casos.md`).

## 11. TDD

Lo digo como fue: **en la mayor parte del proyecto no apliqué TDD estricto.** Escribí las pruebas junto con el código, por criterio de aceptación.

- En el prototipo de noviembre, el commit `2beda04` ("dominio orientado a objetos en src/core con pruebas unitarias") trae juntas las clases y sus pruebas.
- Los commits `feat(HU-xx)` de esa fecha también traen código y pruebas en el mismo commit (`git log --reverse --format='%h %s' --until=2026-11-09`).
- En la historia no hay commits de prueba roja anteriores a esa fecha.

Hoy sí hice un ciclo **rojo-verde-refactor** completo en `GeneradorSolicitud`, para el criterio CA-13.2 (la solicitud exige la dirección de notificación). Los hashes son los de `main` después de integrar (`git log --oneline --grep "HU-13"`):

| Paso | Commit | Qué cambió (`git show --stat`) |
|---|---|---|
| Rojo | `f16f85c` test(HU-13): prueba roja, la solicitud exige la dirección de notificación (CA-13.2) | Solo `tests/unit/core/GeneradorSolicitud.test.ts` (+16/-3) y la salida `docs/evaluacion/tdd-rojo.txt` |
| Verde | `e386479` feat(HU-13): GeneradorSolicitud exige la dirección para recibir notificaciones | Solo `src/core/GeneradorSolicitud.ts` (+4) |
| Refactor | `3b4d7ff` refactor(HU-13): validaciones de la solicitud en funciones pequeñas y patrones con nombre | Solo `src/core/GeneradorSolicitud.ts` (+61/-30) |

La salida roja guardada (`docs/evaluacion/tdd-rojo.txt`) muestra que fallaban las dos pruebas nuevas, "dice qué falta con mensajes sencillos (CA-13.2)" y "exige la dirección para recibir notificaciones...":

```
Tests:       2 failed, 9 passed, 11 total
```

Hoy esas pruebas pasan dentro de las 645 de `bp-jest.txt`. No volví a correr la suite aislada en el commit `e386479`: el paso a verde se apoya en que el commit siguiente de pruebas y la suite completa de hoy pasan.

Por eso el estado es **Parcial**: hay un ciclo TDD real y verificable, pero no es la forma en que se construyó el resto.

## 12. Refactorización

Cada refactor va en su propio commit `refactor:` y lo hice con typecheck, lint y Jest en verde antes y después.

| Commit | Qué cambió | Cómo comprobé que no cambió el comportamiento |
|---|---|---|
| `a66b9ba` (2026-11-08) | Refinamiento del asistente verificado: raíz ligera en `NormalizadorEspanol`, crédito por norma citada y calibración sin el banco | Nuevas pruebas en `ProveedorVerificado.test.ts` y `NormalizadorEspanol.test.ts`; banco de evaluación regenerado en `docs/evaluacion/asistente.md` |
| `7e3df9c` | `ClienteApiBase` pasa a `abstract` (`src/services/PeticionApi.ts:83`) | Prueba con una subclase de prueba (`tests/unit/services/PeticionApi.test.ts:4`) |
| `e6c7617` | Funciones cortas en `ProveedorVerificado`, `Comparendo`, `ServicioCuenta` y `ProveedorVozWeb` | Huella sha256 idéntica antes y después de las decisiones de `ProveedorVerificado` sobre el banco y las preguntas verificadas (informe de refactor-calidad); la evaluación en modo verificado de hoy da las mismas cifras de precisión que el 2026-11-08 (`docs/ciclo-vida.md:272`) |
| `c70ac85` | Sin duplicados: `verificadoresRegistro` y `nuloSiNoExiste` | `tests/unit/core/DerivadorVerificador.test.ts` |
| `4e38f84` | Constantes con nombre en lugar de números mágicos | Suite completa en verde |
| `dbae4b4` | Razón explícita en 17 `catch` | Solo comentarios (13 archivos, +17 líneas) |
| `3b4d7ff` | Validaciones de la solicitud en funciones pequeñas | Las pruebas de `GeneradorSolicitud.test.ts` (11 en la corrida roja) siguen pasando dentro de las 643 de `a35bd1f` (645 después de los refactors pequeños) |
| `b71fe9e` | Nombre camelCase para el gancho de prueba de HU-04 | `npm run lint` |
| `3b5c116` | `implements` explícito en `ServicioSolicitud`, `RepositorioCasos` y `ClienteSincronizacion` | `npm run typecheck`; `contar-poo.ts` pasa de 8 a 11 implementaciones |
| `cc2edb7` | `ServicioSolicitud.crear` lanza `ErrorHuella` en vez de `Error` genérico | Prueba nueva en `tests/unit/services/ServicioSolicitud.test.ts` |
| `d191b3c` | `ValidadorRegistro.esCelularValido` reemplaza la expresión regular del celular repetida en 6 sitios (entrar, recuperar, `ServicioCuenta`, `validacion.ts` y el propio validador) | Prueba nueva en `tests/unit/core/ValidadorRegistro.test.ts` |
| `4578704` | Constante `TIEMPO_MAXIMO_ESCUCHA_MS` en la pantalla del asistente | `npm run typecheck` y `npm run lint` |
| `b0ea1be` | `LARGO_IV_BYTES` en la semilla de demostración | Suite completa en verde (645) |
| `87e6df3` | Comentario de `ParametrosJSON` corregido: ninguna clase lee `unidad_multa` | Solo comentario |

## 13. Control de versiones

Salida completa en `bp-git.txt`.

- **Total de commits.** En `a35bd1f`, `git rev-list --count HEAD` daba **86** (la cifra al cierre está en `docs/evaluacion/resumen-final.md`).
- **Convención.** Los 86 siguen el formato `tipo:` o `tipo(alcance):` (`git log --format=%s | grep -cE '^(feat|fix|docs|test|refactor|chore|style|perf|build|ci|revert)(\([^)]+\))?!?: '`). De ellos, 47 llevan además el alcance (`feat(HU-13): ...`).
- **Por tipo:** 32 feat, 21 docs, 9 test, 9 chore, 8 refactor y 7 fix.

Extracto de `git log --oneline -15`:

```
a35bd1f docs: conteos de calidad del codigo medidos con todas las ramas integradas
ced4462 docs: tercera iteracion del ciclo de vida con la implementacion final y sus mediciones
cf8f792 docs: salidas de typecheck, lint, cobertura, e2e y evaluacion del asistente en docs/evaluacion/salidas
a6c218a test: matriz de criterios, resultados e2e y evidencias de la corrida completa de la entrega final
ca15534 test(HU-13): axe revisa el detalle del comparendo, el detalle del caso y la solicitud con formulario y vista previa
037ecc4 fix: la e2e de CSP acepta navegadores sin visor de PDF, donde el blob del iframe se descarga en vez de cargarse
342b627 docs: refinamiento de HU-04, CA-07.3, descuentos de HU-11, HU-13 y HU-14 en la entrega final
8ca090e docs: historias de usuario sin criterios pospuestos; HU-04, HU-13 y HU-14 completadas en la entrega final
76f1aed feat(HU-14): el ZIP exportado incluye solicitud-audiencia.pdf generado con ServicioSolicitud cuando el caso tiene los datos completos
8338efd fix: jest ignora .claude para no chocar con los package.json de los worktrees
b71fe9e refactor: nombre camelCase para el gancho global de la e2e de HU-04 (naming-convention)
0e2f864 fix: lint y typecheck ignoran .claude, donde viven los worktrees locales
084f994 test(HU-13): e2e de CA-13.1, CA-13.2 y CA-13.3 que descarga el PDF y lo lee con pdf-parse
5af61c2 docs(HU-13): datos de la solicitud cifrados en bd.md y elementos del art. 136 que requieren revisión jurídica
f4c30ff feat(HU-13): política de datos y Acerca del prototipo declaran la cédula, la dirección y la solicitud real
```

**Lo que no cumple: commits grandes.** La historia del prototipo tiene commits muy grandes. Los cuatro mayores, por líneas agregadas (`git log --shortstat`):

| Commit | Líneas agregadas | Archivos | Contenido |
|---|---|---|---|
| `4be1b95` feat(fase-2) | 41.258 | 49 | Base normativa, sobre todo los JSON de `data/` con el texto literal de las normas |
| `cb07c25` feat(fase-1) | 25.783 | 61 | Base Expo, herramientas, sistema visual y wireframes, incluido el `package-lock.json` |
| `2beda04` feat(fase-3) | 6.667 | 57 | Todo el dominio de `src/core` con sus pruebas en un solo commit |
| `bb37d14` feat(HU-02) | 5.601 | 48 | Cuentas en el servidor con cifrado de extremo a extremo y sincronización |

Además, los 37 commits del prototipo tienen fecha del 2026-11-08 (`git log --format=%ad --date=short | sort | uniq -c`). Construí por fases y consolidé cada fase en un commit, en vez de hacer commits pequeños mientras avanzaba.

En la entrega final los commits son más pequeños y de una sola intención. Los mayores de hoy son de datos o dependencias: `f59f664`, con 3.997 líneas, casi todas de `package-lock.json`, y `b791e67`, con 1.669, sobre todo el archivo de los 50 casos de plazos.

**Etiqueta.** `git tag -l` está vacío. La v1.0.0 se crea con `git tag -a v1.0.0` al cerrar la entrega.

Por eso el estado es **Parcial**.

## 14. Calidad estática

```
$ npm run typecheck
> vozvial@1.0.0 typecheck
> tsc --noEmit
# exit: 0

$ npm run lint
> vozvial@1.0.0 lint
> eslint .
# exit: 0
```

(`bp-typecheck.txt` y `bp-lint.txt`). `tsconfig.json` usa TypeScript estricto y ESLint incluye la regla de nombres en `error` (sección 2).

**Pruebas contra producción.** La última corrida contra producción fue el 8 de noviembre de 2026: 28 de 28 después de corregir el defecto que encontró la primera corrida (`docs/evaluacion/produccion.md`). La corrida contra el despliegue del 2026-12-13 dio 27 de 28: falló CA-06.1 en modo Claude porque la llave de Anthropic de Railway responde 401; el asistente cayó al modo verificado.

---

## Pendientes que salen de esta revisión

Son cambios de código que no hice en esta tarea:

1. **Componentes largos.** Partir los componentes de React de más de 50 líneas, empezando por `NuevoComparendo` (`app/(app)/comparendo/nuevo.tsx:49`, 368 líneas) y `SeccionEvidencias` (`src/ui/caso/SeccionEvidencias.tsx:52`, 326).
2. **Archivos grandes.** Dividir `ServicioCuenta.ts` (573) y `rutas.ts` (456) por responsabilidad, por ejemplo con un servicio de recuperación aparte y rutas por recurso.
3. **JSDoc.** Agregar JSDoc a las 20 clases e interfaces de `src/core` que lo tienen pendiente (`bp-contar-jsdoc.txt`).
4. **Errores silenciosos.** Mostrar un aviso, o al menos comentar la razón, en los 3 `.catch(() => undefined)` que descartan el error. El más importante es `app/(app)/me-pararon.tsx:117`.
5. **Números mágicos.**
   - Hecho en `b0ea1be`: `LARGO_IV_BYTES` en `src/servidor/semillaDemo.ts:211`.
   - Considerar constantes para los códigos HTTP de `src/servidor/rutas.ts`.
6. **Clones.** Unificar los 2 clones finos (opciones de `fetch` y lectura de IndexedDB) y el clon de estilos de `CampoTexto` y `Casilla`.
7. **Excepción de lint.** Justificar o quitar el `eslint-disable-next-line react-hooks/exhaustive-deps` de `src/ui/guia/OfertaRecorrido.tsx:22`.
8. **Prueba de contrato.** Escribir una batería común para `ProveedorRespuesta` que corra igual contra `ProveedorVerificado`, `ProveedorLLM` (con `fetch` falso) y `ProveedorClaude` (con cliente falso).

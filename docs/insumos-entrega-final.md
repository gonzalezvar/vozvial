# Insumos para el documento de la entrega final (actividad 6)

Material para que Juan redacte el PDF de la actividad 6. Todo lo que está aquí sale de un archivo del repositorio, y cada sección dice de cuál. Las cifras son las de `docs/evaluacion/resumen-final.md` (13 de diciembre de 2026).

## 1. Enlaces

| Qué | Enlace | Estado al 2026-12-13 |
|---|---|---|
| App publicada (Railway) | https://vozvial-production.up.railway.app | En línea con la versión del 8 de noviembre. El despliegue de la versión 1.0 está pendiente: PENDIENTE-PRODUCCION. |
| Repositorio | https://github.com/gonzalezvar/vozvial | Público desde el 2026-11-08. Los commits de hoy todavía no se han subido. |
| Versión 1.0.0 | https://github.com/gonzalezvar/vozvial/releases/tag/v1.0.0 | Existirá cuando Juan cree la etiqueta `v1.0.0` y la suba. Hoy no existe. |
| Video | Pendiente | |
| Manual técnico | `README.md` del repositorio | |

## 2. Cifras finales

Fuente: `docs/evaluacion/resumen-final.md`, que cita el archivo de origen de cada cifra.

| Medida | Valor |
|---|---|
| Criterios de aceptación | 50: 49 Cumple, 1 Cumple parcialmente (CA-10.2), 0 No cumple, 0 Sin prueba |
| Pruebas unitarias (Jest) | 645 de 645 en 59 suites (commit `89340bb`) |
| Pruebas e2e (Playwright, Pixel 7) | 67 pruebas: 66 pasaron y 1 falló por un defecto de la prueba, corregido en `037ecc4`; la spec repetida dio 4 de 4. Aparte, capturas finales 1 de 1 |
| Accesibilidad (axe) | 16 pantallas sin violaciones |
| Cobertura (pruebas unitarias) | sentencias 89,66 %, ramas 78,36 %, funciones 91,86 %, líneas 92,32 %; `src/core`: 97,28 % de sentencias y 99,25 % de líneas |
| Duplicación (jscpd) | 0,26 % (1 clon de 46 líneas, estilos de interfaz) |
| Auditoría npm (`--omit=dev`) | de 24 (1 crítica, 1 alta) a 20 moderadas |
| Asistente con Claude (2026-11-08) | 40 de 40 citas pertinentes, 10 de 10 abstenciones correctas, 10 de 10 fuera de tema; p50 2203 ms y p95 7789 ms |
| Asistente en modo verificado (2026-12-13) | 0 de 40 citas pertinentes, 10 de 10 abstenciones correctas; p95 6,40 ms en local |
| Plazos | 50 de 50 casos coinciden con un oráculo independiente (`docs/evaluacion/plazos-50-casos.md`) |
| Producción | Suite de hoy: PENDIENTE-PRODUCCION. Última: 2026-11-08, 28 de 28 |
| Líneas de código (`src`, `app`, `api`, `scripts`) | 15 783 de `.ts` y 6 424 de `.tsx` (con comentarios y líneas en blanco); `docs/evaluacion/salidas/loc.txt` |
| Orientación a objetos | 101 clases (1 abstracta), 228 interfaces, 29 herencias, 11 `implements` |
| Commits | 102 en `89340bb`; ver la nota de `resumen-final.md`, sección 11 |

## 3. Fragmentos de código

Seis fragmentos copiados literalmente del archivo, con la ruta y las líneas comprobadas con `sed -n` el 2026-12-13 sobre el commit `e991dfe`. Uno por cada pilar de la POO, uno de prueba unitaria y uno de manejo de excepciones. Los de encapsulamiento, herencia, abstracción y polimorfismo son los mismos de `docs/poo.md`, con las líneas actualizadas.

### 3.1 Encapsulamiento: `src/core/ControlIntentos.ts:30-35`

```ts
export class ControlIntentos {
  readonly maxIntentos: number;
  readonly bloqueoMs: number;
  private readonly reloj: () => Date;
  private fallos = 0;
  private bloqueadoHasta: number | null = null;
```

El contador de PIN fallidos y la hora del bloqueo son `private`: ninguna pantalla los puede poner en cero. Solo cambian con `registrarFallo()` y `registrarExito()`, que aplican la regla de CA-02.3 (5 intentos, 5 minutos).

### 3.2 Herencia: `src/services/ClienteSincronizacion.ts:53-65`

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

`ClienteSincronizacion` hereda de la clase abstracta `ClienteApiBase` (llama a `super(opciones)` y usa el método `protected` `peticionJson()`) y además declara que implementa la interfaz `PuertoSincronizacion` (commit `3b5c116`).

### 3.3 Abstracción: `src/services/PeticionApi.ts:83-94`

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

`ClienteApiBase` es la única clase `abstract` de `src/` (`grep -rn "abstract " src app api`). Representa "cliente del API de VozVial" en general y no se puede instanciar; la heredan `ClienteCuentas` y `ClienteSincronizacion`.

### 3.4 Polimorfismo: `src/core/AsistenteNormativo.ts:49-60`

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

`this.proveedor` es de tipo `ProveedorRespuesta`. En ejecución puede ser `ProveedorVerificado`, `ProveedorLLM` o `ProveedorClaude`; el asistente llama `responder()` igual en los tres y aplica una sola vez la regla "ninguna respuesta sin cita".

### 3.5 Prueba unitaria: `tests/unit/core/CalculadoraPlazos.test.ts:29-39`

```ts
  it('CA-11.1: comparendo en vía del 13 nov 2026 vence el lunes 23 nov (el 16 es festivo)', () => {
    const r = calculadora.calcular({ tipo: 'via', fechaBase: fecha('2026-11-13') });
    expect(r.fechaLimite.formatoLargo()).toBe('lunes 23 de noviembre de 2026');
    expect(r.puntoPartida).toBe('dia_siguiente_evento');
    expect(r.festivosOmitidos.map((f) => f.fecha.aISO())).toEqual(['2026-11-16']);
    expect(r.explicacion).toContain(
      'Contamos desde el día siguiente al comparendo: usamos la fecha del comparendo, viernes 13 de noviembre de 2026.',
    );
    expect(r.explicacion).toContain('lunes 16 de noviembre de 2026 (Independencia de Cartagena)');
    expect(r.explicacion).toContain('Tu fecha límite es el lunes 23 de noviembre de 2026.');
  });
```

Prueba de CA-11.1 con Jest: un comparendo en vía del viernes 13 de noviembre de 2026 vence el lunes 23, porque el lunes 16 es festivo (Ley 51 de 1983) y se salta.

### 3.6 Manejo de excepciones: `src/services/ServicioSolicitud.ts:140-148`

```ts
  /** Fecha límite con los parámetros verificados. Si un parámetro no está verificado, no se incluye. */
  private plazo(comparendo: Comparendo): PlazoParaSolicitud | null {
    try {
      return this.deps.plazos.calcular(comparendo);
    } catch (error) {
      if (error instanceof ErrorParametroPlazo) return null;
      throw error;
    }
  }
```

Si un parámetro de plazo no está verificado, `CalculadoraPlazos` lanza `ErrorParametroPlazo` (o su subclase `ErrorParametroNoVerificado`). La solicitud sale sin fecha límite en vez de inventarla; cualquier otro error se relanza.

## 4. Lo formulado frente a lo entregado

Fuente: `docs/alcance-final.md` (estados: Cumplido, Parcial, Cambiado, No logrado). Allí está la evidencia y la explicación de cada fila.

### 4.1 Objetivos específicos

| # | Compromiso | Estado |
|---|---|---|
| 1 | Base de conocimiento de la Ley 769 y sus modificaciones, verificada contra textos oficiales | Parcial |
| 2 | Interfaz por voz accesible, validada con usuarios reales | Parcial |
| 3 | Asistente con un modelo de pesos abiertos y RAG en servidor propio, que cita el artículo | Cambiado |
| 4 | Registro del procedimiento: audio, fotos, ubicación y notas cifradas | Cumplido |
| 5 | Motor de plazos y descuentos en días hábiles con festivos, con alertas | Parcial |
| 6 | Generación automática de la solicitud de audiencia | Cumplido |
| 7 | Piloto con conductores en Medellín | No logrado |

### 4.2 Criterios de éxito de la formulación

| Compromiso | Estado |
|---|---|
| Transcripción de voz con al menos 90 % de precisión en adultos mayores | No logrado |
| 100 % de los artículos iguales al texto oficial | Parcial |
| 100 % de respuestas con cita y al menos 95 % correctas, con 200 preguntas | Parcial |
| Plazos de 50 casos sin error | Cumplido |
| "Me pararon" en máximo 2 toques | Cumplido |
| PDF con los datos obligatorios del art. 136 | Parcial |
| Seguridad sin vulnerabilidades críticas y ningún dato fuera del dispositivo sin autorización | Parcial |
| SUS de al menos 70 (68 en mayores de 60) | No logrado |
| Respuesta en menos de 4 s en 4G | Parcial |

### 4.3 Restricciones y cambios de alcance

| Compromiso | Estado |
|---|---|
| La formulación excluía la versión web | Cambiado |
| App Android (Expo Go) | Parcial |
| Asistente con un modelo propio en RunPod | Cambiado |
| Datos solo en el dispositivo | Cambiado |
| Notificaciones | Cambiado |
| Descuentos por pronto pago | Parcial |

Totales (`docs/alcance-final.md`, sección 5): objetivos, 2 cumplidos, 3 parciales, 1 cambiado y 1 no logrado; criterios de éxito, 2 cumplidos, 5 parciales y 2 no logrados; restricciones, 2 parciales y 4 cambiadas.

## 5. Lo que quedó como "No logrado" o "Parcial", y por qué

Resumen de las columnas de explicación de `docs/alcance-final.md` y de la matriz.

**No logrado**

- **Piloto con conductores (objetivo 7), SUS y precisión de la transcripción.** No hubo sesiones con personas: hacía falta reclutar participantes, un consentimiento conforme a la Ley 1581 y un protocolo, y el tiempo se fue en la base normativa, la app y las pruebas. Sin piloto no hay SUS ni medición de la transcripción con voces de adultos mayores; en las e2e el reconocimiento de voz está simulado.

**Parcial**

- **CA-10.2 (único criterio parcial de la matriz).** La app muestra la sanción en SMDLV con su fuente y remite a SIMIT, pero no el valor en pesos: el valor de la UVB 2026 (Resolución 3488 de 2025) no se pudo descargar y la equivalencia SMDLV a UVB no está verificada (`docs/evaluacion/matriz-criterios.md:104`).
- **Base normativa.** La verificación fue automatizada (copia por script y una segunda descarga que compara palabra por palabra). Las 35 entradas verificadas dicen "Pendiente de revision humana".
- **Interfaz por voz.** Existe y tiene pruebas automáticas, pero no se validó con usuarios reales.
- **Plazos y descuentos.** Los plazos funcionan; de los descuentos solo se muestran los porcentajes (50 %, 75 %, 100 %), porque los plazos de 5 y 20 días están en `verificado: false` (el art. 136 no dice si son días hábiles o calendario).
- **Banco del asistente.** Tiene 60 preguntas, no 200. El 95 % de aciertos solo se alcanza con Claude, medido el 2026-11-08; hoy no se pudo repetir porque la llave local responde 401.
- **PDF de la solicitud.** Lleva los datos, pero cada elemento está marcado "Requiere revisión jurídica".
- **Seguridad.** Quedan 20 vulnerabilidades moderadas en herramientas de build y prueba, el riesgo de fuerza bruta del PIN si alguien roba la base y, desde hoy, A08 en parcial: Railpack instala con `npm install` y no con `npm ci` (`docs/seguridad.md`, sección 7).
- **Tiempo de respuesta.** No se midió en 4G. Con Claude la mediana (2,2 s) queda bajo 4 s, pero el p95 (7,8 s) no.
- **Android con Expo Go.** No se probó en un dispositivo; varias funciones son solo web.

## 6. Capturas finales

Fuente: `evidencias/final/`, generadas con `e2e/capturas-finales.spec.ts` en Pixel 7, modo claro y reloj fijo en el domingo 13 de diciembre de 2026 a las 10:00 (`docs/trazabilidad.md`, sección "Capturas finales"). Datos ficticios: cuenta "Rosa Elena Prueba", comparendos que empiezan por 99 y placas TST. El micrófono, la ubicación y la foto son simulados, y el asistente responde en modo verificado.

| Archivo | Qué muestra | Historia |
|---|---|---|
| `evidencias/final/01-bienvenida.png` | Pantalla de bienvenida antes de crear la cuenta | General |
| `evidencias/final/02-registro.png` | Formulario "Crear mi cuenta" lleno: nombre, celular, PIN, confirmación y autorización de datos | HU-01 |
| `evidencias/final/02b-codigo-recuperacion.png` | "Tu código de recuperación" de 12 caracteres, con opción de escucharlo | HU-01 |
| `evidencias/final/03-entrar.png` | "Entrar" pidiendo solo el PIN, porque la cuenta está en ese navegador | HU-02 |
| `evidencias/final/04-inicio.png` | Inicio: saludo, oferta "¿Primera vez en VozVial?", botón grande "Me pararon", accesos a preguntar, mis casos, registrar comparendo, ayuda, ajustes y "Acerca del prototipo", y el aviso "VozVial informa y organiza. No reemplaza a un abogado." | HU-12 (no se ve la alerta porque el caso más urgente tiene 5 días hábiles) |
| `evidencias/final/05-asistente.png` | Respuesta del asistente a "¿Cómo pido la audiencia para impugnar el comparendo?" con su cita (art. 136), cerrada | HU-05, HU-06 |
| `evidencias/final/06-me-pararon.png` | "Me pararon" grabando (00:02) con el botón "Terminar", fecha, hora y ubicación del momento, y "Tus derechos clave": el derecho a grabar con la advertencia "Ojo: la ley no lo aclara del todo" y las citas del art. 21 de la Ley 1801 y de los arts. 135, 125 y 136 de la Ley 769 | HU-07 |
| `evidencias/final/07-evidencias.png` | Detalle del caso con tres evidencias: audio, foto y nota | HU-08 |
| `evidencias/final/08-comparendo.png` | Formulario "Registrar un comparendo" lleno a mano (número, fecha 11/12/2026, placa TST202, código C02, en la vía) | HU-09 |
| `evidencias/final/09-plazos.png` | "Tu comparendo": te quedan 5 días hábiles, vence el viernes 18 de diciembre de 2026, con la explicación del conteo y "de dónde sale" (arts. 135 y 136 y art. 2 de la Ley 769, Ley 51 de 1983); qué significa C02; cuánto cuesta en SMDLV con "Confirma el valor en SIMIT"; y "Si decides pagar" con 50 %, 75 % y 100 % | HU-10, HU-11 |
| `evidencias/final/10-mis-casos.png` | "Mis casos" ordenado por plazo: arriba el comparendo 99000000002026 ("Solicitud generada", 5 días hábiles, vence el viernes 18 de diciembre) y abajo el 99000000002027 de fotodetección ("Abierto", 10 días hábiles, vence el lunes 28 de diciembre) | HU-14 |
| `evidencias/final/11-ajustes-letra.png` | Ajustes con la letra en "Grande" | HU-04 |
| `evidencias/final/12-solicitud-pdf.png` | Solicitud de audiencia generada: formulario y vista previa con el texto del documento (el Chromium de prueba no tiene visor de PDF) | HU-13 |
| `evidencias/final/12b-solicitud-pdf-pagina-1.png` | Primera página del PDF descargado, dibujada con pdf.js | HU-13 |
| `evidencias/final/13-exportar-aviso.png` | Detalle del caso con el aviso "El archivo queda sin cifrar" y los botones "Sí, exportar" y "No, cancelar" | HU-14 |
| `evidencias/final/14-acerca.png` | Pantalla "Acerca del prototipo": qué es real y qué es simulado | Regla 5 de `CLAUDE.md` |
| `evidencias/final/15-guia-recorrido.png` | Guía "Cómo funciona VozVial" | General |

HU-03 (recuperar el acceso) no tiene captura final; sus capturas vigentes son `evidencias/CA-03.1.png` y `evidencias/CA-03.2.png`.

## 7. Cambios desde el prototipo

Fuente: `docs/trazabilidad.md`, secciones "Cambios de la segunda iteración del prototipo" y "Cambios de la entrega final".

**Prototipo, segunda iteración (8 de noviembre de 2026, ya en la versión entregada `2142cf1`):**

- Rediseño "papel y petróleo": fondo cálido, un solo color de acción, terracota para urgencias e iconos propios.
- Guía dentro de la app: recorrido de 5 pasos, oferta en el inicio, `/ayuda` y botón "Ayuda" en cada pantalla.
- Asistente con Claude: el modo verificado daba 0 de 40 citas pertinentes; Claude redacta con la base verificada y cada cita se valida.
- Base de datos cifrada en el servidor (Postgres en Railway): cuentas en varios dispositivos sin que el servidor lea los datos.
- "Mis casos" ordenado por urgencia y "Borrar todos mis datos" también en el servidor.

**Entrega final (13 de diciembre de 2026):**

- HU-13: solicitud de audiencia en PDF real, generada en el celular con pdf-lib, con la huella SHA-256 de cada prueba. Antes era una simulación con datos de ejemplo.
- CA-14.2: exportar un caso a ZIP, con aviso previo de que el archivo queda sin cifrar.
- CA-14.3: borrar un caso también en el servidor, dejando solo una marca de borrado.
- CA-07.3: "Me pararon" muestra la advertencia "Ojo: la ley no lo aclara del todo" junto al derecho a grabar.
- HU-11: tarjeta "Si decides pagar" con los porcentajes verificados del art. 136.
- HU-04: prueba e2e de los tamaños de letra (18, 22 y 26 px) y del botón "Escuchar".
- Además: plazos contra 50 casos, seguridad (auditoría, cabeceras en una clase, límite por IP corregido), refactor orientado a objetos y documentos de calidad.

Resultado en la matriz: de 42 Cumple, 1 parcial y 7 Sin prueba en el prototipo (`CHANGELOG.md:104`) a 49 Cumple, 1 parcial y 0 Sin prueba.

## 8. Datos que contradicen algo dicho antes en `docs/`

Conviene no copiar estas cifras viejas al documento, o aclararlas si se citan.

| Dónde | Qué dice | Qué es lo vigente |
|---|---|---|
| `docs/evaluacion/produccion.md:14` (8 de noviembre) | La suite local completa tenía "55 pruebas, 0 fallos" | Hoy la suite e2e tiene 67 pruebas (66 pasaron; la falla era de la prueba y se corrigió) |
| `CHANGELOG.md:104-105` (versión 0.1.0, prototipo) | Matriz 42 Cumple y 7 Sin prueba; e2e 55 de 55; unitarias 503 de 503 | Son las cifras del prototipo. Hoy: 49 Cumple, 0 Sin prueba, 645 unitarias |
| `README.md:226` y `:481`, `CHANGELOG.md:9`, `docs/calidad-iso25010.md:196` y `:432`, `docs/buenas-practicas.md:24` y `:324` | 643 pruebas unitarias | 645 desde los refactors de hoy (`cc2edb7` y `d191b3c` agregaron una prueba cada uno). Las 643 eran correctas en `a35bd1f` |
| `docs/buenas-practicas.md:27` | 86 commits | Era la cifra en `a35bd1f`; en `89340bb` son 102 |
| `docs/evaluacion/asistente.md:6` | "El modo LLM no se evaluó" | Es el informe del modo verificado. Claude sí se evaluó el mismo día, en `docs/evaluacion/asistente-claude.md` |
| `docs/evaluacion/salidas/eval-verificado.txt` | La salida dice "Informe escrito en docs/evaluacion/asistente.md" | Ese informe no se reemplazó: guarda la medición contra Railway del 8 de noviembre (nota al final del mismo archivo) |
| `docs/evaluacion/salidas/eval-claude.txt` | 61 líneas "Claude no disponible: configuracion (HTTP 401)": todas las preguntas cayeron al modo verificado | La llave de Anthropic de este computador responde 401. La corrida no mide Claude; la cifra válida es la del 2026-11-08 |
| `app/(publico)/acerca.tsx:34`, `app/(app)/inicio.tsx:55`, `app/(app)/ajustes.tsx:226` | La pantalla se titula "Acerca del prototipo" y dice "VozVial es el prototipo de un proyecto universitario" | Es la versión 1.0 de la entrega final. No se cambió el texto porque la regla 5 de `CLAUDE.md` nombra así la pantalla y las e2e la buscan por ese nombre |
| `docs/seguridad.md`, A08 (hasta hoy) | "Cubierto": instalación con `npm ci` según `vercel.json` | El despliegue es Railway con Railpack, que instala con `npm install`. A08 quedó Parcial (corregido hoy en `89340bb`) |
| `docs/historias-usuario.md:194-195` (hasta hoy) | RNF-02 "desde Vercel" y la meta de 4 s "pendiente de la PoC con el modelo en RunPod" | Railway y asistente con Claude (corregido hoy, con fila en `docs/refinamiento-historias.md`) |
| `docs/ciclo-vida.md:23` (hasta hoy) | "11 parámetros (8 verificados)" | `data/normativa/parametros.json` tiene 11 parámetros y 9 verificados desde su primer commit (`4be1b95`) |
| `docs/base-normativa.md:84` (hasta hoy) | "unas 40 preguntas frecuentes" | 49 en `data/preguntas-verificadas.json` |
| Matriz y e2e | Corridas antes de los refactors de hoy | Las e2e no se repitieron después de `3b5c116` a `87e6df3` (sin navegadores de Playwright en la sesión) |

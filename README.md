# VozVial · manual técnico (versión 1.0)

VozVial es una app web para celular, con asistente de voz, para que conductores en Colombia, en especial adultos mayores, entiendan sus derechos frente a un comparendo de tránsito. Sirve para registrar lo que pasa durante el procedimiento, calcular los plazos legales, generar la solicitud de audiencia en PDF y exportar o borrar cada caso.

- Proyecto del curso "Proyecto de software". Este repositorio contiene la **entrega final (actividad 6)**, versión 1.0.0 (`package.json`, campo `version`). Parte del prototipo funcional de la actividad 4 (2026-11-08) y del alcance formulado en la actividad 2.
- Equipo: Juan David González Varilla (líder) y un colaborador.
- App publicada: https://vozvial-production.up.railway.app · Código: https://github.com/gonzalezvar/vozvial
- Aviso que se ve en la app: "VozVial informa y organiza. No reemplaza a un abogado."
- Los cambios desde el prototipo están en [`CHANGELOG.md`](CHANGELOG.md).

## Contenido

1. [Propósito y alcance](#1-propósito-y-alcance)
2. [Arquitectura](#2-arquitectura)
3. [Estructura de carpetas](#3-estructura-de-carpetas)
4. [Requisitos, instalación e inicio rápido](#4-requisitos-instalación-e-inicio-rápido)
5. [Variables de entorno](#5-variables-de-entorno)
6. [Modelo de datos](#6-modelo-de-datos)
7. [Referencia de la API](#7-referencia-de-la-api)
8. [Seguridad y privacidad](#8-seguridad-y-privacidad)
9. [Pruebas](#9-pruebas)
10. [Despliegue en Railway](#10-despliegue-en-railway)
11. [Mantenimiento](#11-mantenimiento)
12. [Problemas comunes](#12-problemas-comunes)
13. [Documentos del proyecto](#13-documentos-del-proyecto)

## 1. Propósito y alcance

### Para qué sirve

El conductor crea una cuenta con celular y PIN, pregunta por voz o por escrito y recibe respuestas con la cita literal de la norma. Si lo paran, activa "Me pararon" para grabar audio con fecha, hora y ubicación. Después registra el comparendo con una foto (OCR en el navegador), ve la infracción explicada, la fecha límite para pedir audiencia en días hábiles y, con los datos completos, descarga la solicitud de audiencia en PDF. Todo lo personal se guarda cifrado en el celular y en el servidor.

### Cómo se evalúa

La evaluación se hace con las historias y criterios de [`docs/historias-usuario.md`](docs/historias-usuario.md). Cada criterio tiene una prueba e2e con su id en el nombre y una captura en `evidencias/`. La matriz [`docs/evaluacion/matriz-criterios.md`](docs/evaluacion/matriz-criterios.md) la genera el reporter `e2e/reporter-matriz.ts` al correr Playwright.

Resultado de la matriz del 13 de diciembre de 2026: **50 criterios: 49 Cumple, 1 Cumple parcialmente, 0 No cumple y 0 Sin prueba**.

| Módulo | Historias | Estado en la versión 1.0 |
|---|---|---|
| 1 · Cuenta y acceso | HU-01, HU-02, HU-03 | Cumple: 12 de 12. CA-02.1 se prueba también desde otro navegador limpio con celular y PIN |
| 2 · Accesibilidad | HU-04 | Cumple: 3 de 3. CA-04.1 (letra de 18, 22 y 26 px) y CA-04.2 ("Escuchar") tienen prueba desde esta versión en `e2e/hu04-accesibilidad.spec.ts`; CA-04.3 pasa axe en 16 pantallas |
| 3 · Asistente por voz | HU-05, HU-06 | Cumple: 8 de 8 |
| 4 · Me pararon y evidencias | HU-07, HU-08 | Cumple: 7 de 7. CA-07.3 muestra ahora la advertencia de revisión jurídica junto al derecho a grabar |
| 5 · Comparendo y plazos | HU-09 a HU-12 | 11 Cumple y 1 Cumple parcialmente (CA-10.2, ver abajo). Nuevo: porcentajes de pago con descuento del art. 136 (`e2e/hu11-descuentos.spec.ts`) |
| 6 · Documentos | HU-13 | Cumple: 3 de 3. La solicitud es un PDF real hecho en el celular con `pdf-lib` |
| 7 · Historial y privacidad | HU-14 | Cumple: 4 de 4. Exportar un caso a ZIP (CA-14.2) y borrar un caso en el celular y en el servidor (CA-14.3) |
| RNF-01 · Privacidad | — | Cumple: la petición al asistente solo lleva `{ pregunta }` y al servidor de datos solo llegan verificadores y datos cifrados (`e2e/rnf01-privacidad.spec.ts`) |

### Lo que no se cumple o se cumple en parte

Lo digo aquí para que nadie tenga que buscarlo:

- **CA-10.2 cumple solo en parte.** El valor de la multa en pesos no se muestra: la Resolución de MinHacienda con el valor de la UVB 2026 no se pudo descargar y `data/normativa/unidad-multa.json` la deja en `"verificado": false`. La app muestra la sanción en su unidad legal (por ejemplo, 15 SMDLV) con su fuente y fecha de consulta y remite a SIMIT. Detalle en [`docs/pendientes-verificacion.md`](docs/pendientes-verificacion.md).
- **Plazos del pago con descuento.** Los porcentajes 50, 75 y 100 están verificados, pero los plazos de 5 y 20 días no (`plazo_pago_reducido_50` y `plazo_pago_reducido_75` en `data/normativa/parametros.json` están en `verificado: false`, porque el art. 136 dice "días siguientes" sin decir si son hábiles). La app no muestra fechas de descuento.
- **RNF-03 en modo verificado no cumple:** 0 de 40 citas pertinentes (`docs/evaluacion/salidas/eval-verificado.txt`). Con Claude, que es el modo de producción, cumplió 40 de 40 el 2026-11-08 (`docs/evaluacion/asistente-claude.md`). **Hoy no pude repetir esa medición**: la llave local respondió HTTP 401 (`docs/evaluacion/salidas/eval-claude.txt`).
- **RNF-02 con Claude:** p95 de 7,8 s el 2026-11-08; la meta de 1,5 s se definió para el modo verificado (p95 de 119 ms contra Railway) y con Claude no se alcanza.
- **Vista previa del PDF (CA-13.1).** El iframe con el PDF solo se pinta en navegadores con visor de PDF. En el Chromium sin interfaz de las pruebas y en Android se ve el texto del documento con la opción de descargarlo; la e2e cubre esa variante, no el iframe.
- **Revisión jurídica pendiente:** que la solicitud tenga lo que pide el art. 136, la forma de contar días hábiles y el 9 de julio (Ley 2578 de 2026). Ver [`docs/pendientes-verificacion.md`](docs/pendientes-verificacion.md).
- **Seguridad:** quedan 20 vulnerabilidades moderadas de herramientas de prueba y build, y el riesgo de fuerza bruta fuera de línea del PIN si alguien roba la base ([`docs/seguridad.md`](docs/seguridad.md)).
- **Calidad del código:** con todo integrado quedan 38 funciones de más de 50 líneas, 6 archivos de más de 400 y 20 clases o interfaces de `src/core` sin JSDoc (sección 9).
- **Producción:** la última corrida de la suite contra producción es del 2026-11-08 (28 de 28, [`docs/evaluacion/produccion.md`](docs/evaluacion/produccion.md)). La corrida de la versión 1.0: PENDIENTE-PRODUCCION.

El alcance formulado frente al entregado está en [`docs/alcance-final.md`](docs/alcance-final.md) y la trazabilidad del prototipo al código en [`docs/trazabilidad.md`](docs/trazabilidad.md).

## 2. Arquitectura

### 2.1 Componentes

```mermaid
flowchart LR
  subgraph CEL["Navegador del celular (app web Expo)"]
    APP["app/ · pantallas Expo Router"]
    SERV["src/services/ · adaptadores del navegador"]
    CORE["src/core/ · dominio OO sin React"]
    IDB[("IndexedDB 'vozvial' · copia principal, cifrada con AES-GCM")]
    OCR["tesseract.js + modelo spa · OCR en el navegador (public/tesseract/)"]
    PDF["pdf-lib · solicitud en PDF y ZIP exportado"]
    VOZ["Web Speech API es-CO y speechSynthesis"]
  end
  subgraph RW["Railway · servidor Node (scripts/servidor-produccion.ts)"]
    SPA["dist/ · app compilada"]
    ASIS["api/asistente.ts · POST /api/asistente"]
    DATOS["src/servidor/rutas.ts · ApiDatos: cuentas, sesiones, casos, evidencias"]
    CAB["CabecerasSeguridad · CSP y cabeceras"]
  end
  PG[("Postgres · solo verificadores y datos cifrados")]
  ANT["API de Anthropic · Claude (solo con ANTHROPIC_API_KEY)"]
  GOO["Servicio de dictado de Google (solo en Chrome, al dictar)"]

  APP --> SERV --> CORE
  SERV --> IDB
  SERV --> OCR
  SERV --> PDF
  SERV --> VOZ
  VOZ -. "audio del dictado" .-> GOO
  CEL -- "HTTPS, mismo origen" --> SPA
  SERV -- "POST { pregunta }" --> ASIS
  SERV -- "verificador del PIN y datos ya cifrados" --> DATOS
  DATOS --> PG
  ASIS -- "texto de la pregunta + base verificada" --> ANT
```

- La app, la API del asistente y la API de datos se sirven desde **el mismo origen**. La CSP solo permite conectarse a `'self'` (`src/servidor/CabecerasSeguridad.ts:39`), así que la app no puede hablar con terceros.
- El OCR y el PDF corren **en el navegador**: la foto del comparendo y el PDF no salen del celular.
- `src/core/` lo comparten la app y el servidor. El servidor arma el asistente con `crearAsistenteServidor()` (`src/servidor/crearAsistenteServidor.ts:48`): con `ANTHROPIC_API_KEY` usa `ProveedorClaude`; sin ella, `crearAsistente()` de `src/core/cargarDatos.ts:59`.

### 2.2 Capas

| Capa | Carpeta | Qué hace |
|---|---|---|
| Pantallas | `app/` | Solo orquestan: leen el estado, llaman a servicios y muestran el resultado |
| Componentes | `src/ui/` | Sistema de diseño accesible (texto de 18 px o más, botones de 56 px o más, "Escuchar" y "Ayuda") |
| Estado | `src/state/` | zustand: sesión en memoria, casos, ajustes, sincronización y fábricas de servicios (`servicios.ts`) |
| Servicios | `src/services/` | Adaptadores del navegador: IndexedDB, red, voz, OCR, audio, fotos, ubicación, PDF, ZIP |
| Dominio | `src/core/` | Clases TypeScript puras: plazos, festivos, base normativa, asistente, comparendo, caso, solicitud, cifrado |
| Servidor | `src/servidor/`, `api/` | Solo en Node: ProveedorClaude, base de datos, cuentas, límites y cabeceras |

El diseño orientado a objetos (clases, interfaces, herencia, polimorfismo, encapsulamiento y los conteos medidos) está en [`docs/poo.md`](docs/poo.md).

### 2.3 Asistente: modos

`AsistenteNormativo` recibe un `ProveedorRespuesta` (interfaz en `src/core/ProveedorRespuesta.ts:43`) y aplica dos reglas con cualquier proveedor: toda respuesta lleva el aviso legal, y una respuesta sin cita, o con una cita que no coincide con la base, se convierte en abstención (`src/core/AsistenteNormativo.ts:57` y `:64`).

| Modo | Clase | Cuándo se usa | Cómo responde |
|---|---|---|---|
| Claude | `ProveedorClaude` (`src/servidor/ProveedorClaude.ts:198`) | Si el servidor tiene `ANTHROPIC_API_KEY`. Es el modo de producción | Toda la base verificada va en el `system` con caché; la salida es JSON con `tipo`, `texto` y `citas`; las citas del esquema son un `enum` de ids verificados. `ValidadorRedaccion` descarta cifras que no estén en los artículos citados, promesas, enlaces y teléfonos. Si Claude falla o se agota el cupo, responde el modo verificado con `respaldo: "<motivo>"` |
| Verificado | `ProveedorVerificado` (`src/core/ProveedorVerificado.ts:146`) | Sin llave, o como respaldo de Claude | MiniSearch con normalización de español sobre 49 preguntas verificadas; si el puntaje supera el umbral (0,85) devuelve la respuesta revisada con sus citas; si no, se abstiene. Nunca genera texto |
| LLM genérico | `ProveedorLLM` (`src/core/ProveedorLLM.ts:63`) | Solo si existen `LLM_BASE_URL` y `LLM_MODELO` y no hay llave de Anthropic. Apagado por defecto | Endpoint compatible con OpenAI; exige JSON con `citas` y se abstiene si una cita no está entre los fragmentos recuperados. No se evaluó |

Detalles del modo Claude: modelo `claude-opus-5-5` y esfuerzo `low` por defecto (`src/servidor/ProveedorClaude.ts:69` y `:71`), espera máxima de 12 s y segunda petición a los 5 s si la primera no responde (`:73` y `:76`), `max_tokens` 4000 (`:80`) y el SDK sin reintentos ni registros del cuerpo (`src/servidor/crearAsistenteServidor.ts:30-42`).

**Sin conexión.** El asistente necesita internet. Sin conexión funcionan "Me pararon", las evidencias, el comparendo, los plazos y los documentos, pero solo si la app ya estaba abierta: no hay service worker. Los recordatorios de plazos (HU-12) se ven al abrir la app; no hay notificaciones push (`expo-notifications` no está en `package.json`).

## 3. Estructura de carpetas

Verificada con `ls` el 2026-12-13:

```
app/                    pantallas (Expo Router)
  (publico)/            bienvenida, registro, codigo-recuperacion, entrar, recuperar, guia, privacidad, acerca
  (app)/                con sesión: inicio, asistente, me-pararon, ayuda, ajustes,
                        casos/ (index, [id]), comparendo/ (nuevo, [id]), solicitud/ ([id])
  +not-found.tsx        pantalla en español para rutas que no existen
api/asistente.ts        endpoint POST /api/asistente (handler estilo Vercel)
src/core/               dominio orientado a objetos, sin React (app y servidor)
src/services/           adaptadores del navegador: AlmacenCifrado, ServicioCuenta, SincronizadorCasos,
                        ClienteAsistente, ClienteCuentas, ClienteSincronizacion, ServicioOCR, ServicioSolicitud,
                        ServicioPDFSolicitud, ServicioExportacion, DescargaNavegador, GrabadorAudio...
src/state/              estado con zustand y fábricas de servicios
src/servidor/           solo servidor: ProveedorClaude, ControlConsumo, CabecerasSeguridad, IpCliente, rutas.ts,
  bd/                   conexión (pg o PGlite), migraciones y repositorios
  cuentas/              ServicioCuentasServidor y CriptoServidor (scrypt)
src/ui/                 componentes accesibles; caso/, guia/ y solicitud/ con piezas de pantallas grandes
data/                   base normativa (normativa/*.json), infracciones.json, preguntas-verificadas.json,
                        banco-evaluacion.json, calibracion-negativos.json y fuentes crudas (fuentes/)
public/tesseract/       worker, núcleo WASM y modelo en español del OCR, autoalojados
scripts/                servidores (api, e2e, producción), evaluación del asistente, semilla demo, oráculo de
                        plazos, métricas de código (contar-poo, medir-funciones, contar-jsdoc), verificar-bundle
tests/unit/             pruebas unitarias (Jest): core/, services/, servidor/, ui/
tests/fixtures/         plazos-50-casos.json generado por el oráculo
e2e/                    pruebas e2e (una por criterio), utilidades, reporter de la matriz, fixtures/ y produccion/
evidencias/             capturas de las e2e (CA-xx.y.png) y de producción (produccion/)
docs/                   historias, base normativa, ciclo de vida, evaluación, base de datos, seguridad, entregas
railway.json            build y arranque en Railway
vercel.json             alternativa para el asistente en Vercel (no probada en Vercel)
metro.config.js         ajuste de Metro para que pdf-lib cargue en el bundle web
```

## 4. Requisitos, instalación e inicio rápido

### 4.1 Requisitos

- **Node.js 22 y npm.** `package.json` declara `"engines": { "node": ">=20" }`; no hay `.nvmrc`. Railway usa Node 22 (`RAILPACK_NODE_VERSION=22`, [`docs/despliegue.md`](docs/despliegue.md)) y las mediciones de este documento se hicieron con `node --version` = v22.15.1.
- git.
- Google Chrome o Edge para el dictado por voz (Web Speech API). En Firefox no hay dictado y la app ofrece escribir.
- Para las e2e: Chromium de Playwright (`npx playwright install chromium`, una sola vez) y `flock` (viene en Linux; lo usa `scripts/build-e2e.sh`).
- Un **contexto seguro** (HTTPS o `localhost`): la app usa WebCrypto (`crypto.subtle`) y por la IP de la red local (`http://192.168…`) no se puede crear la cuenta.

### 4.2 Instalación paso a paso

```bash
git clone https://github.com/gonzalezvar/vozvial.git
cd vozvial
npm ci                              # instala exactamente lo de package-lock.json
npx playwright install chromium     # solo si vas a correr las e2e
cp .env.example .env                # opcional: ANTHROPIC_API_KEY para usar Claude
npm run build                       # compila la web a dist/ y revisa que el SDK de Anthropic no quede en ella
```

### 4.3 Arrancar

| Quieres | Comando | Abre |
|---|---|---|
| La app como en producción, asistente en modo verificado y base en memoria | `npm start` | http://localhost:4173 |
| Lo mismo con Claude (lee tu `.env`) | `set -a; . ./.env; set +a; npm start` | http://localhost:4173 |
| Con las 3 cuentas de demostración y los datos en disco | `npx tsx scripts/sembrar-demo.ts --pglite .datos-locales --sin-doc` y luego `PGLITE_DIR=.datos-locales npm start` | http://localhost:4173/entrar |
| Desarrollar con recarga en caliente | `npm run api` en una terminal y `EXPO_PUBLIC_API_URL=http://localhost:3001 npm run web` en otra | http://localhost:8081 |

- Usa `localhost`, no la IP de tu red.
- Para verla como en un celular: Chrome, DevTools (F12), "Toggle device toolbar" y Pixel 7.
- `npm start` sin `PGLITE_DIR` guarda la base en memoria: al detenerlo se borran las cuentas del servidor (las del navegador siguen en IndexedDB).
- La semilla es idempotente y calcula las fechas el día en que corre. PGlite no admite dos procesos sobre la misma carpeta: siémbrala con el servidor detenido.

Scripts de `package.json`:

| Comando | Qué hace |
|---|---|
| `npm run web` | App en el navegador con el servidor de desarrollo de Expo (puerto 8081) |
| `npm run android` | Expo Go en Android (opcional; en nativo no se graba audio ni se descarga el PDF) |
| `npm run api` | Servidor local del asistente y de la API de datos en el puerto 3001 (`scripts/servidor-api.ts`), con el mismo handler de `api/asistente.ts` |
| `npm start` | Servidor de producción (`scripts/servidor-produccion.ts`): sirve `dist/`, el asistente y la API de datos; Postgres con `DATABASE_URL`, PGlite sin ella |
| `npm run build` y `npm run build:web` | `expo export -p web` a `dist/` y luego `scripts/verificar-bundle.ts dist` |
| `npm run build:web:e2e` | El mismo build con los tiempos cortos de prueba |
| `npm run servidor:e2e` | Sirve un build ya hecho en el puerto 4173, como en producción |
| `npm run sembrar:demo -- --url-bd <url>` | Crea las 3 cuentas de demostración. También acepta `--pglite <carpeta>`, `--sin-doc` y `--solo-doc`, o lee `DATABASE_URL` |
| `npm test`, `npm run typecheck`, `npm run lint`, `npm run e2e`, `npm run eval:asistente` | Pruebas y evaluación (sección 9) |

### 4.4 Sin instalar nada

Abre https://vozvial-production.up.railway.app en el celular o en Chrome con vista móvil. Puedes crear una cuenta o entrar con una cuenta de demostración de [`docs/usuarios-demo.md`](docs/usuarios-demo.md) (datos ficticios y públicos). La versión publicada es la del último despliegue; si ya incluye la 1.0: PENDIENTE-PRODUCCION.

### 4.5 Comprobar que todo funciona

```bash
npm run typecheck && npm run lint && npm test   # tipos, estilo y 645 pruebas unitarias
npm run e2e                                     # 67 pruebas e2e; capturas en evidencias/ y matriz en docs/evaluacion/
```

### 4.6 Recorrido a mano por módulo

En la app local o publicada, en el orden de las historias. Cada criterio tiene además su prueba automática y su captura en `evidencias/CA-xx.y.png`.

| Módulo | Qué hacer | Qué debe pasar |
|---|---|---|
| 1 · Crear cuenta (HU-01) | "Crear mi cuenta": deja un campo vacío, escribe un celular de 9 dígitos y un PIN como 123456; luego llénalo bien y marca la autorización | Cada error se marca y se lee en voz alta; con datos válidos aparece el código de recuperación de 12 caracteres con "Escuchar" |
| 1 · Entrar (HU-02) | Entra con tu PIN; escribe un PIN equivocado 5 veces; deja la app quieta 10 minutos; entra desde otro navegador con celular y PIN | Entras al inicio; al quinto error se bloquea 5 minutos; la sesión se cierra por inactividad; en el otro navegador ves tus casos |
| 1 · Recuperar (HU-03) | "Olvidé mi PIN" con el código de recuperación | Pones un PIN nuevo y tus casos siguen ahí |
| 2 · Accesibilidad (HU-04) | Ajustes, tamaño de letra "Grande" y "Muy grande"; "Escuchar" en cualquier pantalla | El texto base pasa de 18 a 22 y 26 px en toda la app y se conserva al volver a entrar; la pantalla se lee en voz alta y el botón cambia a "Detener" |
| 3 · Asistente (HU-05 y HU-06) | "Preguntar": toca "Hablar" (Chrome) o escribe "¿Cuántos días tengo para pedir audiencia?"; prueba "¿Cómo hago un sancocho?" | Ves "Esto entendí" con Enviar y Corregir; la respuesta trae norma, artículo y enlace, y al tocar la cita ves el texto literal y la fecha de consulta; sin sustento se abstiene; fuera de tema lo dice |
| 3 · Sin conexión (CA-06.5) | Con la app abierta, quita el internet y entra a "Preguntar" | Avisa que el asistente necesita internet y ofrece lo que sí funciona |
| 4 · Me pararon (HU-07) | Toca "Me pararon", permite micrófono y ubicación y luego "Terminar" | Graba con contador; guarda fecha, hora y ubicación; muestra los derechos verificados con su artículo y, junto al derecho a grabar, el recuadro "Ojo: la ley no lo aclara del todo" |
| 4 · Evidencias (HU-08) | En un caso, agrega una foto y una nota | Quedan con fecha y hora; en IndexedDB (`vozvial`) todo está cifrado |
| 5 · Comparendo (HU-09 y HU-10) | "Registrar un comparendo", foto con `e2e/fixtures/comparendo-prueba.png` (datos inventados) o "Escribir los datos" | Se llenan número, fecha, placa y código; lo dudoso se resalta; un código inexistente se rechaza; el detalle explica la infracción, la sanción en SMDLV y la tarjeta "Si decides pagar" con 50, 75 y 100 % y su cita |
| 5 · Plazos (HU-11 y HU-12) | Registra un comparendo en vía o por fotodetección; entra con la cuenta demo de Rosa | Ves la fecha límite en días hábiles con festivos; en el inicio aparece "Tu plazo vence pronto" |
| 6 · Solicitud (HU-13) | En el detalle del caso, "Generar solicitud"; deja la cédula vacía y luego complétala | Sin cédula sale "Falta tu número de cédula." con "Ir a: Tu cédula"; completa, ves la vista previa y "Descargar PDF" baja `solicitud-audiencia-<numero>.pdf` |
| 7 · Mis casos (HU-14) | "Mis casos"; en un caso, "Exportar" y luego "Borrar"; en Ajustes, "Borrar todos mis datos" | Orden por urgencia; Exportar avisa que el archivo queda sin cifrar y baja `vozvial-caso-<numero>-<fecha>.zip`; Borrar quita el caso del celular y del servidor |

## 5. Variables de entorno

Ninguna es obligatoria. Sin ellas el asistente usa el modo verificado y la base es PGlite en memoria. `.env.example` lista las más comunes sin valores; `.gitignore` excluye `.env*`. Esta tabla sale de buscar `process.env` y `env.` en el código (`grep -rnoE "(process\.env|env)\.[A-Z_]{3,}" src api scripts playwright*.ts`).

### 5.1 De la app (se fijan al compilar)

Expo reemplaza las `EXPO_PUBLIC_*` **al compilar**: hay que definirlas antes de `expo export` o `expo start`.

| Variable | Para qué | Por defecto | Dónde se lee |
|---|---|---|---|
| `EXPO_PUBLIC_API_URL` | Origen del API, sin barra final. En desarrollo, `http://localhost:3001`; en producción se deja vacía (mismo origen) | vacío | `src/services/ClienteAsistente.ts:27`, `src/services/PeticionApi.ts:49` |
| `EXPO_PUBLIC_BLOQUEO_MS` | Bloqueo tras 5 PIN incorrectos (CA-02.3) | 300000 (5 min) | `src/state/configuracion.ts:17` |
| `EXPO_PUBLIC_INACTIVIDAD_MS` | Tiempo sin actividad antes de cerrar la sesión (CA-02.4) | 600000 (10 min) | `src/state/configuracion.ts:18` |
| `EXPO_PUBLIC_PBKDF2_ITERACIONES` | Iteraciones de PBKDF2 del PIN y de las claves | 600000 | `src/state/configuracion.ts:19` |

Los valores cortos (3 s, 5 s y 1000 iteraciones) se usan **solo** en el build de e2e (`scripts/build-e2e.sh` y `npm run build:web:e2e`).

### 5.2 Del asistente (servidor)

| Variable | Para qué | Por defecto | Dónde se lee |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | Activa el modo Claude. Nunca va en el build de la app ni con prefijo `EXPO_PUBLIC_` | sin valor (modo verificado) | `src/servidor/ProveedorClaude.ts:226` |
| `ASISTENTE_MODO` | Si vale `verificado`, apaga Claude aunque exista la llave | sin valor | `src/servidor/ProveedorClaude.ts:228` |
| `ANTHROPIC_MODELO` | Modelo de Claude | `claude-opus-5-5` | `src/servidor/ProveedorClaude.ts:234` |
| `ASISTENTE_ESFUERZO` | `low`, `medium`, `high`, `xhigh` o `max` | `low` | `src/servidor/ProveedorClaude.ts:229` |
| `ASISTENTE_TIMEOUT_MS` | Espera máxima de Claude antes de responder con el modo verificado | 12000 | `src/servidor/ProveedorClaude.ts:230` |
| `ASISTENTE_REINTENTO_MS` | Si Claude no respondió en este tiempo, lanza una segunda petición igual. `0` lo apaga | 5000 | `src/servidor/ProveedorClaude.ts:231` |
| `ASISTENTE_LIMITE_MINUTO` | Preguntas por minuto por IP en modo Claude (después, 429) | 10 | `src/servidor/ControlConsumo.ts:87` |
| `ASISTENTE_LIMITE_DIA` | Preguntas por día por IP en modo Claude | 100 | `src/servidor/ControlConsumo.ts:88` |
| `ASISTENTE_LIMITE_GLOBAL_DIA` | Consultas a Claude por día en todo el servidor (después, modo verificado) | 300 | `src/servidor/ControlConsumo.ts:89` |
| `LLM_BASE_URL`, `LLM_MODELO` | Activan el modo LLM genérico (las dos son necesarias) | sin valor | `src/core/ProveedorLLM.ts:115-116` |
| `LLM_API_KEY` | Se manda como `Authorization: Bearer …` | sin valor | `src/core/ProveedorLLM.ts:122` |
| `LLM_TIMEOUT_MS` | Espera máxima del LLM | 15000 | `src/core/ProveedorLLM.ts:118` |

### 5.3 De la API de datos (servidor)

Todas se leen en `configuracionDesdeEntorno()` de `src/servidor/configuracion.ts`.

| Variable | Para qué | Por defecto | Línea |
|---|---|---|---|
| `DATABASE_URL` | Postgres. En Railway, `${{Postgres.DATABASE_URL}}`. Sin ella, PGlite | sin valor (PGlite) | `:53` |
| `PGLITE_DIR` | Carpeta donde PGlite guarda los datos. Sin ella, en memoria | sin valor | `:68` |
| `SECRETO_SERVIDOR` | Secreto de 16 caracteres o más para la sal falsa de celulares no registrados (`openssl rand -hex 32`). Si falta, se deriva de `DATABASE_URL` | derivado | `:54-65` |
| `BLOQUEO_CUENTA_MS` | Bloqueo de la cuenta en el servidor tras 5 fallos | 300000 | `:72` |
| `ITERACIONES_AUTENTICACION` | Iteraciones PBKDF2 del verificador que se anuncian a celulares sin cuenta | 600000 | `:73` |
| `ITERACIONES_MINIMAS` | Mínimo de iteraciones aceptado al registrar. El valor bajo existe por el build de e2e; en Railway conviene 600000 | 1000 | `:74` |
| `SESION_HORAS` | Duración del token de sesión | 168 (7 días) | `:75` |
| `LIMITE_PETICIONES_MINUTO` | Peticiones por minuto por IP en registro, sesión, recuperación, parámetros y borrar cuenta | 30 | `:76` |
| `MAX_BYTES_EVIDENCIA` | Tamaño máximo por evidencia | 8 MB | `:77` |
| `CUOTA_CUENTA_BYTES` | Espacio por cuenta | 100 MB | `:79` |
| `SCRYPT_N` | Costo de scrypt (potencia de 2, mínimo 1024) | 32768 | `:81` |
| `CONFIAR_PROXY` | `1` toma la IP de la última entrada de `X-Forwarded-For` | `1` si existe `RAILWAY_ENVIRONMENT` | `:80` |

### 5.4 De los servidores y las pruebas

| Variable | Para qué | Por defecto | Dónde se lee |
|---|---|---|---|
| `PORT` | Puerto del servidor | 3001 (`npm run api`) y 4173 (`npm start`) | `scripts/servidor-api.ts:8`, `scripts/servidor-e2e.ts:13` |
| `E2E_PUERTO`, `E2E_DIST` | Puerto y carpeta de build de una suite e2e aislada | 4173 y `dist` | `playwright.config.ts:4-5` |
| `E2E_URL_BASE` | Despliegue contra el que corre la suite de producción | la URL de Railway | `playwright.produccion.config.ts:5` |
| `CI` | Prohíbe `test.only` y da un reintento | sin valor | `playwright.config.ts:13-14` |
| `PLAYWRIGHT_BROWSERS_PATH` | (de Playwright) carpeta de navegadores, útil si ya tienes un Chromium descargado | `~/.cache/ms-playwright` | Playwright |

## 6. Modelo de datos

La copia principal está en el celular (IndexedDB). Si el servidor responde, cada cambio se sube **ya cifrado** a Postgres para poder entrar desde otro celular. El servidor no tiene la clave de datos: no puede leer el nombre, la cédula, la dirección, los casos ni las evidencias. El protocolo completo está en [`docs/bd.md`](docs/bd.md).

### 6.1 En el celular (IndexedDB `vozvial`, versión 2)

Stores definidos en `src/services/AlmacenCifrado.ts:70-75`:

| Store | Qué guarda | Cómo |
|---|---|---|
| `cuenta` | Hash del PIN, sales, claves envueltas, perfil, intentos fallidos | PIN solo como PBKDF2-SHA256 de 600 000 iteraciones con sal de 16 bytes (`src/core/DerivadorPBKDF2.ts:2` y `:4`). La clave de datos AES-GCM de 256 bits se guarda dos veces envuelta: con el PIN y con el código de recuperación. Nombre y celular cifrados (`perfilCifrado`) |
| `casos` | `{ id, iv, datos, actualizadoEn }` | `datos` es el JSON del `Caso` cifrado con AES-GCM e IV de 12 bytes (`src/core/GestorClaves.ts:29`) |
| `evidencias` | `{ id, casoId, iv, datos }` con índice `casoId` | Audio, fotos y notas en binario cifrado |
| `borrados` | `{ id, actualizadoEn }` | Marca de un caso borrado, sin datos, para que el borrado llegue a los otros celulares |

Fuera de IndexedDB: la clave de datos abierta vive solo en memoria mientras la sesión está abierta (`src/state/sesion.ts`), y el tamaño de letra va en `localStorage` (`vozvial.ajustes`), en claro porque no es un dato personal.

### 6.2 Dentro del `Caso` (siempre cifrado)

El `Caso` (`src/core/Caso.ts`) lleva fecha, ubicación, estado, comparendo, metadatos de evidencias, hechos y los datos del conductor para la solicitud (`DatosConductor`, `src/core/Caso.ts:33-40`): nombre, **cédula**, celular, **dirección para notificaciones**, correo y ciudad. No hay tabla ni columna para ellos: viajan dentro de `casos.datos`, cifrados con AES-GCM en el celular. El PDF de la solicitud no se sube y la huella SHA-256 de cada evidencia se calcula al generarlo, sin guardarse.

### 6.3 En el servidor (Postgres, o PGlite en local)

Migración versionada `esquema_inicial` en `src/servidor/bd/migraciones.ts:14-67`; corre al arrancar y es idempotente (tabla de control `migraciones`, `:74-80`).

| Tabla | Columnas | En claro | Cifrado o protegido |
|---|---|---|---|
| `cuentas` | `id`, `celular` (único), `sal_auth`, `iteraciones_auth`, `verificador_pin`, `verificador_codigo`, `clave_envuelta_pin`, `clave_envuelta_codigo`, `perfil_cifrado`, `creada_en`, `intentos_fallidos`, `bloqueada_hasta` | Celular (es el usuario), sal, iteraciones, contadores y fechas | Verificadores con scrypt N=2^15, r=8, p=1 (`src/servidor/cuentas/CriptoServidor.ts:18`); claves envueltas y perfil con AES-GCM |
| `sesiones` | `token_hash`, `cuenta_id`, `creada_en`, `expira_en` | Fechas | Solo el SHA-256 del token |
| `casos` | `cuenta_id`, `id`, `iv`, `datos`, `actualizado_en`, `borrado` | Id, fecha y marca de borrado | `datos`: el JSON del `Caso` con AES-GCM (incluye cédula, dirección y hechos) |
| `evidencias` | `cuenta_id`, `id`, `caso_id`, `iv`, `datos` (bytea), `mime`, `tamano`, `actualizado_en` | Tipo de archivo y tamaño | Contenido con AES-GCM |

Todas las consultas de casos y evidencias filtran por `cuenta_id`, que es parte de la llave primaria. Al borrar una cuenta, `ON DELETE CASCADE` borra sus sesiones, casos y evidencias. Cuando dos versiones de un caso chocan, gana la más reciente (`src/core/ResolvedorSincronizacion.ts`).

## 7. Referencia de la API

Todo lo sirve el mismo servidor: `scripts/servidor-produccion.ts` importa `scripts/servidor-e2e.ts`, que es también el servidor de las pruebas e2e. Las rutas `/api/*` que no existen responden `404 {"error":"no_encontrado"}` (`scripts/servidor-e2e.ts:36-42`).

### 7.1 `POST /api/asistente`

Handler en `api/asistente.ts:83-114`, ejecutado por `scripts/adaptador-vercel.ts`.

- **Cuerpo:** `Content-Type: application/json` y exactamente `{ "pregunta": "<texto>" }`, de 1 a 500 caracteres (`MAX_CARACTERES_PREGUNTA`, `src/core/AsistenteNormativo.ts:11`). Cualquier otro campo se rechaza.
- **Respuesta 200** (`RespuestaAsistente`, `src/core/ProveedorRespuesta.ts:25-40`):

```json
{
  "tipo": "respuesta | abstencion | fuera_de_tema",
  "texto": "…",
  "citas": [{ "id": "L769-2002-art136", "norma": "…", "articulo": "…", "titulo": "…",
              "textoLiteral": "…", "urlFuente": "…", "fechaConsulta": "…" }],
  "sugerencia": "… (solo en abstención)",
  "puntaje": 0.0,
  "modo": "verificado | llm | claude",
  "aviso": "VozVial informa y organiza. No reemplaza a un abogado.",
  "preguntaId": "PV-… (solo modo verificado)",
  "modelo": "… (solo modo claude)",
  "respaldo": "tiempo_agotado | limite | servidor | red | configuracion | salida_invalida (si Claude no respondió)"
}
```

| Código | `error` | Cuándo | Dónde |
|---|---|---|---|
| 400 | `json_invalido` | El cuerpo dice ser JSON y no lo es | `scripts/adaptador-vercel.ts:44`, `api/asistente.ts:38` |
| 400 | `cuerpo_invalido` | El cuerpo no es un objeto | `api/asistente.ts:42` |
| 400 | `campos_no_permitidos` | Trae algo más que `pregunta` | `api/asistente.ts:48` |
| 400 | `pregunta_vacia` | Falta la pregunta o está vacía | `api/asistente.ts:52` |
| 400 | `pregunta_muy_larga` | Más de 500 caracteres | `api/asistente.ts:56` |
| 405 | `metodo_no_permitido` | Otro método que no sea POST (con `Allow: POST`) | `api/asistente.ts:86-89` |
| 413 | `cuerpo_muy_grande` | Cuerpo de más de 16 KB | `scripts/adaptador-vercel.ts:7` y `:25` |
| 415 | `tipo_no_soportado` | `Content-Type` distinto de `application/json` | `api/asistente.ts:91-93` |
| 429 | `demasiadas_preguntas` | Solo en modo Claude, tope por IP superado (con `Retry-After`) | `api/asistente.ts:100-104` |
| 500 | `error_interno` | Falla inesperada; el mensaje no trae detalles que puedan contener la pregunta | `api/asistente.ts:109-111` |

### 7.2 API de cuentas y datos cifrados

Clase `ApiDatos` en `src/servidor/rutas.ts:135`. Todas las respuestas JSON llevan `Cache-Control: no-store` (`:58-63`). Los errores tienen la forma `{ "error": "<codigo>", "mensaje": "<texto sencillo>", ...extra }` (`:65-71`). Las rutas marcadas [sesión] exigen `Authorization: Bearer <token>` (`:119-123` y `:322-327`). Las marcadas [límite] cuentan contra `LIMITE_PETICIONES_MINUTO` por IP (`:234-237`).

| Método y ruta | Cuerpo | Éxito | Errores propios | Código |
|---|---|---|---|---|
| `GET /api/cuentas/parametros?celular=` [límite] | — | `200 {salAuth, iteraciones}` (sal falsa estable si no hay cuenta) | `400` | `:246-250` |
| `POST /api/cuentas` [límite] | `{celular, salAuth, iteraciones, verificadorPin, verificadorCodigo, claveEnvueltaPin, claveEnvueltaCodigo, perfilCifrado}` | `201 {token, expiraEn}` | `409 ya_existe` | `:252-267` |
| `POST /api/sesiones` [límite] | `{celular, verificador}` | `200 {token, expiraEn, claveEnvueltaPin, claveEnvueltaCodigo, perfilCifrado}` | `401 credenciales_invalidas {intentosRestantes}`, `423 bloqueada {msRestantes}` con `Retry-After` | `:269-279` |
| `DELETE /api/sesiones` | — (token opcional) | `204` | — | `:281-286` |
| `POST /api/recuperacion/clave` [límite] | `{celular, verificadorCodigo}` | `200 {claveEnvueltaCodigo, perfilCifrado}` | `401 codigo_invalido` | `:288-297` |
| `POST /api/recuperacion` [límite] | `{celular, verificadorCodigo, verificadorPin, claveEnvueltaPin}` | igual que `POST /api/sesiones` | `401 codigo_invalido` | `:299-310` |
| `DELETE /api/cuenta` [sesión] [límite] | `{verificadorPin}` | `204` (borra cuenta, sesiones, casos y evidencias) | `401 credenciales_invalidas` | `:312-320` |
| `GET /api/casos[?desde=ISO]` [sesión] | — | `200 {casos: [...], ahora}` (incluye marcas de borrado) | — | `:335-339` |
| `DELETE /api/casos` [sesión] | — | `200 {borrados}` | — | `:341-345` |
| `GET /api/casos/:id` [sesión] | — | `200 {id, iv, datos, actualizadoEn, borrado}` | `404 no_encontrado` | `:350-354` |
| `PUT /api/casos/:id` [sesión] | `{iv, datos, actualizadoEn}` | `200 {aplicado, actual}` (`aplicado: false` si el servidor ya tenía una versión más reciente) | — | `:356-366` |
| `DELETE /api/casos/:id[?actualizadoEn=]` [sesión] | — | `200 {aplicado, actual}` (deja la marca de borrado y borra sus evidencias) | — | `:368-372` |
| `GET /api/evidencias` [sesión] | — | `200 {evidencias: [{id, casoId, iv, mime, tamano, actualizadoEn}]}` | — | `:381-385` |
| `GET /api/evidencias/:id` [sesión] | — | `200` binario cifrado con cabeceras `X-VozVial-Caso`, `X-VozVial-IV`, `X-VozVial-Mime`, `X-VozVial-Actualizado` | `404 no_encontrado` | `:388-399` |
| `PUT /api/evidencias/:id` [sesión] | binario cifrado + esas cuatro cabeceras | `200 {aplicado, actual}` | `404 caso_no_encontrado`, `400 vacia`, `413 muy_grande {maxBytes}`, `413 cuota_excedida` | `:401-418` |
| `DELETE /api/evidencias/:id` [sesión] | — | `200 {borrada}` | — | `:420-423` |

Errores comunes a todas las rutas:

| Código | `error` | Cuándo | Código |
|---|---|---|---|
| 400 | `json_invalido` | El cuerpo no es JSON | `src/servidor/rutas.ts:107-111` |
| 400 | `datos_invalidos {campo}` | Un campo no pasa la validación de `src/servidor/validacion.ts` | `src/servidor/rutas.ts:194` |
| 401 | `no_autorizado` | Ruta [sesión] sin token válido o vencido | `src/servidor/rutas.ts:325` |
| 404 | `no_encontrado` | Ruta o recurso inexistente | `src/servidor/rutas.ts:205` y `:229` |
| 405 | `metodo_no_permitido` | Método no admitido en `/api/casos` o `/api/evidencias` | `src/servidor/rutas.ts:346`, `:374`, `:382`, `:425` |
| 413 | `muy_grande {maxBytes}` | JSON de más de 1 MB o evidencia de más de `MAX_BYTES_EVIDENCIA` | `src/servidor/rutas.ts:76-79` y `:87-92` |
| 429 | `limite_peticiones` | Tope por IP superado (con `Retry-After`) | `src/servidor/rutas.ts:236` |
| 500 | `error_interno` | Falla inesperada, sin detalles | `src/servidor/rutas.ts:195` |
| 503 | `bd_no_disponible` | La base no arrancó; la app y el asistente siguen funcionando | `src/servidor/rutas.ts:448-450` |

## 8. Seguridad y privacidad

Resumen. El informe completo, con la auditoría de dependencias y la lista tipo OWASP Top 10 (2021), está en [`docs/seguridad.md`](docs/seguridad.md).

- **PIN:** nunca se guarda ni viaja. En el celular, PBKDF2-SHA256 con 600 000 iteraciones y sal de 16 bytes. Al servidor viaja un verificador derivado del PIN con otra sal, que no abre la clave de datos; el servidor le aplica scrypt y compara en tiempo constante (`src/servidor/cuentas/CriptoServidor.ts:63`).
- **Cifrado de extremo a extremo:** perfil, casos (con cédula y dirección) y evidencias se cifran en el celular con AES-GCM de 256 bits. El servidor solo guarda lo cifrado.
- **Sesiones:** el servidor guarda el SHA-256 del token (`src/servidor/cuentas/CriptoServidor.ts:89`); vencen a las 168 horas.
- **Bloqueo y límites:** 5 intentos fallidos bloquean 5 minutos, en el celular y en el servidor. 30 peticiones por minuto por IP en las rutas de cuenta. Detrás del proxy de Railway la IP es la **última** entrada de `X-Forwarded-For` (`src/servidor/IpCliente.ts`); antes era la primera, que escribe el cliente, y así se saltaba el límite (corregido en `c0b5c2e`).
- **No revela si un celular existe:** sal falsa estable para celulares sin cuenta (HMAC con `SECRETO_SERVIDOR`, `src/servidor/cuentas/CriptoServidor.ts:76`) y la misma respuesta para celular inexistente y PIN incorrecto. Límite: el registro sí responde `409 ya_existe`.
- **Cabeceras** desde una sola clase, `CabecerasSeguridad` (`src/servidor/CabecerasSeguridad.ts:31-45` para la CSP): `default-src 'self'`, `script-src 'self' 'wasm-unsafe-eval'` (sin `blob:`), `frame-src 'self' blob:` para la vista previa del PDF, `object-src 'none'`, `frame-ancestors 'none'`, HSTS de un año, `Cross-Origin-Opener-Policy`, y `Permissions-Policy` con micrófono, cámara y ubicación solo para el propio origen. Una prueba comprueba que `vercel.json` tenga las mismas.
- **Lo que viaja al asistente:** solo `{ "pregunta": "<texto>" }`. Si el servidor tiene `ANTHROPIC_API_KEY`, ese texto (junto con la base normativa, que es pública) se reenvía a Anthropic. No viajan nombre, cédula, ubicación, audio ni la IP del celular. El servidor no registra el texto de las preguntas ni de las respuestas.
- **La llave de Anthropic no llega a la app:** `scripts/verificar-bundle.ts` corre al final de `npm run build` y falla si el build contiene marcadores del SDK, `sk-ant-` o `<articulos>` (`scripts/verificar-bundle.ts:13` y `:15`).
- **Dictado por voz:** en Chrome, el reconocimiento del navegador manda el audio a Google. Es opcional (siempre se puede escribir) y se declara en la app.
- **OCR y PDF:** corren en el navegador; la foto y el PDF no salen del celular.
- **Exportar:** el ZIP exportado **no está cifrado**. La app lo advierte antes de descargarlo y `LEEME.txt` lo repite.
- **Sin terceros:** no hay analítica ni scripts externos.
- **Riesgos que acepto y declaro:** el PIN tiene 10⁶ combinaciones y, con la base robada, se puede probar fuera de línea contra la clave envuelta; PBKDF2 y scrypt lo hacen más lento, no lo impiden. Quedan 20 vulnerabilidades moderadas de `npm audit --omit=dev` (glob y minimatch, de jest y `@expo/fingerprint`) que solo se corrigen con cambios que rompen (`docs/evaluacion/auditoria-npm.txt`). El código de recuperación no bloquea la cuenta (solo el límite por IP). No hay verificación del celular por SMS.

## 9. Pruebas

### 9.1 Cómo correrlas

| Qué | Comando | Resultado en |
|---|---|---|
| Tipos | `npm run typecheck` | consola |
| Estilo y nombres | `npm run lint` (ESLint 9 con `@typescript-eslint/naming-convention` en error) | consola |
| Unitarias | `npm test` (Jest, tres proyectos: `core` y `servidor` en Node, el resto con `jest-expo`) | consola |
| Una sola prueba | `npx jest tests/unit/core/CalculadoraPlazos.test.ts` | consola |
| Cobertura | `npx jest --coverage --coverageReporters=text-summary --coverageReporters=json-summary --coverageReporters=text` | `coverage/` |
| E2E completa | `npm run e2e` (Playwright, Pixel 7, Chromium). Compila con tiempos cortos y levanta el servidor con PGlite en memoria | `evidencias/`, `docs/evaluacion/matriz-criterios.md`, `docs/evaluacion/resultados-e2e.json` |
| E2E aislada | `bash scripts/e2e-aislado.sh <nombre> <puerto> [specs]`, por ejemplo `bash scripts/e2e-aislado.sh hu13 4201 e2e/hu13-solicitud.spec.ts`. Usa `dist-<nombre>` y su propio puerto | igual |
| Accesibilidad | `npx playwright test e2e/axe.spec.ts` (axe con `wcag2a` y `wcag2aa`) | `docs/evaluacion/axe-reporte.md` |
| Contra producción | `npx playwright test -c playwright.produccion.config.ts` (no crea cuentas) | `docs/evaluacion/produccion.md`, `evidencias/produccion/` |
| Matriz sin correr pruebas | `npx tsx scripts/matriz-desde-resultados.ts` | `docs/evaluacion/matriz-criterios.md` |
| Asistente, modo verificado | `npm run eval:asistente` | `docs/evaluacion/asistente.md` |
| Asistente contra un servidor | `npm run eval:asistente -- --url <origen>/api/asistente` | igual |
| Asistente con Claude | `npm run eval:asistente -- --claude` (gasta créditos; requiere `ANTHROPIC_API_KEY`) | `docs/evaluacion/asistente-claude.md` |
| Plazos, 50 casos | `npx tsx scripts/generar-casos-plazos.ts` (regenera el archivo del oráculo) y `npx jest tests/unit/core/plazos-50-casos.test.ts` | `tests/fixtures/plazos-50-casos.json`, `docs/evaluacion/plazos-50-casos.md` |
| Métricas POO | `npx tsx scripts/contar-poo.ts [carpeta]` (por defecto `src`) | consola |
| Funciones y archivos largos | `npx tsx scripts/medir-funciones.ts [carpetas]` (por defecto `src` y `app`) | consola |
| JSDoc faltante | `npx tsx scripts/contar-jsdoc.ts [carpeta]` (por defecto `src/core`) | consola |
| Duplicados | `npx --yes jscpd@4 src --min-lines 8 --reporters console` (jscpd no está en `package.json`: `npx` lo descarga la primera vez) | consola |
| Bundle sin secretos | `npx tsx scripts/verificar-bundle.ts dist` | consola |

Notas:
- Si tienes `npm start` corriendo en el puerto 4173, Playwright lo reutilizaría sin los tiempos cortos de prueba: deténlo o usa `E2E_PUERTO` y `E2E_DIST`.
- Para la e2e completa con Claude real: `set -a; . ./.env; set +a` y luego `ASISTENTE_LIMITE_MINUTO=1000 ASISTENTE_LIMITE_DIA=10000 E2E_PUERTO=4181 E2E_DIST=dist-claude npx playwright test`.
- Lo simulado en e2e, declarado en cada prueba y en "Acerca del prototipo": el reconocimiento de voz, `speechSynthesis` (el Chromium de prueba no tiene voces), el micrófono y la cámara falsos de Chromium, la ubicación, el reloj en plazos y recordatorios y la falta de conexión.
- La lógica de dominio se escribió con pruebas; el ciclo TDD más reciente está en tres commits de HU-13: prueba roja `f16f85c` (salida en `docs/evaluacion/tdd-rojo.txt`: "Tests: 2 failed, 9 passed, 11 total"), implementación `e386479` y refactor `3b4d7ff`.

### 9.2 Cifras actuales (13 de diciembre de 2026, sobre `main` integrado)

Salidas guardadas en `docs/evaluacion/salidas/`.

| Medición | Resultado | Fuente |
|---|---|---|
| `npm run typecheck` | exit 0 | `typecheck.txt` |
| `npm run lint` | exit 0 | `lint.txt` |
| Unitarias | 645 de 645 en 59 suites | `cobertura.txt`, `bp-jest.txt` |
| Cobertura global | sentencias 89,66 %, ramas 78,36 %, funciones 91,86 %, líneas 92,32 % | `cobertura.txt` |
| Cobertura de `src/core` | 97,28 %, 87,97 %, 98,99 % y 99,25 % | `cobertura-core.txt` |
| E2E completa | 67 pruebas: 66 pasan y 1 falla | `e2e.txt` |
| E2E de seguridad tras corregir la prueba que fallaba | 4 de 4 | `e2e-seguridad-reintento.txt` |
| axe | 16 pantallas, 0 violaciones de cualquier nivel | `e2e-axe.txt`, `docs/evaluacion/axe-reporte.md` |
| Matriz | 49 Cumple, 1 Cumple parcialmente, 0 No cumple, 0 Sin prueba | `docs/evaluacion/matriz-criterios.md` |
| Plazos frente al oráculo | 50 de 50 casos (53 de 53 pruebas) | `docs/evaluacion/plazos-50-casos.md` |
| Asistente, modo verificado | citas pertinentes 0/40, abstenciones 10/10, fuera de tema 10/10; p50 3,98 ms y p95 6,40 ms en local | `eval-verificado.txt` |
| Asistente con Claude | no medido hoy (HTTP 401). Último válido, 2026-11-08: 40/40, 10/10, 10/10; p50 2,2 s y p95 7,8 s | `eval-claude.txt`, `docs/evaluacion/asistente-claude.md` |
| RNF-02 contra Railway | p95 119 ms (2026-11-08) | `docs/evaluacion/asistente.md` |
| Suite contra producción | última corrida 2026-11-08: 28 de 28. Versión 1.0: PENDIENTE-PRODUCCION | `docs/evaluacion/produccion.md` |
| `npm audit --omit=dev` | de 24 (1 crítica, 1 alta) a 20 moderadas | `docs/evaluacion/auditoria-npm.txt` |
| POO (`contar-poo`, `src`, 134 archivos) | 101 clases, 1 abstracta, 228 interfaces, 29 herencias entre clases (27 de errores propios), 11 entre interfaces, 11 `implements`, 332 miembros `private`, 4 `protected`, 225 `readonly`, 115 `static` | `bp-contar-poo.txt` |
| Funciones (`medir-funciones`, `src` y `app`) | 1440 funciones en 157 archivos; 38 de más de 50 líneas y 6 archivos de más de 400 | `bp-medir-funciones.txt` |
| JSDoc en `src/core` | clases 36/43, interfaces 69/82; 20 sin JSDoc | `bp-contar-jsdoc.txt` |
| Duplicados (jscpd) | `src` con 8 líneas: 1 clon de 46 líneas (0,26 %), en `src/ui/CampoTexto.tsx` y `Casilla.tsx`; `src/core` y `src/services` con 5 líneas: 2 clones, 11 líneas (0,12 %) | `bp-jscpd-detalle.txt`, `bp-jscpd-core-services-5.txt` |

Sobre la prueba e2e que falló: "seguridad: con la CSP … el iframe del PDF" esperaba que el iframe cargara el PDF, y eso solo pasa con visor de PDF. En el navegador de las pruebas el blob se descarga. Era un defecto de la prueba, no de la app; lo corregí en `037ecc4` y la spec pasó 4 de 4.

Sobre el navegador: las e2e de hoy no corrieron con el Chromium que descarga `npx playwright install`, porque no estaba en la máquina. Usé un `chrome-headless-shell` 156 que ya estaba en `~/.cache/puppeteer`, enlazado con `PLAYWRIGHT_BROWSERS_PATH`. Con `npx playwright install chromium` la suite usa el suyo.

Más detalle sobre buenas prácticas y calidad en [`docs/buenas-practicas.md`](docs/buenas-practicas.md) y [`docs/calidad-iso25010.md`](docs/calidad-iso25010.md).

## 10. Despliegue en Railway

Publicado en https://vozvial-production.up.railway.app. Último despliegue documentado: 2026-11-08 ([`docs/despliegue.md`](docs/despliegue.md), [`docs/evaluacion/produccion.md`](docs/evaluacion/produccion.md)). Despliegue de la versión 1.0: PENDIENTE-PRODUCCION.

- **`railway.json`:** builder `RAILPACK`, `buildCommand: npm run build` (`expo export -p web` más `verificar-bundle`), `startCommand: npm start` (`scripts/servidor-produccion.ts`), `healthcheckPath: /` con 120 s y reinicio `ON_FAILURE`.
- **Servicios del proyecto `vozvial`:** `vozvial` (la app: sirve `dist/` como SPA, `/api/asistente` y la API de datos en el mismo origen, con `CabecerasSeguridad`; corre las migraciones al arrancar) y `Postgres` (alcanzado por red interna con `DATABASE_URL`).
- **Variables del servicio `vozvial`:** `DATABASE_URL=${{Postgres.DATABASE_URL}}`, `SECRETO_SERVIDOR`, `RAILPACK_NODE_VERSION=22` y, para el modo Claude, `ANTHROPIC_API_KEY`. Recomiendo además `ITERACIONES_MINIMAS=600000`. Los valores no van en el repositorio.
- **`.railwayignore`** deja fuera `node_modules/`, `dist*/`, `evidencias/`, `docs/`, `data/fuentes/`, `e2e/`, `tests/`, resultados de pruebas y `.env*`.
- **Redesplegar:** `railway up --ci -m "<resumen>"` desde la raíz.

Desde cero en otra cuenta (CLI instalada y `railway login`):

```bash
railway init
railway add --database postgres
railway up --ci -m "primer despliegue"
railway variable set 'DATABASE_URL=${{Postgres.DATABASE_URL}}' --service vozvial
railway variable set RAILPACK_NODE_VERSION=22 --service vozvial
openssl rand -hex 32 | railway variable set SECRETO_SERVIDOR --stdin --service vozvial
railway variable set ANTHROPIC_API_KEY --stdin --service vozvial   # opcional: pega la llave y Ctrl+D
railway domain
railway ssh --service vozvial -- npx tsx scripts/sembrar-demo.ts --sin-doc   # cuentas demo, opcional
```

- El nombre del servicio (`vozvial`) es el que Railway le asigne; revísalo con `railway status`. Cada `railway variable set` sin `--skip-deploys` redespliega.
- `--sin-doc` es necesario en Railway porque `docs/` no se sube. Para regenerar solo `docs/usuarios-demo.md` sin tocar ninguna base: `npx tsx scripts/sembrar-demo.ts --solo-doc`.
- Después de desplegar: `npx playwright test -c playwright.produccion.config.ts` y anotar el resultado en `docs/evaluacion/produccion.md`.
- **Vercel** quedó como alternativa solo para el asistente (`vercel.json` y la función `api/asistente.ts`); no sirve la API de datos y no se ha probado en Vercel.

## 11. Mantenimiento

### 11.1 Actualizar la base normativa

Regla del proyecto: ningún artículo, plazo, código de infracción ni valor de multa entra a la app si no se copió de una fuente oficial. Procedimiento completo en [`docs/base-normativa.md`](docs/base-normativa.md).

1. Descarga el texto de la fuente oficial y guarda el archivo crudo en `data/fuentes/` con su suma SHA-256 (`SHA256SUMS-*.txt`), para poder responder "¿de dónde sale esto?".
2. Agrega o edita la entrada en `data/normativa/<norma>.json` con `id`, `norma`, `articulo`, `titulo`, `texto_literal` (copiado, no resumido), `modificado_por`, `resumen_sencillo`, `url_fuente`, `fecha_consulta`, `temas`, `verificado`, `verificado_por` y `notas`.
3. Si hay duda, deja `"verificado": false` con la razón en `notas`. `BaseNormativa` descarta toda entrada que no tenga `verificado: true`, texto literal y fuente (`src/core/BaseNormativa.ts:76`). Si la duda es jurídica, escribe "Requiere revisión jurídica: …" en `notas`: el asistente y "Me pararon" la muestran como advertencia.
4. Un archivo nuevo de `data/normativa/` se registra en `ARCHIVOS_NORMATIVA` (`src/core/cargarDatos.ts:22-30`).
5. Si cambian días o porcentajes, edita `data/normativa/parametros.json`. `ParametrosPlazos` se niega a calcular con un parámetro no verificado (`src/core/ParametrosPlazos.ts:101`).
6. Si una respuesta del modo verificado depende del artículo, revisa `data/preguntas-verificadas.json`.
7. Comprueba: `npm test`, `npm run eval:asistente` (que no bajen las abstenciones correctas) y, con llave, `npm run eval:asistente -- --claude`. Deja la entrada en `docs/pendientes-verificacion.md` si algo queda sin verificar.

### 11.2 Festivos de cada año

No hay que escribir festivos a mano. `FestivosColombia` (`src/core/FestivosColombia.ts:119`) los calcula para cualquier año desde 1984:

- Las fechas fijas de la Ley 51 de 1983 y cuáles se trasladan al lunes están en la tabla `FIJAS` (`src/core/FestivosColombia.ts:86-100`).
- Jueves y Viernes Santo, Ascensión, Corpus Christi y Sagrado Corazón se calculan desde el Domingo de Pascua (`MOVILES`, `:103-109`), con el algoritmo gregoriano anónimo (`domingoDePascua`, `:132`). Ese cálculo es propio de la app, no sale de la norma.
- El 9 de julio (Ley 2578 de 2026) queda "en revisión" y no se cuenta (`ReglaNueveDeJulio`, `:58`). Cambiarlo a `'fijo'` o `'trasladable'` requiere decisión con revisión jurídica.

```ts
// src/core/FestivosColombia.ts:86-90
const FIJAS: readonly { mes: number; dia: number; nombre: string; trasladable: boolean }[] = [
  { mes: 1, dia: 1, nombre: 'Año Nuevo', trasladable: false },
  { mes: 1, dia: 6, nombre: 'Reyes Magos', trasladable: true },
  { mes: 3, dia: 19, nombre: 'San José', trasladable: true },
  { mes: 5, dia: 1, nombre: 'Día del Trabajo', trasladable: false },
```

Cada año, compara con el oráculo independiente (`date-holidays`, ya en `devDependencies`). Este comando lo corrí el 2026-12-13:

```bash
ANIO=2027 npx tsx -e "import Holidays from 'date-holidays'; import { FestivosColombia } from './src/core/FestivosColombia'; const anio = Number(process.env.ANIO); const app = new FestivosColombia().festivosDelAnio(anio).map((f) => f.fecha.aISO()); const oraculo = new Holidays('CO').getHolidays(anio).filter((h) => h.type === 'public').map((h) => h.date.slice(0, 10)); console.log(anio, 'app:', app.length, 'oráculo:', oraculo.length, 'solo app:', app.filter((d) => !oraculo.includes(d)), 'solo oráculo:', oraculo.filter((d) => !app.includes(d)));"
```

Salida para 2026, 2027 y 2028: la app da 18 festivos y el oráculo 20. "Solo app" sale vacío. "Solo oráculo" trae dos días por año: el Domingo de Pascua (2026-04-05, 2027-03-28, 2028-04-16), que es domingo y no cambia ningún plazo, y un lunes de julio (2026-07-13, 2027-07-12, 2028-07-10) que la app deja en revisión. Cualquier otra diferencia es un error que hay que investigar antes de tocar el código. Para los plazos completos: `npx tsx scripts/generar-casos-plazos.ts` y `npx jest tests/unit/core/plazos-50-casos.test.ts`; el oráculo se niega a generar casos que toquen el 9 de julio o su lunes siguiente (`DIAS_SIN_DECIDIR`, `scripts/generar-casos-plazos.ts:45`).

### 11.3 Valor anual de la unidad de multa (UVB)

- La unidad legal sale del art. 313 de la Ley 2294 de 2023 (verificado). El valor en pesos de cada año lo fija una resolución de MinHacienda.
- Hoy `data/normativa/unidad-multa.json` guarda la conclusión para 2026 (`valor_pesos: 12110`) con `"verificado": false`, porque la Resolución 3488 de 2025 no se pudo descargar. `data/normativa/parametros.json` repite el dato en `unidad_multa` con `valor_pesos: null`.
- La pantalla muestra pesos **solo** si la infracción tiene `valor_referencia` (`{ pesos, vigencia, fuente }`) en `data/infracciones.json` (`src/core/CatalogoInfracciones.ts:13-17`; pantalla en `app/(app)/comparendo/[id].tsx:317`). Hoy todas lo tienen en `null`.
- Para cada nuevo año: descarga la resolución, agrega su entrada verificada en `unidad-multa.json`, actualiza `conclusion` y `parametros.json` (`unidad_multa`) y, solo entonces, llena `valor_referencia` de cada infracción con la tabla de equivalencias de MinTransporte. Corre `npx jest tests/unit/core/CatalogoInfracciones.test.ts` y la e2e de HU-10.

### 11.4 Agregar un proveedor de respuesta

El asistente depende de la interfaz, no de un proveedor concreto (`src/core/ProveedorRespuesta.ts:42-47`, copiado tal cual):

```ts
/** Contrato común de los proveedores: modo verificado (MiniSearch), modo LLM y Claude. */
export interface ProveedorRespuesta {
  readonly modo: ModoAsistente;
  responder(pregunta: string): Promise<RespuestaAsistente>;
}
```

Pasos:

1. Agrega el nombre del modo al tipo `ModoAsistente` (`src/core/ProveedorRespuesta.ts:15`).
2. Crea la clase. Si solo usa `fetch` y la base, va en `src/core/`; si usa un SDK de servidor, en `src/servidor/` (nada de la app puede importarla).
3. Toda cita debe salir de `BaseNormativa` y no del texto del modelo. Si algo falla, devuelve `crearAbstencion()` o delega en un `ProveedorVerificado` de respaldo, como hace `ProveedorClaude`.
4. Conéctala en `crearProveedor()` (`src/core/cargarDatos.ts:51-57`) o en `crearAsistenteServidor()` (`src/servidor/crearAsistenteServidor.ts:48`), activada por una variable de entorno y apagada por defecto.
5. Agrega pruebas en `tests/unit/` y mide con `npm run eval:asistente`.

Ejemplo mínimo (ilustrativo, no está en el repositorio): un proveedor que se abstiene siempre.

```ts
import { crearAbstencion, type ProveedorRespuesta, type RespuestaAsistente } from './ProveedorRespuesta';

export class ProveedorSiempreAbstiene implements ProveedorRespuesta {
  readonly modo = 'verificado' as const;

  async responder(_pregunta: string): Promise<RespuestaAsistente> {
    return crearAbstencion(this.modo, 0);
  }
}
```

`AsistenteNormativo` vuelve a validar las citas y agrega el aviso legal con cualquier proveedor, así que un proveedor nuevo no puede saltarse esas reglas.

## 12. Problemas comunes

| Síntoma | Causa y solución |
|---|---|
| "No se pudo crear la cuenta" o error de `crypto.subtle` | La app se abrió por IP o por HTTP. Usa `http://localhost:…` o el enlace HTTPS |
| El asistente responde siempre con las mismas 49 respuestas o se abstiene mucho | No hay `ANTHROPIC_API_KEY` en el proceso del servidor: carga el `.env` con `set -a; . ./.env; set +a` antes de `npm start` o `npm run api` |
| El log dice "Claude no disponible: configuracion (HTTP 401)" | La llave no es válida o venció. El servidor responde en modo verificado; renueva la llave |
| La app en `npm run web` no encuentra el asistente | Falta `EXPO_PUBLIC_API_URL=http://localhost:3001` y `npm run api` en otra terminal |
| `EADDRINUSE` al arrancar | El puerto está ocupado: `PORT=4180 npm start` |
| La semilla falla con PGlite | El servidor está abierto sobre la misma carpeta: detenlo y vuelve a sembrar |
| Al recargar la página pide el PIN otra vez | Es a propósito: la clave de datos vive solo en memoria |
| `npm run e2e` falla en muchas pruebas a la vez | Reutilizó un `npm start` del puerto 4173: deténlo o usa `E2E_PUERTO` |
| Playwright: "Executable doesn't exist … chromium_headless_shell" | Falta `npx playwright install chromium`, o apunta `PLAYWRIGHT_BROWSERS_PATH` a una carpeta con ese navegador |
| La pantalla de la solicitud se cae con "Cannot destructure property '__extends'" | Metro tomó otro `tslib` para pdf-lib: revisa que `metro.config.js` siga en la raíz y limpia la caché con `npx expo start -c` |
| No se ve el PDF en la vista previa | El navegador no tiene visor de PDF (Android, Chromium sin interfaz). Usa "Descargar PDF" |
| El ZIP exportado no trae `solicitud-audiencia.pdf` | Al caso le faltan datos de la solicitud (cédula, dirección, ciudad, organismo o hechos); `LEEME.txt` dice cuáles |
| ESLint o Jest revisan miles de archivos de `.claude/` | Ya están ignorados (`eslint.config.js`, `tsconfig.json`, `jest.config.js`); si aparecen, revisa que no se hayan quitado esos ignores |
| Railway: "No se pudo sembrar: ENOENT … usuarios-demo.md" | Falta `--sin-doc`: `docs/` no se sube a Railway |

## 13. Documentos del proyecto

| Archivo | Contenido |
|---|---|
| [`docs/entregas/`](docs/entregas/README.md) | Índice de las entregas del curso (actividades 2, 4 y 6) |
| [`docs/poo.md`](docs/poo.md) | Programación orientada a objetos: clases, interfaces y los cuatro pilares con evidencia |
| [`docs/buenas-practicas.md`](docs/buenas-practicas.md) | Buenas prácticas con evidencia (nombres, funciones, DRY, SOLID, excepciones, pruebas, TDD, commits) |
| [`docs/calidad-iso25010.md`](docs/calidad-iso25010.md) | Calidad según ISO/IEC 25010:2023 |
| [`docs/trazabilidad.md`](docs/trazabilidad.md) | Del prototipo (actividad 4) al código |
| [`docs/alcance-final.md`](docs/alcance-final.md) | Alcance formulado (actividad 2) frente a entregado |
| [`docs/seguridad.md`](docs/seguridad.md) | Auditoría de dependencias, cabeceras, límites, cifrado, secretos y OWASP Top 10 |
| [`docs/historias-usuario.md`](docs/historias-usuario.md) | Historias y criterios de aceptación (lo que se evalúa) |
| [`docs/ciclo-vida.md`](docs/ciclo-vida.md) | Las seis etapas del ciclo de vida en cada iteración |
| [`docs/refinamiento-historias.md`](docs/refinamiento-historias.md) | Cambios a historias y criterios, con su motivo |
| [`docs/base-normativa.md`](docs/base-normativa.md) | Procedimiento de la base normativa y tablas de festivos y plazos |
| [`docs/pendientes-verificacion.md`](docs/pendientes-verificacion.md) | Lo no verificado y las decisiones jurídicas pendientes |
| [`docs/bd.md`](docs/bd.md) | Base de datos, cifrado de extremo a extremo, protocolo y rutas |
| [`docs/despliegue.md`](docs/despliegue.md) | Pasos para publicar en Railway (y la alternativa en Vercel) |
| [`docs/usuarios-demo.md`](docs/usuarios-demo.md) | Cuentas de demostración con datos ficticios |
| [`docs/evaluacion/`](docs/evaluacion/) | Matriz, axe, asistente (verificado y con Claude), plazos de 50 casos, producción, auditoría npm y `salidas/` con las salidas de cada comando |
| [`CHANGELOG.md`](CHANGELOG.md) | Cambios por versión |
| `evidencias/` | Capturas de cada criterio (`CA-xx.y.png`), páginas del PDF de la solicitud y capturas de producción |
| `.env.example` | Variables que se pueden definir en local, sin valores |

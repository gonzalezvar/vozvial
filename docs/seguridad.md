# Seguridad básica de VozVial

Revisión hecha el 13 de diciembre de 2026 sobre la rama de la entrega final. Cada afirmación lleva su evidencia: archivo y línea, comando o commit. Lo que no alcancé a corregir queda escrito con su motivo.

## 1. Auditoría de dependencias (npm audit)

Corrí `npm audit --omit=dev` antes y después de corregir. La salida completa está en `docs/evaluacion/auditoria-npm.txt`.

| Momento | `npm audit --omit=dev` | `npm audit` (incluye desarrollo) |
|---|---|---|
| Antes | 24 (1 baja, 21 moderadas, 1 alta, 1 crítica) | 38 (1 baja, 30 moderadas, 6 altas, 1 crítica) |
| Después de `npm audit fix` | 20 moderadas | 29 (24 moderadas, 5 altas) |

### Lo que corregí

Apliqué `npm audit fix` sin `--force`, dos veces (commit `f59f664`). No cambió `package.json`. Solo actualizó `package-lock.json` dentro de los rangos que ya estaban declarados. Con eso quedaron resueltas:

- `cross-spawn` (crítica);
- `ws` (alta);
- `node-forge`;
- `terser`.

Después del cambio pasaron:

- `npm run typecheck`, `npm run lint` y `npx jest` (46 suites, 514 pruebas);
- `npx expo export -p web --output-dir dist-seguridad` seguido de `npx tsx scripts/verificar-bundle.ts dist-seguridad` (salida en la sección 6).

### Lo que queda y por qué lo acepto

- **`glob` y `minimatch` (moderadas, 20 en `--omit=dev`).** Todas vienen de dos lugares:
  - Jest. npm lo cuenta como de producción porque `expo-router` declara `@testing-library/react-native` como dependencia par, y esta arrastra `jest`. Se ve con `npm ls jest --omit=dev`: `expo-router@58.0.30 > @testing-library/react-native@14.1.0 > jest@30.5.2`.
  - `@expo/fingerprint`, una herramienta de la línea de comandos de Expo.

  Ninguno de los dos se ejecuta en el servidor (`scripts/servidor-e2e.ts` no los importa) y ninguno entra al bundle del navegador. Los avisos hablan de patrones de glob maliciosos, y en VozVial esos patrones los escribe el equipo, nunca un usuario. Por eso no hay una ruta explotable.

  La corrección automática exige `--force` e instala `jest@30.4.2` o `expo@52.0.49`, que son cambios que rompen. También probé overrides puntuales (`glob@>=10 <14.0.6 → ^14.0.9`, `minimatch@>=7 <11.0.8 → ^11.0.13`). npm los aplicó a medias y `npm ls` marcó paquetes como `invalid`, así que los descarté y volví al lockfile anterior.
- **`tar`, `@fastify/busboy`, `path-to-regexp` 6.1.0 y `ajv` (altas y moderadas, solo en desarrollo).** Vienen de `@vercel/node` y de `eslint` (`npm ls tar @fastify/busboy path-to-regexp ajv`):
  - `@vercel/node` solo se usa en `scripts/adaptador-vercel.ts` para los tipos y el despliegue antiguo en Vercel;
  - en Railway el servidor es `scripts/servidor-produccion.ts`.

  Ninguno corre en producción ni recibe datos de usuarios. El `path-to-regexp` que sí está en producción es el de `serve-handler`, en la versión 3.3.0, que no está en el rango vulnerable (4.0.0 a 6.2.2).

## 2. Cabeceras de seguridad

### Cómo estaban

Las cabeceras ya existían en `vercel.json` y `scripts/servidor-e2e.ts` las leía de ese archivo para aplicarlas en Railway y en e2e. Les faltaban tres cosas:

1. `frame-src`. Al no estar definida, se aplicaba `default-src 'self'` y se bloqueaba el iframe con `blob:` que va a usar la vista previa del PDF de la solicitud.
2. `Cross-Origin-Opener-Policy`.
3. Una prueba unitaria propia.

### Qué cambié (commit `094d14b`)

- Creé la clase `CabecerasSeguridad` en `src/servidor/CabecerasSeguridad.ts`, que ahora es la única fuente de verdad:
  - `scripts/servidor-e2e.ts:18` la crea y `scripts/servidor-e2e.ts:29` la aplica a todas las respuestas, de la app y del API;
  - `vercel.json` tiene las mismas cabeceras, y la prueba "vercel.json tiene exactamente las mismas cabeceras que el servidor" de `tests/unit/servidor/CabecerasSeguridad.test.ts` falla si se desincronizan.
- Agregué `frame-src 'self' blob:` (`src/servidor/CabecerasSeguridad.ts:40`) para el iframe del PDF.
- Mantuve `object-src 'none'` (`src/servidor/CabecerasSeguridad.ts:41`). Lo comprobé con Google Chrome: el visor de PDF integrado abre dentro del iframe con `blob:` aunque `object-src` sea `'none'`. La prueba e2e lo verifica cuando se corre con Chrome (`e2e/seguridad-cabeceras.spec.ts:52`). Por eso la vista previa debe usar `<iframe>` y no `<object>` ni `<embed>`.
- Quité `blob:` de `script-src` (`src/servidor/CabecerasSeguridad.ts:33`). La app no lo usaba: tesseract.js carga su worker desde un archivo propio con `workerBlobURL: false` (`src/services/ServicioOCR.ts`), y la suite e2e completa pasó sin él (ver abajo).
- Agregué `Cross-Origin-Opener-Policy: same-origin`.
- Agregué a `Permissions-Policy` `payment=()`, `usb=()` y `browsing-topics=()`.

### Cabeceras finales

| Cabecera | Valor | Para qué sirve |
|---|---|---|
| `X-Content-Type-Options` | `nosniff` | El navegador no adivina el tipo de un archivo. |
| `X-Frame-Options` | `DENY` | Nadie puede incrustar la app en un iframe (navegadores antiguos). |
| `Referrer-Policy` | `no-referrer` | No se filtra la URL al abrir enlaces externos. |
| `Permissions-Policy` | `microphone=(self), camera=(self), geolocation=(self), payment=(), usb=(), browsing-topics=(), interest-cohort=()` | Micrófono, cámara y ubicación solo para el propio origen. |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | Solo HTTPS durante un año (`HSTS_MAX_AGE_SEGUNDOS`, `src/servidor/CabecerasSeguridad.ts:16`). |
| `Cross-Origin-Opener-Policy` | `same-origin` | Otra pestaña abierta por un enlace no puede controlar la ventana de VozVial. |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self' blob: data:; frame-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'` | Todo se carga del mismo origen, sin `eval` ni scripts en línea. |

Lo que la CSP permite, y por qué:

- **`'wasm-unsafe-eval'`**: tesseract.js compila WebAssembly.
- **`worker-src blob:`**: workers creados por la propia app.
- **`blob:` en `img-src` y `media-src`**: fotos y audios de evidencias que se descifran en el celular.
- **`style-src 'unsafe-inline'`**: react-native-web inyecta estilos en tiempo de ejecución. Es un riesgo aceptado, porque los estilos en línea no ejecutan código y `script-src` no admite `'unsafe-inline'`.

### Pruebas

- **Unitarias**: `tests/unit/servidor/CabecerasSeguridad.test.ts`, con 7 pruebas. Revisan cada cabecera, que la CSP no tenga `'unsafe-eval'`, `'unsafe-inline'` ni `blob:` en `script-src`, que ninguna directiva admita otros dominios, que `vercel.json` coincida con la clase y, sobre un servidor HTTP real, que cada cabecera llegue en la respuesta.
- **e2e**: `e2e/seguridad-cabeceras.spec.ts`, con 4 pruebas:
  1. Las cabeceras llegan en `/bienvenida` y en `/api/cuentas/parametros` (línea 36).
  2. Con la CSP activa, la app carga, `WebAssembly.compile` funciona, un worker desde `blob:` responde y un iframe con un PDF en `blob:` navega al blob, sin ninguna violación de CSP ni en la página ni en el iframe (línea 50).
  3. La `Permissions-Policy` deja usar `getUserMedia`, `MediaRecorder` (graba bytes de audio) y `geolocation`, y bloquea `payment` (línea 90).
  4. Una página de otro origen que intenta incrustar VozVial termina en la página de error del navegador (`frame-ancestors`, línea 127).
- **Que no rompí la app**: corrí la suite e2e completa contra un build local con las cabeceras nuevas y pasaron las 59 pruebas. Entre ellas están las de OCR (CA-09.x), fotos y audio de evidencias (CA-08.x, CA-07.4), ubicación (CA-07.2) y axe (CA-04.3).

  Límite de esta verificación: en esta máquina no están descargados los navegadores de Playwright (`~/.cache/ms-playwright` no existe). Por eso corrí las e2e con el Google Chrome del sistema, usando una configuración temporal que no subí al repositorio y que solo agregaba `channel: 'chrome'` al proyecto `pixel7`. El comando fue `E2E_DIST=dist-seguridad E2E_PUERTO=4797 npx playwright test -c <config temporal>`. El resto de la configuración es la de `playwright.config.ts`.

## 3. Límites de peticiones

- **API de datos.** `LimitadorPeticiones` (`src/servidor/LimitadorPeticiones.ts`) usa ventana fija por clave `cubeta|ip` y permite 30 peticiones por minuto por defecto (`src/servidor/configuracion.ts:17`, leído en `:76`). Se aplica en el método `limitar` de `src/servidor/rutas.ts:234`, que llama cada ruta (por ejemplo `:247`). Si se pasa el límite, responde 429 con `Retry-After`.
- **Asistente.** `ControlConsumo` (`src/servidor/ControlConsumo.ts:26`) permite 10 preguntas por minuto y 100 por día por IP, más un cupo global de 300 al día. Solo cuenta en modo Claude (`api/asistente.ts:135`) y está probado en `tests/unit/servidor/ControlConsumo.test.ts`.
- **Intentos de PIN.** Son 5 intentos fallidos por cuenta y luego un bloqueo de 5 minutos (`src/core/ControlIntentos.ts:23-24`). El servidor responde 423 cuando la cuenta está bloqueada (`src/servidor/cuentas/ServicioCuentasServidor.ts:121`).

### Fallo que encontré y corregí (commit `c0b5c2e`)

Detrás del proxy de Railway, la API de datos tomaba la **primera** entrada de `X-Forwarded-For`, y esa la escribe el propio cliente. Bastaba con cambiarla en cada petición para saltarse el límite por IP. El asistente ya usaba la última entrada, que es la que agrega el proxy.

Para corregirlo:

- Creé `ipCliente` (`src/servidor/IpCliente.ts:11`) y la uso en las dos APIs (`src/servidor/rutas.ts:234` y `api/asistente.ts:74`).
- Escribí la prueba de integración "detrás del proxy, cambiar la primera IP de X-Forwarded-For no salta el límite" (`tests/unit/servidor/bd/ApiDatos.test.ts:419`). La corrí contra el código anterior y falló (`Expected: 429, Received: 200`). Con la corrección pasa.
- Agregué las pruebas unitarias de `tests/unit/servidor/IpCliente.test.ts`.

El bloqueo por cuenta ya limitaba el ataque a un solo celular, pero no a muchos celulares a la vez.

## 4. Validación de entradas

- **Validadores.** `src/servidor/validacion.ts` valida cada campo antes de usarlo, y si algo no cumple lanza el error propio `ErrorValidacion` (línea 6):
  - celular colombiano de 10 dígitos (línea 35);
  - verificador de 32 bytes (línea 43) y sal de 16 bytes (línea 47);
  - iteraciones entre un mínimo y 10 000 000 (línea 51);
  - IV de 12 bytes y tamaño máximo de los datos cifrados (líneas 72 y 77);
  - ids con alfabeto corto (línea 82), instantes ISO recortados a "ahora" (línea 88) y tipo MIME de audio o imagen (línea 98).
- **Tamaño del cuerpo.** El servidor corta la lectura cuando se pasa del máximo y responde 413 (`src/servidor/rutas.ts:74-92`). El máximo es 1 MB para JSON y 8 MB por evidencia, con una cuota de 100 MB por cuenta (`src/servidor/configuracion.ts:18-20`).
- **Token de sesión.** El token Bearer tiene formato fijo (`src/servidor/rutas.ts:121`).
- **Asistente.** Solo acepta `Content-Type: application/json` (415 si no, `api/asistente.ts:92`), solo el campo `pregunta` (`api/asistente.ts:48`) y como máximo 500 caracteres (`src/core/AsistenteNormativo.ts:11`).
- **SQL.** Todas las consultas usan parámetros (`$1`, `$2`…), por ejemplo `src/servidor/bd/RepositorioSesiones.ts:8`. No hay SQL armado con plantillas: `grep -n '\${' src/servidor/bd/*.ts` no encuentra ninguna consulta interpolada.

## 5. Cifrado

- **PIN local.** Se guarda como PBKDF2-SHA256 con 600 000 iteraciones (`src/core/DerivadorPBKDF2.ts:2` y `:40`) y sal de 16 bytes (`src/core/DerivadorPBKDF2.ts:4`). La clase es `ServicioCredenciales`.
- **Datos.** Casos y evidencias se cifran con AES-GCM de 256 bits (`src/core/GestorClaves.ts:55`) y un IV aleatorio de 12 bytes en cada cifrado (`LARGO_IV_BYTES`, `src/core/GestorClaves.ts:29`; uso en `:130`).
  - La clave de datos va envuelta con una clave derivada del PIN por PBKDF2 (`src/core/GestorClaves.ts:69`).
  - `AlmacenCifrado` cifra cada caso antes de guardarlo en IndexedDB (`src/services/AlmacenCifrado.ts:114`).
- **Servidor.** Nunca recibe el PIN, sino un verificador PBKDF2 (`src/core/DerivadorVerificador.ts:21`).
  - Al verificador le aplica scrypt con N = 2^15, r = 8 y p = 1, con sal propia (`src/servidor/cuentas/CriptoServidor.ts:18` y `:47-50`), y lo compara en tiempo constante (`src/servidor/cuentas/CriptoServidor.ts:63`).
  - Para un celular que no existe hace un trabajo ficticio equivalente y devuelve una sal falsa estable (HMAC con el secreto del servidor, `src/servidor/cuentas/CriptoServidor.ts:68` y `:76`). Así no revela quién tiene cuenta.
  - De las sesiones guarda solo el SHA-256 de un token aleatorio de 32 bytes (`src/servidor/bd/RepositorioSesiones.ts:3` y `src/servidor/cuentas/CriptoServidor.ts:21`, `:85` y `:89`).
- **Riesgo que queda (no corregido).** El PIN tiene 6 dígitos (`src/core/ValidadorRegistro.ts:127`), es decir, un millón de combinaciones, y el servidor guarda la clave de datos envuelta con el PIN (`clave_envuelta_pin`, `src/servidor/bd/migraciones.ts:26`). Quien robe la base de datos puede probar todos los PIN fuera de línea. Las 600 000 iteraciones lo hacen más lento, pero no lo impiden. Contra ataques en línea el bloqueo por intentos sí funciona.
  - Para cerrarlo haría falta un "pimiento" del servidor o un protocolo como OPAQUE, y no lo alcancé a implementar.
  - El código de recuperación sí tiene unos 59 bits de azar (`src/core/CodigoRecuperacion.ts:6`).
- **Observación.** El servidor acepta registros con un mínimo de 1000 iteraciones (`src/servidor/configuracion.ts:16`) porque el build de e2e las usa. La app real usa 600 000. Un cliente modificado solo podría debilitar su propia cuenta. Se puede subir en Railway con `ITERACIONES_MINIMAS`.

## 6. Secretos

- **Llave de Anthropic.** Solo la lee el servidor, desde el entorno (`src/servidor/ProveedorClaude.ts:226`). No hay ninguna variable `EXPO_PUBLIC_` con secretos.
- **Logs.** No imprimen secretos ni preguntas:
  - el servidor solo informa el tipo de base y de dónde salió el secreto (`scripts/servidor-e2e.ts:25`);
  - los errores de la API de datos muestran solo el nombre del error (`src/servidor/rutas.ts:439`);
  - el asistente responde 500 sin detalles (`api/asistente.ts:111`).
- **Bundle.** `scripts/verificar-bundle.ts` busca en el build web los marcadores `@anthropic-ai`, `api.anthropic.com`, `anthropic-version`, `sk-ant-`, `ANTHROPIC_API_KEY` y `<articulos>` (líneas 9-16). `npm run build:web` lo ejecuta siempre. Lo ejecuté sobre el build final:

```
$ npx expo export -p web --output-dir dist-seguridad
$ npx tsx scripts/verificar-bundle.ts dist-seguridad
Build revisado: 6 archivos .js sin rastros del SDK de Anthropic ni del prompt del servidor.
```

## 7. Lista tipo OWASP Top 10 (2021)

| Punto | Estado | Evidencia |
|---|---|---|
| A01 Control de acceso roto | Cubierto | Cada consulta de datos filtra por `cuenta_id` (`src/servidor/bd/RepositorioDatosCifrados.ts:68` y `:75`). Las sesiones se buscan por hash del token y vencen (`src/servidor/bd/RepositorioSesiones.ts:18`). Prueba: `tests/unit/servidor/bd/ApiDatos.test.ts`. |
| A02 Fallos criptográficos | Parcial | PBKDF2 600 000, AES-GCM 256, scrypt y HSTS (sección 5). Queda el riesgo de fuerza bruta fuera de línea del PIN si se roba la base (sección 5). |
| A03 Inyección | Cubierto | SQL con parámetros (sección 4). Validación de cada campo (`src/servidor/validacion.ts`). CSP sin `eval` ni scripts en línea (`src/servidor/CabecerasSeguridad.ts:33`). |
| A04 Diseño inseguro | Parcial | Cifrado de extremo a extremo y servidor que no puede leer los datos (`docs/bd.md`). La debilidad del PIN corto frente a la base robada es de diseño. |
| A05 Configuración insegura | Cubierto | Cabeceras de la sección 2 con prueba unitaria y e2e. Sin listado de directorios (`scripts/servidor-e2e.ts:49`). Errores sin detalles internos (`src/servidor/rutas.ts:439`). |
| A06 Componentes vulnerables | Parcial | `npm audit fix` aplicado (commit `f59f664`). Quedan 20 moderadas de herramientas de prueba y build sin ruta explotable (sección 1). |
| A07 Fallos de autenticación | Cubierto | Bloqueo tras 5 intentos (`src/core/ControlIntentos.ts:23`). Límite por IP que ya no se salta con `X-Forwarded-For` (commit `c0b5c2e`). Respuesta igual para celulares inexistentes (`src/servidor/cuentas/CriptoServidor.ts:68` y `:76`). |
| A08 Integridad de software y datos | Parcial | El despliegue es en Railway con Railpack (`railway.json`, `"builder": "RAILPACK"`), no en Vercel; `vercel.json` y su `installCommand: npm ci` ya no intervienen. `package-lock.json` se sube a Railway (`.railwayignore` no lo excluye), pero Railpack instala con `npm install` y no con `npm ci` (código de Railpack consultado el 2026-12-13: `core/providers/node/package_manager.go`, `installCmd := "npm install"`). `npm install` respeta el lockfile, pero puede reescribirlo si no coincide con `package.json`. Las variables documentadas del servicio (`README.md:511`) no incluyen `RAILPACK_NODE_NPM_INSTALL`; no lo comprobé en el panel de Railway. Para cerrarlo: definir `RAILPACK_NODE_NPM_INSTALL="npm ci"` en el servicio. Sin scripts de terceros en la app (`connect-src 'self'` y `script-src 'self'`). AES-GCM autentica cada registro cifrado. |
| A09 Registro y monitoreo | Parcial | Se registran las caídas de Claude y del cupo (`src/servidor/ProveedorClaude.ts:262` y `:418`) sin el contenido de las preguntas. No hay alertas ni registro de intentos de acceso fallidos, por decisión de privacidad y por alcance. |
| A10 SSRF | Cubierto | El servidor solo sale a Anthropic (SDK oficial) o a `LLM_BASE_URL`, que se lee del entorno (`src/core/ProveedorLLM.ts:113`). Ninguna URL viene del usuario. |

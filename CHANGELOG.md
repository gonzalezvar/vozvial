# Registro de cambios

Aquí anoto los cambios importantes de VozVial. El formato sigue [Keep a Changelog 1.1.0](https://keepachangelog.com/es-ES/1.1.0/) y las versiones siguen [versionado semántico](https://semver.org/lang/es/). Cada cambio lleva el hash del commit en `main`; el detalle de cada iteración está en [`docs/ciclo-vida.md`](docs/ciclo-vida.md).

## [1.0.0] - 2026-12-13

Entrega final (actividad 6). Reúne los cambios desde el prototipo de la actividad 4: el último commit del prototipo es `2142cf1` (2026-11-08) y esta versión va hasta `a35bd1f`, 49 commits (`git log --oneline 2142cf1..a35bd1f`). Hice el trabajo en seis ramas (seguridad, calidad del código, plazos y semilla, accesibilidad y descuentos, HU-14 y HU-13) y las integré en `main` con historia lineal (sección 8 de `docs/ciclo-vida.md`).

Resultado medido sobre `main` (salidas en `docs/evaluacion/salidas/`): 645 de 645 pruebas unitarias en 59 suites; matriz con 49 Cumple, 1 Cumple parcialmente (CA-10.2), 0 No cumple y 0 Sin prueba; axe sin violaciones en 16 pantallas. Desplegada en Railway el 2026-12-13; suite contra producción 27 de 28 (CA-06.1 en modo Claude falló porque la llave de Anthropic responde 401).

### Agregado

- **Solicitud de audiencia en PDF (HU-13, CA-13.1 a CA-13.3).**
  - `GeneradorSolicitud` exige la dirección para recibir notificaciones, hecho con TDD: prueba roja `f16f85c` (salida en `docs/evaluacion/tdd-rojo.txt`), implementación `e386479` y refactor `3b4d7ff`.
  - Contenido completo con hechos, fecha límite, lista de pruebas con su huella SHA-256 y fundamento normativo solo con artículos verificados: clases `FundamentoSolicitud` y `HuellaDigital` (`7e6b45d`).
  - PDF real con `pdf-lib`, tamaño carta, ajuste de líneas y "Página n de m" (`ServicioPDFSolicitud`, `7789ed6`).
  - Pantalla de la solicitud con datos reales del caso, faltantes con botón "Ir a: <campo>", vista previa y "Descargar PDF" (`d480e16`).
  - E2E que descarga el PDF y lo lee con `pdf-parse` (`084f994`).
- **Exportar y borrar un caso (HU-14, CA-14.2 y CA-14.3).**
  - `ServicioExportacion` arma un ZIP legible con `caso.json`, los archivos originales con su fecha y `LEEME.txt` (`d120b26`).
  - Botón "Exportar" en el detalle del caso, con aviso de que el archivo queda sin cifrar (`7e96e14`).
  - El ZIP incluye `solicitud-audiencia.pdf` cuando el caso tiene los datos completos (`76f1aed`).
  - E2E de exportar y de borrar en el celular y en el servidor (`5ef885d`).
- **Accesibilidad (HU-04).** Pruebas e2e de tamaño de letra (CA-04.1) y del botón "Escuchar" (CA-04.2) (`303ea7f`). axe revisa también el detalle del comparendo, el detalle del caso y la solicitud: 16 pantallas (`ca15534`).
- **Advertencia jurídica en "Me pararon" (CA-07.3).** Junto al derecho a grabar se muestra la duda que la base anota sobre el art. 21 de la Ley 1801 de 2016 (`f286eda`).
- **Pago con descuento (HU-11).** Clase `OpcionesPagoMulta` con los porcentajes verificados del art. 136 (`80fdec6`) y tarjeta "Si decides pagar" con su cita, sin pesos ni fechas (`712e9ad`).
- **Plazos contra un oráculo independiente.** 50 casos (25 en vía y 25 por fotodetección) generados con `date-holidays` y un contador propio (`scripts/generar-casos-plazos.ts`); el motor coincide en los 50 (`b791e67`, método y resultado en `3046acf`).
- **Semilla de demostración con fechas exactas.** `PlanificadorEscenariosDemo` deja un caso que vence en 2 días hábiles, uno vencido y uno de fotodetección el día en que se siembra (`a336767`, `a570e75`).
- **Scripts de métricas** con la API del compilador de TypeScript: `medir-funciones` (`45878b9`), `contar-jsdoc` (`b3eff1e`) y `contar-poo` (`2a331ec`).
- **Dependencias de desarrollo** `date-holidays` (oráculo de plazos) y `pdf-parse` (leer el PDF en las e2e) (`8d7f9b6`).
- **Documentos.** Índice de entregas en `docs/entregas/` (`2748afa`); salidas de typecheck, lint, cobertura, e2e y evaluación en `docs/evaluacion/salidas/` (`cf8f792`); matriz y evidencias de la corrida completa (`a6c218a`); tercera iteración del ciclo de vida (`ced4462`, `a35bd1f`).

### Cambiado

- **POO y calidad del código.**
  - `ClienteApiBase` pasa a ser abstracta; `ClienteCuentas` y `ClienteSincronizacion` la extienden (`7e3df9c`).
  - Regla `@typescript-eslint/naming-convention` en "error" y renombres que la cumplen (`39721e6`, `b71fe9e`).
  - Funciones cortas en `ProveedorVerificado`, `Comparendo`, `ServicioCuenta` y `ProveedorVozWeb` (`e6c7617`).
  - Sin duplicados en el registro de cuentas y en las lecturas opcionales del API (`c70ac85`).
  - Constantes con nombre en lugar de números mágicos (`4e38f84`).
  - Razón explícita en los `catch` de `src/core` y `src/services` que convierten un error en un valor (`dbae4b4`).
  - JSDoc en 49 clases e interfaces exportadas de `src/core` (`ac4a184`).
- **Datos de la solicitud.** La cédula, la dirección, la ciudad, el correo y los hechos viven dentro del `Caso` cifrado; la política de datos, "Acerca del prototipo" y `docs/bd.md` lo declaran (`f4c30ff`, `5af61c2`).
- **La pantalla de la solicitud ya no muestra datos de ejemplo** marcados "Ejemplo": se borró `src/ui/ejemplos.ts` (`d480e16`).
- **Historias de usuario sin criterios pospuestos** y refinamiento de HU-04, CA-07.3, HU-11, HU-13 y HU-14 (`8ca090e`, `342b627`).

### Corregido

- `pdf-lib` no cargaba en el bundle web de Metro ("Cannot destructure property '__extends'"): `metro.config.js` resuelve `tslib` a `tslib.es6.js` solo para pdf-lib (`d480e16`).
- El detalle del caso no se volvía a leer al regresar del registro del comparendo, y la siguiente evidencia guardaba el caso sin comparendo. Ahora se lee al recibir el foco, y borrar un caso muestra un mensaje si falla (`81d35c5`).
- La e2e de la CSP esperaba que el iframe cargara el PDF, cosa que solo pasa con visor de PDF; ahora acepta navegadores sin visor, donde el blob se descarga (`037ecc4`).
- ESLint, `tsc` y Jest revisaban los worktrees locales de `.claude/` (`0e2f864`, `8338efd`).

### Seguridad

- `npm audit fix` sin `--force`: en producción, de 24 vulnerabilidades (1 crítica y 1 alta) a 20 moderadas (`f59f664`, antes y después en `docs/evaluacion/auditoria-npm.txt`).
- Cabeceras desde una sola clase, `CabecerasSeguridad`: `frame-src 'self' blob:` para la vista previa del PDF, sin `blob:` en `script-src`, `Cross-Origin-Opener-Policy: same-origin` y `Permissions-Policy` con `payment`, `usb` y `browsing-topics` apagados. Una prueba mantiene `vercel.json` igual a la clase (`094d14b`).
- El límite por IP de la API de datos tomaba la primera entrada de `X-Forwarded-For`, que escribe el cliente, y así se podía saltar. Ahora toma la última, la que agrega el proxy (`IpCliente`, `c0b5c2e`).
- Informe `docs/seguridad.md` con auditoría, cabeceras, límites, validación, cifrado, secretos y una lista tipo OWASP Top 10 (2021) (`95e793c`).

### Lo que esta versión no resuelve

No son cambios, pero los dejo aquí para que no se pierdan:

- CA-10.2 sigue en Cumple parcialmente: el valor de la UVB 2026 no está verificado y la app no muestra pesos.
- Los plazos de 5 y 20 días del pago con descuento siguen en `verificado: false`.
- No pude repetir la evaluación del asistente con Claude: la llave local respondió HTTP 401. Se conserva el resultado del 2026-11-08 (`docs/evaluacion/asistente-claude.md`).
- Quedan 20 vulnerabilidades moderadas de herramientas de prueba y build, y el riesgo de fuerza bruta fuera de línea del PIN si se roba la base.
- Si dos guardados del mismo caso llevan la misma `actualizadoEn`, el servidor no acepta el segundo y se pueden perder cambios locales.
- Quedan 38 funciones de más de 50 líneas, 6 archivos de más de 400 y 20 clases o interfaces de `src/core` sin JSDoc (`docs/evaluacion/salidas/bp-medir-funciones.txt` y `bp-contar-jsdoc.txt`).
- Revisión jurídica pendiente de la solicitud, el conteo de plazos y el 9 de julio (`docs/pendientes-verificacion.md`).

## [0.1.0] - 2026-11-08

Prototipo funcional (actividad 4), del commit `46fd4ba` al `2142cf1`. Asigno el número 0.1.0 al escribir este registro; `package.json` ya decía `"version": "1.0.0"` desde `cb07c25`. Las dos primeras iteraciones del ciclo de vida se hicieron ese mismo día (secciones 1 a 7 de `docs/ciclo-vida.md`).

### Agregado

- **Primera iteración** (`46fd4ba` a `acf06a6`):
  - plan, base Expo con Expo Router y TypeScript estricto, sistema visual accesible y wireframes navegables (`46fd4ba`, `cb07c25`);
  - base normativa copiada de fuentes oficiales, parámetros, preguntas verificadas y banco de evaluación (`4be1b95`);
  - dominio orientado a objetos en `src/core` con pruebas unitarias (`2beda04`);
  - almacén cifrado AES-GCM en IndexedDB y sesión en memoria (`e18eb8d`);
  - HU-01 a HU-03: crear cuenta, entrar con PIN y bloqueo, y recuperar con el código (`4a46886`, `3482b8f`, `3d01597`);
  - HU-05 y HU-06: preguntar hablando o escribiendo, y respuestas con cita, abstención y aviso legal (`80b5806`, `8a17dd5`);
  - HU-07 y HU-08: "Me pararon" con grabación y ubicación, y fotos y notas cifradas (`96c011a`, `9ba92bb`);
  - HU-09 a HU-12: comparendo por OCR autoalojado, infracción explicada, plazos en días hábiles con festivos y alertas (`77f7bec`, `0a77d09`, `708ee24`, `ccf2024`);
  - matriz de criterios automática y revisión axe (`93fecde`);
  - servidor de producción y publicación en Railway (`46f0ceb`, `14e7d94`).
- **Segunda iteración** (`ba49acf` a `2142cf1`):
  - asistente con Claude limitado a la base verificada (`ba49acf`);
  - cuentas en el servidor con cifrado de extremo a extremo y sincronización, en Postgres (`bb37d14`);
  - guía dentro de la app (`df91d48`);
  - rediseño "papel y petróleo" y "Mis casos" ordenado por urgencia (`24d59b4`);
  - suite e2e contra producción sin crear cuentas (`3848cfa`).

### Corregido

- Pantalla propia en español para rutas inexistentes (`ce00355`).
- Asistente estable con Claude real: la sesión sigue activa mientras espera la respuesta y hay una segunda petición si la primera tarda (`6f49255`).

### Estado al cerrar el prototipo

- Matriz: 42 Cumple, 1 Cumple parcialmente (CA-10.2), 0 No cumple y 7 Sin prueba (CA-04.1, CA-04.2, los 3 de HU-13, CA-14.2 y CA-14.3).
- E2E local 55 de 55, unitarias 503 de 503 y suite contra producción 28 de 28 (`docs/evaluacion/produccion.md`).
- Banco del asistente con Claude: 40 de 40 citas pertinentes, p50 2,2 s y p95 7,8 s (`docs/evaluacion/asistente-claude.md`).
- Quedaron para la entrega final la solicitud en PDF (HU-13), exportar y borrar un caso (CA-14.2 y CA-14.3) y las pruebas de CA-04.1 y CA-04.2.

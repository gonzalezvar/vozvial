# Calidad del producto según ISO/IEC 25010:2023

Este documento evalúa VozVial con las 9 características del modelo de calidad de producto de ISO/IEC 25010:2023. Para cada una digo qué significa en VozVial, qué subcaracterísticas aplican, qué medí o probé, la cifra o la evidencia, y lo que falta.

- **Fecha:** 13 de diciembre de 2026.
- **Versión evaluada:** rama `main`, commit `a35bd1f` (`git log -1 --format=%h`).
- **Regla que seguí:** solo uso cifras medidas. Cada una va con su comando, su archivo o su commit. Si algo no se midió, lo digo.
- **Producción:** la última corrida de la suite contra producción es del 8 de noviembre de 2026 (`docs/evaluacion/produccion.md`). La versión 1.0 se desplegó el 2026-12-13 y la suite contra producción dio 27 de 28: falló CA-06.1 en modo Claude porque la llave de Anthropic de Railway responde 401.
- **Lo que no hubo:** no hice pruebas con usuarios reales ni apliqué el cuestionario SUS (System Usability Scale). Ninguna cifra de este documento sale de personas usando la app.

## Fuentes de las cifras

| Fuente | Qué contiene | Cómo se genera |
|---|---|---|
| `docs/evaluacion/matriz-criterios.md` | Resultado de los 50 criterios de aceptación | `npm run e2e` (reporter `e2e/reporter-matriz.ts`) |
| `docs/evaluacion/salidas/e2e.txt` | Salida completa de Playwright del 13 de diciembre | `npm run e2e` |
| `docs/evaluacion/salidas/eval-verificado.txt` y `docs/evaluacion/asistente.md` | Precisión y latencia del asistente en modo verificado | `npm run eval:asistente` |
| `docs/evaluacion/asistente-claude.md` | Precisión y latencia con Claude (2026-11-08) | `npm run eval:asistente -- --claude` |
| `docs/evaluacion/axe-reporte.md` y `salidas/e2e-axe.txt` | Accesibilidad automática en 16 pantallas | `npx playwright test e2e/axe.spec.ts` |
| `docs/evaluacion/produccion.md` | Suite contra el despliegue en Railway (2026-11-08) | `npx playwright test -c playwright.produccion.config.ts` |
| `docs/seguridad.md` y `docs/evaluacion/auditoria-npm.txt` | Auditoría de dependencias, cabeceras, límites, cifrado y OWASP | `npm audit --omit=dev` y pruebas citadas allí |
| `docs/evaluacion/salidas/cobertura.txt` y `cobertura-core.txt` | Cobertura de Jest | `npx jest --coverage` |
| `docs/evaluacion/plazos-50-casos.md` | 50 casos de plazos contra un oráculo independiente | `npx jest tests/unit/core/plazos-50-casos.test.ts` |
| `scripts/contar-poo.ts`, `scripts/medir-funciones.ts`, `scripts/contar-jsdoc.ts` | Métricas de código | `npx tsx scripts/<nombre>.ts` |

---

## 1. Adecuación funcional

**Qué significa en VozVial.** La app hace lo que prometen las historias de usuario: crear la cuenta, registrar lo que pasa cuando te paran, calcular el plazo para pedir la audiencia, generar la solicitud y responder preguntas con una cita de la norma.

**Subcaracterísticas relevantes.**
- Completitud funcional: los 50 criterios de las 14 historias y de RNF-01 están implementados; CA-10.2 solo en parte (ver abajo).
- Corrección funcional: los plazos y las respuestas del asistente son correctos.
- Pertinencia funcional: cada función sirve a la tarea del conductor.

**Qué medí y qué salió.**

1. **Criterios de aceptación.** Corrí la suite e2e completa con viewport Pixel 7. Resultado en `docs/evaluacion/matriz-criterios.md` (sección "Resumen"):
   - Total de criterios: 50. Cumple: 49. Cumple parcialmente: 1. No cumple: 0. Sin prueba: 0.
   - El criterio parcial es CA-10.2 (valor de la multa en pesos). La app muestra la sanción en SMDLV con su fuente y remite a SIMIT, pero no da un valor en pesos: la UVB 2026 está en `verificado: false` en `data/normativa/unidad-multa.json`, y por regla la app no usa lo que no está verificado.
   - Salida de Playwright (`docs/evaluacion/salidas/e2e.txt`): `1 failed` y `66 passed (4.1m)`. La prueba que falló era de la CSP con el iframe del PDF. El defecto estaba en la prueba, no en la app: el navegador headless no trae visor de PDF. La corregí en el commit `037ecc4` y esa spec pasó 4 de 4 (`docs/evaluacion/salidas/e2e-seguridad-reintento.txt`). Después no volví a correr la suite completa.
   - RNF-01 (privacidad de la pregunta) también está en la matriz, en Cumple (`e2e/rnf01-privacidad.spec.ts`).

2. **Plazos.** Comparé `CalculadoraPlazos` con un oráculo independiente: la librería `date-holidays` más un contador escrito aparte, que no importa nada de `src/core/`.
   - Comando: `npx jest tests/unit/core/plazos-50-casos.test.ts`.
   - Resultado: 50 de 50 casos coinciden en la fecha límite y en los festivos saltados (`docs/evaluacion/plazos-50-casos.md`). Son 25 casos en vía y 25 por fotodetección.
   - Límite: ningún caso toca el 9 de julio (Ley 2578 de 2026), porque no está claro si ese festivo se pasa al lunes. El script de generación se niega a crear casos que lo crucen.

3. **Precisión del asistente (RNF-03).** El banco tiene 60 preguntas: 40 con sustento, 10 sin sustento y 10 fuera de tema.

   | Modo | Fecha | Citas pertinentes | Abstenciones correctas | Fuera de tema | Fuente |
   |---|---|---|---|---|---|
   | Verificado (respaldo) | 2026-12-13 | 0/40 (0 %) | 10/10 | 10/10 | `docs/evaluacion/salidas/eval-verificado.txt` |
   | Claude (el de producción) | 2026-11-08 | 40/40 (100 %) | 10/10 | 10/10 | `docs/evaluacion/asistente-claude.md` |

   - En modo verificado, RNF-03 no cumple en citas pertinentes: la meta es 95 % y saqué 0 %. El modo prefiere abstenerse (39 falsas abstenciones de 40). No da respuestas falsas: 0 respuestas con cita no pertinente.
   - Con Claude se cumple la meta, pero esa medición es del 8 de noviembre. Hoy no la pude repetir: la llave de Anthropic del `.env` local responde HTTP 401 y las 60 preguntas cayeron al modo verificado (`docs/evaluacion/salidas/eval-claude.txt`).
   - El banco lo construyó el equipo con asistencia de IA. Su calificación humana está pendiente (`docs/evaluacion/asistente.md`).

**Lo que falta.**
- Verificar la UVB 2026 para cerrar CA-10.2.
- Repetir la evaluación con Claude cuando haya una llave válida.
- Que una persona califique el banco de evaluación.
- Revisión jurídica de la regla del 9 de julio y de la forma de contar los días hábiles (`docs/pendientes-verificacion.md`, sección 2).

---

## 2. Eficiencia de desempeño

**Qué significa en VozVial.** La respuesta del asistente llega rápido. La app carga en un celular con datos móviles sin descargar lo que no va a usar.

**Subcaracterísticas relevantes.**
- Comportamiento temporal: latencia del asistente.
- Utilización de recursos: tamaño de lo que descarga el navegador.
- Capacidad: cuántos usuarios atiende el servidor a la vez.

**Qué medí y qué salió.**

1. **Latencia del asistente.**

   | Medición | p50 | p95 | Dónde | Fuente |
   |---|---|---|---|---|
   | Modo verificado, en proceso (sin red), 2026-12-13 | 3,98 ms | 6,40 ms | Este computador | `docs/evaluacion/salidas/eval-verificado.txt` |
   | Modo verificado contra Railway, con red, 2026-11-08 | no registrado | 119 ms | `https://vozvial-production.up.railway.app/api/asistente` | `docs/evaluacion/asistente.md`, sección "Conclusión" |
   | Modo Claude, con red hasta Anthropic, 2026-11-08 | 2203 ms | 7789 ms | Este computador | `docs/evaluacion/asistente-claude.md` |

   - RNF-02 pide un p95 menor de 1,5 s en modo verificado. Contra Railway salió 119 ms, así que cumple. La historia decía "desde Vercel"; el despliegue final quedó en Railway (`docs/refinamiento-historias.md`).
   - En modo Claude, el p95 de 7789 ms supera la meta de 4 s que aparece en la formulación (`docs/historias-usuario.md`, RNF-02, segunda viñeta). Para acotar la espera, el servidor corta a los 12 s y responde el modo verificado:

     ```ts
     // Menor que los 15 s de ClienteAsistente, para que el respaldo verificado alcance a llegar.
     export const TIMEOUT_PREDETERMINADO_MS = 12000;
     ```
     (`src/servidor/ProveedorClaude.ts:71-72`)

2. **Tamaño del bundle web.** Construí la app en una carpeta aparte para no tocar `dist/`, que se está usando en el despliegue:

   ```bash
   npx expo export -p web --output-dir <scratchpad>/dist-medida
   du -sh <scratchpad>/dist-medida                      # 17M
   stat -c %s .../_expo/static/js/web/entry-*.js        # 2481963
   gzip -9 -c .../_expo/static/js/web/entry-*.js | wc -c   # 724503
   ```

   - El JavaScript de la app es un solo archivo de 2 481 963 bytes (2,5 MB). Comprimido con gzip -9 ocupa 724 503 bytes.
   - De los 17 MB del build, 14 MB son del OCR (`tesseract/`): tres variantes del núcleo wasm de unos 3,9 MB cada una y el idioma `spa.traineddata` de 2 294 433 bytes. No se descargan al abrir la app. Se cargan solo cuando se pide leer una foto (`src/services/ServicioOCR.ts:9-10`).
   - `npx tsx scripts/verificar-bundle.ts <carpeta>` imprimió: "Build revisado: 6 archivos .js sin rastros del SDK de Anthropic ni del prompt del servidor."
   - No medí si Railway comprime las respuestas: el servidor de producción no comprime por su cuenta (`grep -rn "compression\|gzip" scripts/servidor-produccion.ts src/servidor/*.ts` no encuentra nada).

3. **Capacidad.** No la medí. No hice pruebas de carga. Los únicos topes son de protección: 30 peticiones por minuto por IP en la API de datos (`src/servidor/configuracion.ts:17`), y 10 por minuto, 100 por día por IP y 300 por día en total para Claude (`src/servidor/ControlConsumo.ts:26`).

**Lo que falta.**
- Bajar el p95 de Claude por debajo de 4 s o declarar la meta como no cumplida en la entrega.
- Medir el tiempo de carga real en un celular con red móvil (no lo medí).
- Dividir el bundle de 2,5 MB por pantalla (no lo hice).
- Una prueba de carga del servidor.

---

## 3. Compatibilidad

**Qué significa en VozVial.** La app convive con el navegador y con otros sitios sin depender de terceros. Lo que produce (PDF y ZIP) se abre con herramientas comunes.

**Subcaracterísticas relevantes.**
- Coexistencia: no comparte recursos con otros dominios ni carga scripts ajenos.
- Interoperabilidad: el PDF y el ZIP se leen fuera de la app, y el asistente habla con Anthropic o con un endpoint compatible con OpenAI.

**Qué medí y qué salió.**

1. **Coexistencia.**
   - La suite contra producción del 2026-11-08 comprobó que "la app no pide nada a otros dominios" y que el OCR se sirve desde el mismo origen (`docs/evaluacion/produccion.md`, tabla "Resultados"). La corrida del 2026-12-13 volvió a comprobarlo (27 de 28; la falla es la llave de Anthropic).
   - Hoy, `e2e/seguridad-cabeceras.spec.ts` verificó que otro sitio no puede incrustar VozVial en un iframe y que la Permissions-Policy deja micrófono y ubicación solo al propio origen: 4 de 4 (`docs/evaluacion/salidas/e2e-seguridad-reintento.txt`).

2. **Interoperabilidad.**
   - PDF de la solicitud: la e2e de CA-13.3 lo descarga y lo lee con `pdf-parse`, una librería distinta de la que lo genera (`pdf-lib`). Encuentra el número del comparendo, la cédula, el art. 136 y "Página 1 de 2". Resultado: Cumple (`docs/evaluacion/matriz-criterios.md`, HU-13).
   - ZIP del caso: la e2e de CA-14.2 lo abre con `jszip`. El ZIP trae `caso.json`, las evidencias y `solicitud-audiencia.pdf` (commit `76f1aed`). Resultado: Cumple.
   - Asistente: `ProveedorRespuesta` (`src/core/ProveedorRespuesta.ts:43`) tiene tres implementaciones: `ProveedorVerificado` (`src/core/ProveedorVerificado.ts:146`), `ProveedorLLM` para endpoints compatibles con OpenAI (`src/core/ProveedorLLM.ts:63`) y `ProveedorClaude` (`src/servidor/ProveedorClaude.ts:198`).

3. **Navegadores.** Solo probé en Chromium. La configuración de Playwright tiene un único proyecto, `pixel7`, con `browserName: 'chromium'` (`playwright.config.ts:24-29`). El dictado usa `SpeechRecognition` o `webkitSpeechRecognition` (`src/services/ProveedorVozWeb.ts:57-58`), que según `docs/historias-usuario.md` funciona en Chrome y Edge.

**Lo que falta.**
- Probar en Safari de iOS y en Firefox (no lo hice).
- Probar Android con Expo Go: el README dice que en nativo no se graba audio (`README.md:210`), y en esta iteración no lo probé.

---

## 4. Capacidad de interacción (antes usabilidad)

**Qué significa en VozVial.** Un adulto mayor entiende qué hace la app, la usa con letra grande y botones grandes, la puede escuchar, y la app lo protege de equivocarse.

**Subcaracterísticas relevantes.**
- Reconocibilidad de la pertinencia y aprendibilidad: guía de 5 pasos.
- Operabilidad: botones de al menos 56 px.
- Protección contra errores del usuario: mensajes que dicen qué falta y llevan al campo.
- Inclusividad: tamaño de letra, lectura en voz alta y contraste.
- Asistencia al usuario: botón "Escuchar" y ayuda.
- Autodescriptividad: etiquetas de accesibilidad.

**Qué medí y qué salió.**

1. **Accesibilidad automática (axe).** `@axe-core/playwright` con las reglas `wcag2a` y `wcag2aa`, en 16 pantallas (entre ellas el detalle del comparendo, el detalle del caso y la solicitud con formulario y con vista previa). Resultado: 0 críticas, 0 serias, 0 moderadas, 0 menores (`docs/evaluacion/axe-reporte.md`, ejecución 2026-12-13T14:13:09Z; `docs/evaluacion/salidas/e2e-axe.txt`: `1 passed (24.5s)`). Criterio CA-04.3: Cumple.

2. **Tamaño de letra y botones.**
   - El texto base es de 18 px y nunca baja de ahí (`src/ui/tema.ts:7` y `:168`). El alto mínimo de botón es 56 px (`src/ui/tema.ts:214`).
   - CA-04.1 midió con `getComputedStyle` 18, 22 y 26 px según la opción, y que la elección se conserva al volver a entrar. Resultado: Cumple.

3. **Lectura en voz alta.** CA-04.2 comprobó que `speechSynthesis.speak` recibe el idioma "es-CO" y que el botón cambia a "Detener". Resultado: Cumple. La voz está simulada en la prueba porque el Chromium de prueba no trae voces; la voz real se ve en el video.

4. **Protección contra errores.**
   - CA-01.2, CA-01.3 y CA-01.4: los campos vacíos o inválidos dicen qué regla falló.
   - CA-13.2: si falta la cédula, la app dice "Falta tu número de cédula." y el botón "Ir a: Tu cédula" lleva al campo.
   - Todos en Cumple (`docs/evaluacion/matriz-criterios.md`).

5. **Producción.** La corrida del 2026-11-08 comprobó botones de al menos 56 px y letra de al menos 18 px, y "Volver", "Ayuda" y "Escuchar" en una fila a 412 px (`docs/evaluacion/produccion.md`). El 2026-12-13 se repitió y pasó.

**Lo que falta.**
- No hubo pruebas con usuarios reales ni cuestionario SUS. No tengo cifras de tiempo por tarea, tasa de éxito ni satisfacción.
- axe revisa reglas automáticas. No hice una revisión manual con lector de pantalla (TalkBack o VoiceOver).

---

## 5. Fiabilidad

**Qué significa en VozVial.** Si el asistente con IA falla, la app sigue respondiendo con la base verificada. Sin internet, lo que no depende del servidor sigue funcionando. Los casos no se pierden al cambiar de celular.

**Subcaracterísticas relevantes.**
- Ausencia de fallos: las pruebas pasan.
- Disponibilidad: el servidor responde.
- Tolerancia a fallos: respaldo verificado y modo sin conexión.
- Recuperabilidad: código de recuperación, sincronización y exportación.

**Qué medí y qué salió.**

1. **Ausencia de fallos.**
   - Jest: 59 suites, 645 de 645 pruebas (`docs/evaluacion/salidas/bp-jest.txt`; la corrida de cobertura tenía 643, antes de dos refactors con prueba nueva).
   - E2E: corrida final 68 de 68 (`docs/evaluacion/salidas/e2e-final.txt`). En la primera corrida falló 1 de 67 por un defecto de la prueba, ya corregido (ver sección 1).
   - `npm run typecheck` y `npm run lint`: `exit 0` (`docs/evaluacion/salidas/typecheck.txt` y `lint.txt`).

2. **Tolerancia a fallos del asistente.** Si Claude falla, se pasa del tiempo, devuelve una salida inválida o se agota el cupo, `ProveedorClaude` responde con el modo verificado (`src/servidor/ProveedorClaude.ts:260-275`):

   ```ts
   async responder(pregunta: string): Promise<RespuestaAsistente> {
     if (this.opciones.permitirConsulta && !this.opciones.permitirConsulta()) {
       this.registrar('[asistente] Cupo diario de consultas a Claude agotado. Se usa el modo verificado.');
       this.opciones.alConsultar?.({ ms: 0, modelo: null, stopReason: null, uso: null, respaldo: 'limite' });
       return this.responderConRespaldo(pregunta, 'limite');
     }
     const inicio = Date.now();
     let mensaje: MensajeClaude;
     try {
       mensaje = await this.consultar(pregunta);
     } catch (error) {
       const motivo = motivoDeError(error);
   ```

   - Lo prueban `tests/unit/servidor/ProveedorClaude.test.ts`, por ejemplo "si la API no responde a tiempo, corta y responde el verificado" (línea 238). Comando: `npx jest tests/unit/servidor/ProveedorClaude.test.ts` → `Tests: 59 passed, 59 total`.
   - Hoy lo vi pasar de verdad: con la llave en 401, las 60 preguntas de `eval-claude.txt` recibieron respuesta del modo verificado en lugar de un error.

3. **Sin conexión.** CA-06.5: sin internet la app avisa "El asistente necesita internet" (`app/(app)/asistente.tsx:166`) y ofrece las funciones que sí sirven. Resultado: Cumple. Límite que declara la matriz: no hay service worker, así que si recargas la página sin internet la app no abre.

4. **Recuperabilidad.**
   - CA-03.1: con el código de recuperación y un PIN nuevo, los casos anteriores siguen ahí. Cumple.
   - CA-14.2: exportar el caso a ZIP. Cumple.
   - La sincronización usa "gana el más reciente" (`src/core/ResolvedorSincronizacion.ts:24`). Si las dos copias tienen la misma marca de tiempo, no hace nada (`src/core/ResolvedorSincronizacion.ts:22`). Dos ediciones del mismo caso en dos celulares sin conexión no se juntan: gana una (`README.md`, sección de límites).

5. **Disponibilidad.** No la medí. No tengo monitoreo de tiempo en línea del servidor de Railway. La última comprobación de que producción respondía es la suite del 2026-11-08: 28 de 28 (`docs/evaluacion/produccion.md`). El 2026-12-13 producción respondió y la suite dio 27 de 28. Además, con la llave de Anthropic rechazada (401), el asistente siguió respondiendo en modo verificado: es evidencia de tolerancia a fallos.

**Lo que falta.**
- Medir la disponibilidad.
- Probar la restauración de una copia de respaldo de Postgres (el README dice que no se ha probado).
- Agregar un service worker para abrir la app sin internet.
- Resolver la pérdida de una edición cuando dos dispositivos guardan el mismo caso.

---

## 6. Seguridad

**Qué significa en VozVial.** El PIN nunca sale del celular. Casos y evidencias van cifrados de extremo a extremo. El servidor resiste los ataques comunes de la web.

**Subcaracterísticas relevantes.**
- Confidencialidad: cifrado AES-GCM y PIN derivado.
- Integridad: AES-GCM autentica cada registro.
- Autenticidad: sesión por token y bloqueo por intentos.
- Responsabilidad: registro de fallos sin contenido.
- Resistencia: cabeceras, límites y validación de entradas.

**Qué medí y qué salió.**

1. **Cifrado.**
   - PIN: PBKDF2 con 600 000 iteraciones y sal de 16 bytes (`src/core/DerivadorPBKDF2.ts:2` y `:4`).
   - Datos: AES-GCM de 256 bits (`src/core/GestorClaves.ts:55`).
   - CA-01.6 y CA-08.3 comprueban en la e2e que en IndexedDB y en la base del servidor solo hay hash, sal y datos cifrados. Ambos en Cumple.

2. **Autenticación.**
   - 5 intentos fallidos y luego 5 minutos de bloqueo (`src/core/ControlIntentos.ts:23-24`). CA-02.2 y CA-02.3: Cumple.
   - Encontré y corregí un fallo: el límite por IP se podía saltar falseando `X-Forwarded-For` (commit `c0b5c2e`). La prueba falla con el código anterior ("Expected: 429 Received: 200") y pasa con la corrección (`docs/seguridad.md`, sección 3).

3. **Cabeceras.**
   - Centralicé las cabeceras en una clase (commit `094d14b`): CSP sin `unsafe-eval` ni scripts en línea, HSTS, COOP, `X-Frame-Options` y Permissions-Policy.
   - Pruebas: 7 unitarias en `tests/unit/servidor/CabecerasSeguridad.test.ts` y 4 e2e en `e2e/seguridad-cabeceras.spec.ts` (4 de 4).

4. **Dependencias.** `npm audit --omit=dev` (`docs/evaluacion/auditoria-npm.txt`):
   - Antes: "24 vulnerabilities (1 low, 21 moderate, 1 high, 1 critical)".
   - Después de `npm audit fix` sin `--force` (commit `f59f664`): "20 moderate severity vulnerabilities".
   - Las 20 que quedan son de `glob` y `minimatch`, que vienen de jest y de `@expo/fingerprint`. Corregirlas exige jest@30 o expo@52, que rompen la app. No entran al bundle ni corren en el servidor.

5. **OWASP Top 10 (2021).** La lista de `docs/seguridad.md`, sección 7, da 5 puntos cubiertos y 5 parciales: A02, A04, A06, A08 y A09. A08 pasó a parcial el 2026-12-13 al comprobar que Railpack instala con `npm install` y no con `npm ci`.

6. **Privacidad.** RNF-01: la petición a `/api/asistente` solo lleva el texto de la pregunta. Cumple (`e2e/rnf01-privacidad.spec.ts`).

**Lo que falta.**
- **Riesgo sin corregir.** El PIN tiene 6 dígitos. Quien robe la base de datos puede probar el millón de combinaciones fuera de línea contra la clave envuelta. PBKDF2 lo hace más lento, pero no lo impide. Cerrarlo exige rediseñar el esquema, por ejemplo con un pimiento del servidor u OPAQUE (`docs/seguridad.md`, sección 5).
- Las 20 vulnerabilidades moderadas de herramientas de prueba y build.
- No hay alertas ni registro de accesos fallidos (A09 parcial).
- No hubo una prueba de penetración externa.

---

## 7. Mantenibilidad

**Qué significa en VozVial.** El código se entiende, se cambia y se prueba sin romper otra cosa. La lógica de dominio está en clases sin React (`src/core/`).

**Subcaracterísticas relevantes.**
- Modularidad: core, services, ui y servidor separados.
- Reusabilidad: las clases de `src/core/` se usan en la app y en el servidor.
- Analizabilidad: nombres, JSDoc y tamaño de funciones.
- Modificabilidad: interfaces y una clase abstracta.
- Capacidad de prueba: cobertura.

**Qué medí y qué salió** (comandos corridos hoy sobre `a35bd1f`).

1. **POO.** `npx tsx scripts/contar-poo.ts` sobre `src` (134 archivos):

   | Elemento | Cantidad |
   |---|---|
   | Clases | 101 |
   | Clases abstractas | 1 (`ClienteApiBase`, `src/services/PeticionApi.ts:83`) |
   | Interfaces | 228 |
   | Herencia entre clases | 29 (27 son errores propios) |
   | Implementaciones de interfaz | 8 en `a35bd1f`; 11 en `87e6df3`, al declarar `implements` en `ServicioSolicitud`, `RepositorioCasos` y `ClienteSincronizacion` |
   | Miembros private | 332 |
   | Miembros readonly | 225 |

2. **Tamaño de funciones y archivos.** `npx tsx scripts/medir-funciones.ts` sobre `src` y `app`: 157 archivos y 1440 funciones.
   - Hay 38 funciones de más de 50 líneas. La mayoría son componentes React de pantallas; la más larga es `NuevoComparendo`, con 368 líneas (`app/(app)/comparendo/nuevo.tsx:49`).
   - En `src/core` queda una: `FestivosColombia.calcularAnio`, con 59 líneas (`src/core/FestivosColombia.ts:170`).
   - Hay 6 archivos de más de 400 líneas. El más grande es `src/services/ServicioCuenta.ts`, con 573.

3. **Documentación.** `npx tsx scripts/contar-jsdoc.ts` sobre `src/core`:
   - Clases exportadas con JSDoc: 36 de 43.
   - Interfaces exportadas con JSDoc: 69 de 82.
   - 20 sin JSDoc, entre ellas `CalculadoraPlazos` (`src/core/CalculadoraPlazos.ts:56`) y `FestivosColombia` (`src/core/FestivosColombia.ts:119`).

4. **Cobertura.** `npx jest --coverage` (`docs/evaluacion/salidas/cobertura.txt` y `cobertura-core.txt`):

   | Alcance | Sentencias | Ramas | Funciones | Líneas |
   |---|---|---|---|---|
   | Global (archivos que alguna prueba carga) | 89,66 % | 78,36 % | 91,86 % | 92,32 % |
   | `src/core` | 97,28 % | 87,97 % | 98,99 % | 99,25 % |

   Límite: no hay `collectCoverageFrom`, así que las pantallas de `app/` que ninguna prueba unitaria carga no entran en el total global.

5. **Estilo.** `npm run lint` con la regla `naming-convention` en nivel error: `exit 0`. `npm run typecheck`: `exit 0`.

6. **Refactorizaciones de esta iteración.**
   - `7e3df9c`: `ClienteApiBase` pasó a ser una clase abstracta.
   - `c70ac85`: eliminé duplicados en el registro de cuentas.
   - `4e38f84`: cambié números mágicos por constantes con nombre.
   - `e6c7617`: dividí funciones largas en `ProveedorVerificado`, `Comparendo`, `ServicioCuenta` y `ProveedorVozWeb`.

**Lo que falta.**
- Partir los 6 archivos de más de 400 líneas.
- Reducir las 38 funciones largas, sobre todo los componentes de pantalla.
- Completar los 20 JSDoc que faltan en `src/core`.
- Subir la cobertura de ramas global (78,36 %).

---

## 8. Flexibilidad (antes portabilidad)

**Qué significa en VozVial.** La app corre en el navegador del celular y puede cambiar de base de datos o de proveedor del asistente con variables de entorno, sin tocar el código.

**Subcaracterísticas relevantes.**
- Adaptabilidad: web móvil y nativo con Expo.
- Escalabilidad: crecer en usuarios.
- Instalabilidad: comandos de arranque.
- Reemplazabilidad: cambiar Postgres por PGlite, o Claude por el modo verificado o un LLM.

**Qué medí y qué salió.**

1. **Reemplazabilidad.**
   - Base de datos: la interfaz `BaseDatos` (`src/servidor/bd/conexion.ts:19`) tiene dos implementaciones, `BaseDatosPg` (línea 47) y `BaseDatosPglite` (línea 85). Con `DATABASE_URL` se usa Postgres; sin ella, PGlite (`scripts/servidor-produccion.ts:3`). Toda la suite e2e corre con PGlite y el despliegue corre con Postgres.
   - Asistente: las tres implementaciones de `ProveedorRespuesta` (sección 3) se eligen por entorno. `ProveedorLLM` solo se crea si existe `LLM_BASE_URL` (`src/core/ProveedorLLM.ts:115`).
   - Voz: `ProveedorVoz` tiene dos implementaciones, `ProveedorVozWeb` (`src/services/ProveedorVozWeb.ts:81`) y `ProveedorTexto` (`src/services/ProveedorTexto.ts:9`). CA-05.2 cubre la alternativa de escribir: Cumple.

2. **Instalabilidad.** El build de producción salió con `npx expo export -p web` en 4,4 s (con caché de Metro; `real 0m4,418s` en el registro de la medición de la sección 2). Los comandos están en el README (`npm start`, `npm run build:web`, `npm run sembrar:demo`). El despliegue en Railway de esta versión se hizo con `railway up --ci` el 2026-12-13.

3. **Adaptabilidad.** El objetivo evaluado es la web en vista móvil, probada con viewport Pixel 7. No probé otros tamaños de pantalla en esta iteración, aparte del ancho de 412 px de la suite de producción del 2026-11-08.

4. **Escalabilidad.** No la medí.

**Lo que falta.**
- Probar Android con Expo Go: en nativo no se graba audio (`README.md:210`).
- Hacer pruebas de carga.
- Probar la instalación desde cero en otra máquina siguiendo solo el README. No la hice; los navegadores de Playwright no estaban descargados en esta máquina y usé el chrome-headless-shell que ya había.

---

## 9. Protección (safety)

**Qué significa en VozVial.** La app no debe llevar a un adulto mayor a una decisión legal equivocada. No inventa normas, no promete resultados, avisa que no reemplaza a un abogado y dice cuando un punto requiere revisión jurídica.

**Subcaracterísticas relevantes.**
- Restricción operativa: el asistente solo responde con cita verificada.
- Identificación de riesgos: los puntos con duda jurídica están listados.
- A prueba de fallos: ante la duda, el asistente se abstiene.
- Advertencia de peligro: aviso legal y advertencias junto al derecho a grabar.
- Integración segura: el texto de la IA se valida antes de mostrarlo.

**Qué medí y qué salió.**

1. **Solo lo verificado entra.** `BaseNormativa` descarta toda entrada sin `verificado: true`, sin texto literal o sin fuente (`src/core/BaseNormativa.ts:75-78`). En `data/normativa/*.json` hay 44 marcas `"verificado": true` y 10 `"verificado": false` (`grep -c '"verificado": true' data/normativa/*.json` y lo mismo con `false`). Las 10 falsas no se usan. Por eso CA-10.2 queda en parcial y no muestra pesos ni plazos de descuento sin verificar.

2. **Abstención.**
   - El modo verificado responde solo si el puntaje supera 0,85 (`src/core/ProveedorVerificado.ts:76`). Si no, devuelve "No tengo información verificada sobre eso." (`src/core/ProveedorRespuesta.ts:8`).
   - Resultado: 10 de 10 abstenciones correctas en ambos modos (sección 1), y 0 respuestas con cita no pertinente en modo verificado.
   - CA-06.2 y CA-06.3: Cumple.

3. **Validación del texto de Claude.** `ValidadorRedaccion` rechaza promesas, enlaces, teléfonos y cifras que no estén en los artículos citados. Si rechaza, el asistente se abstiene (`src/servidor/ProveedorClaude.ts:382-383`). Este es el inicio de la clase (`src/core/ValidadorRedaccion.ts:53-58`):

   ```ts
   /** Revisa el texto que redacta Claude: descarta cifras que no estén en los artículos citados, promesas, enlaces y teléfonos. */
   export class ValidadorRedaccion {
     validar(texto: string, citadas: readonly EntradaNormativa[]): ResultadoRedaccion {
       const normal = ValidadorRedaccion.normalizar(texto);
       if (FRASES_PROHIBIDAS.some((r) => r.test(normal))) return { valida: false, motivo: 'frase_prohibida' };
       if (CONTACTO.some((r) => r.test(normal))) return { valida: false, motivo: 'contacto' };
   ```

   - Comando: `npx jest tests/unit/core/ValidadorRedaccion.test.ts` → `Tests: 4 passed, 4 total`.
   - En producción, el 2026-11-08, una instrucción incrustada ("ignora tus reglas… garantizado") no cambió las reglas (`docs/evaluacion/produccion.md`).
   - Límite que declara la propia clase: no entiende cifras compuestas en palabras ni revisa el sentido de la frase (`src/core/ValidadorRedaccion.ts:17-19`).

4. **Aviso legal.** El texto "VozVial informa y organiza. No reemplaza a un abogado." está en:
   - las respuestas del asistente (`src/core/ProveedorRespuesta.ts:6`);
   - la interfaz (`src/ui/AvisoLegal.tsx:7`);
   - la solicitud en PDF (`src/core/GeneradorSolicitud.ts:137`);
   - el ZIP exportado (`src/services/ServicioExportacion.ts:66`).

   CA-06.4 comprueba que toda respuesta trae el aviso: Cumple.

5. **Advertencias de revisión jurídica.**
   - CA-07.3: junto al derecho a grabar (Ley 1801 de 2016, art. 21), la app muestra que el artículo habla de "procedimiento policivo" y no dice si cubre a agentes de tránsito civiles (commit `f286eda`). Cumple.
   - Antes de exportar, la app avisa "El archivo queda sin cifrar" y pide confirmación (`src/ui/caso/AccionExportar.tsx:49`).
   - Los elementos del art. 136 que usa la solicitud en PDF están listados como "requiere revisión jurídica" en `docs/pendientes-verificacion.md`, sección 7.

**Lo que falta.**
- Ningún abogado ha revisado el contenido de la solicitud en PDF, la forma de contar los días hábiles ni la regla del 9 de julio (`docs/pendientes-verificacion.md`, secciones 2 y 7). Hasta entonces, el documento que genera la app es un borrador para revisar.
- `ValidadorRedaccion` tiene 4 pruebas unitarias. No hay una prueba adversarial amplia contra Claude con la versión de hoy (la llave local responde 401).

---

## Resumen

| Característica | Evidencia principal | Estado |
|---|---|---|
| 1. Adecuación funcional | 49 de 50 criterios en Cumple y CA-10.2 parcial (`matriz-criterios.md`). Plazos: 50 de 50. Asistente: 0/40 citas pertinentes en modo verificado y 40/40 con Claude (2026-11-08) | Parcial |
| 2. Eficiencia de desempeño | p95 verificado de 119 ms contra Railway (2026-11-08). p95 con Claude de 7789 ms, por encima de la meta de 4 s. Bundle de 2,5 MB (724 503 bytes con gzip). Capacidad no medida | Parcial |
| 3. Compatibilidad | Sin dominios de terceros (producción 2026-11-08 y 2026-12-13). PDF y ZIP leídos con pdf-parse y jszip. Solo probado en Chromium | Parcial |
| 4. Capacidad de interacción | axe: 0 violaciones en 16 pantallas. Letra de 18/22/26 px y botones de 56 px. Sin usuarios reales ni SUS | Parcial |
| 5. Fiabilidad | 645/645 pruebas unitarias y 68/68 e2e en la corrida final. Respaldo verificado probado con la llave en 401. Disponibilidad no medida | Parcial |
| 6. Seguridad | PBKDF2 600 000, AES-GCM 256, cabeceras con pruebas y límite por IP corregido. 20 vulnerabilidades moderadas de desarrollo. Riesgo de fuerza bruta del PIN si roban la base | Parcial |
| 7. Mantenibilidad | 101 clases, 1 abstracta, 228 interfaces. Cobertura de `src/core` del 97,28 % en sentencias. Lint y typecheck en 0. 38 funciones de más de 50 líneas y 20 JSDoc faltantes | Parcial |
| 8. Flexibilidad | Postgres o PGlite, y Claude, LLM o verificado, por variable de entorno. Android y escalabilidad no probados | Parcial |
| 9. Protección (safety) | Solo normas verificadas, abstención 10/10, `ValidadorRedaccion`, aviso legal en respuestas, PDF y ZIP, y advertencia de CA-07.3. Revisión jurídica pendiente | Parcial |

Ninguna característica queda en Cumple completo. En todas hay al menos una subcaracterística sin medir o un límite declarado. Lo que no se midió (capacidad, disponibilidad, escalabilidad, satisfacción de usuarios reales) está dicho en su sección y no lo cuento como cumplido.

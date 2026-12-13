# Ciclo de vida del prototipo aplicado a VozVial

Este documento registra **lo que se hizo** en cada etapa del ciclo de vida del prototipo, con fecha, decisiones y problemas. No contiene definiciones.


> **Nota (2026-11-08):** al cierre se retiraron del repositorio, también de su historial, los documentos de trabajo: el plan (`docs/plan.md`), el prompt inicial y los scripts de orquestación con IA, la crítica y el sistema visual, los wireframes de diseño rápido con su suite de capturas, el guion del video y los insumos del documento. Las entradas de abajo los mencionan porque son el registro de lo que se hizo en cada etapa.
## 1. Recolección de requisitos

### 2026-11-08 · Fase 0 · Plan
- **Qué se hizo:** se leyeron `CLAUDE.md`, `docs/historias-usuario.md` (14 historias, 49 criterios) y `docs/base-normativa.md`. Se inicializó el repositorio git y se escribió `docs/plan.md` con el orden de construcción por historia, 12 riesgos técnicos y su mitigación. Se crearon este documento y `docs/refinamiento-historias.md`.
- **Decisiones:**
  - La base normativa y el dominio se construyen antes que las pantallas, porque casi todas las historias dependen de ellos.
  - Esquema de clave envuelta (clave de datos cifrada con el PIN y con el código de recuperación) para que CA-03.1 sea posible sin perder los casos.
  - Tiempos de bloqueo e inactividad configurables por variable de entorno solo para las pruebas.
- **Problemas:** el reconocimiento de voz del navegador no funciona en todos los navegadores y, en Chrome, el audio lo procesa Google. Se declara en la app y se ofrece siempre la opción de escribir.

### 2026-11-08 · Fase 2 · Base normativa
- **Qué se hizo:**
  - Seis agentes descargaron con `curl` las páginas oficiales de cada norma. Las fuentes fueron la Secretaría del Senado, Función Pública, MinTransporte y los decretos en PDF de Presidencia.
  - Los HTML crudos quedaron guardados en `data/fuentes/` para responder "¿de dónde sale esto?".
  - El texto literal se extrajo con scripts y no a mano.
  - Otros seis agentes, que buscaban errores a propósito, volvieron a descargar cada fuente y compararon palabra por palabra.
  - Resultado: 39 entradas, 35 verificadas, 108 infracciones del art. 131, 11 parámetros (9 verificados; los 2 sin verificar son `plazo_pago_reducido_50` y `plazo_pago_reducido_75`, contados en `data/normativa/parametros.json`), 45 preguntas verificadas y un banco de 60 preguntas (40 con sustento, 10 sin sustento, 10 fuera de tema).
  - Todo lo que quedó sin verificar está en `docs/pendientes-verificacion.md`.
- **Decisiones:**
  - Las notas de vigencia de la fuente no van dentro de `texto_literal`; van en `notas`.
  - `verificado_por` dice que la verificación fue automatizada y que falta la revisión humana de Juan.
  - Los plazos para pagar con descuento quedaron `verificado: false`, porque el texto dice "días" sin decir "hábiles".
- **Problemas encontrados:**
  - **Unidad de la multa:**
    - Desde 2024 la unidad es la UVB (art. 313 de la Ley 2294 de 2023), no el SMDLV.
    - El valor 2026 de la UVB sale de una resolución de MinHacienda que no se pudo descargar.
    - Por eso ninguna infracción tiene valor en pesos, lo que afecta a CA-10.2.
  - **Fotodetección (CA-11.2 y CA-11.3):**
    - El art. 8 de la Ley 1843 cuenta los 11 días hábiles "a partir del recibo del comparendo" en la dirección del RUNT, no desde la "notificación".
    - La fecha del caso de prueba coincide (1 dic 2026), pero cambia el concepto. Requiere revisión jurídica.
  - **Derecho a grabar (CA-07.3):** el art. 21 de la Ley 1801 habla de "procedimiento policivo" y no menciona a los agentes de tránsito civiles.
  - **Día hábil:** ninguna norma de la base define "día hábil". Excluir sábados, domingos y festivos queda como decisión pendiente de sustento.
  - **Festivo del 9 de julio:** la Ley 2578 de 2026 agrega un festivo el 9 de julio, que quedó "en revisión".

## 2. Diseño rápido

### 2026-11-08 · Fase 1 · Base del proyecto, sistema visual y wireframes
- **Qué se hizo:**
  - App Expo SDK 58 con Expo Router y TypeScript estricto (`noUncheckedIndexedAccess`).
  - Pruebas y calidad: Jest con dos proyectos (dominio en Node con WebCrypto y app con `jest-expo`), Playwright con Pixel 7, axe y ESLint.
  - Servidor local del asistente (puerto 3001) y servidor e2e que sirve la app y `/api/asistente` en el mismo origen, como en Vercel.
  - `vercel.json` con cabeceras de seguridad y una CSP que bloquea scripts de terceros. No se desplegó nada.
  - Sistema visual en `src/ui/`:
    - todos los pares de color cumplen WCAG AA; el más bajo es 5,56:1 y lo comprueba una prueba;
    - tres tamaños de letra, 18/22/26 px, que se conservan al volver a entrar;
    - botones de 56 px como mínimo;
    - componentes `BotonEscuchar`, `TarjetaCita` y `AvisoLegal`.
  - Wireframes navegables de las 7 secciones, con los datos de ejemplo marcados como "Ejemplo".
  - 26 capturas en `docs/diseno-rapido/`.
- **Decisiones:**
  - "Acerca del prototipo" y "Política de datos" quedan fuera de la sesión, porque se enlazan desde el registro.
  - Se usan rutas relativas en vez del alias `@/`, porque el resolver de ESLint de Expo no lo soporta.
  - Se usa ESLint 9, porque la versión 10 rompe `eslint-plugin-react`.
- **Problemas:**
  - La primera revisión con axe encontró violaciones serias (`label-content-name-mismatch`): la etiqueta del botón "Me pararon" decía "registrar" y el botón decía "grabar". Se corrigieron y quedaron 0 violaciones.
  - Chromium sin interfaz no lee en voz alta, así que el e2e de "Escuchar" solo comprueba la llamada. La voz real se muestra en el video.

## 3. Construcción

### 2026-11-08 · Fase 3 · Dominio orientado a objetos
- **Qué se hizo:** clases TypeScript puras en `src/core/`, sin React, con WebCrypto inyectado. Se escribieron en cuatro bloques en paralelo y después se integraron:
  - **Tiempo:** `FechaCivil`, `FestivosColombia` (Ley 51 de 1983 más el cálculo de la Pascua), `ParametrosPlazos` y `CalculadoraPlazos`.
  - **Seguridad:** `ValidadorRegistro`, `ServicioCredenciales` (PBKDF2-SHA256, 600 000 iteraciones), `ControlIntentos`, `GestorClaves` y `CodigoRecuperacion`.
  - **Casos:** `Caso`, `Evidencia`, `Comparendo`, `ParserComparendo`, `CatalogoInfracciones` y `GeneradorSolicitud`.
  - **Asistente:** `NormalizadorEspanol`, `BaseNormativa`, `ProveedorRespuesta` con dos implementaciones (`ProveedorVerificado` y `ProveedorLLM`), `DetectorTema` y `AsistenteNormativo`. También la interfaz `ProveedorVoz`.
  - **Clave envuelta:** una clave de datos AES-GCM que se cifra con el PIN y también con el código de recuperación.
  - **Resultado:** 31 suites y 320 pruebas unitarias pasan; typecheck y lint están limpios.
- **Decisiones:**
  - `FechaCivil` propia para no depender de los husos horarios de `Date`.
  - Los plazos salen de `parametros.json`, no de constantes en el código.
  - Con el `parametros.json` real, la calculadora da las 5 filas de la tabla de `docs/base-normativa.md`.
  - `AsistenteNormativo` valida cada cita contra la base: mismo texto y misma URL. Si una cita no coincide, se abstiene.
  - Una prueba verifica que `src/core` no importa React ni Expo.
- **Problemas:**
  - **Asistente con el banco de evaluación:** la primera evaluación dio 0 de 40 citas pertinentes y 39 de 40 falsas abstenciones con el umbral de 0,85. Las abstenciones correctas y las de fuera de tema dieron 10 de 10 cada una.
    - Causa: el banco está redactado distinto a las preguntas verificadas, a propósito para no evaluar con lo mismo, y el umbral es estricto.
    - Este hallazgo va a la etapa de evaluación y refinamiento.
  - **Límite del PIN:** un PIN de 6 dígitos tiene solo 10⁶ combinaciones. Con el hash, alguien podría probarlas todas sin conexión. CA-01.6 se cumple (el PIN no está en claro), pero el límite se declara.

### 2026-11-08 · Fase 4 · Módulos 1, 3, 4 y 5 en paralelo
- **Qué se hizo:**
  - Primero un agente de infraestructura dejó la base común: `AlmacenCifrado` (IndexedDB con AES-GCM y la clave de datos envuelta con el PIN y con el código de recuperación), `ServicioCuenta`, `RepositorioCasos`, la sesión en memoria con cierre por inactividad, los layouts y `e2e/utilidades.ts`. Sus pruebas unitarias usan `fake-indexeddb` y comprueban que en el almacén no aparecen el PIN, el nombre ni el texto de una nota.
  - Después, cuatro agentes construyeron en paralelo los módulos 1 (cuenta y acceso, HU-01 a HU-03), 3 (asistente, HU-05, HU-06 y RNF-01), 4 (Me pararon y evidencias, HU-07 y HU-08) y 5 (comparendo y plazos, HU-09 a HU-12). Cada uno con una prueba e2e por criterio, con el id en el nombre, y su captura en `evidencias/`.
  - Los wireframes de la etapa 2 se reemplazaron por pantallas reales conectadas al dominio de `src/core/`.
  - OCR del comparendo con tesseract.js autoalojado en `public/tesseract/` (worker, núcleo WASM y modelo `spa`): la CSP no permite CDN y la foto no sale del celular. Solo se probó con imágenes sintéticas (`e2e/fixtures/comparendo-prueba.png`).
  - Reporter `e2e/reporter-matriz.ts` que escribe `docs/evaluacion/matriz-criterios.md` y prueba `e2e/axe.spec.ts` sobre 10 pantallas (CA-04.3).
  - Revisores que buscaban errores a propósito, uno por módulo, revisaron cada "Cumple" débil y corrigieron pruebas y pantallas.
- **Decisiones:**
  - Para que varias suites corrieran a la vez sin pisarse se escribió `scripts/e2e-aislado.sh <nombre> <puerto> <specs>`: cada agente usa su propio build (`dist-<nombre>`), su puerto y su carpeta de resultados. `scripts/build-e2e.sh` serializa los builds con `flock` sobre `.cache/` para que dos builds simultáneos no choquen en la caché de Metro.
  - El build e2e inyecta tiempos cortos (bloqueo de 3 s, inactividad de 5 s y 1000 iteraciones PBKDF2). La app real usa 5 min, 10 min y 600 000.
  - La matriz acumula resultados por criterio en `docs/evaluacion/resultados-e2e.json`, así cada suite actualiza solo sus criterios.
  - Los módulos 2 (salvo axe), 6 y 7 no se priorizaron para el prototipo.
- **Problemas reales:**
  - **Carga diferida de rutas.** Con la carga diferida de Expo Router (`asyncRoutes`), cada pantalla se descarga la primera vez que se abre; sin red, una pantalla todavía no visitada no abriría, y CA-06.5 promete accesos a lo que funciona sin conexión. Se puso `"asyncRoutes": false` en `app.json` para que todas las rutas vayan en el paquete inicial. Aun así no hay service worker: si se recarga sin internet, la app no abre.
  - **Suite de diseño rápido.** `e2e/diseno-rapido.spec.ts` recorría los wireframes y, al volverse reales las pantallas, sobrescribía las capturas históricas de `docs/diseno-rapido/`. Se desactivó en la suite normal y solo corre con `DISENO_RAPIDO=1`. Por eso `npm run e2e` muestra 14 pruebas omitidas.
  - **Fechas futuras.** El formulario del comparendo rechaza fechas posteriores a hoy. Los ejemplos de CA-11.1 y CA-11.2 son del 13 nov 2026, así que sus pruebas fijan el reloj en ese día. El fixture del comparendo trae 13/11/2026: antes de esa fecha no se puede guardar a mano tal cual.
  - **Tiempos de e2e.** La suite completa (`npm run e2e`) tarda unos 2 minutos en este computador: 45 pruebas pasan y 14 se omiten. Una suite aislada pequeña (hu06 y axe, 6 pruebas) tarda unos 22 s. Corren con un solo worker (`workers: 1` en `playwright.config.ts`).

## 4. Evaluación

### 2026-11-08 · Evaluación con la matriz, axe y el banco del asistente
- **Qué se hizo:**
  - **Matriz de criterios** (`docs/evaluacion/matriz-criterios.md`, generada por Playwright): 50 criterios (49 de las historias y RNF-01). **40 Cumple, 1 Cumple parcialmente (CA-10.2), 0 No cumple y 9 Sin prueba** (CA-04.1, CA-04.2, CA-13.1 a CA-13.3 y CA-14.1 a CA-14.4).
  - **Accesibilidad** (`docs/evaluacion/axe-reporte.md`): axe con `wcag2a` y `wcag2aa` en 10 pantallas (bienvenida, registro, entrar, inicio, asistente, Me pararon, Mis casos, registrar comparendo, ajustes y acerca): **0 violaciones** críticas, serias, moderadas o menores. axe no reemplaza una revisión con lector de pantalla.
  - **Asistente, medición ANTES** (`npm run eval:asistente`, umbral 0,85, 45 preguntas verificadas, banco de 60):
    - citas pertinentes 0/40 (0 %), meta ≥ 95 %: **No cumple**;
    - abstenciones correctas 10/10 (100 %), meta ≥ 90 %: **Cumple**;
    - fuera de tema 10/10; falsas abstenciones 39/40; citas no pertinentes 0/40; con sustento marcadas fuera de tema 1/40;
    - la pertinente queda en primer lugar, sin umbral, en 21/40;
    - p50 1,07 ms y p95 2,45 ms en local, en proceso y sin red.
- **Hallazgos que pasan a refinamiento:**
  - CA-10.2 no puede mostrar el valor en pesos de 2026: la UVB 2026 no está verificada.
  - CA-11.2 y CA-11.3 hablan de "notificación", pero el art. 8 de la Ley 1843 cuenta desde el "recibo del comparendo".
  - CA-07.3 se apoya en el art. 21 de la Ley 1801, que habla de "procedimiento policivo".
  - CA-06.5 solo vale con la app ya abierta.
  - El asistente se abstiene casi siempre que la pregunta usa otras palabras.
- **Lo que no se pudo evaluar:** RNF-02 desde Vercel (no se ha desplegado) y la voz real (Chromium sin interfaz no habla; se muestra en el video).


## 5. Refinamiento

### 2026-11-08 · Refinamiento de criterios y del asistente
- **Criterios aclarados** (detalle, motivo y evidencia en `docs/refinamiento-historias.md`; en `docs/historias-usuario.md` quedan marcados "(refinado 2026-11-08, ver refinamiento)"):
  - CA-11.2 y CA-11.3: los 11 días hábiles se cuentan desde el recibo del comparendo en la dirección del RUNT. Si el día del recibo cuenta queda marcado como "requiere revisión jurídica".
  - CA-10.2: se divide en (a) sanción en su unidad legal con fuente y remisión a SIMIT, que cumple, y (b) valor en pesos del año, bloqueado hasta verificar la UVB 2026. Sigue "Cumple parcialmente".
  - CA-07.3: el derecho a grabar se sustenta en el art. 21 de la Ley 1801 y su aplicación a agentes de tránsito civiles requiere revisión jurídica. La pantalla Me pararon muestra el resumen verificado y la cita, pero **no** muestra esa advertencia; la advertencia está en las respuestas PV-002 y PV-003 del asistente. Agregarla a la pantalla queda para la entrega final.
  - CA-06.5: vale con la app ya abierta (no hay service worker).
  - CA-11.1 y CA-11.2: la app rechaza fechas futuras y las pruebas usan reloj fijo.
  - HU-04 (CA-04.1 y CA-04.2), HU-13 y HU-14: pospuestas para la entrega final, sin borrar sus criterios.
- **Refinamiento del asistente:**
  - Diagnóstico de 40 errores: el puntaje premiaba casi solo las palabras de las preguntas verificadas, faltaba raíz de las palabras, "inspector" se trataba como "agente" y varios artículos verificados no tenían pregunta.
  - Cambios generales en `NormalizadorEspanol`, `ProveedorVerificado` y `DetectorTema`, y 4 preguntas verificadas nuevas (PV-046 a PV-049). Umbral, margen y pesos se calibraron sin el banco: costo 208 frente a 249 de abstenerse siempre.
- **Reevaluación (DESPUÉS)**, con el mismo banco (umbral 0,85, margen 0, 49 preguntas verificadas):
  - citas pertinentes 0/40 (0 %): **sigue No cumple**;
  - abstenciones correctas 10/10 (100 %): **Cumple**;
  - fuera de tema 10/10; falsas abstenciones 39/40; citas no pertinentes 0/40; con sustento marcadas fuera de tema 1/40;
  - la pertinente queda en primer lugar, sin umbral, en 24/40 (antes 21/40);
  - p50 3,71 ms y p95 6,31 ms en local.
  - Cota informativa, no usada: lo mejor posible en el banco con al menos 90 % de abstenciones correctas es 8/40 con umbral 0,70.
- **Lectura honesta:** el ciclo evaluar → refinar → reevaluar se aplicó de verdad, pero la mejora casi no se ve en las respuestas entregadas. Con búsqueda por palabras la calibración no separa bien lo que tiene sustento de lo que no. Para la entrega final hacen falta más preguntas verificadas revisadas por una persona o un buscador por significado.
- **Pruebas tras el refinamiento:** jest 336/336 (32 suites); e2e del asistente (hu05, hu06 y rnf01) 9/9; `tsc` y `eslint` sin errores. En el cierre se corrió la suite completa y se regeneró la matriz: sigue en 40 Cumple, 1 Cumple parcialmente, 0 No cumple y 9 Sin prueba.
- **Correcciones de cierre:** la pantalla "Acerca del prototipo", el README, el guion, los insumos y la observación de CA-06.1 decían "45 preguntas verificadas"; se cambió a 49. ESLint fallaba al analizar los scripts guardados en `docs/prompts/`, que no son código de la app; se agregaron a sus exclusiones.


## 6. Entrega

### 2026-11-08 · Entrega preparada (sin publicar)
- **Qué se hizo:**
  - `README.md` como manual técnico: estado por módulo con la matriz, diagramas Mermaid de capas, de clases y de secuencia, instalación y comandos, variables de entorno que el código lee de verdad, privacidad (qué se guarda, dónde y cómo se cifra), base normativa y limitaciones.
  - `docs/despliegue.md`: revisión previa, comandos de GitHub y Vercel, comprobaciones con `curl` y medición del p95 con `npm run eval:asistente -- --url`. **No se publicó nada**: lo publica Juan desde su cuenta. La función `api/asistente.ts` nunca se ha compilado en Vercel y RNF-02 sigue sin medir.
  - Guion del video: recorrido criterio por criterio de los módulos 1, 3, 4 y 5 (unos 9,5 minutos), con CA-10.2 presentado como parcial. Fue un documento de trabajo y se retiró del repositorio el 2026-11-08; no hay copia versionada.
  - `docs/insumos-documento.md`: clasificación del prototipo, lo real frente a lo simulado, resumen de este ciclo de vida, resultados con los números finales y la propuesta, no probada, del modo LLM y la transcripción en el servidor.
  - Scripts de orquestación usados con el asistente de programación con IA, guardados en `docs/prompts/`.
  - Limpieza de los builds y resultados aislados (`dist-*`, `test-results-*`, `.cache`).
- **Pendiente para Juan:** publicar en GitHub y Vercel, medir RNF-02 desde Vercel, ver los diagramas Mermaid renderizados en GitHub, cambiar la fecha del fixture a 06/11/2026 si graba antes del 13 nov 2026, confirmar con la app el ejemplo de CA-12.1 del guion, y la revisión jurídica y humana de lo listado en `docs/pendientes-verificacion.md`.

### 2026-11-08 · Publicación
- **Qué se hizo:**
  - Se creó el repositorio https://github.com/gonzalezvar/vozvial, se subió el historial completo y luego se hizo público para la docente, después de revisar que no tuviera secretos.
  - Se publicó en Railway: https://vozvial-production.up.railway.app.
  - Se verificaron las rutas, las cabeceras CSP y HSTS, el asistente y la consola del navegador sin errores.
  - Se midió RNF-02 contra el despliegue: p95 de 119 ms.
- **Decisiones:**
  - Railway en lugar de Vercel, porque es la cuenta que tiene el equipo.
  - Un solo servicio Node (`scripts/servidor-produccion.ts`) que reutiliza el servidor de las pruebas e2e, así producción y pruebas sirven la app igual.
  - `.railwayignore` para subir solo lo necesario.
- **Problemas:**
  - La primera subida con `railway up` se cortó por tiempo: subía unos 58 MB con evidencias y fuentes. Se resolvió con `.railwayignore`.
  - Railway no pudo conectarse al repo privado, porque su app de GitHub no tiene acceso. Por eso se despliega desde el equipo local.



## 7. Segunda iteración del ciclo

### 2026-11-08 · Asistente con Claude, base de datos cifrada, rediseño y guía
Esta iteración volvió a pasar por las seis etapas, a partir de lo que dejó la evaluación de la primera.

1. **Recolección de requisitos.**
   - La evaluación del asistente en modo verificado dio 0 de 40 citas pertinentes: con preguntas en palabras propias casi siempre se abstiene.
   - Con la app publicada, la cuenta vivía solo en un navegador: si el conductor cambiaba de celular o borraba los datos, perdía sus casos.
   - Las pantallas se veían como formularios sueltos y no había ayuda para quien abre la app por primera vez.
2. **Diseño rápido.**
   - Crítica de las pantallas anteriores y sistema visual "papel y petróleo": fondo cálido, un solo color de acción, terracota solo para urgencias e iconos propios. La crítica y la descripción del sistema fueron documentos de trabajo y se retiraron del repositorio el 2026-11-08; el sistema visual que quedó está en el código del tema (`src/ui`).
   - Protocolo de la base de datos con cifrado de extremo a extremo (`docs/bd.md`), antes de escribir código.
3. **Construcción.**
   - Asistente con Claude (`src/servidor/ProveedorClaude.ts`): toda la base verificada va en el system, la salida es JSON con citas, las citas se validan contra la base y `ValidadorRedaccion` revisa el texto. Si Claude falla, responde el modo verificado.
   - Postgres en Railway (PGlite en local y pruebas), API de cuentas, sesiones, recuperación, casos y evidencias, y `SincronizadorCasos` en el navegador.
   - Rediseño de 13 pantallas, "Mis casos" ordenado por urgencia (`PrioridadCasos`) y "Borrar todos mis datos".
   - Guía: recorrido de 5 pasos, `/ayuda` y botón "Ayuda" en cada pantalla.
4. **Evaluación.**
   - Suite completa: 55 pruebas e2e pasan, 0 fallan; jest 496/496 (44 suites); `tsc` y `eslint` sin errores; axe sin violaciones serias en 12 pantallas.
   - Matriz: 42 Cumple, 1 Cumple parcialmente (CA-10.2), 0 No cumple, 7 Sin prueba.
   - Asistente con Claude probado en vivo con preguntas naturales que antes se abstenían: responde con cita en 3 a 6 s, y se abstiene o declina bien en preguntas sin sustento, fuera de tema o con intento de inyección. **No se ha medido con el banco** (`npm run eval:asistente -- --claude`), así que RNF-03 sigue con el resultado del modo verificado.
   - Hallazgo: con Claude, la respuesta sobre grabar a un agente dejó de advertir que el art. 21 de la Ley 1801 habla de "autoridad de Policía", porque las notas de la base no le llegaban. Se corrigió pasando a Claude solo la frase "Requiere revisión jurídica" de cada entrada (`BaseNormativa.advertencia`); probado en vivo, la respuesta vuelve a decir que la norma no aclara si cubre a los agentes de tránsito civiles.
   - Revisión visual a 412 px: en las pantallas con "Volver", los botones "Ayuda" y "Escuchar" bajaban a una segunda fila por 5 px; se ajustó el espacio entre botones.
5. **Refinamiento.**
   - CA-14.1 y CA-14.4 vuelven al prototipo; CA-14.4 incluye borrar la cuenta del servidor. CA-02.1 se prueba también desde otro navegador (`docs/refinamiento-historias.md`).
   - La regla de privacidad cambió: al servidor ya no viaja solo la pregunta, sino también datos cifrados que no puede leer. Se actualizaron `CLAUDE.md`, el README, la política y "Acerca del prototipo".
6. **Entrega.** Código en commits por tema y en GitHub, `SECRETO_SERVIDOR` definido y redespliegue en Railway. En producción se comprobó: el servidor arranca con Postgres y el secreto definido; `/bienvenida`, `/guia`, `/acerca` y `/entrar` responden 200 sin errores de consola; "Acerca del prototipo" muestra el texto nuevo; `/api/cuentas/parametros` responde; el asistente responde en modo Claude con citas (por ejemplo, SOAT con los arts. 131 y 125 de la Ley 769); y el log de Railway no contiene el texto de la pregunta.
   - Cuentas de demostración sembradas en la base de producción desde el contenedor de la app: 3 cuentas y 7 casos (`docs/usuarios-demo.md`).
   - **Pendiente:** probar en producción el registro y la entrada desde otro navegador con una cuenta real.

- **Pendiente para Juan:** medir el banco con Claude (gasta créditos), fijar un límite de gasto en la consola de Anthropic y la revisión jurídica de `docs/pendientes-verificacion.md`.

### 2026-11-08 · Revisión completa con la API real de Anthropic
1. **Evaluación.**
   - E2E local completa con Claude real (no simulado): 51 de 55 en la primera corrida.
     - Dos fallos venían de pruebas que comparaban con el texto fijo del modo verificado. Se cambiaron para que en modo Claude comparen con el texto y las citas que devuelve el servidor. Siguen validando norma, artículo, texto literal, fecha y enlace.
     - Los otros dos eran un defecto real: el build de pruebas cierra la sesión a los 5 s sin actividad y, mientras Claude respondía, la sesión se cerraba y la respuesta se perdía.
   - Banco con Claude (60 preguntas): 35/40 citas pertinentes. Los 5 fallos eran tiempo agotado (más de 12 s); las mismas preguntas repetidas respondían en 2 a 4,5 s.
   - Suite contra producción: 27 de 28. La ruta inexistente mostraba la página de Expo Router en inglés.
2. **Refinamiento.**
   - El asistente mantiene la sesión activa mientras escucha la voz o espera la respuesta, como ya hacía "Me pararon".
   - Segunda petición a Claude si la primera no responde en 5 s; gana la primera que llegue y la otra se cancela. Al conectarla se halló que `crearAsistenteServidor` no pasaba esa opción al proveedor; se corrigió y tiene prueba unitaria.
   - Las instrucciones de Claude aclaran que festivos y días hábiles son del tema.
   - Pantalla propia en español para rutas inexistentes (`app/+not-found.tsx`).
3. **Reevaluación.**
   - E2E local con Claude real: 55 de 55. Unitarias: 503 de 503.
   - Banco con Claude: 40/40 citas pertinentes, 10/10 abstenciones y 10/10 fuera de tema, 0 respaldos; p50 de 2,2 s y p95 de 7,8 s.
   - Producción: 28 de 28 después de redesplegar con la pantalla 404, y otra vez 28 de 28 después de desplegar la sesión activa y la segunda petición a Claude. Los logs de Railway no contienen las preguntas ni registran tiempos agotados.
4. **Limpieza.** Se retiraron del repositorio y de su historial los documentos de trabajo (ver la nota al inicio). Antes se guardó un respaldo completo del repositorio fuera de la carpeta del proyecto.


## 8. Tercera iteración: implementación final

### 2026-12-13 · Implementación final (HU-04, CA-07.3, HU-13, HU-14, plazos, seguridad y calidad del código)

Trabajé en seis frentes en paralelo, cada uno en una rama propia, y después los integré en `main` con historia lineal: seguridad, calidad del código, motor de plazos y semilla de demostración, accesibilidad y descuentos, exportar y borrar un caso (HU-14) y la solicitud de audiencia en PDF (HU-13).

1. **Recolección de requisitos.**
   - Releí los criterios que el prototipo dejó pospuestos en `docs/historias-usuario.md`: CA-04.1 y CA-04.2 (letra y "Escuchar"), CA-13.1 a CA-13.3 (solicitud) y CA-14.2 y CA-14.3 (exportar y borrar un caso). También CA-07.3, refinado el 2026-11-08, que dejaba pendiente mostrar en "Me pararon" la duda sobre el art. 21 de la Ley 1801 de 2016.
   - HU-13: revisé `GeneradorSolicitud`, `Caso`, `Comparendo`, `Evidencia` y `CalculadoraPlazos`, y la pantalla, que mostraba datos de ejemplo y decía "Simulación". Confirmé que `L769-2002-art136` y `L1843-2017-art8` están en `verificado: true` y encontré que la app no pedía ni la cédula ni la dirección.
   - HU-14: definí qué lleva el archivo exportado (datos legibles, archivos originales con su fecha, la solicitud si existe y una explicación sencilla) y revisé dónde vive un caso: IndexedDB (`AlmacenCifrado`) y Postgres (`RepositorioDatosCifrados`).
   - Plazos: la formulación prometió que el motor "calcula sin error los plazos de 50 casos de prueba con festivos y fines de semana". Para la demostración, la docente necesita ver un caso por vencer, uno vencido y uno de fotodetección el día en que abra la app.
   - En `data/normativa/parametros.json` encontré verificados los porcentajes de pago del art. 136 de la Ley 769 de 2002 (50, 75 y 100) y sin verificar los plazos de 5 y 20 días y la UVB en pesos. La app no mostraba ninguno.
   - Seguridad: auditoría de dependencias, cabeceras, límites, validación, cifrado, secretos y una revisión tipo OWASP Top 10 (2021). La vista previa del PDF va en un iframe con una URL `blob:`, así que la CSP tenía que permitirlo sin romper tesseract.js, MediaRecorder ni la ubicación.
   - Calidad: nombres claros, funciones pequeñas, sin números mágicos, errores propios, JSDoc en las APIs públicas, sin duplicados y POO real.

2. **Diseño rápido.**
   - Solicitud: un documento con encabezado al organismo, ciudad y fecha, solicitante, comparendo con la fecha límite, hechos, solicitud de audiencia, pruebas con huella SHA-256, fundamento normativo, firma y aviso. En el dominio, `FundamentoSolicitud` (solo normas verificadas) y `HuellaDigital` (SHA-256 con WebCrypto); en servicios, `ServicioPDFSolicitud` (pdf-lib) y `ServicioSolicitud`. Los datos personales nuevos van dentro del `Caso`, que ya se cifra con AES-GCM, sin tablas nuevas.
   - Exportación: `ServicioExportacion` con dependencias inyectadas (lector de evidencias, una fuente de PDF opcional y un reloj) y la descarga en una clase aparte, `DescargaNavegador`. El botón "Exportar" pide confirmar, con el mismo patrón que "Borrar".
   - HU-04: medir el tamaño real con `getComputedStyle` y simular `speechSynthesis` registrando idioma y texto, porque el Chromium de prueba no tiene voces.
   - CA-07.3: reutilizar `EntradaNormativa.advertencia`, que sale de las notas de la base, en vez de escribir el texto otra vez.
   - Descuentos: una clase de dominio, `OpcionesPagoMulta`, que solo acepta parámetros verificados y con sustento, y una tarjeta "Si decides pagar" sin pesos y sin fechas.
   - Plazos: un oráculo que no importa nada de `src/core/` (`date-holidays`, solo festivos públicos, y su propio contador de días hábiles) y la clase `PlanificadorEscenariosDemo`, que elige las fechas de la semilla con `CalculadoraPlazos` según el día en que se corre.
   - Seguridad: las cabeceras salen de `vercel.json` a la clase `CabecerasSeguridad`, única fuente de verdad, con `blob:` solo donde hace falta.
   - Calidad: medir antes de cambiar, con tres scripts sobre la API del compilador de TypeScript (`medir-funciones`, `contar-jsdoc` y `contar-poo`), la regla `@typescript-eslint/naming-convention` en "error" y jscpd para duplicados.

3. **Construcción.**
   - HU-13 con TDD en un caso nuevo (exigir la dirección de notificación): prueba roja en `f16f85c` (salida en `docs/evaluacion/tdd-rojo.txt`), implementación mínima y refactor sin cambio de comportamiento. Después, el contenido completo, el PDF carta con ajuste de líneas y "Página n de m", la pantalla con faltantes, "Ir a: <campo>", vista previa y descarga, la política de datos, "Acerca del prototipo", `docs/bd.md` y la sección 7 de `docs/pendientes-verificacion.md`.
   - HU-14: `ServicioExportacion`, `DescargaNavegador`, `AccionExportar` y el cableado en el detalle del caso. Al integrar, conecté `ServicioSolicitud` como fuente del PDF en `crearServicioExportacion()` (`src/state/servicios.ts`), así que el ZIP lleva `solicitud-audiencia.pdf` cuando el caso tiene los datos completos.
   - `e2e/hu04-accesibilidad.spec.ts`; el campo `advertencia` de `DerechoClave` con el recuadro "Ojo: la ley no lo aclara del todo"; `OpcionesPagoMulta` y la tarjeta del detalle del comparendo.
   - `scripts/generar-casos-plazos.ts`, `tests/fixtures/plazos-50-casos.json` y la prueba parametrizada; `PlanificadorEscenariosDemo` conectado a `semillaDemo.ts` sin cambiar el cifrado de extremo a extremo; `docs/usuarios-demo.md` regenerado con `--solo-doc`, sin tocar ninguna base.
   - `npm audit fix` sin `--force`, `CabecerasSeguridad` con `frame-src 'self' blob:` y `Cross-Origin-Opener-Policy`, la función `ipCliente` y el informe `docs/seguridad.md`.
   - `ClienteApiBase` abstracta, la regla de nombres, `ConstructorIndiceVerificado` y otras funciones partidas, dos duplicados quitados, constantes con nombre, la razón de cada `catch` que convierte un error en un valor y 49 JSDoc en `src/core`.

4. **Evaluación.** Medí todo sobre `main` ya integrado; las salidas quedaron en `docs/evaluacion/salidas/`.
   - `npm run typecheck` y `npm run lint`: 0 errores (`typecheck.txt`, `lint.txt`).
   - Pruebas unitarias: 643 de 643 en 59 suites (al empezar la iteración eran 503 en 44).
   - Cobertura de las unitarias (`cobertura.txt`, `cobertura-core.txt`): global 89,66 % de sentencias, 78,36 % de ramas, 91,86 % de funciones y 92,32 % de líneas; `src/core`, 97,28 %, 87,97 %, 98,99 % y 99,25 %. Solo cuentan los archivos que alguna prueba unitaria carga: las pantallas de `app/` se prueban con e2e.
   - E2E completa (`e2e.txt`): 67 pruebas, 66 pasaron y 1 falló. Falló "seguridad: con la CSP ... el iframe del PDF": la prueba esperaba que el iframe cargara el PDF, y eso solo pasa en navegadores con visor de PDF. En el chromium-headless-shell de las pruebas el blob se descarga y el evento `load` nunca llega. Lo comprobé fuera de la suite, corregí la prueba y la spec pasó 4 de 4 (`e2e-seguridad-reintento.txt`). No era un defecto de la app.
   - Matriz (`docs/evaluacion/matriz-criterios.md`): 50 criterios, **49 Cumple, 1 Cumple parcialmente (CA-10.2), 0 No cumple y 0 Sin prueba**. Los criterios nuevos (CA-04.1, CA-04.2, CA-07.3, CA-13.1 a CA-13.3, CA-14.2 y CA-14.3) cumplen.
   - Accesibilidad: agregué a `e2e/axe.spec.ts` el detalle del comparendo, el detalle del caso y la solicitud (formulario y vista previa). axe con `wcag2a` y `wcag2aa` en 16 pantallas: 0 violaciones críticas, serias, moderadas o menores (`e2e-axe.txt`, `docs/evaluacion/axe-reporte.md`).
   - Plazos: el motor coincidió con el oráculo en los 50 casos (53 de 53 pruebas). Con tres fallas metidas a propósito y deshechas, la prueba las detecta: Reyes sin traslado (13 fallos), sin Jueves Santo (6) y contando el día del evento (38). La semilla deja siempre el caso por vencer con 2 días hábiles exactos en un barrido diario de diciembre de 2026 a abril de 2027.
   - HU-13: la e2e descarga el PDF y lo lee con pdf-parse; la huella SHA-256 de la foto y de la nota coincide con la calculada en la prueba. HU-14: la e2e abre el ZIP, compara la foto byte a byte, lee el PDF incluido (número, cédula y art. 136) y, al borrar, revisa IndexedDB y el servidor por la API.
   - Asistente en modo verificado (`eval-verificado.txt`): citas pertinentes 0 de 40 (0 %), abstenciones correctas 10 de 10, fuera de tema 10 de 10; el 100 % de las respuestas lleva cita (respondió 0 de 0); p50 3,98 ms y p95 6,40 ms en local. Son las mismas cifras de precisión del 2026-11-08: el refactor de `ProveedorVerificado` no cambió sus decisiones.
   - Asistente con Claude (`eval-claude.txt`): no pude medirlo hoy. La llave del `.env` local respondió HTTP 401 y las 60 preguntas cayeron al modo verificado. Conservé el último resultado válido (`docs/evaluacion/asistente-claude.md`, 2026-11-08): 40 de 40 citas pertinentes, 10 de 10 abstenciones correctas, 10 de 10 fuera de tema; p50 2,2 s y p95 7,8 s.
   - Seguridad: `npm audit --omit=dev` bajó de 24 vulnerabilidades (1 crítica y 1 alta) a 20 moderadas. Encontré un fallo real: la API de datos tomaba la primera entrada de `X-Forwarded-For`, que escribe el cliente, y así se saltaba el límite por IP (la prueba daba 200 donde debía dar 429).
   - Calidad, en la rama del refactor: funciones de más de 50 líneas, de 41 a 37; clases e interfaces de `src/core` sin JSDoc, de 62 a 13; duplicación (jscpd, 8 líneas) de 0,30 % a 0,29 %; ningún `catch` vacío. Con todo integrado, las clases nuevas de las otras ramas suben los conteos: 38 funciones de más de 50 líneas, 6 archivos de más de 400 líneas y 20 clases o interfaces de `src/core` sin JSDoc (`npx tsx scripts/medir-funciones.ts` y `npx tsx scripts/contar-jsdoc.ts`).
   - Errores encontrados al construir: pdf-lib no cargaba en el bundle web de Metro (por `tslib`); con el reloj congelado la sincronización perdía evidencias recién agregadas; y el detalle del caso no se volvía a leer al regresar del registro del comparendo, así que la siguiente evidencia guardaba el caso sin comparendo.

5. **Refinamiento.**
   - `metro.config.js` resuelve `tslib` a `tslib.es6.js` solo para pdf-lib.
   - El detalle del caso vuelve a leer el caso al recibir el foco (`useFocusEffect`), y borrar un caso muestra un mensaje si falla.
   - Corregí el límite por IP para usar la última entrada de `X-Forwarded-For`, quité `blob:` de `script-src` y dejé `object-src 'none'`.
   - Mostré la advertencia del art. 21 en "Me pararon" y los porcentajes de pago reducido en el comparendo, sin los plazos de 5 y 20 días porque siguen en `verificado: false`.
   - El oráculo de plazos se niega a generar casos que toquen el 9 de julio (Ley 2578 de 2026, en revisión jurídica); el caso "por vencer" de la semilla pasó de "1 o 2 días" a "exactamente 2 días hábiles".
   - La regla de nombres acepta claves externas (JSON de `data/`, columnas de Postgres, APIs de terceros) solo en propiedades, con la razón documentada.
   - Al integrar: `eslint`, `tsc` y Jest ignoran `.claude/`, donde viven los worktrees locales; la e2e de CSP acepta navegadores sin visor de PDF; y `LEEME.txt` del ZIP explica qué datos completar si falta la solicitud.
   - Los cambios a los criterios quedaron en `docs/refinamiento-historias.md` (2026-12-13) y en `docs/historias-usuario.md` ya no hay criterios pospuestos.

6. **Entrega.**
   - Integré las seis ramas en `main` con `git rebase` y `git merge --ff-only`. Hubo un solo conflicto, en `vercel.json`: me quedé con la CSP de la rama de seguridad, que ya traía `frame-src 'self' blob:` y está sincronizada con `CabecerasSeguridad` por una prueba.
   - Después de integrar corrí `npm ci`, typecheck, lint, Jest, la e2e completa, axe y la evaluación del asistente, y guardé las salidas en `docs/evaluacion/salidas/`.
   - "Acerca del prototipo" declara la solicitud en PDF y la exportación como reales, con sus límites.
   - Despliegue y etiqueta v1.0.0: ver docs/evaluacion/produccion.md.

- **Pendiente:**
  - Revisión jurídica de `docs/pendientes-verificacion.md` (elementos del art. 136 en la solicitud, conteo de plazos y 9 de julio).
  - Renovar la llave de Anthropic del `.env` local y volver a medir el banco con Claude.
  - 20 vulnerabilidades moderadas de herramientas de prueba y build que solo se corrigen con cambios que rompen, y el riesgo de fuerza bruta fuera de línea del PIN si se roba la base (`docs/seguridad.md`).
  - Si dos guardados del mismo caso llevan la misma `actualizadoEn`, el servidor no acepta la segunda versión y se pueden perder cambios locales. Con el reloj real es muy improbable.
  - Archivos de más de 400 líneas (`ServicioCuenta`, `GeneradorSolicitud`, `rutas`, `ProveedorClaude`, `SincronizadorCasos` y `comparendo/nuevo.tsx`) y 20 JSDoc que faltan en `src/core` (entre ellos `CalculadoraPlazos`, `FestivosColombia`, `GeneradorSolicitud`, `HuellaDigital` y `OpcionesPagoMulta`).

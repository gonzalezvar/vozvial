# Resumen final de cifras (entrega final, actividad 6)

Fecha: 13 de diciembre de 2026. Rama `main`. Las cifras de este documento salen de archivos del repositorio o de comandos que corrí hoy; cada fila dice de dónde. Si una cifra no se pudo medir hoy, lo digo.

- Código medido: commit `89340bb` (después de los seis refactors pequeños de hoy, `3b5c116` a `87e6df3`, y de las correcciones de documentos).
- Producción: versión 1.0 desplegada en Railway el 2026-12-13; suite contra producción 27 de 28 (`docs/evaluacion/produccion.md`).

## 1. Criterios de aceptación

Fuente: `docs/evaluacion/matriz-criterios.md`, generada por `e2e/reporter-matriz.ts` el 13 de diciembre de 2026 a las 9:13 a. m.

| Estado | Criterios |
|---|---|
| Cumple | 49 |
| Cumple parcialmente | 1 (CA-10.2) |
| No cumple | 0 |
| Sin prueba | 0 |
| **Total** | **50** |

CA-10.2 queda parcial porque la app muestra la sanción en su unidad legal (SMDLV) con su fuente y remite a SIMIT, pero no muestra el valor en pesos: el valor de la UVB 2026 (Resolución 3488 de 2025) y la equivalencia SMDLV a UVB no están verificados (`data/normativa/parametros.json`, `unidad_multa` con `verificado: false`; `docs/refinamiento-historias.md`, fila del 2026-11-08).

## 2. Pruebas unitarias

Comando de hoy, en `89340bb`: `npx jest` (y `npx jest --json` para el detalle por carpeta).

| Medida | Valor |
|---|---|
| Suites | 59 de 59 pasan |
| Pruebas | 645 de 645 pasan |
| `tests/unit/core` | 35 suites, 392 pruebas |
| `tests/unit/servidor` (incluye `bd/`) | 7 suites, 107 pruebas |
| `tests/unit/services` | 11 suites, 73 pruebas |
| `tests/unit/ui` | 5 suites, 72 pruebas |
| `tests/unit/humo.test.ts` | 1 suite, 1 prueba |

- La cifra guardada en `docs/evaluacion/salidas/cobertura.txt` es 643: se midió antes de los refactors. Las 2 pruebas nuevas son `ServicioSolicitud.crear lanza ErrorHuella` (`cc2edb7`) y `ValidadorRegistro.esCelularValido` (`d191b3c`).
- **Prueba intermitente.** De unas 25 corridas completas de hoy, una dio `Tests: 1 failed, 644 passed`. Al repetirla para ver cuál era, no volvió a fallar en 17 corridas seguidas, así que no sé qué prueba fue. Lo dejo escrito como riesgo abierto.
- `npm run typecheck` y `npm run lint` terminan sin errores en `89340bb` (corridos antes de cada commit de hoy; salidas guardadas de la corrida anterior en `salidas/typecheck.txt` y `salidas/lint.txt`, ambas con `exit 0`).

## 3. Pruebas end-to-end (Playwright, Pixel 7)

Fuente: `docs/evaluacion/salidas/e2e.txt` (guardada en `cf8f792`) y `docs/evaluacion/salidas/e2e-seguridad-reintento.txt`.

| Corrida | Resultado |
|---|---|
| Suite completa (`npm run e2e`, 25 archivos `.spec.ts`), primera corrida | 67 pruebas: 66 pasaron y 1 falló |
| Suite completa, corrida final tras los refactors | 68 de 68 pasaron (`salidas/e2e-final.txt`) |
| Prueba que falló | `e2e/seguridad-cabeceras.spec.ts` "con la CSP carga la app y funcionan wasm, workers de blob y el iframe del PDF". El defecto era de la prueba, no de la app: el Chromium de prueba no tiene visor de PDF y descarga el blob del iframe en lugar de cargarlo. Se corrigió la prueba en `037ecc4`. |
| Spec de seguridad repetida después de la corrección | 4 de 4 pasan |
| Capturas finales (`e2e/capturas-finales.spec.ts`, aparte) | 1 de 1 pasa; 17 imágenes en `evidencias/final/` (`docs/trazabilidad.md`, sección "Capturas finales") |
| axe (`e2e/axe.spec.ts`, CA-04.3) | 1 de 1 pasa; 16 pantallas sin violaciones de ningún nivel (`docs/evaluacion/axe-reporte.md`, `salidas/e2e-axe.txt`) |

- Corrida final sobre el código con todos los refactors (`f2989fd`): `npm run e2e` dio **68 de 68 pruebas pasaron** en 3,5 min (las 67 de la suite más las capturas finales). Salida en `docs/evaluacion/salidas/e2e-final.txt`; la matriz y el reporte de axe se regeneraron con esa corrida.
- Capturas por criterio en `evidencias/`: 70 archivos `.png`.

## 4. Cobertura

Fuente: `docs/evaluacion/salidas/cobertura.txt` y `cobertura-core.txt` (`npx jest --coverage`, 2026-12-13, antes de los refactors; 643 pruebas). Solo cuentan los archivos que carga alguna prueba unitaria; las pantallas de `app/` no entran.

| Alcance | Sentencias | Ramas | Funciones | Líneas |
|---|---|---|---|---|
| Todo lo cargado por las pruebas | 89,66 % (3663/4085) | 78,36 % (1938/2473) | 91,86 % (903/983) | 92,32 % (3285/3558) |
| `src/core` | 97,28 % | 87,97 % | 98,99 % | 99,25 % |

## 5. Duplicación

Fuente: `docs/evaluacion/salidas/bp-jscpd.txt` (`npx --yes jscpd@4 src --min-lines 8`, commit `a35bd1f`): 1 clon exacto, 46 líneas duplicadas (0,26 %) en 166 archivos. El clon es de estilos entre `src/ui/CampoTexto.tsx` y `src/ui/Casilla.tsx` (`docs/buenas-practicas.md`, sección 4).

## 6. Auditoría de dependencias

Fuente: `docs/evaluacion/auditoria-npm.txt` (líneas 8 a 11).

| Momento | `npm audit --omit=dev` | `npm audit` (con desarrollo) |
|---|---|---|
| Antes de `npm audit fix` | 24 (1 baja, 21 moderadas, 1 alta, 1 crítica) | 38 (1 baja, 30 moderadas, 6 altas, 1 crítica) |
| Después (`f59f664`) | 20 moderadas | 29 (24 moderadas, 5 altas) |

Las que quedan vienen de herramientas de build y prueba sin ruta explotable en el servidor ni en el navegador (`docs/seguridad.md`, sección 1).

## 7. Asistente

Banco: `data/banco-evaluacion.json`, 60 preguntas (40 con sustento, 10 sin sustento en la base, 10 fuera de tema).

| Modo | Fecha | Citas pertinentes | Abstenciones correctas | Fuera de tema | Tiempo p50 / p95 | Fuente |
|---|---|---|---|---|---|---|
| Verificado (local, en proceso) | 2026-12-13 | 0 de 40 (0 %) | 10 de 10 | 10 de 10 | 3,98 ms / 6,40 ms | `salidas/eval-verificado.txt` |
| Verificado contra Railway | 2026-11-08 | 0 de 40 (0 %) | 10 de 10 | 10 de 10 | 98 ms / 119 ms | `docs/evaluacion/asistente.md` |
| Claude (`claude-opus-5-5`, esfuerzo `low`) | 2026-11-08 | 40 de 40 (100 %) | 10 de 10 | 10 de 10 | 2203 ms / 7789 ms | `docs/evaluacion/asistente-claude.md` |
| Claude | 2026-12-13 | No medido | | | | `salidas/eval-claude.txt` |

- **Por qué no hay medición de Claude de hoy.** La llave de Anthropic de este computador responde HTTP 401 (`salidas/eval-claude.txt`: "Claude no disponible: configuracion (HTTP 401)"), así que cada pregunta cayó al modo verificado. Esa corrida no mide Claude y no la uso como resultado. La cifra válida de Claude es la del 2026-11-08.
- El modo verificado casi siempre se abstiene con preguntas en palabras propias (39 de 40 falsas abstenciones): nunca responde sin cita, pero responde poco. En producción corre Claude.
- Con Claude, la meta de 4 s de la formulación se cumple en la mediana, no en el p95 (7,8 s, medido desde el computador del equipo, no en 4G).

## 8. Producción

| Medida | Valor |
|---|---|
| Suite e2e contra el despliegue de hoy | 27 de 28. Falló CA-06.1 en modo Claude: la llave de Anthropic de Railway responde 401 y el asistente respondió en modo verificado (`salidas/produccion-2026-12-13.txt`) |
| Última suite contra producción registrada | 2026-11-08: 28 de 28 después de corregir el defecto que encontró la primera corrida (27 de 28) (`docs/evaluacion/produccion.md`) |
| RNF-02 contra el despliegue de hoy | No medido: sin llave válida de Anthropic, el modo Claude no corre. La página principal respondió en 0,39 s (`curl -w %{time_total}`) |

## 9. Tamaño del código

Fuente: `docs/evaluacion/salidas/loc.txt`. `cloc` no está instalado y no lo descargué; conté con `find` y `wc -l` en `src`, `app`, `api` y `scripts`. "Total" incluye comentarios y líneas en blanco; "no vacías" solo quita las líneas en blanco.

| Lenguaje | Archivos | Líneas totales | Líneas no vacías |
|---|---|---|---|
| TypeScript (`.ts`) | 114 | 15 783 | 14 191 |
| TypeScript con JSX (`.tsx`) | 57 | 6 424 | 6 003 |
| Python (`.py`, generador de un fixture) | 1 | 104 | 81 |
| JavaScript (`.js`) | 1 | 17 | 15 |
| Shell (`.sh`) | 2 | 15 | 15 |

Por carpeta (TypeScript): `src` 134 archivos y 16 662 líneas; `app` 23 y 3 565; `api` 1 y 141; `scripts` 13 y 1 839. Las pruebas (`tests/`, `e2e/`) no entran en este conteo.

## 10. Orientación a objetos

Fuente: `docs/evaluacion/salidas/bp-contar-poo.txt` (`npx tsx scripts/contar-poo.ts`, commit `87e6df3`): 101 clases (1 abstracta), 228 interfaces, 29 herencias entre clases (27 de errores propios), 11 `implements`, 332 miembros `private`, 4 `protected`, 225 `readonly` y 115 `static`.

## 11. Control de versiones

`git rev-list --count HEAD` dio **102** en `89340bb`. Este documento se agregó en el commit 103 (`90f00ac`), una corrección de `docs/alcance-final.md` en el 104 (`e991dfe`) y `docs/insumos-entrega-final.md` en el 105. Para la cifra al momento de etiquetar, Juan corre `git rev-list --count v1.0.0`. Juan crea la etiqueta `v1.0.0` y hace el push; en esta sesión no se hizo push ni se creó la etiqueta.

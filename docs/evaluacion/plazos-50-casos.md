# Motor de plazos: 50 casos contra un oráculo independiente

En la formulación prometimos que el motor de plazos "calcula sin error los plazos de 50 casos de prueba con festivos y fines de semana". Este documento dice cómo lo comprobé y qué salió.

**Resultado: 50 de 50 casos coinciden** (fecha límite y festivos saltados). No encontré diferencias, así que no cambié `CalculadoraPlazos` ni `FestivosColombia`.

## Qué se compara

| Lado | Qué es | Archivo |
|---|---|---|
| Motor de la app | `CalculadoraPlazos` con `FestivosColombia` y los parámetros reales de `data/normativa/parametros.json` | `src/core/CalculadoraPlazos.ts`, `src/core/FestivosColombia.ts` |
| Oráculo | Festivos de la librería `date-holidays` (país `CO`) y un contador de días hábiles escrito aparte | `scripts/generar-casos-plazos.ts` |
| Casos | 50 casos con la fecha límite que calculó el oráculo | `tests/fixtures/plazos-50-casos.json` |
| Prueba | `test.each` que corre el motor con cada caso y compara | `tests/unit/core/plazos-50-casos.test.ts` |

## Método del oráculo

1. **Independencia.** El script no importa nada de `src/core/`. Tiene su propia aritmética de fechas (UTC con `Date.UTC`, sin husos horarios) y su propio contador. Así un error del motor no se copia en el valor esperado.
2. **Festivos.** Usa `date-holidays@3.40.1` con el país `CO` y se queda solo con los de tipo `public`. Los de otro tipo (por ejemplo el Domingo de Ramos, que la librería marca como `observance`) se descartan. La librería trae el traslado al lunes de la Ley 51 de 1983 (Ley Emiliani) como reglas `monday after MM-DD`.
3. **Número de días.** Lo lee de `data/normativa/parametros.json` y exige `verificado: true` y unidad `dias_habiles`:
   - `dias_habiles_via` = 5, sustento `L769-2002-art135`, `L769-2002-art136`, `L769-2002-art2`.
   - `dias_habiles_fotodeteccion` = 11, sustento `L1843-2017-art8`.
4. **Regla de conteo** (la misma de `parametros.json`): el día hábil 1 es el día hábil siguiente a la fecha base. Se saltan sábados, domingos y festivos.
   - En vía, la fecha base es la del comparendo (`dia_siguiente_evento`).
   - En fotodetección, la fecha base es la del **recibo** del comparendo en la dirección del RUNT (`dia_siguiente_notificacion`), no la de la infracción.
5. **Duda jurídica que el oráculo no decide.** La Ley 2578 de 2026 declara festivo el 9 de julio, pero no está claro si se pasa al lunes. La app lo deja "en revisión" y no lo cuenta. `date-holidays` sí lo trae como festivo (lunes 13 de julio de 2026 y lunes 12 de julio de 2027). Para no esconder esa diferencia de criterio dentro del resultado, **el script se niega a generar un caso cuyo plazo toque el 9 de julio o su lunes siguiente** (2026, 2027 y 2028). Ningún caso de los 50 cruza esas fechas.

## Los 50 casos

25 en vía (`V01` a `V25`) y 25 por fotodetección (`F01` a `F25`). Las fechas base las elegí a mano; la fecha límite nunca se escribe a mano, la calcula el oráculo.

| Grupo | Qué prueba | Ejemplos |
|---|---|---|
| Viernes, sábado y domingo | Evento en fin de semana: el conteo empieza el lunes | V02 (sáb 7 nov 2026), V03, F18 (sábado santo 2027), F19 (domingo de Pascua 2027) |
| Vísperas de puente | El lunes festivo no cuenta | V04 (13 nov 2026), V08 (Día de la Raza), V22 (Ascensión 2027), V23 (Corpus 2027), F22 (Asunción 2027), F24 (Cartagena 2027) |
| Evento en festivo | El festivo del evento no cambia nada: se cuenta desde el día siguiente | V07 (16 nov 2026), V10 (8 dic 2026), V20 (Jueves Santo 2027) |
| Semana Santa 2027 | Jueves 25 y Viernes 26 de marzo, más San José trasladado al lunes 22 | V17 a V21, F14 a F17 |
| Fin de año | Navidad y Año Nuevo 2026-2027 y 2027-2028 | V11 a V13, V24, V25, F07 a F11, F25 |
| Reyes trasladado | El 6 de enero pasa al lunes: 12 ene 2026, 11 ene 2027 y 10 ene 2028 | V15 (6 ene 2027, que es hábil), V16, F10 a F13, F25 |
| Días originales de un festivo trasladado | El día de la fecha original es hábil | V15 (6 ene 2027), V17 (19 mar 2027), F21 (4 jun 2027, Sagrado Corazón) |

Cada caso del JSON trae `id`, `tipo`, `categoria`, `descripcion`, `entrada` (`fechaComparendo` en vía o `fechaRecibo` en fotodetección), `diasHabiles`, `fechaLimiteEsperada`, `diaSemanaLimite` y `festivosSaltados`. El archivo también guarda la lista completa de festivos que usó el oráculo para 2026, 2027 y 2028, para revisarla a ojo.

## Revisión de los festivos del oráculo

Antes de confiar en `date-holidays` comparé su lista de 2026 y 2027 con las reglas de la Ley 51 de 1983, art. 1 (`L51-1983-art1`, https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=4954):

- Fijos sin traslado: 1 ene, 1 may, 20 jul, 7 ago, 8 dic, 25 dic. Coinciden.
- Trasladables al lunes: Reyes, San José, San Pedro, Asunción, Día de la Raza, Todos los Santos, Cartagena. Ejemplos revisados: Reyes 2027 (6 ene, miércoles) pasa al lunes 11; San José 2027 (19 mar, viernes) pasa al lunes 22; Asunción 2027 (15 ago, domingo) pasa al lunes 16; Día de la Raza 2027 (12 oct, martes) pasa al lunes 18. Coinciden.
- Móviles desde Pascua: Domingo de Pascua 2027 = 28 de marzo, así que Jueves Santo es el 25 y Viernes Santo el 26 (sin traslado). Ascensión, Corpus y Sagrado Corazón se pasan al lunes (10 may, 31 may y 7 jun de 2027). Coinciden.
- Diferencia ya conocida: el 9 de julio (Ley 2578 de 2026). Ver el punto 5 del método.

## Sensibilidad de la prueba

Para comprobar que la prueba sí detecta errores, introduje tres fallas a propósito en el motor, corrí la prueba y deshice el cambio con `git checkout`:

| Falla introducida | Pruebas que fallan (de 53) |
|---|---|
| Reyes sin traslado al lunes (`trasladable: false`) | 13 |
| Sin Jueves Santo | 6 |
| Contar el día del evento como día hábil 1 | 38 |

Las 53 pruebas son los 50 casos más 3 comprobaciones del archivo (cantidad, cobertura y días de `parametros.json`).

## Cómo regenerar y correr

```bash
# Regenera tests/fixtures/plazos-50-casos.json con el oráculo
npx tsx scripts/generar-casos-plazos.ts

# Compara el motor con los 50 casos
npx jest tests/unit/core/plazos-50-casos.test.ts
```

Si cambia `data/normativa/parametros.json` (número de días) o se agrega un caso, hay que regenerar el archivo. Si un caso nuevo toca el 9 de julio o su lunes siguiente, el script se detiene con un `ErrorOraculo` hasta que se decida la regla de la Ley 2578.

## Límites

- `date-holidays` es una librería de terceros. No es una fuente oficial: sirve como segunda implementación para cruzar resultados, no como sustento legal. El sustento de los festivos sigue siendo `L51-1983-art1`.
- La lectura "el día hábil 1 es el siguiente a la fecha base" está pendiente de revisión jurídica (ver las notas de `dias_habiles_via` y `dias_habiles_fotodeteccion` en `parametros.json`). La prueba comprueba que el motor aplica esa regla sin error. No comprueba que la regla sea la correcta.
- La app no tiene una norma que defina "día hábil". Excluir sábados, domingos y festivos es una decisión de diseño, también pendiente de revisión.

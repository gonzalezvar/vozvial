# Usuarios de demostración

> **Advertencia.** Estas cuentas son **ficticias y públicas**: sirven solo para probar y mostrar el prototipo.
> Los nombres, celulares, PIN, códigos de recuperación, placas y números de comparendo son inventados.
> No guardes datos reales en ellas: cualquiera que lea este documento puede entrar.

| Nombre | Celular | PIN | Código de recuperación |
|---|---|---|---|
| Rosa Elena Demo | 3001112233 | 482915 | RSEN-DEMA-4827 |
| Jorge Ivan Demo | 3002223344 | 730264 | JGVN-DEMB-5938 |
| Carmen Lucia Demo | 3003334455 | 615038 | CRMN-DEMC-6249 |

## Qué trae cada cuenta

- **Rosa Elena Demo** (3001112233):
  - Código C02: comparendo en la vía al que le quedan 2 días hábiles el día de la siembra, con una nota y con una foto.
  - Código B01: comparendo en la vía de hace 45 días, con el plazo vencido.
  - Código C29: comparendo por fotodetección recibido hace 2 días (infracción 18 días antes del recibo).
- **Jorge Ivan Demo** (3002223344):
  - Código D04: comparendo en la vía al que le quedan 2 días hábiles el día de la siembra, con una nota.
  - Código C29: comparendo por fotodetección recibido hace 2 días (infracción 18 días antes del recibo).
- **Carmen Lucia Demo** (3003334455):
  - Código C35: comparendo en la vía de hace 45 días, con el plazo vencido, con una nota.
  - Código C14: comparendo en la vía al que le quedan 2 días hábiles el día de la siembra.

Los códigos de infracción existen y están verificados en `data/infracciones.json`.

## Qué casos vas a ver

Al entrar con una cuenta, en "Mis casos" y en el aviso de plazos aparecen tres tipos de caso:

- **Por vencer (vía).** Le quedan exactamente 2 días hábiles el día en que se sembró. La app lo marca como urgente
  y lo muestra en el aviso de plazos (CA-12.1).
- **Vencido (vía).** El comparendo es de hace 45 días: el plazo de días hábiles ya pasó y la app dice en qué fecha venció.
- **Fotodetección.** El comparendo se recibió hace 2 días. El plazo se cuenta desde el día siguiente al recibo, no desde
  la infracción, y la app dice qué fecha usó (CA-11.2 y CA-11.3).

## Las fechas se calculan al sembrar

La semilla no guarda fechas fijas. Cada vez que se corre, toma el día de hoy y elige las fechas de cada caso con
`CalculadoraPlazos` (la misma clase que usa la app), los parámetros verificados de `data/normativa/parametros.json`
y los festivos de Colombia (`FestivosColombia`). Así el caso "por vencer" queda con 2 días hábiles exactos,
aunque haya fines de semana o festivos de por medio.

Con cada día hábil que pasa sin volver a sembrar, el caso "por vencer" baja a 1 día, luego a "Hoy vence tu plazo"
y después queda vencido. Para verlo otra vez con 2 días hay que volver a correr la semilla.

Ejemplo: si la semilla se corre el lunes 14 de diciembre de 2026, las fechas quedan así (el plazo de fotodetección salta
el viernes 25 de diciembre, Navidad):

| Caso | Fecha del comparendo (o de la infracción) | Fecha de recibo | Fecha límite | Lo que dice la app |
|---|---|---|---|---|
| Por vencer (vía) | miércoles 9 de diciembre de 2026 | no aplica | miércoles 16 de diciembre de 2026 | Te quedan 2 días hábiles. |
| Vencido (vía) | viernes 30 de octubre de 2026 | no aplica | lunes 9 de noviembre de 2026 | El plazo venció el lunes 9 de noviembre de 2026. |
| Fotodetección | martes 24 de noviembre de 2026 | sábado 12 de diciembre de 2026 | martes 29 de diciembre de 2026 | Te quedan 10 días hábiles. |

Esta tabla la genera el mismo código de la semilla, y la prueba `tests/unit/servidor/PlanificadorEscenariosDemo.test.ts`
comprueba estas fechas.

## Cómo se siembran

```bash
# Contra una base local (PGlite en una carpeta) o un Postgres propio:
npx tsx scripts/sembrar-demo.ts --url-bd postgres://usuario:clave@localhost:5432/vozvial
# Sin --url-bd usa DATABASE_URL. Con --pglite <carpeta> usa PGlite en disco.
# Solo regenerar este documento, sin tocar ninguna base:
npx tsx scripts/sembrar-demo.ts --solo-doc
```

La semilla es idempotente: si una cuenta ya existe, la borra con sus casos y la vuelve a crear.
Los casos quedan cifrados con la clave de datos de cada cuenta, en el mismo formato que usa la app,
así que el servidor no puede leerlos: solo se abren entrando con el celular y el PIN de esta tabla.

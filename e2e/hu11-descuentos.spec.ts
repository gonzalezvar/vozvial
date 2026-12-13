// HU-11 · Pago con descuento del art. 136 de la Ley 769 de 2002 en el detalle del comparendo.
// Los porcentajes se leen de data/normativa/parametros.json: si dejan de estar verificados, la tarjeta
// no debe mostrarlos y esta prueba falla a propósito. No es un criterio nuevo: complementa HU-11.
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { fijarFecha, registrarManual, sinViolacionesSerias } from './comparendo-comun';
import { capturar, crearCuentaYEntrar } from './utilidades';

interface Parametro {
  id: string;
  valor: number;
  verificado: boolean;
}

function parametros(): Map<string, Parametro> {
  const archivo = path.join(__dirname, '..', 'data', 'normativa', 'parametros.json');
  const json = JSON.parse(readFileSync(archivo, 'utf8')) as { parametros: Parametro[] };
  return new Map(json.parametros.map((p) => [p.id, p]));
}

const OPCIONES = [
  { testId: 'pago-primer_plazo', porcentaje: 'porcentaje_pago_reducido_5_dias', plazo: 'plazo_pago_reducido_50' },
  { testId: 'pago-segundo_plazo', porcentaje: 'porcentaje_pago_reducido_20_dias', plazo: 'plazo_pago_reducido_75' },
  { testId: 'pago-fuera_de_plazo', porcentaje: 'porcentaje_pago_fuera_de_plazo', plazo: null },
] as const;

test('HU-11 descuentos: el detalle muestra solo los porcentajes verificados del art. 136, con su cita y sin calcular fechas', async ({
  page,
}) => {
  const datos = parametros();
  await fijarFecha(page, '2026-11-13');
  await crearCuentaYEntrar(page);
  await registrarManual(page, { numero: '99000012345690', fecha: '13/11/2026', placa: 'TST123', codigo: 'C02', tipo: 'via' });

  const tarjeta = page.getByTestId('pago-descuento');
  await expect(tarjeta).toBeVisible();
  await expect(tarjeta).toContainText('Estas opciones son solo si aceptas la infracción.');

  const mostrados: string[] = [];
  for (const opcion of OPCIONES) {
    const parametro = datos.get(opcion.porcentaje);
    const fila = page.getByTestId(opcion.testId);
    if (parametro?.verificado !== true) {
      await expect(fila).toHaveCount(0);
      continue;
    }
    await expect(fila).toContainText(`Pagas el ${parametro.valor} % de la multa`);
    mostrados.push(`${parametro.valor} %`);
    // Un plazo sin verificar no se muestra como número de días.
    if (opcion.plazo && datos.get(opcion.plazo)?.verificado !== true) await expect(fila).not.toContainText('Plazo:');
  }
  expect(mostrados.length).toBeGreaterThan(0);

  // Los plazos de descuento no están verificados: se dice y no se calcula ninguna fecha.
  expect(datos.get('plazo_pago_reducido_50')?.verificado).toBe(false);
  await expect(page.getByTestId('plazos-pago-sin-calcular')).toContainText('VozVial no calcula esas fechas');
  // Ningún valor en pesos: el de la UVB no está verificado.
  await expect(tarjeta).not.toContainText('$');

  const cita = tarjeta.getByRole('button', { name: /Ley 769 de 2002, artículo 136/ });
  await expect(cita).toBeVisible();
  await capturar(page, 'HU-11-descuentos');
  await sinViolacionesSerias(page);

  // La cita lleva al texto literal del art. 136.
  await cita.click();
  await expect(tarjeta).toContainText('Cancelar el cincuenta por ciento (50%) del valor de la multa');
  await expect(tarjeta.getByRole('link', { name: /Ver texto oficial/ })).toBeVisible();

  test.info().annotations.push({
    type: 'observado',
    description: `Opciones mostradas: ${mostrados.join(', ')}, con cita a la Ley 769 de 2002, art. 136. Sin pesos y sin fechas de descuento (plazos sin verificar).`,
  });
});

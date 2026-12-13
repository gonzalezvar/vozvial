import { FechaCivil } from '../../../src/core/FechaCivil';
import type { ParametrosJSON } from '../../../src/core/ParametrosPlazos';
import {
  DIAS_HABILES_POR_VENCER,
  ErrorEscenarioDemo,
  PlanificadorEscenariosDemo,
} from '../../../src/servidor/PlanificadorEscenariosDemo';
import { ServicioPlazos } from '../../../src/services/ServicioPlazos';
import parametrosJSON from '../../../data/normativa/parametros.json';

/** 10:00 en Bogotá del día dado: el mismo día civil en cualquier huso de UTC-12 a UTC+8. */
function relojEn(iso: string): () => Date {
  return () => new Date(`${iso}T15:00:00.000Z`);
}

function planificadorEn(iso: string): PlanificadorEscenariosDemo {
  return new PlanificadorEscenariosDemo(ServicioPlazos.crear({ reloj: relojEn(iso) }));
}

describe('PlanificadorEscenariosDemo (fechas relativas de la semilla)', () => {
  describe('sembrando el lunes 14 de diciembre de 2026', () => {
    const planificador = planificadorEn('2026-12-14');

    it('el caso por vencer queda con 2 días hábiles: comparendo del 9 dic, vence el 16 dic', () => {
      const f = planificador.fechas('via_urgente');
      expect(f.fecha.aISO()).toBe('2026-12-09');
      expect(f.fechaLimite.aISO()).toBe('2026-12-16');
      expect(f.diasRestantes).toBe(DIAS_HABILES_POR_VENCER);
      expect(f.diasRestantes).toBe(2);
      expect(f.nivel).toBe('urgente');
      expect(f.mensaje).toBe('Te quedan 2 días hábiles.');
      expect(f.notificacion).toBeUndefined();
    });

    it('el caso vencido es de hace 45 días y venció el 9 nov (el 2 nov es festivo)', () => {
      const f = planificador.fechas('via_vencido');
      expect(f.fecha.aISO()).toBe('2026-10-30');
      expect(f.fechaLimite.aISO()).toBe('2026-11-09');
      expect(f.nivel).toBe('vencido');
      expect(f.diasRestantes).toBe(0);
      expect(f.mensaje).toBe('El plazo venció el lunes 9 de noviembre de 2026.');
    });

    it('fotodetección cuenta desde el recibo (sáb 12 dic), salta Navidad y le quedan 10 días hábiles', () => {
      const f = planificador.fechas('fotodeteccion');
      expect(f.notificacion?.aISO()).toBe('2026-12-12');
      expect(f.fecha.aISO()).toBe('2026-11-24');
      expect(f.fechaLimite.aISO()).toBe('2026-12-29');
      expect(f.diasRestantes).toBe(10);
      expect(f.nivel).toBe('en_tiempo');
    });
  });

  it('víspera de puente (vie 19 mar 2027): salta San José y Semana Santa y deja 2 días hábiles', () => {
    const f = planificadorEn('2027-03-19').fechas('via_urgente');
    // Hábiles siguientes: lun 22 festivo, mar 23 (1) y mié 24 (2).
    expect(f.fechaLimite.aISO()).toBe('2027-03-24');
    expect(f.fecha.aISO()).toBe('2027-03-16');
    expect(f.diasRestantes).toBe(2);
  });

  it('sembrando en sábado (12 dic 2026) el caso por vencer vence el martes 15', () => {
    const f = planificadorEn('2026-12-12').fechas('via_urgente');
    expect(f.fechaLimite.aISO()).toBe('2026-12-15');
    expect(f.diasRestantes).toBe(2);
  });

  it('cualquier día entre dic 2026 y abr 2027 da 2 días hábiles exactos, un vencido y una fotodetección en tiempo', () => {
    const inicio = FechaCivil.desdeISO('2026-12-01');
    const fin = FechaCivil.desdeISO('2027-04-30');
    for (let dia = inicio; !dia.esPosterior(fin); dia = dia.sumarDias(1)) {
      const planificador = planificadorEn(dia.aISO());
      expect(planificador.fechas('via_urgente').diasRestantes).toBe(DIAS_HABILES_POR_VENCER);
      expect(planificador.fechas('via_vencido').nivel).toBe('vencido');
      const foto = planificador.fechas('fotodeteccion');
      expect(foto.nivel).toBe('en_tiempo');
      expect(foto.notificacion!.esAnterior(dia)).toBe(true);
    }
  });

  it('lanza ErrorEscenarioDemo si los parámetros no permiten el escenario', () => {
    const json = JSON.parse(JSON.stringify(parametrosJSON)) as ParametrosJSON;
    // Un plazo de 60 días hábiles nunca queda vencido a los 45 días ni con 2 días restantes en 30.
    for (const p of json.parametros) if (p.id === 'dias_habiles_via') p.valor = 60;
    const planificador = new PlanificadorEscenariosDemo(ServicioPlazos.crear({ reloj: relojEn('2026-12-14'), parametros: json }));
    expect(() => planificador.fechas('via_vencido')).toThrow(ErrorEscenarioDemo);
    expect(() => planificador.fechas('via_urgente')).toThrow(ErrorEscenarioDemo);
  });
});

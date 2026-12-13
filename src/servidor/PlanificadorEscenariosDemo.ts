import { Comparendo } from '../core/Comparendo';
import type { FechaCivil } from '../core/FechaCivil';
import { DIAS_AVISO, type EstadoPlazo, type NivelPlazo, type ServicioPlazos } from '../services/ServicioPlazos';

/** Escenarios de plazo que se siembran en las cuentas de demostración (docs/usuarios-demo.md). */
export type EscenarioDemo = 'via_urgente' | 'via_vencido' | 'fotodeteccion';

/**
 * Días hábiles que le quedan al caso "por vencer" el día de la siembra. Es el borde del
 * aviso de CA-12.1 (DIAS_AVISO), así el caso aparece en las alertas.
 */
export const DIAS_HABILES_POR_VENCER = DIAS_AVISO;

/** Días calendario hacia atrás que se revisan para encontrar la fecha del caso "por vencer". */
export const MAX_DIAS_BUSQUEDA = 30;

/** Antigüedad del comparendo vencido: muy por encima de los 5 días hábiles, incluso con puentes. */
export const DIAS_CALENDARIO_VENCIDO = 45;

/** El conductor recibió el comparendo de fotodetección hace estos días calendario. */
export const DIAS_DESDE_RECIBO = 2;

/** Días calendario entre la infracción fotodetectada y el recibo del comparendo. */
export const DIAS_INFRACCION_A_RECIBO = 18;

// Datos mínimos para que Comparendo.crear valide; no se guardan.
const NUMERO_SONDA = '000000';
const CODIGO_SONDA = 'C02';

export interface FechasEscenario {
  escenario: EscenarioDemo;
  /** Fecha del comparendo (vía) o de la infracción (fotodetección). */
  fecha: FechaCivil;
  /** Fecha de recibo del comparendo; solo en fotodetección. */
  notificacion?: FechaCivil;
  fechaLimite: FechaCivil;
  /** Días hábiles después de hoy hasta la fecha límite (0 si venció). */
  diasRestantes: number;
  nivel: NivelPlazo;
  /** Lo que la app muestra del plazo ese día ("Te quedan 2 días hábiles.", "El plazo venció el …"). */
  mensaje: string;
}

export class ErrorEscenarioDemo extends Error {
  constructor(
    readonly escenario: EscenarioDemo,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = 'ErrorEscenarioDemo';
  }
}

/**
 * Elige las fechas de cada escenario relativas al día en que se siembra. El plazo
 * lo calcula ServicioPlazos (CalculadoraPlazos con los parámetros verificados y los
 * festivos de Colombia), así el escenario se cumple exacto ese día.
 */
export class PlanificadorEscenariosDemo {
  constructor(private readonly plazos: ServicioPlazos) {}

  /** Lanza ErrorEscenarioDemo si el escenario no se puede cumplir el día de hoy. */
  fechas(escenario: EscenarioDemo): FechasEscenario {
    switch (escenario) {
      case 'via_urgente':
        return this.porVencer();
      case 'via_vencido':
        return this.vencido();
      case 'fotodeteccion':
        return this.fotodeteccion();
    }
  }

  /** Comparendo en la vía más reciente al que le quedan exactamente DIAS_HABILES_POR_VENCER días hábiles. */
  private porVencer(): FechasEscenario {
    const hoy = this.plazos.hoy();
    for (let dias = 0; dias <= MAX_DIAS_BUSQUEDA; dias++) {
      const fecha = hoy.sumarDias(-dias);
      const estado = this.estado(fecha, 'via');
      if (estado.nivel === 'urgente' && estado.restantes.dias === DIAS_HABILES_POR_VENCER) {
        return this.armar('via_urgente', fecha, estado);
      }
    }
    throw new ErrorEscenarioDemo('via_urgente', `No hay fecha con ${DIAS_HABILES_POR_VENCER} días hábiles restantes en los últimos ${MAX_DIAS_BUSQUEDA} días`);
  }

  private vencido(): FechasEscenario {
    const fecha = this.plazos.hoy().sumarDias(-DIAS_CALENDARIO_VENCIDO);
    const estado = this.estado(fecha, 'via');
    if (estado.nivel !== 'vencido') {
      throw new ErrorEscenarioDemo('via_vencido', 'La fecha del caso vencido no quedó vencida');
    }
    return this.armar('via_vencido', fecha, estado);
  }

  /** En fotodetección el plazo corre desde el recibo, no desde la infracción. */
  private fotodeteccion(): FechasEscenario {
    const notificacion = this.plazos.hoy().sumarDias(-DIAS_DESDE_RECIBO);
    const fecha = notificacion.sumarDias(-DIAS_INFRACCION_A_RECIBO);
    const estado = this.estado(fecha, 'fotodeteccion', notificacion);
    if (estado.nivel !== 'en_tiempo') {
      throw new ErrorEscenarioDemo('fotodeteccion', 'El caso de fotodetección debería estar en tiempo');
    }
    return { ...this.armar('fotodeteccion', fecha, estado), notificacion };
  }

  private estado(fecha: FechaCivil, tipo: 'via' | 'fotodeteccion', notificacion?: FechaCivil): EstadoPlazo {
    return this.plazos.estado(
      Comparendo.crear({ numero: NUMERO_SONDA, fecha, codigoInfraccion: CODIGO_SONDA, tipo, fechaNotificacion: notificacion ?? null }),
    );
  }

  private armar(escenario: EscenarioDemo, fecha: FechaCivil, estado: EstadoPlazo): FechasEscenario {
    return {
      escenario,
      fecha,
      fechaLimite: estado.resultado.fechaLimite,
      diasRestantes: estado.restantes.dias,
      nivel: estado.nivel,
      mensaje: estado.mensaje,
    };
  }
}

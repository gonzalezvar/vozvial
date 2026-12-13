import { createHash } from 'node:crypto';

import { BLOQUEO_MS_POR_DEFECTO, MAX_INTENTOS_POR_DEFECTO } from '../core/ControlIntentos';
import { ITERACIONES_PBKDF2_POR_DEFECTO } from '../core/DerivadorPBKDF2';
import { LARGO_MINIMO_SECRETO, SCRYPT_PREDETERMINADO, type ParametrosScrypt } from './cuentas/CriptoServidor';

/** Secreto solo para desarrollo local y pruebas. En Railway se define SECRETO_SERVIDOR. */
export const SECRETO_LOCAL = 'vozvial-secreto-solo-para-desarrollo-local';

export const MB = 1024 * 1024;

const MS_POR_HORA = 60 * 60 * 1000;
/** Una sesion dura una semana si no se define SESION_HORAS. */
const SESION_HORAS_PREDETERMINADAS = 24 * 7;
/** El build de e2e usa 1000 iteraciones (EXPO_PUBLIC_PBKDF2_ITERACIONES), por eso el minimo es bajo. */
const ITERACIONES_MINIMAS_PREDETERMINADAS = 1000;
const PETICIONES_POR_MINUTO_PREDETERMINADAS = 30;
const MAX_MB_EVIDENCIA_PREDETERMINADO = 8;
const MAX_MB_JSON = 1;
const CUOTA_CUENTA_MB_PREDETERMINADA = 100;
/** N minimo que se acepta en SCRYPT_N: por debajo scrypt protege muy poco. */
const SCRYPT_N_MINIMO = 1024;

export interface ConfiguracionDatos {
  urlBaseDatos?: string;
  directorioPglite?: string;
  secreto: string;
  /** De donde salio el secreto, para avisar en el arranque sin imprimirlo. */
  origenSecreto: 'variable' | 'derivado_de_bd' | 'local';
  maxIntentos: number;
  bloqueoMs: number;
  /** Iteraciones que se anuncian a celulares no registrados y minimas que se aceptan al registrar. */
  iteracionesAuth: number;
  iteracionesMinimas: number;
  sesionMs: number;
  peticionesPorMinuto: number;
  maxBytesEvidencia: number;
  maxBytesJson: number;
  cuotaCuentaBytes: number;
  scrypt: ParametrosScrypt;
  /** Si la IP del cliente se toma de X-Forwarded-For (detras del proxy de Railway). */
  confiarProxy: boolean;
}

function entero(valor: string | undefined, predeterminado: number, minimo = 1): number {
  if (valor === undefined || valor.trim() === '') return predeterminado;
  const n = Number(valor);
  return Number.isInteger(n) && n >= minimo ? n : predeterminado;
}

/** Lee la configuracion de las variables de entorno. Nada de aqui se imprime en los logs. */
export function configuracionDesdeEntorno(env: Record<string, string | undefined> = process.env): ConfiguracionDatos {
  const urlBaseDatos = env.DATABASE_URL?.trim() || undefined;
  let secreto = env.SECRETO_SERVIDOR?.trim() ?? '';
  let origenSecreto: ConfiguracionDatos['origenSecreto'] = 'variable';
  if (secreto.length < LARGO_MINIMO_SECRETO) {
    if (urlBaseDatos) {
      // Respaldo estable si falta la variable en Railway: la URL de la base trae la contrasena de Postgres.
      secreto = createHash('sha256').update(`vozvial|secreto|${urlBaseDatos}`).digest('hex');
      origenSecreto = 'derivado_de_bd';
    } else {
      secreto = SECRETO_LOCAL;
      origenSecreto = 'local';
    }
  }
  return {
    urlBaseDatos,
    directorioPglite: env.PGLITE_DIR?.trim() || undefined,
    secreto,
    origenSecreto,
    maxIntentos: MAX_INTENTOS_POR_DEFECTO,
    bloqueoMs: entero(env.BLOQUEO_CUENTA_MS, BLOQUEO_MS_POR_DEFECTO),
    iteracionesAuth: entero(env.ITERACIONES_AUTENTICACION, ITERACIONES_PBKDF2_POR_DEFECTO),
    iteracionesMinimas: entero(env.ITERACIONES_MINIMAS, ITERACIONES_MINIMAS_PREDETERMINADAS),
    sesionMs: entero(env.SESION_HORAS, SESION_HORAS_PREDETERMINADAS) * MS_POR_HORA,
    peticionesPorMinuto: entero(env.LIMITE_PETICIONES_MINUTO, PETICIONES_POR_MINUTO_PREDETERMINADAS),
    maxBytesEvidencia: entero(env.MAX_BYTES_EVIDENCIA, MAX_MB_EVIDENCIA_PREDETERMINADO * MB),
    maxBytesJson: MAX_MB_JSON * MB,
    cuotaCuentaBytes: entero(env.CUOTA_CUENTA_BYTES, CUOTA_CUENTA_MB_PREDETERMINADA * MB),
    confiarProxy: env.CONFIAR_PROXY ? env.CONFIAR_PROXY === '1' : Boolean(env.RAILWAY_ENVIRONMENT),
    scrypt: { ...SCRYPT_PREDETERMINADO, N: potenciaDeDos(entero(env.SCRYPT_N, SCRYPT_PREDETERMINADO.N, SCRYPT_N_MINIMO)) },
  };
}

// scrypt exige que N sea potencia de 2.
function potenciaDeDos(n: number): number {
  return (n & (n - 1)) === 0 ? n : SCRYPT_PREDETERMINADO.N;
}

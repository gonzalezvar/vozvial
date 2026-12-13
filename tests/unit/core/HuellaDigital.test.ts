import { ErrorHuella, HuellaDigital, LARGO_HUELLA_HEX } from '../../../src/core/HuellaDigital';

describe('HuellaDigital', () => {
  const huella = new HuellaDigital(globalThis.crypto.subtle);

  it('calcula el SHA-256 conocido de "abc" (vector de prueba de FIPS 180-2)', async () => {
    const hex = await huella.deTexto('abc');
    expect(hex).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(hex).toHaveLength(LARGO_HUELLA_HEX);
    expect(HuellaDigital.esValida(hex)).toBe(true);
  });

  it('da la misma huella para los mismos bytes y otra si cambia un byte', async () => {
    const a = await huella.deBytes(new Uint8Array([1, 2, 3]));
    expect(await huella.deBytes(new Uint8Array([1, 2, 3]))).toBe(a);
    expect(await huella.deBytes(new Uint8Array([1, 2, 4]))).not.toBe(a);
  });

  it('acepta una vista parcial de un buffer más grande', async () => {
    const grande = new Uint8Array([9, 9, 97, 98, 99, 9]);
    expect(await huella.deBytes(grande.subarray(2, 5))).toBe(await huella.deTexto('abc'));
  });

  it('envuelve los fallos de WebCrypto en ErrorHuella', async () => {
    const rota = new HuellaDigital({ digest: () => Promise.reject(new Error('sin soporte')) } as unknown as SubtleCrypto);
    await expect(rota.deTexto('x')).rejects.toBeInstanceOf(ErrorHuella);
  });

  it('esValida rechaza textos que no son 64 caracteres hexadecimales en minúscula', () => {
    expect(HuellaDigital.esValida('abc')).toBe(false);
    expect(HuellaDigital.esValida('G'.repeat(LARGO_HUELLA_HEX))).toBe(false);
  });
});

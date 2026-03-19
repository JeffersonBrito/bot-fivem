import { describe, it, expect } from 'vitest';
import { encrypt, decrypt } from '../../src/utils/crypto.js';

const KEY = Buffer.alloc(32, 0x42); // 32 bytes de teste

describe('crypto', () => {
  it('encrypt + decrypt retorna o texto original', () => {
    const original = 'minha-senha-secreta';
    expect(decrypt(encrypt(original, KEY), KEY)).toBe(original);
  });

  it('duas encriptações do mesmo texto produzem ciphertexts diferentes (IV aleatório)', () => {
    const text = 'texto-repetido';
    expect(encrypt(text, KEY)).not.toBe(encrypt(text, KEY));
  });

  it('decrypt com chave errada lança erro', () => {
    const wrongKey = Buffer.alloc(32, 0x99);
    expect(() => decrypt(encrypt('segredo', KEY), wrongKey)).toThrow();
  });

  it('trata string vazia corretamente', () => {
    expect(decrypt(encrypt('', KEY), KEY)).toBe('');
  });
});

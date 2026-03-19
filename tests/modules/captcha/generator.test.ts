// tests/modules/captcha/generator.test.ts
import { describe, it, expect } from 'vitest';

describe('generateCaptchaCode', () => {
  it('returns a 5-character string', async () => {
    const { generateCaptchaCode } = await import('../../../src/modules/captcha/generator.js');
    const code = generateCaptchaCode();
    expect(code).toHaveLength(5);
  });

  it('only contains characters from CAPTCHA_CHARSET', async () => {
    const { generateCaptchaCode, CAPTCHA_CHARSET } = await import('../../../src/modules/captcha/generator.js');
    for (let i = 0; i < 20; i++) {
      const code = generateCaptchaCode();
      for (const char of code) {
        expect(CAPTCHA_CHARSET).toContain(char);
      }
    }
  });

  it('does not include ambiguous chars (0, O, 1, l, I)', async () => {
    const { CAPTCHA_CHARSET } = await import('../../../src/modules/captcha/generator.js');
    expect(CAPTCHA_CHARSET).not.toContain('0');
    expect(CAPTCHA_CHARSET).not.toContain('O');
    expect(CAPTCHA_CHARSET).not.toContain('1');
    expect(CAPTCHA_CHARSET).not.toContain('l');
    expect(CAPTCHA_CHARSET).not.toContain('I');
  });
});

describe('generateWrongOptions', () => {
  it('returns exactly 3 options', async () => {
    const { generateWrongOptions } = await import('../../../src/modules/captcha/generator.js');
    const opts = generateWrongOptions('ABCDE');
    expect(opts).toHaveLength(3);
  });

  it('none of the options equals the correct code', async () => {
    const { generateWrongOptions } = await import('../../../src/modules/captcha/generator.js');
    const correct = 'ABCDE';
    const opts = generateWrongOptions(correct);
    for (const o of opts) {
      expect(o).not.toBe(correct);
    }
  });

  it('all options are unique', async () => {
    const { generateWrongOptions } = await import('../../../src/modules/captcha/generator.js');
    const opts = generateWrongOptions('ABCDE');
    expect(new Set(opts).size).toBe(3);
  });
});

describe('generateCaptchaImage', () => {
  it('returns a non-empty Buffer', async () => {
    const { generateCaptchaImage } = await import('../../../src/modules/captcha/generator.js');
    const buf = await generateCaptchaImage('ABCDE');
    expect(buf).toBeInstanceOf(Buffer);
    expect(buf.length).toBeGreaterThan(0);
  });
});

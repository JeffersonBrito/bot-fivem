// src/modules/captcha/generator.ts
import { createCanvas } from '@napi-rs/canvas';

export const CAPTCHA_CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateCaptchaCode(): string {
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += CAPTCHA_CHARSET[Math.floor(Math.random() * CAPTCHA_CHARSET.length)];
  }
  return code;
}

export function generateWrongOptions(correct: string): string[] {
  const options: string[] = [];
  while (options.length < 3) {
    const candidate = generateCaptchaCode();
    if (candidate !== correct && !options.includes(candidate)) {
      options.push(candidate);
    }
  }
  return options;
}

export async function generateCaptchaImage(code: string): Promise<Buffer> {
  const canvas = createCanvas(240, 80);
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(0, 0, 240, 80);

  // Noise lines
  for (let i = 0; i < 6; i++) {
    ctx.strokeStyle = `rgba(100,100,100,0.3)`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.random() * 240, Math.random() * 80);
    ctx.lineTo(Math.random() * 240, Math.random() * 80);
    ctx.stroke();
  }

  // Characters with random rotation and color
  const charWidth = 240 / 5;
  for (let i = 0; i < code.length; i++) {
    const x = charWidth * i + charWidth / 2;
    const y = 40 + Math.random() * 10 - 5;
    const angle = (Math.random() * 30 - 15) * (Math.PI / 180);
    const r = Math.floor(Math.random() * 50 + 20);
    const g = Math.floor(Math.random() * 50 + 20);
    const b = Math.floor(Math.random() * 50 + 20);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillText(code[i], 0, 0);
    ctx.restore();
  }

  return canvas.toBuffer('image/png');
}

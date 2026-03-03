import sharp from 'sharp';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const src = path.join(root, 'src', 'assets', 'Los-Pinos.png');
const publicDir = path.join(root, 'public');

const sizes = [192, 512];

async function generate() {
  for (const size of sizes) {
    const out = path.join(publicDir, `pwa-${size}x${size}.png`);
    await sharp(src)
      .resize(size, size, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .png()
      .toFile(out);
    console.log(`Generado: ${out}`);
  }
}

generate().catch((err) => {
  console.error(err);
  process.exit(1);
});

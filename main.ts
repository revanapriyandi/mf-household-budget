import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const root = fileURLToPath(new URL('.', import.meta.url));

function handIn(out: string): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(root, 'app'), join(out, 'app'), { recursive: true });
  const shots = join(root, 'screenshots');
  const shotOut = join(out, 'screenshots');
  mkdirSync(shotOut, { recursive: true });
  if (existsSync(shots)) cpSync(shots, shotOut, { recursive: true });
  const dossier = buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    app_max_files: 993,
    app_max_bytes: 16777216,
  });
  writeFileSync(join(out, 'dossier.json'), dossier);
}

handIn(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

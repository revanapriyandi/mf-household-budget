import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
};

function stage(name: string): void {
  const source = join(root, name);
  if (!existsSync(source)) throw new Error('Hearthbook is missing ' + name + ' before it can be handed in');
  const target = join(outDir, name);
  mkdirSync(target, { recursive: true });
  cpSync(source, target, { recursive: true });
}

mkdirSync(outDir, { recursive: true });
stage('app');
stage('screenshots');
writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));

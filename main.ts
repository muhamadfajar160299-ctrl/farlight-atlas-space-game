// The Farlight Atlas v2 — entrypoint: copies game/ and screenshots/ from
// this repository to the output directory. Node 22, standard library only.
// Paths come from this file's own location; the output directory is only
// created, never deleted.
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// main.ts sits at the repository root, so its own directory IS the repo.
const repoDir = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyTree(src, dest) {
  mkdirSync(dest, { recursive: true });
  cpSync(src, dest, { recursive: true });
}

// The dossier is byte for byte what the kit's library writes from the
// handed-in game/ and screenshots/, under the bounty gate's caps.
import { writeFileSync } from 'node:fs';
import { buildDossier } from './vendor/makefun-game.ts';

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

function main() {
  mkdirSync(outDir, { recursive: true });
  copyTree(join(repoDir, 'game'), join(outDir, 'game'));
  copyTree(join(repoDir, 'screenshots'), join(outDir, 'screenshots'));
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  if (!existsSync(join(outDir, 'dossier.json'))) {
    throw new Error('dossier.json was not written');
  }
}

main();

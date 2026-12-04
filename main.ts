// main.ts — the entrypoint: hand the game in. It copies game/ and
// screenshots/ from this repository into the output directory and writes
// dossier.json with buildDossier from the kit's vendor copy. It only ever
// creates the output directory; it never deletes anything, and every path
// is derived from this file's own location, so it runs the same from any
// working directory.

import { cp, mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const gameDir = join(here, "game");
const shotsDir = join(here, "screenshots");

await mkdir(outDir, { recursive: true });
await cp(gameDir, join(outDir, "game"), { recursive: true });
await cp(shotsDir, join(outDir, "screenshots"), { recursive: true });

// buildDossier reads game/ and screenshots/ from the repository root and
// returns the dossier bytes; the text cap is the one the rules name,
// 163,840 UTF-8 bytes of source text.
const dossier = await buildDossier(here, { text_max_bytes: 163840 });
await writeFile(join(outDir, "dossier.json"), dossier);

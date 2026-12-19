// SKYPOST — Archipelago Mail Run: entry hand-in program.
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json there with the kit library's
// buildDossier, under the caps RULES.txt states for this bounty:
// dossier text 160 KiB, at most 4 screenshots of at most 256 KiB,
// game/ at most 993 entries and 48 MiB.
//
// In the grader the output directory is /output; locally, point
// MAKEFUN_OUTPUT_DIR at a scratch folder:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program only reads files from its own repository and writes the
// output directory, so two runs write byte-identical output.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(repoRoot, name);
  if (!existsSync(from)) {
    throw new Error(`main.ts: ${name}/ is missing from the repository`);
  }
  cpSync(from, join(outputDir, name), { recursive: true });
}

function handIn(): void {
  mkdirSync(outputDir, { recursive: true });
  copyTree('game');
  copyTree('screenshots');
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`main.ts: game/, screenshots/ and dossier.json (${dossier.length} bytes) written to ${outputDir}`);
}

try {
  handIn();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: buildDossier refused this entry: ${err.message}`);
  } else {
    console.error(`main.ts: ${err instanceof Error ? err.message : String(err)}`);
  }
  process.exit(1);
}

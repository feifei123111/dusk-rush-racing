// Dusk Rush — the hand-in program. It copies the game and its screenshots
// into the output directory and writes the dossier the make.fun gate checks
// against the same library, byte for byte. Standard library only, no
// network, and deterministic: two runs write the same bytes.
import { chmodSync, cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(new URL('./main.ts', import.meta.url)));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The output directory can be a mount point this program may write inside
// but never remove, so clear only the entries inside it, never the
// directory itself.
mkdirSync(outDir, { recursive: true });
for (const entry of readdirSync(outDir)) {
  rmSync(join(outDir, entry), { recursive: true, force: true });
}
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
}));
// The dossier is a fresh file, so its mode comes from the umask; the
// grader reads the output as another user, so make it world-readable.
chmodSync(join(outDir, 'dossier.json'), 0o644);

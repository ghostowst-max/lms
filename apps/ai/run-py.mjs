// Lance Python depuis le venv local s'il existe, sinon depuis le Python du systeme.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const candidates = [
  join(here, '.venv', 'Scripts', 'python.exe'),
  join(here, '.venv', 'bin', 'python'),
];
const python = candidates.find(existsSync) ?? 'python';
const result = spawnSync(python, process.argv.slice(2), { cwd: here, stdio: 'inherit' });
process.exit(result.status ?? 1);

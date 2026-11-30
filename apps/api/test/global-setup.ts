import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { TEST_DATABASE_URL } from './helpers/test-database.js';

/**
 * Roda uma vez antes de todos os testes: aplica as migrations no banco de teste (e cria o
 * banco se ele não existir). Assim os testes rodam contra o mesmo schema de produção.
 * Os dados são apagados entre os testes por resetDatabase(), em test/helpers/test-app.ts.
 */
export default function setup() {
  const prismaCli = createRequire(import.meta.url).resolve('prisma/build/index.js');
  execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: 'pipe',
  });
}

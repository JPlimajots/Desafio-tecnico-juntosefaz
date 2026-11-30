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
  try {
    execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
      env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
      stdio: 'pipe',
    });
  } catch (error) {
    // Mostra só a mensagem do Prisma (ex.: banco fora do ar), sem o despejo de bytes.
    const stderr = (error as { stderr?: Buffer }).stderr?.toString() ?? '';
    const reason = stderr.split('\n').find((line) => line.startsWith('Error:')) ?? stderr;
    throw new Error(
      `Não foi possível preparar o banco de teste. O Postgres está de pé (docker compose up -d db)?\n${reason}`,
    );
  }
}

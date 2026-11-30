/**
 * Os testes de integração usam um banco separado (loja_test), para nunca apagar os dados
 * de desenvolvimento. Ele roda no mesmo PostgreSQL do docker compose.
 */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://loja:loja@localhost:5432/loja_test';

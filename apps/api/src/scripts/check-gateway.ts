/**
 * Teste manual da integração real com a Juntos Se Faz (sandbox), usando o token do .env.
 * Cria um pagamento PIX de R$ 1,00 e simula a aprovação, mostrando o que o gateway respondeu.
 * Uso: pnpm --filter @loja/api gateway:check
 */
import { randomUUID } from 'node:crypto';
import { PaymentGatewayError } from '../application/errors.js';
import { loadEnv } from '../infra/config/env.js';
import { JuntosSeFazGateway } from '../infra/gateways/juntosefaz/juntosefaz-gateway.js';

async function main() {
  const env = loadEnv();
  if (!env.JUNTOSEFAZ_TOKEN) {
    throw new Error('Preencha JUNTOSEFAZ_TOKEN no .env para testar a integração');
  }

  const gateway = new JuntosSeFazGateway({
    baseUrl: env.JUNTOSEFAZ_BASE_URL,
    token: env.JUNTOSEFAZ_TOKEN,
    timeoutMs: env.JUNTOSEFAZ_TIMEOUT_MS,
  });

  console.log(`Gateway: ${env.JUNTOSEFAZ_BASE_URL}\n`);

  const created = await gateway.createPixPayment({ reference: randomUUID(), amountCents: 100 });
  console.log('1) Pagamento criado:');
  console.log(`   id: ${created.gatewayPaymentId}`);
  console.log(`   status: ${created.status}`);
  console.log(`   pix: ${created.pixCode}`);
  console.log(`   resposta: ${JSON.stringify(created.raw)}\n`);

  const approved = await gateway.simulate(created.gatewayPaymentId, 'approve');
  console.log('2) Aprovação simulada:');
  console.log(`   status: ${approved.status} (gateway: ${approved.gatewayStatus})`);
  console.log(`   resposta: ${JSON.stringify(approved.raw)}\n`);

  console.log('Integração OK.');
}

main().catch((error: unknown) => {
  if (error instanceof PaymentGatewayError) {
    console.error(`Falha no gateway: ${error.message}`);
    console.error(`Detalhes: ${JSON.stringify(error.context)}`);
  } else {
    console.error(error instanceof Error ? error.message : error);
  }
  process.exit(1);
});

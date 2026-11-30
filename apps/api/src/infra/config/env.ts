import { z } from 'zod';

/**
 * Configuração da aplicação, lida das variáveis de ambiente e validada no boot.
 * Se algo estiver faltando ou inválido, a API não sobe e diz exatamente o quê.
 */
const booleanFromString = z.enum(['true', 'false']).transform((value) => value === 'true');

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().default('0.0.0.0'),
    PORT: z.coerce.number().int().positive().default(3333),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),

    JWT_SECRET: z.string().min(32, 'JWT_SECRET precisa ter pelo menos 32 caracteres'),
    JWT_EXPIRES_IN: z.string().default('1d'),
    // true exige HTTPS para o navegador enviar o cookie de sessão. Em produção com HTTPS, use true.
    COOKIE_SECURE: booleanFromString.default(false),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    // true quando a API fica atrás de um proxy (como o nginx): o IP real do cliente vem do
    // X-Forwarded-For. Sem isso, o rate limit veria todo mundo com o IP do proxy.
    TRUST_PROXY: booleanFromString.default(false),

    PAYMENT_GATEWAY: z.enum(['juntosefaz', 'fake']).default('juntosefaz'),
    PAYMENT_SIMULATION_ENABLED: booleanFromString.default(false),
    PIX_EXPIRATION_MINUTES: z.coerce.number().int().min(1).max(1440).default(30),

    JUNTOSEFAZ_BASE_URL: z.url().default('https://www.juntosefaz.com.br/gateway/api/v1'),
    JUNTOSEFAZ_TOKEN: z.string().optional(),
    JUNTOSEFAZ_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
  })
  .superRefine((env, ctx) => {
    if (env.PAYMENT_GATEWAY === 'juntosefaz' && !env.JUNTOSEFAZ_TOKEN) {
      ctx.addIssue({
        code: 'custom',
        path: ['JUNTOSEFAZ_TOKEN'],
        message: 'JUNTOSEFAZ_TOKEN é obrigatório quando PAYMENT_GATEWAY=juntosefaz',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

export class InvalidEnvironmentError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Variáveis de ambiente inválidas:\n${issues.map((i) => `  - ${i}`).join('\n')}`);
    this.name = 'InvalidEnvironmentError';
  }
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new InvalidEnvironmentError(
      result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    );
  }
  return result.data;
}

import type { Prisma } from '@prisma/client';

/** Converte a resposta crua do gateway em algo que o Prisma aceita numa coluna JSON. */
export function toJson(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined || value === null) return undefined;
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

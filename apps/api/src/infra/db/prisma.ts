import { PrismaClient } from '@prisma/client';

export function createPrismaClient(databaseUrl?: string) {
  return new PrismaClient(databaseUrl ? { datasourceUrl: databaseUrl } : undefined);
}

export async function isDatabaseUp(prisma: PrismaClient): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

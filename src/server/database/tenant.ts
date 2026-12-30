import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "./client";

export type TenantContext = {
  tenantId: string;
  slug: string;
};

export async function withTenant<T>(tenantId: string, fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  const prisma = getPrisma();
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
    return fn(tx);
  });
}

export async function withPlatform<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  const prisma = getPrisma();
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.platform', '1', true)`;
    return fn(tx);
  });
}

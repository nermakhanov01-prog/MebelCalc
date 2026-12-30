import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const url = process.env.DATABASE_MIGRATE_URL ?? process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_MIGRATE_URL required");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
await prisma.$executeRaw`SELECT set_config('app.platform', '1', false)`;
const tenants = await prisma.tenant.findMany();
let count = 0;
for (const tenant of tenants) {
  const cutoff = new Date(Date.now() - tenant.leadRetentionDays * 24 * 60 * 60_000);
  const result = await prisma.lead.updateMany({
    where: { tenantId: tenant.id, anonymizedAt: null, createdAt: { lt: cutoff } },
    data: { name: "deleted", phone: "+70000000000", comment: null, budget: null, dimensions: null, anonymizedAt: new Date() },
  });
  count += result.count;
}
console.log(`Anonymized ${count} leads`);
await prisma.$disconnect();

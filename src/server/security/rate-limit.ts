import "server-only";
import { getPrisma } from "@/server/database/client";

export async function consumeRateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  const prisma = getPrisma();
  const now = new Date();
  const windowStart = new Date(now.getTime() - windowMs);
  const rows = await prisma.$queryRaw<Array<{ count: number }>>`
    INSERT INTO rate_limit_buckets (key, window_start, count)
    VALUES (${key}, ${now}, 1)
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limit_buckets.window_start < ${windowStart} THEN 1 ELSE rate_limit_buckets.count + 1 END,
      window_start = CASE WHEN rate_limit_buckets.window_start < ${windowStart} THEN ${now} ELSE rate_limit_buckets.window_start END
    RETURNING count
  `;
  return (rows[0]?.count ?? limit + 1) <= limit;
}

import { AnalyticsPanel } from "@/components/admin/AnalyticsPanel";
import { requirePageUser } from "@/server/auth/guard";

export default async function AdminAnalyticsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requirePageUser(locale);
  return <AnalyticsPanel />;
}

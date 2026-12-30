import { PortfolioEditor } from "@/components/admin/PortfolioEditor";
import { requirePageUser } from "@/server/auth/guard";

export default async function AdminPortfolioPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requirePageUser(locale);
  return <PortfolioEditor />;
}

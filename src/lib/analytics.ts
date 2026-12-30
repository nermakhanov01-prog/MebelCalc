export type AnalyticsCounts = {
  visits: number;
  uniqueSessions: number;
  whatsappClicks: number;
  telegramClicks: number;
  portfolioViews: number;
  formOpens: number;
  leads: number;
  sessionsWithLead: number;
};

export function conversionRate(counts: Pick<AnalyticsCounts, "sessionsWithLead" | "uniqueSessions">): number {
  if (counts.uniqueSessions === 0) return 0;
  return counts.sessionsWithLead / counts.uniqueSessions;
}

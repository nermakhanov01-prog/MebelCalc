export const LEAD_STATUSES = [
  "NEW",
  "CONTACTED",
  "MEASUREMENT_SCHEDULED",
  "QUOTE_PREPARED",
  "NEGOTIATION",
  "CONTRACT_SIGNED",
  "LOST",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

const TRANSITIONS: Record<LeadStatus, LeadStatus[]> = {
  NEW: ["CONTACTED", "MEASUREMENT_SCHEDULED", "LOST"],
  CONTACTED: ["MEASUREMENT_SCHEDULED", "QUOTE_PREPARED", "LOST"],
  MEASUREMENT_SCHEDULED: ["CONTACTED", "QUOTE_PREPARED", "LOST"],
  QUOTE_PREPARED: ["NEGOTIATION", "CONTRACT_SIGNED", "LOST"],
  NEGOTIATION: ["QUOTE_PREPARED", "CONTRACT_SIGNED", "LOST"],
  CONTRACT_SIGNED: [],
  LOST: ["CONTACTED"],
};

export function canTransition(from: LeadStatus, to: LeadStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

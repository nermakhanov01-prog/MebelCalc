export type LeadDraft = {
  name: string;
  phone: string;
  consent: boolean;
  categoryKey: string;
  comment: string;
  budget: string;
  dimensions: string;
  preferredDate: string;
  intent: "QUOTE" | "MEASUREMENT";
  portfolioItemId: string | null;
  idempotencyKey: string;
};

const STORAGE_KEY = "mebelcalc-lead";

export type LeadMemory = { draft: LeadDraft | null; open: boolean };

const EMPTY: LeadMemory = { draft: null, open: false };

let snapshot: LeadMemory = EMPTY;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function readStorage(): LeadMemory {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as { draft?: LeadDraft; open?: boolean };
    return { draft: parsed.draft ?? null, open: Boolean(parsed.open) };
  } catch {
    return EMPTY;
  }
}

export function subscribeLeadMemory(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getLeadMemorySnapshot(): LeadMemory {
  return snapshot;
}

export function getLeadMemoryServerSnapshot(): LeadMemory {
  return EMPTY;
}

export function hydrateLeadMemory(): void {
  snapshot = readStorage();
  emit();
}

export function saveLeadMemory(draft: LeadDraft | null, open: boolean): void {
  snapshot = { draft, open };
  if (typeof window !== "undefined") {
    if (!draft && !open) sessionStorage.removeItem(STORAGE_KEY);
    else sessionStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  }
  emit();
}

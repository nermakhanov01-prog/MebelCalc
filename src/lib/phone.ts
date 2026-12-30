const LOCAL_PREFIXES = new Set(["3", "4", "6", "7", "8", "9"]);

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

export function normalizePhone(input: string): string | null {
  const digits = digitsOnly(input);
  let national = digits;
  if (digits.length === 11 && (digits.startsWith("7") || digits.startsWith("8"))) {
    national = digits.slice(1);
  } else if (digits.length === 10) {
    national = digits;
  } else if (digits.length === 12 && digits.startsWith("07")) {
    national = digits.slice(2);
  } else {
    return null;
  }
  if (national.length !== 10) return null;
  const first = national[0];
  if (!first || !LOCAL_PREFIXES.has(first)) return null;
  return `+7${national}`;
}

export function isValidPhone(input: string): boolean {
  return normalizePhone(input) !== null;
}

export function formatPhoneMask(input: string): string {
  const normalized = normalizePhone(input);
  const national = normalized ? normalized.slice(2) : digitsOnly(input).replace(/^[78]/, "").slice(0, 10);
  const parts = [
    national.slice(0, 3),
    national.slice(3, 6),
    national.slice(6, 8),
    national.slice(8, 10),
  ];
  let out = "+7";
  if (parts[0]) out += ` (${parts[0]}`;
  if (national.length >= 3) out += ")";
  if (parts[1]) out += ` ${parts[1]}`;
  if (parts[2]) out += `-${parts[2]}`;
  if (parts[3]) out += `-${parts[3]}`;
  return out;
}

export function phoneDigitsForWa(phone: string): string | null {
  const normalized = normalizePhone(phone);
  return normalized ? normalized.slice(1) : null;
}

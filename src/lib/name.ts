const NAME_PATTERN = /^[\p{L}]+(?:[ '\-][\p{L}]+)*$/u;

export function normalizeName(input: string): string {
  return input.trim().replace(/\s+/g, " ");
}

export function isValidName(input: string): boolean {
  const name = normalizeName(input);
  return name.length >= 2 && name.length <= 100 && NAME_PATTERN.test(name);
}

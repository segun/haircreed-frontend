export const DEFAULT_BUSINESS_EMAIL = "support@haircreed.com";
const emailPattern =
  /[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?)+/gi;

export function businessEmailFromAddress(address: string): string | undefined {
  return (address.match(emailPattern) || []).pop();
}

export function addressWithBusinessEmail(
  address: string,
  fallback = DEFAULT_BUSINESS_EMAIL
): string {
  const trimmed = address.trim();
  if (!trimmed) return trimmed;
  const lastLine = trimmed.split(/\r?\n/).pop() || "";
  if (businessEmailFromAddress(lastLine)) return trimmed;
  return `${trimmed}\n${
    businessEmailFromAddress(trimmed) ||
    fallback.trim() ||
    DEFAULT_BUSINESS_EMAIL
  }`;
}

export function splitBusinessAddress(
  address: string,
  fallback = DEFAULT_BUSINESS_EMAIL
) {
  const lines = address.trim().split(/\r?\n/);
  const last = lines[lines.length - 1]?.trim() || "";
  const match = last.match(/^(?:email\s*:?\s*)?([^\s@]+@[^\s@]+\.[^\s@]+)$/i);
  if (match) lines.pop();
  return {
    businessAddress: lines.join("\n").trim(),
    businessEmail: match?.[1] || fallback || DEFAULT_BUSINESS_EMAIL,
  };
}

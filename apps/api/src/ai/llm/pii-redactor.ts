/**
 * Mandatory pre-egress PII and secret redaction pipeline.
 * Google AI Studio free-tier inputs may be reviewed to improve products;
 * no user emails, phone numbers, CNICs, JWTs, or API keys may leave the server.
 */

const EMAIL_RX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PK_PHONE_RX = /(?:\+92|0092|0)3\d{2}[-.\s]?\d{7}\b/g;
const INTL_PHONE_RX = /\+?\d{1,3}[-.\s]?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g;
const CNIC_RX = /\b\d{5}-\d{7}-\d\b/g;
const JWT_RX = /\beyJ[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}\b/g;
const API_KEY_RX = /\b(?:AIza[0-9A-Za-z_-]{20,}|AQ\.[0-9A-Za-z._-]{20,}|gsk_[0-9A-Za-z]{20,}|sk-or-v1-[0-9a-f]{20,}|sk-[0-9A-Za-z]{20,})\b/g;

export function redactPii(input: string): string {
  return input
    .replace(JWT_RX, '[REDACTED_TOKEN]')
    .replace(API_KEY_RX, '[REDACTED_KEY]')
    .replace(EMAIL_RX, '[REDACTED_EMAIL]')
    .replace(CNIC_RX, '[REDACTED_ID]')
    .replace(PK_PHONE_RX, '[REDACTED_PHONE]')
    .replace(INTL_PHONE_RX, '[REDACTED_PHONE]');
}

/**
 * Wraps untrusted text (user prompt, listing description, or retrieved chunk) in XML
 * delimiters while escaping closing tags to defend against prompt/tool-output injection.
 */
export function wrapUntrustedData(tag: string, raw: string, maxChars = 1200): string {
  const safe = redactPii(raw)
    .slice(0, maxChars)
    .replaceAll(`</${tag}>`, `[/${tag}]`);
  return `<${tag}>\n${safe}\n</${tag}>`;
}

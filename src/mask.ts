/**
 * Mask a secret for display: at most the first 4 characters of the credential survive.
 * A leading auth scheme ("Bearer ", "Basic ", "token ") is not secret and is kept.
 * Anything 8 characters or shorter is fully hidden.
 */
export function mask(value: string): string {
  const scheme = /^(bearer|basic|token)\s+/i.exec(value)?.[0] ?? '';
  const secret = value.slice(scheme.length);
  const visible = secret.length > 8 ? secret.slice(0, 4) : '';
  return `${scheme}${visible}****`;
}

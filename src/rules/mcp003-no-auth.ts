import type { RemoteServer, Rule } from '../types.js';

const AUTH_HEADER = /^(authorization|proxy-authorization|cookie)$|api[-_]?key|token|secret|auth/i;
const AUTH_QUERY = /^(api[-_]?key|key|token|access[-_]?token|auth|secret)$/i;

function hasAuth(server: RemoteServer): boolean {
  if (server.hasAuthField) return true;
  if (Object.keys(server.headers).some((h) => AUTH_HEADER.test(h))) return true;
  try {
    const url = new URL(server.url);
    if (url.username || url.password) return true;
    for (const key of url.searchParams.keys()) if (AUTH_QUERY.test(key)) return true;
  } catch {
    // Unparseable URL: fall through, nothing we can see counts as auth.
  }
  return false;
}

export const mcp003: Rule = {
  id: 'MCP003',
  severity: 'medium',
  title: 'Remote server without auth',
  check(server) {
    if (server.kind !== 'remote' || hasAuth(server)) return [];
    return [
      {
        server,
        message:
          'Remote server has no auth header or token configured, so anyone who reaches it can call its tools.',
        fix: 'Add an Authorization header (e.g. "Bearer ${TOKEN}") or use a server that supports OAuth. Ignore this if the server authenticates by other means, such as a network allowlist.',
      },
    ];
  },
};

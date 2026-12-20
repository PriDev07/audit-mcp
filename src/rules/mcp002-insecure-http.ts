import type { Rule } from '../types.js';

/** localhost, 127.0.0.0/8, ::1 and *.localhost never leave the machine. */
function isLoopback(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  return (
    host === 'localhost' || host.endsWith('.localhost') || host === '::1' || /^127\./.test(host)
  );
}

export const mcp002: Rule = {
  id: 'MCP002',
  severity: 'high',
  title: 'Remote URL uses http://',
  check(server) {
    if (server.kind !== 'remote' || !/^http:\/\//i.test(server.url)) return [];
    let host = '';
    let origin = server.url;
    try {
      const url = new URL(server.url);
      host = url.hostname;
      origin = url.origin; // drops path and query, which may carry tokens
    } catch {
      // Unparseable URL that starts with http://: treat as non-local.
    }
    if (host && isLoopback(host)) return [];
    return [
      {
        server,
        message: `Remote URL ${origin} uses plain http://, so traffic and credentials can be read or altered in transit.`,
        fix: 'Use an https:// URL.',
      },
    ];
  },
};

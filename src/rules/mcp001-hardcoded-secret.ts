import { mask } from '../mask.js';
import type { Hit, Rule, Server } from '../types.js';
import { stripReferences } from './util.js';

/** Well-known credential shapes. Matched against the value with references removed. */
const PATTERNS: Array<[RegExp, string]> = [
  [/\bsk-[A-Za-z0-9_-]{16,}/, 'API key'],
  [/\bgh[pousr]_[A-Za-z0-9]{20,}/, 'GitHub token'],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}/, 'GitHub token'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'AWS access key'],
  [/\bxox[abprs]-[A-Za-z0-9-]{10,}/, 'Slack token'],
  [/\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/, 'JWT'],
];

const SECRET_NAME = /(TOKEN|KEY|SECRET)$/i;
const SECRET_HEADERS = new Set(['authorization', 'proxy-authorization', 'x-api-key', 'api-key']);
const PLACEHOLDER = /^(<.*>|your[_-].*|x{3,}|\*+|changeme|replace[_-]?me)$/i;
const MIN_LITERAL_LENGTH = 8;

function classify(field: string, value: string, isHeader: boolean): string | undefined {
  const literal = stripReferences(value);
  for (const [pattern, kind] of PATTERNS) if (pattern.test(literal)) return kind;

  const nameLooksSecret =
    SECRET_NAME.test(field) || (isHeader && SECRET_HEADERS.has(field.toLowerCase()));
  if (!nameLooksSecret) return undefined;
  // "Bearer ${TOKEN}" leaves only the scheme once the reference is removed: not a literal.
  const credential = literal.replace(/^(bearer|basic|token)\s+/i, '').trim();
  if (credential.length < MIN_LITERAL_LENGTH || PLACEHOLDER.test(credential)) return undefined;
  return 'secret';
}

function scan(server: Server, where: string, fields: Record<string, string>): Hit[] {
  const hits: Hit[] = [];
  for (const [field, value] of Object.entries(fields)) {
    const kind = classify(field, value, where === 'headers');
    if (!kind) continue;
    hits.push({
      server,
      message: `${where}.${field} holds a hardcoded ${kind} (${mask(value)}).`,
      fix: 'Reference an environment variable (e.g. "${NAME}") or load it from a secret manager instead of storing the literal in this file.',
    });
  }
  return hits;
}

export const mcp001: Rule = {
  id: 'MCP001',
  severity: 'high',
  title: 'Hardcoded secret in env or headers',
  check(server) {
    return server.kind === 'stdio'
      ? scan(server, 'env', server.env)
      : scan(server, 'headers', server.headers);
  },
};

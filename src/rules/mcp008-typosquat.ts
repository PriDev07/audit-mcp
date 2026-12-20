import type { Rule } from '../types.js';
import { isNonRegistry, runnerInfo, splitSpec } from './util.js';

/** Short names of well-known official servers. Each is also matched in its package forms. */
const OFFICIAL = [
  'filesystem',
  'github',
  'gitlab',
  'memory',
  'postgres',
  'puppeteer',
  'slack',
  'sqlite',
  'brave-search',
  'google-maps',
  'everything',
  'fetch',
  'git',
  'sequential-thinking',
  'gdrive',
  'redis',
  'time',
];

const KNOWN = new Set(
  OFFICIAL.flatMap((n) => [
    n,
    `server-${n}`,
    `mcp-server-${n}`,
    `@modelcontextprotocol/server-${n}`,
  ]),
);

/** Only longer names are checked: on short names one edit hits many unrelated words. */
export const MIN_LENGTH = 6;

/** Edit distance counting insert, delete, substitute and adjacent swap as one edit each. */
export function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, d[i - 2]![j - 2]! + 1);
      }
      d[i]![j] = best;
    }
  }
  return d[a.length]![b.length]!;
}

/** The official name that `candidate` is exactly one edit away from, if any. */
export function lookalikeOf(candidate: string): string | undefined {
  const c = candidate.toLowerCase();
  if (c.length < MIN_LENGTH || KNOWN.has(c)) return undefined;
  for (const known of KNOWN) if (editDistance(c, known) === 1) return known;
  return undefined;
}

export const mcp008: Rule = {
  id: 'MCP008',
  severity: 'low',
  title: 'Name or package looks like a typosquat',
  check(server) {
    if (server.kind !== 'stdio') return [];
    const info = runnerInfo(server);
    const pkg = info?.spec && !isNonRegistry(info.spec) ? splitSpec(info.spec).name : undefined;
    for (const candidate of [pkg, server.name]) {
      const official = candidate && lookalikeOf(candidate);
      if (!official) continue;
      return [
        {
          server,
          message: `"${candidate}" is one character away from the well-known "${official}"; typosquats imitate popular names to get installed by mistake.`,
          fix: `Check the spelling and the publisher. If you meant "${official}", use that exact name.`,
        },
      ];
    }
    return [];
  },
};

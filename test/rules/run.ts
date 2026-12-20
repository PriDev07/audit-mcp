import type { Hit, Rule, Server } from '../../src/types.js';

/** Run a rule's per-server check. */
export const check = (rule: Rule, server: Server): Hit[] => rule.check?.(server) ?? [];

/** Names of the servers a rule flags across a list. */
export const flagged = (rule: Rule, servers: Server[]): string[] =>
  servers.filter((s) => check(rule, s).length > 0).map((s) => s.name);

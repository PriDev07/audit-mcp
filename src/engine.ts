import { allRules } from './rules/index.js';
import type { Finding, Hit, ParsedConfig, Rule } from './types.js';

/** Run every rule over every parsed config. Configs with errors contribute no servers. */
export function runRules(configs: ParsedConfig[], rules: Rule[] = allRules): Finding[] {
  const servers = configs.flatMap((c) => c.servers);
  const order = new Map(configs.map((c, i) => [c.path, i]));
  const findings: Finding[] = [];

  const add = (rule: Rule, hit: Hit) =>
    findings.push({
      ruleId: rule.id,
      severity: rule.severity,
      message: hit.message,
      fix: hit.fix,
      configPath: hit.server?.configPath,
      serverName: hit.server?.name,
      line: hit.server?.line ?? 1,
    });

  for (const rule of rules) {
    for (const server of servers) for (const hit of rule.check?.(server) ?? []) add(rule, hit);
    for (const hit of rule.checkAll?.(servers) ?? []) add(rule, hit);
  }

  // Stable report order: config, then position in the file, then rule id.
  const pos = (f: Finding) => (f.configPath ? (order.get(f.configPath) ?? 0) : Infinity);
  return findings.sort(
    (a, b) => pos(a) - pos(b) || a.line - b.line || a.ruleId.localeCompare(b.ruleId),
  );
}

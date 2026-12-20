import type { Hit, Rule, Server } from '../types.js';

const fingerprint = (s: Server): string =>
  s.kind === 'stdio' ? `stdio:${s.command} ${s.args.join(' ')}` : `remote:${s.url}`;

export const mcp009: Rule = {
  id: 'MCP009',
  severity: 'low',
  title: 'Duplicate server name or definition',
  checkAll(servers) {
    const hits: Hit[] = [];
    const byName = new Map<string, Server>();
    const byDefinition = new Map<string, Server>();

    for (const server of servers) {
      const sameName = byName.get(server.name);
      const sameDef = byDefinition.get(fingerprint(server));
      byName.set(server.name, sameName ?? server);
      byDefinition.set(fingerprint(server), sameDef ?? server);

      if (sameName && sameName.configPath !== server.configPath) {
        hits.push({
          server,
          message: `"${server.name}" is also defined in ${sameName.configPath}, so which one a client uses depends on the tool.`,
          fix: 'Keep one definition, or give them different names if both are intended.',
        });
      } else if (sameDef && sameDef.name !== server.name) {
        hits.push({
          server,
          message: `"${server.name}" has the same command or URL as "${sameDef.name}" (${sameDef.configPath}), so it runs twice.`,
          fix: 'Remove the duplicate entry.',
        });
      }
    }
    return hits;
  },
};

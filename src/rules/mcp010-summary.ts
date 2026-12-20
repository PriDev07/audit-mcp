import type { Rule } from '../types.js';

export const mcp010: Rule = {
  id: 'MCP010',
  severity: 'info',
  title: 'Summary of stdio vs remote servers',
  checkAll(servers) {
    const remote = servers.filter((s) => s.kind === 'remote').length;
    const stdio = servers.length - remote;
    return [
      {
        message: `${servers.length} server(s) found: ${stdio} stdio (run locally as a process), ${remote} remote (reached over the network).`,
        fix: 'No action needed.',
      },
    ];
  },
};

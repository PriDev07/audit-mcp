import type { Rule } from '../types.js';
import { runnerInfo } from './util.js';

export const mcp005: Rule = {
  id: 'MCP005',
  severity: 'medium',
  title: 'Auto-confirm flag (npx -y)',
  check(server) {
    if (server.kind !== 'stdio') return [];
    const info = runnerInfo(server);
    if (!info?.autoConfirm) return [];
    return [
      {
        server,
        message: `${info.runner} ${info.autoConfirm} installs and runs a missing package without asking you first.`,
        fix: `Install the pinned package once yourself, then drop ${info.autoConfirm} so an unexpected download needs your approval.`,
      },
    ];
  },
};

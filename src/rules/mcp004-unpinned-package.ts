import type { Rule } from '../types.js';
import { isExactVersion, isNonRegistry, runnerInfo, splitSpec } from './util.js';

export const mcp004: Rule = {
  id: 'MCP004',
  severity: 'medium',
  title: 'Unpinned npx/uvx/bunx package',
  check(server) {
    if (server.kind !== 'stdio') return [];
    const info = runnerInfo(server);
    if (!info?.spec || isNonRegistry(info.spec)) return [];
    const { name, version } = splitSpec(info.spec);
    if (version !== undefined && isExactVersion(version, info.runner)) return [];
    const shown = version === undefined ? 'no version' : `the loose version "${version}"`;
    return [
      {
        server,
        message: `${info.runner} runs "${name}" with ${shown}, so a compromised later release would be executed on your machine at the next start.`,
        fix: `Pin an exact version, e.g. "${name}${info.runner === 'uvx' ? '==' : '@'}1.2.3", and update it deliberately.`,
      },
    ];
  },
};

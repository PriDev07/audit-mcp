import { describe, expect, it } from 'vitest';
import { runRules } from '../src/engine.js';
import { loadConfig } from '../src/parse.js';
import { allRules } from '../src/rules/index.js';
import { fixture } from './helpers.js';

const run = (...parts: string[]) => runRules([loadConfig(fixture(...parts), 'test')]);
const ids = (f: ReturnType<typeof run>) => [...new Set(f.map((x) => x.ruleId))].sort();

describe('rule registry', () => {
  it('has ten rules with unique ids MCP001..MCP010', () => {
    expect(allRules.map((r) => r.id)).toEqual(
      Array.from({ length: 10 }, (_, i) => `MCP${String(i + 1).padStart(3, '0')}`),
    );
  });
});

describe('runRules on fixtures', () => {
  it('reports only the info summary for a clean config', () => {
    expect(ids(run('good', 'clean.json'))).toEqual(['MCP010']);
    expect(ids(run('good', 'vscode-with-comments.json'))).toEqual(['MCP010']);
  });

  it('finds every expected rule in the bad config', () => {
    expect(ids(run('bad', 'everything.json'))).toEqual([
      'MCP001',
      'MCP002',
      'MCP003',
      'MCP004',
      'MCP005',
      'MCP006',
      'MCP007',
      'MCP008',
      'MCP010',
    ]);
  });

  it('attaches server name and line to findings', () => {
    const f = run('bad', 'everything.json').find((x) => x.ruleId === 'MCP001');
    expect(f?.serverName).toBe('github');
    expect(f?.line).toBe(3);
  });

  it('never leaks a full secret in any finding', () => {
    const text = JSON.stringify(run('bad', 'everything.json'));
    expect(text).not.toContain('abcdefghijklmnopqrstuvwxyz0123456789');
  });
});

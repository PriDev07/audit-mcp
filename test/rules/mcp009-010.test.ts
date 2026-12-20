import { describe, expect, it } from 'vitest';
import { mcp009 } from '../../src/rules/mcp009-duplicates.js';
import { mcp010 } from '../../src/rules/mcp010-summary.js';
import { remote, stdio } from '../helpers.js';

describe('MCP009 duplicates', () => {
  it('flags the same name in two config files', () => {
    const a = stdio({ name: 'git', configPath: '/a.json' });
    const b = stdio({ name: 'git', configPath: '/b.json', command: 'other' });
    const hits = mcp009.checkAll?.([a, b]) ?? [];
    expect(hits).toHaveLength(1);
    expect(hits[0]?.server).toBe(b);
    expect(hits[0]?.message).toContain('/a.json');
  });

  it('flags the same definition under different names', () => {
    const a = stdio({ name: 'one', command: 'npx', args: ['pkg@1.0.0'] });
    const b = stdio({ name: 'two', command: 'npx', args: ['pkg@1.0.0'], configPath: '/b.json' });
    const hits = mcp009.checkAll?.([a, b]) ?? [];
    expect(hits).toHaveLength(1);
    expect(hits[0]?.message).toContain('"one"');
  });

  it('flags two remotes with the same URL', () => {
    const hits = mcp009.checkAll?.([remote({ name: 'a' }), remote({ name: 'b' })]) ?? [];
    expect(hits).toHaveLength(1);
  });

  it('reports a name+definition clash once, not twice', () => {
    const a = stdio({ name: 'git', configPath: '/a.json' });
    const b = stdio({ name: 'git', configPath: '/b.json' });
    expect(mcp009.checkAll?.([a, b])).toHaveLength(1);
  });

  it('does not flag distinct servers or per-project scopes in one file', () => {
    const a = stdio({ name: 'x', args: ['1'] });
    const b = stdio({ name: 'y', args: ['2'] });
    const p1 = stdio({ name: 'z', scope: 'project:/p1', args: ['3'] });
    const p2 = stdio({ name: 'z', scope: 'project:/p2', args: ['3'] });
    expect(mcp009.checkAll?.([a, b, p1, p2])).toEqual([]);
  });
});

describe('MCP010 summary', () => {
  it('counts stdio and remote servers', () => {
    const [hit] = mcp010.checkAll?.([stdio(), stdio({ name: 'b' }), remote()]) ?? [];
    expect(hit?.message).toContain('3 server(s)');
    expect(hit?.message).toContain('2 stdio');
    expect(hit?.message).toContain('1 remote');
  });

  it('is info severity and reports zero servers', () => {
    expect(mcp010.severity).toBe('info');
    expect(mcp010.checkAll?.([])[0]?.message).toContain('0 server(s)');
  });
});

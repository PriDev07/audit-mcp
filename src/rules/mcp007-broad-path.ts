import type { Rule, Server } from '../types.js';

/** Filesystem-style: the server name or any launch argument mentions a filesystem server. */
const FILESYSTEM = /file-?system/i;

/** Roots, home directories and "all users" directories, on macOS, Linux and Windows. */
const BROAD: RegExp[] = [
  /^\/+$/, // /
  /^~\/*$/, // ~ or ~/
  /^\/(Users|home)\/[^/]+\/*$/, // /Users/me, /home/me
  /^\/(Users|home|root)\/*$/, // /Users, /home, /root
  /^\$\{?HOME\}?\/*$/, // $HOME, ${HOME}
  /^%(USERPROFILE|HOMEPATH)%[\\/]*$/i, // %USERPROFILE%
  /^[A-Za-z]:[\\/]*$/, // C:\ or C:/
  /^[A-Za-z]:[\\/]+Users[\\/]*([^\\/]+[\\/]*)?$/i, // C:\Users, C:\Users\me
];

const isFilesystemServer = (server: Server): boolean =>
  server.kind === 'stdio' &&
  (FILESYSTEM.test(server.name) || server.args.some((a) => FILESYSTEM.test(a)));

export const mcp007: Rule = {
  id: 'MCP007',
  severity: 'medium',
  title: 'Filesystem server on a very broad path',
  check(server) {
    if (server.kind !== 'stdio' || !isFilesystemServer(server)) return [];
    const broad = server.args.filter((a) => !a.startsWith('-') && BROAD.some((re) => re.test(a)));
    return broad.map((path) => ({
      server,
      message: `Filesystem access includes "${path}", so the agent can read or change almost everything you own, including SSH keys and credentials.`,
      fix: 'Point it at the specific project folder(s) it needs.',
    }));
  },
};

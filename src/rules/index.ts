import type { Rule } from '../types.js';
import { mcp001 } from './mcp001-hardcoded-secret.js';
import { mcp002 } from './mcp002-insecure-http.js';
import { mcp003 } from './mcp003-no-auth.js';
import { mcp004 } from './mcp004-unpinned-package.js';
import { mcp005 } from './mcp005-auto-confirm.js';
import { mcp006 } from './mcp006-shell-exec.js';
import { mcp007 } from './mcp007-broad-path.js';
import { mcp008 } from './mcp008-typosquat.js';
import { mcp009 } from './mcp009-duplicates.js';
import { mcp010 } from './mcp010-summary.js';

/** To add a rule: create a file exporting a `Rule`, then list it here. */
export const allRules: Rule[] = [
  mcp001,
  mcp002,
  mcp003,
  mcp004,
  mcp005,
  mcp006,
  mcp007,
  mcp008,
  mcp009,
  mcp010,
];

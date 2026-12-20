#!/usr/bin/env node
import { homedir } from 'node:os';
import { run } from './run.js';

const env = process.env;
const result = run(process.argv.slice(2), {
  cwd: process.cwd(),
  home: homedir(),
  env,
  platform: process.platform,
  color: Boolean(process.stdout.isTTY) && !env.NO_COLOR && env.TERM !== 'dumb',
});

process.stdout.write(result.stdout);
process.stderr.write(result.stderr);
process.exitCode = result.code;

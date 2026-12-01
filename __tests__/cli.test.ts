import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { accessSync, constants, readFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

const runCli = (...args: string[]) => {
  // Drop NODE_OPTIONS so a debugger attached to the test run doesn't
  // attach to the CLI child process and write to its stderr.
  const { NODE_OPTIONS: _, ...env } = process.env;
  const result = spawnSync(process.execPath, ['dist/cli.js', ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    env,
    timeout: 10_000,
  });
  if (result.error) throw result.error;
  return {
    code: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
  };
};

const splitLines = (output: string) => output.split('\n');

describe('Run CLI options', () => {
  test('Print version', () => {
    const { code, stdout, stderr } = runCli('--version');

    const { version } = JSON.parse(
      readFileSync(join(repoRoot, 'package.json'), 'utf8'),
    );

    assert.equal(code, 0);
    assert.equal(stderr, '');
    assert.equal(stdout.trim(), version);
  });

  test('Print help', () => {
    const { code, stdout, stderr } = runCli('--help', 'default');

    assert.equal(code, 0);
    assert.equal(stderr, '');
    assert.deepEqual(splitLines(stdout), [
      'Usage: git-pull-run [options]',
      '',
      'Options:',
      '  -V, --version            output the version number',
      '  -i, --install            detect package manager and run install',
      '  -p, --pattern <glob>     pattern to match files (required)',
      '  -c, --command <command>  execute shell command for each matched file',
      '  -s, --script <script>    execute script for each matched file',
      '  -m, --message <message>  print message to the console if matches were found',
      '  -d, --debug              print additional debug information (default: false)',
      '  -o, --once               run command only once if any files match the pattern',
      '                           (default: false)',
      '  -h, --help               display help for command',
      '',
    ]);
  });

  test('Fail without required options', () => {
    const { code, stdout, stderr } = runCli();

    assert.equal(code, 1);
    assert.deepEqual(splitLines(stderr), [
      "error: required option '-p, --pattern <glob>' not specified",
      '',
    ]);
    assert.equal(stdout, '');
  });

  // npm only marks bin files executable on install, so a rebuild must keep
  // the bit or `npx git-pull-run` (used by the husky hooks) fails.
  test('Built CLI is executable', {
    skip: process.platform === 'win32' && 'no exec bit on Windows',
  }, () => {
    assert.doesNotThrow(() =>
      accessSync(join(repoRoot, 'dist/cli.js'), constants.X_OK),
    );
  });
});

// Copies of the backups on the PC, with a fake "ssh" that runs the server script directly:
//   node --test infra/backup-pc/backup-pc.test.mjs
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { gzipSync } from 'node:zlib';

const here = import.meta.dirname;
const send = join(here, '../backup/send-backups.sh');
const pull = join(here, 'pull-backups.sh');
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const PASSPHRASE = 'phrase secrète de test';

const box = mkdtempSync(join(tmpdir(), 'spinema-'));
const dumps = join(box, 'dumps');
const pc = join(box, 'pc');
const copies = join(pc, 'copies');
const publicKey = join(box, 'key.asc');
const calls = join(box, 'calls');
const notices = join(box, 'notices');
const gpg = ['--homedir', join(box, 'gnupg'), '--batch', '--quiet', '--pinentry-mode', 'loopback'];

/** Name of the dump made `age` milliseconds ago. */
function dumpName(age) {
  const [day, time] = new Date(Date.now() - age).toISOString().slice(0, 19).split('T');
  return `spinema-${day.replaceAll('-', '')}-${time.replaceAll(':', '')}.sql.gz`;
}

const sql = (text) => gzipSync(`-- ${text}\n--\n-- PostgreSQL database dump complete\n--\n\n`);

function addDump(age, content = sql('data')) {
  const name = dumpName(age);
  writeFileSync(join(dumps, name), content);
  return name;
}

function addCopy(age) {
  const name = `${dumpName(age)}.gpg`;
  writeFileSync(join(copies, name), 'old copy');
  return name;
}

function script(name, body) {
  writeFileSync(join(box, 'bin', name), `#!/usr/bin/env bash\n${body}\n`);
  chmodSync(join(box, 'bin', name), 0o755);
}

function runPull(env = {}) {
  return spawnSync('bash', [pull], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${join(box, 'bin')}:${process.env.PATH}`,
      SPINEMA_BACKUP_DIR: pc,
      SPINEMA_NOTIFY: join(box, 'bin/notify'),
      ...env,
    },
  });
}

function request(command) {
  return spawnSync('bash', [send, dumps, publicKey], {
    env: { ...process.env, SSH_ORIGINAL_COMMAND: command },
  });
}

const lines = (file) => (existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n') : []);

before(() => {
  mkdirSync(join(box, 'bin'));
  mkdirSync(join(box, 'gnupg'), { mode: 0o700 });
  execFileSync('gpg', [
    ...gpg,
    ...['--passphrase', PASSPHRASE],
    ...['--quick-generate-key', 'test', 'future-default', 'default', 'never'],
  ]);
  writeFileSync(publicKey, execFileSync('gpg', [...gpg, '--armor', '--export']));
  // Called as: ssh -n -F <config> spinema-sauvegardes <request>
  script(
    'ssh',
    `shift 4
echo "$*" >> '${calls}'
[ -z "\${FAKE_DOWN:-}" ] || exit 255
if [ -n "\${FAKE_LIST:-}" ] && [ "$1" = list ]; then echo "$FAKE_LIST"; exit; fi
if [ -n "\${FAKE_CUT:-}" ] && [ "$1" = get ]; then echo half; exit 255; fi
SSH_ORIGINAL_COMMAND="$*" exec bash '${send}' '${dumps}' '${publicKey}'`,
  );
  script('notify', `echo "$1" >> '${notices}'`);
});

beforeEach(() => {
  for (const path of [dumps, pc, calls, notices]) rmSync(path, { recursive: true, force: true });
  mkdirSync(dumps);
  mkdirSync(copies, { recursive: true });
});

after(() => {
  spawnSync('gpgconf', ['--homedir', join(box, 'gnupg'), '--kill', 'all']);
  rmSync(box, { recursive: true, force: true });
});

test('the server lists its dumps, newest first, and nothing else', () => {
  const old = addDump(2 * DAY);
  const recent = addDump(HOUR);
  writeFileSync(join(dumps, 'backup.log'), 'log');
  writeFileSync(join(dumps, `${dumpName(0)}.tmp`), 'unfinished');
  assert.equal(request('list').stdout.toString(), `${recent}\n${old}\n`);
});

test('the backup key can ask for nothing but a dump', () => {
  const name = addDump(HOUR);
  writeFileSync(join(box, 'secret'), 'secret');
  for (const command of [
    '',
    'bash',
    'list; id',
    'get ../secret',
    `get ../dumps/${name}`,
    `get ${name}; id`,
    `get ${name}\nid`,
    `get ${name} ${name}`,
    'get $(id)',
    'get backup.log',
  ]) {
    const answer = request(command);
    assert.notEqual(answer.status, 0, command);
    assert.equal(answer.stdout.length, 0, command);
  }
});

test('dumps leave the server encrypted, and the passphrase reads them back', () => {
  const content = sql('someone@example.com');
  const { status, stdout } = request(`get ${addDump(HOUR, content)}`);
  assert.equal(status, 0);
  assert.equal(stdout.includes(content.subarray(10, 40)), false);
  const read = (passphrase) =>
    spawnSync('gpg', [...gpg, '--passphrase', passphrase, '--decrypt'], { input: stdout });
  assert.deepEqual(read(PASSPHRASE).stdout, content);
  spawnSync('gpgconf', ['--homedir', join(box, 'gnupg'), '--kill', 'all']);
  assert.notEqual(read('wrong').status, 0);
});

test('an incomplete or damaged dump is not sent', () => {
  const cut = request(`get ${addDump(HOUR, gzipSync('-- half a dump'))}`);
  const damaged = request(`get ${addDump(2 * HOUR, sql('data').subarray(0, 20))}`);
  for (const answer of [cut, damaged]) {
    assert.notEqual(answer.status, 0);
    assert.equal(answer.stdout.length, 0);
  }
});

test('the PC copies what it lacks, readable by its user only', () => {
  const names = [addDump(2 * DAY), addDump(HOUR)];
  const run = runPull();
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(
    readdirSync(copies).sort(),
    names.map((name) => `${name}.gpg`),
  );
  const mode = execFileSync('stat', ['-c', '%a', join(copies, `${names[0]}.gpg`)]).toString();
  assert.equal(mode.trim(), '600');
});

test('with a copy of the day, the server is not contacted', () => {
  addDump(HOUR);
  runPull();
  rmSync(calls);
  assert.equal(runPull().status, 0);
  assert.equal(existsSync(calls), false);
});

test('a dump that fails does not stop the others', () => {
  addDump(HOUR, gzipSync('-- half a dump'));
  const good = addDump(DAY + HOUR);
  assert.notEqual(runPull().status, 0);
  assert.deepEqual(readdirSync(copies), [`${good}.gpg`]);
});

test('an interrupted transfer leaves no copy behind', () => {
  addDump(HOUR);
  assert.notEqual(runPull({ FAKE_CUT: '1' }).status, 0);
  assert.deepEqual(readdirSync(copies), []);
});

test('names made up by the server are refused', () => {
  const FAKE_LIST = [
    '../../.bashrc',
    'spinema-20261399-000000.sql.gz',
    dumpName(-30 * DAY),
    '-rf',
  ].join('\n');
  assert.notEqual(runPull({ FAKE_LIST }).status, 0);
  assert.deepEqual(readdirSync(copies), []);
  assert.deepEqual(lines(calls), ['list']);
});

test('copies older than 14 days go, even when the server is down', () => {
  addCopy(20 * DAY);
  addCopy(14 * DAY + HOUR);
  const kept = [addCopy(13 * DAY), addCopy(2 * DAY)];
  runPull({ FAKE_DOWN: '1' });
  assert.deepEqual(readdirSync(copies).sort(), kept);
});

test('the newest copy is never erased', () => {
  addCopy(60 * DAY);
  const newest = addCopy(50 * DAY);
  runPull({ FAKE_DOWN: '1' });
  assert.deepEqual(readdirSync(copies), [newest]);
});

test('three days without a copy: one notice at the third failure, then one a day', () => {
  addCopy(4 * DAY);
  for (let run = 1; run <= 26; run++) runPull({ FAKE_DOWN: '1' });
  assert.equal(lines(notices).length, 1);
  runPull({ FAKE_DOWN: '1' });
  assert.equal(lines(notices).length, 2);
  addDump(HOUR);
  assert.equal(runPull().status, 0);
  assert.equal(existsSync(join(pc, '.failures')), false);
});

test('a server that stopped making dumps is noticed too', () => {
  addDump(5 * DAY);
  for (let run = 1; run <= 3; run++) assert.notEqual(runPull().status, 0);
  assert.equal(lines(notices).length, 1);
});

test('a night without network is not worth a notice', () => {
  addCopy(DAY + HOUR);
  for (let run = 1; run <= 5; run++) assert.notEqual(runPull({ FAKE_DOWN: '1' }).status, 0);
  assert.deepEqual(lines(notices), []);
});

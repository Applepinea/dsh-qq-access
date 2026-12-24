import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { HotUpdater, compareVersions, sanitizeVersion } from '../lib/hot-updater.mjs';

const execFileAsync = promisify(execFile);

async function makeTempPackageTarball(rootDir, version, entryCode) {
  const pkgRoot = join(rootDir, `build-${version}`);
  const pkgDir = join(pkgRoot, 'package');
  await mkdir(pkgDir, { recursive: true });
  await writeFile(join(pkgDir, 'package.json'), JSON.stringify({ name: 'dsh-qq-access', version }), 'utf8');
  await writeFile(join(pkgDir, 'index.mjs'), entryCode, 'utf8');
  const tarball = join(rootDir, `dsh-qq-access-${version}.tgz`);
  await execFileAsync('tar', ['-czf', tarball, '-C', pkgRoot, 'package']);
  return tarball;
}

test('hot-updater：compareVersions 正确比较版本号', () => {
  assert.equal(compareVersions('1.7.1', '1.7.1'), 0);
  assert.equal(compareVersions('v1.7.2', '1.7.1'), 1);
  assert.equal(compareVersions('1.7.1', '1.8.0'), -1);
  assert.equal(compareVersions('2.0.0', '1.99.99'), 1);
  assert.equal(compareVersions('1.7.2-beta.1', '1.7.1'), 1);
});

test('hot-updater：sanitizeVersion 拒绝路径穿越与非法字符', () => {
  assert.equal(sanitizeVersion('v1.7.2'), '1.7.2');
  assert.equal(sanitizeVersion('1.8.0-rc.1'), '1.8.0-rc.1');
  assert.throws(() => sanitizeVersion('../1.7.2'));
  assert.throws(() => sanitizeVersion('1.7.2/evil'));
  assert.throws(() => sanitizeVersion(''));
  assert.throws(() => sanitizeVersion('1.7.2;rm -rf /'));
});

test('hot-updater：checkForUpdate 正确解析 npm registry 响应', async () => {
  const baseDir = await mkdtemp(join(tmpdir(), 'qqa-hu-check-'));
  try {
    const updater = new HotUpdater({
      baseDir,
      currentVersion: '1.7.1',
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          name: 'dsh-qq-access',
          version: '1.7.2',
          description: '修复若干问题',
          dist: {
            tarball: 'https://registry.npmjs.org/dsh-qq-access/-/dsh-qq-access-1.7.2.tgz',
            integrity: 'sha512-TESTINTEGRITY==',
          },
        }),
      }),
    });
    const res = await updater.checkForUpdate();
    assert.equal(res.hasUpdate, true);
    assert.equal(res.latestVersion, '1.7.2');
    assert.equal(res.assetName, 'dsh-qq-access-1.7.2.tgz');
    assert.equal(res.assetUrl, 'https://registry.npmjs.org/dsh-qq-access/-/dsh-qq-access-1.7.2.tgz');
    assert.equal(res.integrity, 'sha512-TESTINTEGRITY==');
    assert.equal(res.htmlUrl, 'https://www.npmjs.com/package/dsh-qq-access');
  } finally {
    await rm(baseDir, { recursive: true, force: true });
  }
});

test('hot-updater：解压安装、keepNapcat 切换、active.json 持久化、旧版清理与回滚', async () => {
  const workDir = await mkdtemp(join(tmpdir(), 'qqa-hu-swap-'));
  const baseDir = join(workDir, 'state');
  const events = [];
  const noopLogger = { warn() {}, info() {} };
  try {
    const fallbackApply = async () => {
      events.push('start:1.7.1');
      return async (opts) => { events.push(`stop:1.7.1:keepNapcat=${Boolean(opts?.keepNapcat)}`); };
    };

    const updater = new HotUpdater({
      baseDir,
      currentVersion: '1.7.1',
      logger: noopLogger,
      fallbackEntry: join(workDir, 'fallback-index.mjs'),
      fallbackApply,
    });
    await updater.startInitial();
    assert.deepEqual(events, ['start:1.7.1']);

    const tgz172 = await makeTempPackageTarball(
      workDir,
      '1.7.2',
      `export async function applyCore(ctx) {
        ctx.events.push('start:1.7.2');
        return async (opts) => { ctx.events.push('stop:1.7.2:keepNapcat=' + Boolean(opts?.keepNapcat)); };
      }\n`,
    );
    updater.ctx = { events };

    const entry172 = await updater.installFromTarball(tgz172, '1.7.2');
    const sw172 = await updater.switchVersion(entry172, { version: '1.7.2', keepNapcat: true });
    assert.equal(sw172.ok, true);
    assert.equal(sw172.version, '1.7.2');
    assert.equal(sw172.previousVersion, '1.7.1');
    assert.deepEqual(events, ['start:1.7.1', 'stop:1.7.1:keepNapcat=true', 'start:1.7.2']);

    // active.json 已持久化
    const saved = JSON.parse(await readFile(join(baseDir, 'active.json'), 'utf8'));
    assert.equal(saved.current, '1.7.2');
    assert.equal(saved.previous, '1.7.1');

    // 再切到 1.7.3，确保 1.7.2 和 1.7.3 被保留，而如果再有 1.7.4 则清理 1.7.2
    const tgz173 = await makeTempPackageTarball(
      workDir,
      '1.7.3',
      `export async function applyCore(ctx) {
        ctx.events.push('start:1.7.3');
        return async (opts) => { ctx.events.push('stop:1.7.3:keepNapcat=' + Boolean(opts?.keepNapcat)); };
      }\n`,
    );
    const entry173 = await updater.installFromTarball(tgz173, '1.7.3');
    await updater.switchVersion(entry173, { version: '1.7.3', keepNapcat: true });

    const tgz174 = await makeTempPackageTarball(
      workDir,
      '1.7.4',
      `export async function applyCore(ctx) {
        ctx.events.push('start:1.7.4');
        return async (opts) => { ctx.events.push('stop:1.7.4:keepNapcat=' + Boolean(opts?.keepNapcat)); };
      }\n`,
    );
    const entry174 = await updater.installFromTarball(tgz174, '1.7.4');
    await updater.switchVersion(entry174, { version: '1.7.4', keepNapcat: true });

    const dirs = (await readdir(join(baseDir, 'versions'))).filter((n) => !n.startsWith('.')).sort();
    assert.deepEqual(dirs, ['1.7.3', '1.7.4']);

    // 手动回滚到 1.7.3
    const rb = await updater.rollback({ keepNapcat: true });
    assert.equal(rb.ok, true);
    assert.equal(rb.version, '1.7.3');
    assert.equal(events.at(-2), 'stop:1.7.4:keepNapcat=true');
    assert.equal(events.at(-1), 'start:1.7.3');
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
});

test('hot-updater：预检语法错误时不会停掉旧版本', async () => {
  const workDir = await mkdtemp(join(tmpdir(), 'qqa-hu-syntax-'));
  const baseDir = join(workDir, 'state');
  let stopped = false;
  try {
    const updater = new HotUpdater({
      baseDir,
      currentVersion: '1.7.1',
      logger: { warn() {}, info() {} },
      fallbackEntry: join(workDir, 'fallback.mjs'),
      fallbackApply: async () => async () => { stopped = true; },
    });
    await updater.startInitial();

    const brokenTgz = await makeTempPackageTarball(workDir, '1.7.2', 'export function broken( {\n');
    const brokenEntry = await updater.installFromTarball(brokenTgz, '1.7.2');

    await assert.rejects(() => updater.switchVersion(brokenEntry, { version: '1.7.2', keepNapcat: true }));
    assert.equal(stopped, false, '预检失败时旧版不能被停止');
    assert.equal((await updater.status()).activeVersion, '1.7.1');
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
});

test('hot-updater：新版启动抛错时自动回滚到上一版本', async () => {
  const workDir = await mkdtemp(join(tmpdir(), 'qqa-hu-rollback-'));
  const baseDir = join(workDir, 'state');
  const events = [];
  try {
    const updater = new HotUpdater({
      baseDir,
      currentVersion: '1.7.1',
      logger: { warn() {}, info() {} },
      fallbackEntry: join(workDir, 'fallback.mjs'),
      fallbackApply: async () => {
        events.push('start:1.7.1');
        return async () => { events.push('stop:1.7.1'); };
      },
    });
    await updater.startInitial();

    const badTgz = await makeTempPackageTarball(
      workDir,
      '1.7.2',
      `export async function applyCore() { throw new Error('boom on init'); }\n`,
    );
    const badEntry = await updater.installFromTarball(badTgz, '1.7.2');

    await assert.rejects(
      () => updater.switchVersion(badEntry, { version: '1.7.2', keepNapcat: true }),
      /已回滚/,
    );
    assert.deepEqual(events, ['start:1.7.1', 'stop:1.7.1', 'start:1.7.1']);
    assert.equal((await updater.status()).activeVersion, '1.7.1');
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
});

test('hot-updater：拒绝原地覆盖正在运行或可回滚的版本目录', async () => {
  const workDir = await mkdtemp(join(tmpdir(), 'qqa-hu-overwrite-'));
  const baseDir = join(workDir, 'state');
  try {
    const updater = new HotUpdater({
      baseDir,
      currentVersion: '1.7.2',
      logger: { warn() {}, info() {} },
      fallbackEntry: join(workDir, 'fallback.mjs'),
      fallbackApply: async () => async () => {},
    });
    await updater.startInitial();
    const tgz173 = await makeTempPackageTarball(workDir, '1.7.3', 'export async function applyCore(){ return async()=>{}; }\n');
    const e173 = await updater.installFromTarball(tgz173, '1.7.3');
    await updater.switchVersion(e173, { version: '1.7.3' });
    await assert.rejects(() => updater.installFromTarball(tgz173, '1.7.3'), /正在运行中/);
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
});

test('hot-updater：startInitial 回退内置版本时同步修正 activeVersion', async () => {
  const workDir = await mkdtemp(join(tmpdir(), 'qqa-hu-fallback-'));
  const baseDir = join(workDir, 'state');
  try {
    const badDir = join(baseDir, 'versions', '9.9.9');
    await mkdir(badDir, { recursive: true });
    const badEntry = join(badDir, 'index.mjs');
    await writeFile(badEntry, 'export async function applyCore(){ throw new Error("boom"); }\n', 'utf8');
    await writeFile(join(baseDir, 'active.json'), JSON.stringify({
      current: '9.9.9', previous: null, currentEntry: badEntry, previousEntry: null, updatedAt: 1,
    }), 'utf8');
    const updater = new HotUpdater({
      baseDir,
      currentVersion: '1.7.2',
      logger: { warn() {}, info() {} },
      fallbackEntry: join(workDir, 'fallback.mjs'),
      fallbackApply: async () => async () => {},
    });
    await updater.startInitial();
    assert.equal((await updater.status()).activeVersion, '1.7.2');
    const saved = JSON.parse(await readFile(join(baseDir, 'active.json'), 'utf8'));
    assert.equal(saved.current, '1.7.2');
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
});

test('hot-updater：下载中途断线会自动清理残缺 .tgz 文件', async () => {
  const workDir = await mkdtemp(join(tmpdir(), 'qqa-hu-dl-'));
  const baseDir = join(workDir, 'state');
  try {
    const updater = new HotUpdater({
      baseDir,
      currentVersion: '1.7.2',
      allowAnyHost: true,
      logger: { warn() {}, info() {} },
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        body: new ReadableStream({
          start(controller) {
            controller.enqueue(new Uint8Array([1, 2, 3, 4]));
            controller.error(new Error('network drop'));
          },
        }),
      }),
    });
    await assert.rejects(() => updater.downloadTarball('https://example.com/a.tgz', '1.7.3'), /network drop/);
    const files = await readdir(join(baseDir, 'versions', '.downloads'));
    assert.equal(files.includes('dsh-qq-access-1.7.3.tgz'), false);
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
});

test('hot-updater：并发 switchVersion 会被拒绝；切换中途 dispose 会清理新版且不回滚重启', async () => {
  const workDir = await mkdtemp(join(tmpdir(), 'qqa-hu-race-'));
  const baseDir = join(workDir, 'state');
  const events = [];
  try {
    const updater = new HotUpdater({
      baseDir,
      currentVersion: '1.7.2',
      logger: { warn() {}, info() {} },
      ctx: { events },
      fallbackEntry: join(workDir, 'fallback.mjs'),
      fallbackApply: async () => {
        events.push('fb:start');
        return async () => { events.push('fb:stop'); };
      },
    });
    await updater.startInitial();
    const slowTgz = await makeTempPackageTarball(
      workDir,
      '1.7.3',
      `export async function applyCore(ctx){
        ctx.events.push('1.7.3:start');
        await new Promise((r) => setTimeout(r, 80));
        return async () => { ctx.events.push('1.7.3:stop'); };
      }\n`,
    );
    const slowEntry = await updater.installFromTarball(slowTgz, '1.7.3');
    const p1 = updater.switchVersion(slowEntry, { version: '1.7.3' });
    await assert.rejects(() => updater.switchVersion(slowEntry, { version: '1.7.4' }), /正在进行中/);
    await new Promise((r) => setTimeout(r, 20));
    await updater.dispose({ keepNapcat: false });
    await assert.rejects(() => p1, /插件已卸载/);
    assert.equal(events.filter((e) => e === 'fb:start').length, 1, '不能在卸载时回滚重启旧版');
    assert.equal(events.includes('1.7.3:stop'), true, '中途启动的新版必须被销毁');
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
});

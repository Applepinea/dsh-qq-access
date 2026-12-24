import { createWriteStream } from 'node:fs';
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';

const execFileAsync = promisify(execFile);

const DEFAULT_PACKAGE = 'dsh-qq-access';
const DEFAULT_REGISTRY = 'https://registry.npmjs.org';
const ALLOWED_DOWNLOAD_HOSTS = new Set([
  'registry.npmjs.org',
]);

/** 比较两个 semver 版本号（如 1.7.1 vs 1.7.2），a > b 返回 1，相等返回 0，a < b 返回 -1。 */
export function compareVersions(a, b) {
  const parse = (v) => {
    const clean = String(v ?? '').trim().replace(/^v/i, '').split('+')[0];
    const dash = clean.indexOf('-');
    const coreStr = dash >= 0 ? clean.slice(0, dash) : clean;
    const preStr = dash >= 0 ? clean.slice(dash + 1) : '';
    const core = coreStr.split('.').map((n) => Number.parseInt(n, 10) || 0);
    const pre = preStr ? preStr.split('.').filter(Boolean) : [];
    return { core, pre };
  };
  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.core.length, pb.core.length, 3);
  for (let i = 0; i < len; i++) {
    const da = pa.core[i] ?? 0;
    const db = pb.core[i] ?? 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  if (pa.pre.length === 0 && pb.pre.length === 0) return 0;
  if (pa.pre.length === 0) return 1;
  if (pb.pre.length === 0) return -1;
  const preLen = Math.max(pa.pre.length, pb.pre.length);
  for (let i = 0; i < preLen; i++) {
    const ia = pa.pre[i];
    const ib = pb.pre[i];
    if (ia === undefined) return -1;
    if (ib === undefined) return 1;
    const na = /^\d+$/.test(ia);
    const nb = /^\d+$/.test(ib);
    if (na && nb) {
      const va = Number(ia);
      const vb = Number(ib);
      if (va > vb) return 1;
      if (va < vb) return -1;
    } else if (na) {
      return -1;
    } else if (nb) {
      return 1;
    } else if (ia !== ib) {
      return ia > ib ? 1 : -1;
    }
  }
  return 0;
}

/** 校验版本号只含安全字符，防止路径穿越。 */
export function sanitizeVersion(version) {
  const v = String(version ?? '').trim().replace(/^v/i, '');
  if (!/^[0-9A-Za-z][0-9A-Za-z._-]{0,39}$/.test(v) || v.includes('..')) {
    throw new Error(`非法版本号：${version}`);
  }
  return v;
}

async function pathExists(p) {
  try { await stat(p); return true; } catch { return false; }
}

async function renameWithRetry(from, to, attempts = 3) {
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      await rename(from, to);
      return;
    } catch (error) {
      const retryable = error?.code === 'EPERM' || error?.code === 'EBUSY' || error?.code === 'EACCES';
      if (!retryable || attempt === attempts - 1) throw error;
      await new Promise((r) => setTimeout(r, 50 * (attempt + 1)));
    }
  }
}

async function atomicWriteJson(filePath, data) {
  await mkdir(dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await writeFile(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8');
    await renameWithRetry(tmp, filePath);
  } catch (error) {
    await rm(tmp, { force: true }).catch(() => {});
    throw error;
  }
}

/**
 * 热更新管理器：使用「固定入口壳子 + 独立版本目录」在不重启 DSH 的前提下切换插件版本。
 *
 * - 用户配置与数据放在 ~/.dsh-qq-access/（或自定义 baseDir），与版本目录完全隔离。
 * - 磁盘上只保留 current + previous 两个版本目录，方便回滚且不堆积垃圾。
 * - 切换前先动态 import() 预检；切换时传 keepNapcat: true 保留 NapCat 不断线；
 *   新版 applyCore() 抛错时自动回滚到 previous。
 */
export class HotUpdater {
  constructor({
    baseDir = join(homedir(), '.dsh-qq-access'),
    currentVersion = '0.0.0',
    packageName = DEFAULT_PACKAGE,
    registry = DEFAULT_REGISTRY,
    logger = console,
    fetchImpl = globalThis.fetch,
    importImpl = (url) => import(url),
    ctx = null,
    config = null,
    fallbackEntry = null,
    fallbackApply = null,
    allowAnyHost = false,
  } = {}) {
    this.baseDir = resolve(baseDir);
    this.versionsDir = join(this.baseDir, 'versions');
    this.activeFile = join(this.baseDir, 'active.json');
    this.currentVersion = sanitizeVersion(currentVersion || '0.0.0');
    this.packageName = packageName;
    this.registry = String(registry || DEFAULT_REGISTRY).replace(/\/+$/, '');
    this.logger = logger;
    this.fetchImpl = fetchImpl;
    this.importImpl = importImpl;
    this.ctx = ctx;
    this.config = config;
    this.fallbackEntry = fallbackEntry;
    this.fallbackApply = fallbackApply;
    this.allowAnyHost = Boolean(allowAnyHost);

    this.active = { current: this.currentVersion, previous: null, currentEntry: fallbackEntry, previousEntry: null, updatedAt: 0 };
    this.activeDispose = null;
    this.switching = false;
    this.disposed = false;
    this.lastCheck = null;
    this.loaded = false;
  }

  async init() {
    if (this.loaded) return this;
    await mkdir(this.versionsDir, { recursive: true });
    try {
      const raw = JSON.parse(await readFile(this.activeFile, 'utf8'));
      if (raw && typeof raw === 'object' && raw.current) {
        this.active = {
          current: sanitizeVersion(raw.current),
          previous: raw.previous ? sanitizeVersion(raw.previous) : null,
          currentEntry: raw.currentEntry ? String(raw.currentEntry) : null,
          previousEntry: raw.previousEntry ? String(raw.previousEntry) : null,
          updatedAt: Number(raw.updatedAt) || 0,
        };
      }
    } catch { /* 首次运行没有 active.json */ }
    this.loaded = true;
    return this;
  }

  async #saveActive() {
    await atomicWriteJson(this.activeFile, this.active);
  }

  /** 返回面板展示用的精简状态。 */
  async status() {
    await this.init();
    let installed = [];
    try {
      installed = (await readdir(this.versionsDir)).filter((n) => !n.startsWith('.'));
    } catch { /* 忽略 */ }
    return {
      currentVersion: this.currentVersion,
      activeVersion: this.active.current,
      previousVersion: this.active.previous,
      canRollback: Boolean(this.active.previous && this.active.previousEntry),
      switching: this.switching,
      installedVersions: installed,
      lastCheck: this.lastCheck,
      updatedAt: this.active.updatedAt || null,
    };
  }

  /** 从 npm registry 检查最新版本。 */
  async checkForUpdate({ timeoutMs = 15_000 } = {}) {
    await this.init();
    if (typeof this.fetchImpl !== 'function') throw new Error('当前环境不支持 fetch');
    const encodedPkg = encodeURIComponent(this.packageName).replace(/^%40/, '@');
    const url = `${this.registry}/${encodedPkg}/latest`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    timer.unref?.();
    try {
      const res = await this.fetchImpl(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'dsh-qq-access-hot-updater',
        },
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`npm registry 返回 ${res.status}`);
      const pkg = await res.json();
      const latestVersion = sanitizeVersion(pkg.version || '');
      const tarballUrl = String(pkg.dist?.tarball ?? '').trim();
      const integrity = String(pkg.dist?.integrity ?? '').trim();
      const assetName = tarballUrl ? basename(new URL(tarballUrl).pathname) : '';
      const result = {
        checkedAt: Date.now(),
        currentVersion: this.active.current || this.currentVersion,
        latestVersion,
        hasUpdate: compareVersions(latestVersion, this.active.current || this.currentVersion) > 0,
        notes: String(pkg.description ?? '').slice(0, 2000),
        htmlUrl: `https://www.npmjs.com/package/${this.packageName}`,
        assetName,
        assetUrl: tarballUrl,
        integrity,
      };
      this.lastCheck = result;
      return result;
    } finally {
      clearTimeout(timer);
    }
  }

  /** 下载远程 .tgz 到临时文件。 */
  async downloadTarball(assetUrl, version, { timeoutMs = 60_000, integrity = '' } = {}) {
    if (!assetUrl) throw new Error('无效的更新包下载地址');
    let parsed;
    try {
      parsed = new URL(assetUrl);
    } catch {
      throw new Error('无效的更新包下载地址');
    }
    if (parsed.protocol !== 'https:') {
      throw new Error(`拒绝非 HTTPS 更新包下载地址：${assetUrl}`);
    }
    if (parsed.username || parsed.password) {
      throw new Error('拒绝携带认证信息的更新包下载地址');
    }
    if (!this.allowAnyHost && !ALLOWED_DOWNLOAD_HOSTS.has(parsed.hostname.toLowerCase())) {
      throw new Error(`拒绝未知来源的更新包下载地址：${parsed.hostname}`);
    }
    const safeVer = sanitizeVersion(version);
    const tmpDir = join(this.versionsDir, '.downloads');
    await mkdir(tmpDir, { recursive: true });
    const dest = join(tmpDir, `dsh-qq-access-${safeVer}.tgz`);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    timer.unref?.();
    try {
      let currentUrl = parsed.href;
      let res;
      for (let hop = 0; hop <= 5; hop += 1) {
        res = await this.fetchImpl(currentUrl, {
          headers: { 'User-Agent': 'dsh-qq-access-hot-updater' },
          signal: controller.signal,
          redirect: 'manual',
        });
        if (res.status >= 300 && res.status < 400) {
          const location = res.headers?.get?.('location');
          if (!location) throw new Error(`下载更新包重定向缺少 Location：HTTP ${res.status}`);
          if (hop === 5) throw new Error('下载更新包重定向次数过多');
          const next = new URL(location, currentUrl);
          if (next.protocol !== 'https:' || next.username || next.password) {
            throw new Error(`拒绝不安全的更新包重定向地址：${next.href}`);
          }
          if (!this.allowAnyHost && !ALLOWED_DOWNLOAD_HOSTS.has(next.hostname.toLowerCase())) {
            throw new Error(`拒绝未知来源的更新包重定向地址：${next.hostname}`);
          }
          currentUrl = next.href;
          continue;
        }
        break;
      }
      if (!res.ok || !res.body) throw new Error(`下载更新包失败：HTTP ${res.status}`);
      const out = createWriteStream(dest);
      await pipeline(Readable.fromWeb(res.body), out);
      if (integrity && integrity.startsWith('sha512-')) {
        const expected = integrity.slice('sha512-'.length);
        const raw = await readFile(dest);
        const actual = createHash('sha512').update(raw).digest('base64');
        if (actual !== expected) {
          throw new Error('更新包 sha512 校验失败，已中止安装');
        }
      }
      return dest;
    } catch (error) {
      await rm(dest, { force: true }).catch(() => {});
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** 将 .tgz 解压到 versions/<ver>/（剥离 npm pack 的 package/ 顶层目录）。 */
  async installFromTarball(tarballPath, version) {
    await this.init();
    const safeVer = sanitizeVersion(version);
    const targetDir = join(this.versionsDir, safeVer);
    const activeDir = this.active.currentEntry ? resolve(dirname(this.active.currentEntry)) : null;
    const prevDir = this.active.previousEntry ? resolve(dirname(this.active.previousEntry)) : null;
    if (resolve(targetDir) === activeDir) {
      throw new Error(`目标版本 ${safeVer} 正在运行中，拒绝原地覆盖`);
    }
    if (resolve(targetDir) === prevDir) {
      throw new Error(`目标版本 ${safeVer} 是可回滚的上一版本，拒绝原地覆盖`);
    }
    const stagingDir = join(this.versionsDir, `.staging-${safeVer}-${Date.now()}-${randomUUID()}`);
    let backupDir = null;
    await mkdir(stagingDir, { recursive: true });
    try {
      await execFileAsync(
        'tar',
        ['-xzf', resolve(tarballPath), '-C', stagingDir, '--strip-components=1'],
        { timeout: 60_000 },
      );
      const entry = join(stagingDir, 'index.mjs');
      if (!(await pathExists(entry))) {
        throw new Error('更新包缺少 index.mjs 入口文件');
      }
      if (await pathExists(targetDir)) {
        backupDir = join(this.versionsDir, `.backup-${safeVer}-${Date.now()}-${randomUUID()}`);
        await renameWithRetry(targetDir, backupDir);
      }
      try {
        await renameWithRetry(stagingDir, targetDir);
      } catch (swapError) {
        if (backupDir) {
          await renameWithRetry(backupDir, targetDir).catch(() => {});
          backupDir = null;
        }
        throw swapError;
      }
      if (backupDir) {
        await rm(backupDir, { recursive: true, force: true }).catch(() => {});
      }
      return join(targetDir, 'index.mjs');
    } catch (error) {
      await rm(stagingDir, { recursive: true, force: true }).catch(() => {});
      throw error;
    }
  }

  /** 清理除 current 和 previous 以外的旧版本目录。 */
  async pruneOldVersions() {
    const keep = new Set([this.active.current, this.active.previous].filter(Boolean));
    for (const entry of [this.active.currentEntry, this.active.previousEntry]) {
      if (entry) keep.add(basename(resolve(dirname(entry))));
    }
    let names = [];
    try { names = await readdir(this.versionsDir); } catch { return 0; }
    let removed = 0;
    for (const name of names) {
      if (keep.has(name) || name.startsWith('.staging-') || name.startsWith('.backup-') || name === '.downloads') continue;
      try {
        await rm(join(this.versionsDir, name), { recursive: true, force: true });
        removed += 1;
      } catch { /* 忽略清理失败 */ }
    }
    return removed;
  }

  async #loadEntry(entryPath, cacheTag = '') {
    const baseUrl = pathToFileURL(resolve(entryPath)).href;
    const url = cacheTag ? `${baseUrl}?t=${encodeURIComponent(cacheTag)}` : baseUrl;
    const mod = await this.importImpl(url);
    const fn = mod?.applyCore ?? mod?.apply;
    if (typeof fn !== 'function') throw new Error(`入口 ${entryPath} 未导出 applyCore / apply`);
    return fn;
  }

  /** 启动当前激活版本（由 index.mjs 壳子在 DSH 启动时调用）。 */
  async startInitial() {
    await this.init();
    const candidate = this.active.currentEntry;
    if (
      candidate
      && candidate !== this.fallbackEntry
      && compareVersions(this.active.current, this.currentVersion) >= 0
      && await pathExists(candidate)
    ) {
      try {
        const fn = await this.#loadEntry(candidate);
        this.activeDispose = await fn(this.ctx, this.config, { updater: this });
        this.currentVersion = this.active.current;
        return this.activeDispose;
      } catch (error) {
        this.logger.warn?.(`[dsh-qq-access] 热更新版本 ${this.active.current} 启动失败，回退内置版本：${error?.message ?? error}`);
      }
    }
    if (typeof this.fallbackApply !== 'function') throw new Error('缺少内置入口 applyCore');
    this.active.current = this.currentVersion;
    this.active.currentEntry = this.fallbackEntry;
    const prevInvalid = !this.active.previous
      || !this.active.previousEntry
      || this.active.previous === this.currentVersion
      || (this.fallbackEntry && resolve(this.active.previousEntry) === resolve(this.fallbackEntry));
    if (prevInvalid) {
      this.active.previous = null;
      this.active.previousEntry = null;
    }
    this.active.updatedAt = Date.now();
    await this.#saveActive().catch(() => {});
    this.activeDispose = await this.fallbackApply(this.ctx, this.config, { updater: this });
    return this.activeDispose;
  }

  /**
   * 原子切换到目标版本（不重启 DSH、默认保留 NapCat）。
   * 1) 预检 import() 2) dispose 旧版(keepNapcat:true) 3) 启动新版 4) 失败自动回滚。
   */
  async switchVersion(targetEntry, { version, keepNapcat = true } = {}) {
    await this.init();
    if (this.switching) throw new Error('已有热更新切换正在进行中');
    const nextVersion = sanitizeVersion(version);
    const prevVersion = this.active.current;
    const prevEntry = this.active.currentEntry || this.fallbackEntry;

    this.switching = true;
    try {
      // 1) 预加载体检：语法错误或缺失导出会在停旧版前被拦住。
      const nextApply = await this.#loadEntry(targetEntry, `${nextVersion}-${Date.now()}`);

      if (this.disposed) throw new Error('插件已卸载，取消热更新切换');

      // 2) 停止旧版（保留 NapCat 不断线）。
      if (typeof this.activeDispose === 'function') {
        await this.activeDispose({ keepNapcat });
        this.activeDispose = null;
      }

      if (this.disposed) throw new Error('插件已卸载，取消热更新切换');

      // 3) 启动新版；若失败则自动回滚旧版。
      try {
        const nextDispose = await nextApply(this.ctx, this.config, { updater: this });
        if (this.disposed) {
          await nextDispose?.({ keepNapcat: false });
          throw new Error('插件已卸载，取消热更新切换');
        }
        this.activeDispose = nextDispose;
      } catch (startError) {
        if (this.disposed) throw startError;
        this.logger.warn?.(`[dsh-qq-access] 新版本 ${nextVersion} 启动失败，正在回滚到 ${prevVersion}：${startError?.message ?? startError}`);
        try {
          if (this.disposed) throw new Error('插件已卸载，取消热更新切换');
          const rollbackApply = prevEntry === this.fallbackEntry && typeof this.fallbackApply === 'function'
            ? this.fallbackApply
            : await this.#loadEntry(prevEntry, `rollback-${Date.now()}`);
          if (this.disposed) throw new Error('插件已卸载，取消热更新切换');
          this.activeDispose = await rollbackApply(this.ctx, this.config, { updater: this });
        } catch (rollbackError) {
          this.activeDispose = null;
          this.active = {
            current: null,
            previous: this.active.previous,
            currentEntry: null,
            previousEntry: this.active.previousEntry,
            updatedAt: Date.now(),
          };
          this.logger.warn?.(`[dsh-qq-access] 回滚 ${prevVersion} 也失败，已清理激活状态：${rollbackError?.message ?? rollbackError}`);
        }
        throw new Error(`切换到 ${nextVersion} 失败（已回滚）：${startError?.message ?? startError}`);
      }

      // 4) 先持久化 active.json，再更新内存状态；清理多余旧版本目录。
      const nextActive = {
        current: nextVersion,
        previous: prevVersion !== nextVersion ? prevVersion : this.active.previous,
        currentEntry: resolve(targetEntry),
        previousEntry: prevVersion !== nextVersion ? prevEntry : this.active.previousEntry,
        updatedAt: Date.now(),
      };
      await atomicWriteJson(this.activeFile, nextActive);
      this.active = nextActive;
      this.currentVersion = nextVersion;
      await this.pruneOldVersions();
      return { ok: true, version: nextVersion, previousVersion: this.active.previous, needPageRefresh: true };
    } finally {
      this.switching = false;
    }
  }

  /** 回滚到上一个版本。 */
  async rollback({ keepNapcat = true } = {}) {
    await this.init();
    if (!this.active.previous || !this.active.previousEntry) {
      throw new Error('没有可回滚的上一版本');
    }
    return this.switchVersion(this.active.previousEntry, {
      version: this.active.previous,
      keepNapcat,
    });
  }

  /** 使用当前激活入口就地热重载插件（默认保留 NapCat）。 */
  async reload({ keepNapcat = true } = {}) {
    await this.init();
    const entry = this.active.currentEntry || this.fallbackEntry;
    if (!entry) throw new Error('缺少可重载的入口文件');
    return this.switchVersion(entry, {
      version: this.active.current || this.currentVersion,
      keepNapcat,
    });
  }

  /** 转发销毁当前激活版本（供 DSH 退出 / 插件卸载时调用）。 */
  async dispose({ keepNapcat = false } = {}) {
    this.disposed = true;
    if (typeof this.activeDispose === 'function') {
      const fn = this.activeDispose;
      this.activeDispose = null;
      await fn({ keepNapcat });
    }
  }
}

import { loadConfig, defaultConfigPath } from './lib/config.mjs';
import { QQRuntime } from './lib/runtime.mjs';
import { makeTools } from './lib/tools.mjs';
import { NapcatManager } from './lib/napcat.mjs';
import { checkSignal, noteLog } from './lib/util.mjs';
import { readFileSync } from 'node:fs';
import { readFile, writeFile, rename, rm, mkdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HotUpdater } from './lib/hot-updater.mjs';
import { registerUi } from './lib/ui.mjs';
import { MemeLibrary } from './lib/memes.mjs';
import { MemeClassifier } from './lib/meme-classify.mjs';
import { recordManagedStartupFailure } from './lib/startup.mjs';

export const name = 'qq-access';
export const inject = ['agents', 'tools', 'systemPrompt', 'llm'];

const ENTRY_FILE = fileURLToPath(import.meta.url);
let PKG_VERSION = '0.0.0';
try {
  PKG_VERSION = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version || '0.0.0';
} catch { /* 忽略读取失败 */ }

export async function applyCore(ctx, config = {}, { updater = null } = {}) {
  const configPath = config.configPath || defaultConfigPath();
  const logger = ctx.logger ?? console;

  let resolved;
  try {
    resolved = await loadConfig(configPath);
  } catch (error) {
    // 「还没配置」是可恢复的首次安装状态，不是插件坏了。
    //
    // 以前这里直接抛：宿主把整个 bundle 记为 skipped，面板根本不出现，
    // 新用户装完插件只看到一行 stderr，完全不知道该做什么。现在改成只挂面板：
    // 页面顶部会渲染「填写登录 QQ 号 → 生成配置」的引导，生成后重载插件即可。
    if (error?.code !== 'ENOENT') throw error;
    logger.warn?.('[dsh-qq-access] 还没有配置文件：' + configPath + '。面板已打开，请在页面顶部生成配置，然后重载插件。');
    const disposeUi = registerUi(ctx, null, configPath, { updater });
    let bootDisposed = false;
    const disposeBoot = async () => {
      if (bootDisposed) return;
      bootDisposed = true;
      try { await disposeUi?.(); }
      catch (disposeError) { noteLog('dispose ui (bootstrap) failed: ' + String(disposeError?.stack ?? disposeError).slice(0, 2000)); }
    };
    if (!updater) ctx.on('dispose', disposeBoot);
    return disposeBoot;
  }

  // Load the host's message factory so admission uses its exact identity format.
  const { createUserMessage } = await import('@deepseek-ai/dsh-llm');
  if (typeof createUserMessage !== 'function') throw new Error('Harness 未提供 createUserMessage，请升级 Harness。');
  const runtime = new QQRuntime(resolved, { ctx, createUserMessage, logger });
  runtime.updater = updater;
  // The sticker library lives beside the archive, so a plugin reinstall keeps it.
  let classifyTask = null;
  const classifyAbort = new AbortController();
  if (resolved.memes?.enabled !== false) {
    runtime.memes = new MemeLibrary({
      dataDir: resolved.dataDir,
      maxEntries: resolved.memes?.maxEntries ?? 5000,
      logger,
    });
    const memesInit = runtime.memes.init();
    memesInit.catch(error => logger.warn?.('表情包图库初始化失败：' + error.message));
    if (resolved.memes?.visionClassify !== false) {
      runtime.classifier = new MemeClassifier(runtime, { logger });
      // Classification is background work: it must never delay the Host's ready
      // handshake, and stickers simply stay unclassified if it cannot run.
      classifyTask = memesInit
        .then(() => {
          if (disposed || classifyAbort.signal.aborted) return;
          return runtime.classifier.runOnce({ max: 6 });
        })
        .catch(error => logger.warn?.('表情包自动分类失败：' + error.message));
    }
  }
  let manager, background;
  const disposeUi = registerUi(ctx, runtime, resolved.configPath ?? configPath, { updater });
  // Disposal must finish even when one stage hangs: a stuck dispose leaves the
  // fiber inactive while the event server keeps running, which shows up later as
  // "cannot get required service ... in inactive context" on every reply.
  let disposed = false;
  const disposers = [];
  const disposeAll = async ({ keepNapcat = false } = {}) => {
    if (disposed) return;
    disposed = true;
    classifyAbort.abort();
    noteLog(keepNapcat ? 'dispose begin (keepNapcat)' : 'dispose begin');
    const step = async (label, run, timeoutMs = 8000) => {
      let timer;
      try {
        await Promise.race([
          Promise.resolve().then(run),
          new Promise((resolve) => {
            timer = setTimeout(() => {
              noteLog('dispose ' + label + ' timed out after ' + timeoutMs + 'ms');
              resolve();
            }, timeoutMs);
            timer.unref?.();
          }),
        ]);
      } catch (error) {
        noteLog('dispose ' + label + ' failed: ' + String(error?.stack ?? error).slice(0, 2000));
      } finally {
        clearTimeout(timer);
      }
    };
    await step('ui', () => disposeUi?.());
    for (const dispose of disposers.reverse()) {
      await step('disposer', () => dispose?.());
    }
    disposers.length = 0;
    await step('runtime', () => runtime.stop());
    if (!keepNapcat) await step('napcat', () => manager?.stop());
    await step('background', () => background, 2000);
    if (classifyTask) await step('classifier', () => classifyTask, 2000);
  };
  if (!updater) ctx.on('dispose', disposeAll);
  // B19：工具集必须能在热更新时重建。
  //
  // makeTools() 在调用时读 runtime.config，而 qq_generate_image 是否注册
  // 取决于 image.enabled。以前只在启动时注册一次，于是：
  // 面板里打开生图 → 能力指南里已经有「你可以拍照」，但工具根本没注册，
  // 她要等到重启才能拍 —— 中间这段时间只会说「我拍不了」。
  // 反过来，关掉生图后工具也还留着，调到就是一句 disabled。
  let toolDisposers = [];
  const registerTools = () => {
    for (const dispose of toolDisposers) { try { dispose?.(); } catch { /* 已销毁 */ } }
    toolDisposers = [];
    const definitions = makeTools(runtime);
    for (const definition of definitions) {
      toolDisposers.push(ctx.tools.register(definition));
    }
    // restrict() 会逐个校验白名单：名字不在全局工具表里就抛「names unknown
    // global tool」，setup 整段失败、一条都回不了。工具是条件注册的
    // （qq_generate_image 只在开生图时注册），白名单必须按实际注册的名字
    // 过滤 —— 这份名单跟着热更新重建，以后再有条件工具也不用回来改。
    runtime.registeredToolNames = definitions.map((d) => d.name);
  };
  // 面板保存时通过 runtime 调它，避免 ui.mjs 直接碰 ctx。
  runtime.reregisterTools = registerTools;
  disposers.push(() => {
    runtime.reregisterTools = null;
    for (const dispose of toolDisposers) { try { dispose?.(); } catch { /* 已销毁 */ } }
    toolDisposers = [];
  });
  try {
    registerTools();
    disposers.push(ctx.tools.guard(exec => runtime.access.guard(exec)));
    if (resolved.napcat.mode === 'managed') {
      manager = new NapcatManager(resolved, { client: runtime.client, logger });
      runtime.napcat = manager;
      // Installation and human QR login must not block the desktop Host's ready
      // handshake. qq_status remains available throughout this background task.
      background = (async () => {
        let stage = 'lock';
        try {
          // 先拿数据目录锁，再启动 NapCat：锁冲突不应该把刚拉起的 NapCat 带走。
          await runtime.prepareDataDir();
          checkSignal(runtime.shutdown.signal);

          stage = 'manager-start';
          await manager.start(runtime.shutdown.signal);

          stage = 'login';
          const account = await manager.waitForLogin();
          checkSignal(runtime.shutdown.signal);

          // 首次配置：用户没有填号，刚扫完码。把它写回 config.json，
          // 然后停下来等用户重启 DSH —— 运行中的 runtime 还拿着 selfId '' ，
          // 就算继续跑也收发不了消息。
          if (resolved.loginPending) {
            const selfId = String(account ?? '').trim();
            if (!/^[1-9]\d{4,11}$/.test(selfId)) throw new Error('扫码登录成功，但没能从 NapCat 日志里认出 QQ 号；请重载插件后手动填写。');
            const file = resolved.configPath;
            const raw = JSON.parse(await readFile(file, 'utf8'));
            raw.selfId = selfId;
            raw.loginPending = false;
            const tmp = `${file}.${process.pid}.${randomUUID()}.tmp`;
            try {
              await mkdir(dirname(file), { recursive: true, mode: 0o700 });
              await writeFile(tmp, JSON.stringify(raw, null, 2) + '\n', { mode: 0o600 });
              for (let attempt = 0; attempt < 3; attempt++) {
                try {
                  await rename(tmp, file);
                  break;
                } catch (renameError) {
                  const retryable = renameError?.code === 'EPERM' || renameError?.code === 'EBUSY';
                  if (!retryable || attempt === 2) throw renameError;
                  await new Promise((r) => setTimeout(r, 50 * (attempt + 1)));
                }
              }
            } catch (writeError) {
              await rm(tmp, { force: true }).catch(() => {});
              throw writeError;
            }
            runtime.needsRestart = { selfId, at: Date.now() };
            logger.info?.('[dsh-qq-access] 首次登录成功：QQ ' + selfId + '。配置已写回，请重启 DSH 让它生效。');
            noteLog('首次登录成功，已把 selfId=' + selfId + ' 写回配置；等待用户重启 DSH。');
            return;
          }

          stage = 'runtime';
          await runtime.start({ lockHeld: true });
          logger.info?.('QQ 托管接入已就绪。');

          stage = 'monitor';
          await manager.monitor(connected => { runtime.connected = connected; });
        } catch (error) {
          await recordManagedStartupFailure({ stage, error, runtime, manager, logger, noteLog });
        }
      })().catch(error => {
        logger.warn?.('QQ 托管启动流程异常：' + String(error?.message ?? error));
      });
      logger.info?.('NapCat 托管启动中，可调用 qq_status 查看进度；扫码页就绪后会自动打开。');
    } else {
      await runtime.start();
      logger.info?.(`QQ 接入已启动：本机事件端口 ${runtime.server.port}；群聊回复模式 ${resolved.reply.group}。`);
    }
  } catch (error) {
    await disposeAll();
    throw error;
  }
  return disposeAll;
}

/** 固定入口壳子：负责热更新加载与版本切换，不重启 DSH。 */
export async function apply(ctx, config = {}) {
  const logger = ctx.logger ?? console;
  const configPath = config.configPath || defaultConfigPath();
  const baseDir = config.hotUpdateDir || dirname(configPath);
  const updater = new HotUpdater({
    baseDir,
    currentVersion: PKG_VERSION,
    logger,
    ctx,
    config,
    fallbackEntry: ENTRY_FILE,
    fallbackApply: applyCore,
  });
  await updater.startInitial();
  let disposed = false;
  const disposeWrapper = async (opts) => {
    if (disposed) return;
    disposed = true;
    await updater.dispose({ keepNapcat: Boolean(opts?.keepNapcat) });
  };
  ctx.on('dispose', disposeWrapper);
  return disposeWrapper;
}

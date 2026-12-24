/**
 * QQ 托管启动的失败处理。
 *
 * 这里只负责「失败之后做什么」，不负责拉 NapCat。把这段单独放在一个模块里，
 * 是为了能单测最容易出错的分支：
 *   - 锁冲突发生在 manager.start() 之前：清理 runtime，但不启动 NapCat。
 *   - NapCat 已经启动、runtime 初始化失败：必须保留 NapCat，不能 taskkill。
 */
export function shouldStopRuntime(stage) {
  return stage === 'lock' || stage === 'manager-start';
}

export function shouldStopManager(stage) {
  // 锁阶段 manager.start() 还没调用，不能凭空 stop 一个没启动的 manager。
  return stage === 'manager-start';
}

function errorMessage(error) {
  return String(error?.message ?? error ?? '未知错误');
}

/**
 * 把 bind 类错误单独分出来。
 *
 * 线上出过：事件端口 5701 落在 Windows 保留段里，bind 得到 EACCES，
 * 面板只显示「未连接」，日志里一行英文堆栈。这类错误和「随机初始化失败」
 * 的处置完全不同（改端口就能好），所以给独立 code 让上层能直接提示。
 */
function isPortError(error) {
  const code = String(error?.code ?? '');
  const isBindCode = ['EACCES', 'EADDRINUSE', 'EADDRNOTAVAIL'].includes(code);
  const hasBindContext = error?.syscall === 'listen' || error?.syscall === 'bind' || Number.isInteger(error?.port);
  return (isBindCode && hasBindContext) || Number.isInteger(error?.port);
}

export function describeStartupError(error, stage) {
  let code = 'RUNTIME_INIT';
  if (error?.code === 'LOCK_HELD' || stage === 'lock') code = 'LOCK_HELD';
  else if (stage === 'manager-start') code = 'NAPCAT_START';
  else if (stage === 'login') code = 'LOGIN_TIMEOUT';
  else if (stage === 'monitor') code = 'MONITOR';
  else if (isPortError(error)) code = 'EVENT_PORT';
  return {
    code,
    stage,
    message: errorMessage(error),
    lockOwner: error?.owner ?? null,
    ...(isPortError(error) ? {
      eventPort: Number.isInteger(error?.port) ? error.port : null,
      eventPortCode: String(error?.code ?? ''),
    } : {}),
  };
}

export async function recordManagedStartupFailure({
  stage,
  error,
  runtime = null,
  manager = null,
  logger = console,
  noteLog = () => {},
}) {
  const info = describeStartupError(error, stage);
  try {
    noteLog('QQ 托管启动失败 [' + stage + ']: ' + String(error?.stack ?? error).slice(0, 4000));
  } catch { /* diagnostics must never mask the real error */ }

  const aborted = Boolean(runtime?.shutdown?.signal?.aborted);
  if (runtime && !aborted) {
    runtime.connected = false;
    runtime.bootError = info.message;
    runtime.bootErrorCode = info.code;
    runtime.bootStage = stage;
    runtime.lockOwner = info.lockOwner;
    runtime.bootEventPort = info.eventPort ?? null;
    runtime.bootEventPortCode = info.eventPortCode ?? '';
  }

  try { logger?.warn?.(info.message); } catch { /* logger must not break startup */ }

  if (shouldStopRuntime(stage) && !aborted) {
    try { await runtime?.stop?.(); }
    catch (stopError) { try { noteLog('启动失败后停止 runtime 失败: ' + errorMessage(stopError)); } catch {} }
  }
  if (shouldStopManager(stage) && !aborted && manager) {
    try { await manager.stop?.(); }
    catch (stopError) { try { noteLog('启动失败后停止 NapCat 失败: ' + errorMessage(stopError)); } catch {} }
  }

  return { ...info, keptNapcat: !aborted && !shouldStopManager(stage) && stage !== 'lock' };
}
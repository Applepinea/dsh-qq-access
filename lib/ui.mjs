import { DEFAULT_INTERESTS } from './group-gate.mjs';
import { readFile, rename, open, copyFile, mkdir, stat, rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { bootstrapConfig, normalizeConfig } from './config.mjs';

const webuiUrl = raw => {
  // 托管模式的默认端口是 6099（见 bootstrapConfig），不是 6800。
  // 缺字段的旧文件会指错端口，链接点开是空的。
  const port = raw?.napcat?.webuiPort ?? 6099;
  const token = raw?.napcat?.webuiToken ?? '';
  return `http://127.0.0.1:${port}/webui${token ? `?token=${encodeURIComponent(token)}` : ''}`;
};


/**
 * 原子地写配置文件，并保留上一份备份。
 *
 * 直接 writeFile 有个致命弱点：断电或硬复位时，文件系统可能只把
 * 「文件长度」这类元数据落盘，数据块还在缓存里 —— 恢复后得到的是一个
 * 长度正常、内容全是 0x00 的文件。2026-11-10 那次 DSH 启动崩溃就是这么来的
 * （profile 下三个配置文件全变 0），不是程序写坏，是断电。
 *
 * 这里做三件事：
 *   1. 写到 .tmp，fsync 之后才 rename —— 数据真正落盘后才替换原文件，
 *      中途断电最多丢掉新内容，旧文件仍然完整。
 *   2. 替换前把旧文件复制成 .bak —— 万一新内容有问题还能回退。
 *   3. 写完再 fsync 一次目录项（Windows 上 rename 已经足够原子）。
 */
async function atomicWriteJson(path, text) {
  // 临时文件名必须唯一。以前是固定的 path + '.tmp'：两个保存请求并发时，
  // 后一个会先 rename 走同一个临时文件，前一个的 rename 就撞 ENOENT ——
  // 面板上表现为「保存失败」，磁盘上则可能两份修改互相覆盖。
  // napcat.mjs / memes.mjs 早就在用带随机后缀的临时名，这里对齐。
  const tmp = `${path}.${randomUUID()}.tmp`;
  const bak = path + '.bak';

  // 先备份现有文件（不存在就跳过）。
  try { await copyFile(path, bak); } catch (error) {
    // 首次创建时没有旧文件，ENOENT 属于正常。其它错误（文件被占用等）以前被
    // 一起吞掉，结果是一次没有备份的写入被当成成功。
    if (error?.code !== 'ENOENT') console.warn?.(`[dsh-qq-access] 备份 ${bak} 失败：${error?.code ?? error}`);
  }

  const handle = await open(tmp, 'w');
  try {
    await handle.writeFile(text, 'utf8');
    // fsync 把数据从 OS 缓存刷到磁盘。跳过这一步等于白写临时文件。
    await handle.sync();
  } catch (error) {
    // 写一半失败（磁盘满、权限）：临时文件是这次唯一产生的垃圾，顺手清掉。
    try { await handle.close(); } catch { /* 关不掉也只能算了 */ }
    try { await rm(tmp, { force: true }); } catch { /* 清不掉不影响把错误抛上去 */ }
    throw error;
  }
  await handle.close();
  // Windows 上 rename 会被瞬时占用（杀毒、索引、另一个句柄）挡回来，
  // 报 EPERM / EBUSY。重试几次就好 —— 以前一次失败就把「保存设置」判定为失败，
  // 而实际上文件可能已经写好了。
  try {
    for (let attempt = 0; ; attempt += 1) {
      try { await rename(tmp, path); break; }
      catch (error) {
        if ((error?.code === 'EPERM' || error?.code === 'EBUSY') && attempt < 2) {
          await new Promise((r) => setTimeout(r, 50 * (attempt + 1)));
          continue;
        }
        throw error;
      }
    }
  }
  catch (error) { try { await rm(tmp, { force: true }); } catch { /* 同上 */ } throw error; }
}
// 配置写入必须串行。
//
// /config 与 /life/targets 都是「读全量 → 改几个字段 → 写回全量」。两个请求
// 并发（双击保存、两个标签页、保存的同时点了「同步勾选」）时，两边的读会拿到
// 同一份旧内容，后写的那份把先写的改动整段抹掉 —— 用户看到的是「设置保存了但
// 刷新又变回去」。唯一临时文件名只解决了文件损坏，解决不了这种逻辑层的丢更新。
//
// 单进程单线程下，用一条 Promise 链把所有写操作排成队就够了。
let writeChain = Promise.resolve();
function serializeWrite(task) {
  const run = writeChain.then(task, task);
  // 链本身不能因为某次失败而断掉，否则后续写入永远不再执行。
  writeChain = run.then(() => {}, () => {});
  return run;
}
const PREFIX = '/dsh-qq/api';

function json(res, code, body) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

/**
 * 本机访问要按 **TCP 对端地址** 判断，不能看 Host 头。
 *
 * 以前这里读 req.headers.host：请求只要把 Host 写成 127.0.0.1，
 * 配置读写、立即发说说、改好感、导入表情目录、/state 就全都放行。
 * 而 /state 里的 loginPage 带着 NapCat 的 WebUI token（配置段做了掩码，链接上那份没有）。
 * Host 是客户端自己写的，用它当来源校验等于没校验 ——
 * 能连上端口的非浏览器客户端、以及把 Host 改写成回环的反向代理，都能绕过。
 */
function isLoopback(req) {
  const addr = String(req.socket?.remoteAddress ?? '').toLowerCase();
  // ::ffff:127.0.0.1 是 IPv4 映射到 IPv6 的常见形态
  const normalized = addr.startsWith('::ffff:') ? addr.slice(7) : addr;
  return normalized === '127.0.0.1' || normalized === '::1' || normalized === 'localhost';
}

/**
 * 面板 API 是否可信。
 *
 * 两道条件都要满足：
 *   1. TCP 对端是本机回环（真正的来源）；
 *   2. Host 头也指向回环（挡住 DNS rebinding：域名解析到 127.0.0.1 时
 *      对端地址确实是本机，但 Host 是攻击者的域名）。
 */
function hostIsLoopback(req) {
  const host = String(req.headers?.host ?? '').toLowerCase();
  let h;
  if (host.startsWith('[')) {
    const end = host.indexOf(']');
    if (end < 0) return false;
    const rest = host.slice(end + 1);
    if (rest && !/^:\d{1,5}$/.test(rest)) return false;
    h = host.slice(0, end + 1);
  } else {
    const idx = host.indexOf(':');
    if (idx >= 0) {
      const port = host.slice(idx + 1);
      if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) return false;
      h = host.slice(0, idx);
    } else {
      h = host;
    }
  }
  return h === '127.0.0.1' || h === 'localhost' || h === '[::1]' || h === '::1';
}

function trusted(req) {
  if (!isLoopback(req) || !hostIsLoopback(req)) return false;
  if (req.method === 'POST') {
    const secFetchSite = String(req.headers?.['sec-fetch-site'] ?? '').trim().toLowerCase();
    if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') return false;
    const origin = String(req.headers?.origin ?? '').trim();
    if (origin) {
      try {
        const url = new URL(origin);
        if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) return false;
        const reqHost = String(req.headers?.host ?? '').trim().toLowerCase();
        const normHost = reqHost.replace(/:80$/, '');
        if (!secFetchSite && normHost && url.host.toLowerCase() !== normHost) return false;
      } catch { return false; }
    }
  }
  return true;
}

async function readBody(req) {
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > 64 * 1024) throw new Error('请求体过大');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

const PATCHABLE = {
  reply: ['private', 'group', 'maxChars', 'contextMessages', 'linkParse', 'linkMaxImages', 'smartThreshold', 'selfNames', 'interests', 'learnInterests', 'idleMs', 'maxLiveSessions', 'debounceMs', 'avoidRepeat', 'repeatThreshold', 'mentionSender', 'maxImages', 'vision', 'timeoutMs', 'commaSplit', 'sharedAgent'],
  access: ['privateMode', 'groupMode', 'privateIds', 'groupIds', 'blockedUsers', 'blockedGroups'],
  napcat: ['mode', 'webuiPort', 'autoInstall', 'autoOpenLogin', 'loginGraceMs', 'maxRestarts'],
  poll: ['enabled', 'intervalMs', 'count'],
  rate: ['segmentMinMs', 'segmentMaxMs', 'segmentPerCharMs', 'globalGapMs', 'peerGapMs', 'maxPerMinute'],
  memes: ['enabled', 'maxEntries', 'autoCollect', 'autoCollectChance', 'requireApproval', 'visionClassify', 'autoSend', 'autoSendChance'],
  search: ['enabled', 'apiKey', 'timeoutMs'],
  life: ['enabled', 'inject', 'autoRefresh', 'proactive', 'proactivePaused', 'proactiveMode', 'proactiveWindowEnabled', 'proactiveAutoEnabled', 'proactiveDensity', 'proactiveSilenceHours', 'followupsEnabled', 'recentState', 'proactivePrivate', 'proactiveGroup', 'proactiveMaxPerDay', 'proactiveSpread', 'proactiveMinGapMinutes', 'proactiveJitterMinutes', 'proactiveGraceMinutes', 'proactiveHint', 'proactiveTargets'],
  weather: ['enabled', 'apiHost', 'apiKey', 'latitude', 'longitude', 'city', 'timeoutMs'],
  // Steam：缓存时间可调是用户明确要求的功能 —— 调试时想看实时状态，
  // 正常使用时又不想每条消息都打一次 API。
  steam: ['enabled', 'apiKey', 'cacheTtlMs', 'withGames', 'inject', 'injectProactive', 'privateOnly', 'timeoutMs'],
  // 生图：provider/model 是路由，改了要重启；enabled 和超时每次调用都重新读。
  image: ['enabled', 'provider', 'model', 'timeoutMs', 'maxPerTurn'],
  // image 是嵌套对象：pick() 是浅拷贝，登记键名就会把整个子对象带过去。
  qzoneProactive: ['enabled', 'maxPerDay', 'dailyChance', 'timeTone', 'windowStart', 'windowEnd', 'minGapMinutes', 'topic', 'useLife', 'allowDetails', 'image', 'right'],
  emotion: ['enabled', 'perSession', 'useModel', 'provider', 'model', 'significanceThreshold', 'privacyLevel', 'inject', 'maxProfiles'],
  memory: ['enabled', 'halfLifeDays', 'recallLimit', 'factLimit', 'minScore', 'dailyQuota', 'useModel', 'inject'],
  // 念头：config.mjs 与 runtime 的热重载都早就有它，只有这里漏了 ——
  // 漏了之后面板既读不到、也存不进去，改了等于没改。
  thoughts: ['enabled', 'inject', 'limit', 'maxAgeHours'],
  endocrine: ['enabled', 'inject', 'injectScope', 'autoEvents', 'autoFlare', 'moodFromEmotion', 'cycleLength'],
  // 空间基础设置（不是「主动发动态」那段）：超时与 Cookie 缓存时长。
  qzone: ['enabled', 'timeoutMs', 'cookieTtlMs'],
  // root 只放「没有独立分段」的散字段。曾经这里也列了 weather/life/memes 等，
  // 但那些字段本来就有自己的分段；两边都登记会让 root 先做一次整体替换，
  // 把分段里没有的键（比如 weather.apiKey）直接抹掉。
  root: ['ownerIds', 'persona', 'retentionDays', 'ownerHarnessTools', 'model'],
};

function pick(source, keys) {
  const out = {};
  if (!source || typeof source !== 'object') return out;
  for (const key of keys) if (key in source) out[key] = source[key];
  return out;
}

/**
 * 把密钥换成「是否已保存」的标记，绝不把明文发给浏览器。
 *
 * 面板需要知道「有没有存过 key」，否则用户看不出自己填的到底保存没保存；
 * 但它不需要知道 key 是什么。之前这里直接把 raw.weather 整个回传，
 * 明文 apiKey 会出现在 /state 的响应里，任何能读这个接口的人都拿得到。
 */
function maskSecret(section, field = 'apiKey') {
  if (!section || typeof section !== 'object') return {};
  const { [field]: secret, ...rest } = section;
  const flag = 'has' + field.charAt(0).toUpperCase() + field.slice(1);
  return { ...rest, [flag]: Boolean(String(secret ?? '').trim()) };
}

function publicState(runtime, raw) {
  const napcatStatus = runtime?.napcat?.publicStatus?.() ?? null;
  return {
    ok: true,
    selfId: raw.selfId,
    // 还没扫码：selfId 是空的，面板要渲染「扫码登录」那一屏而不是正常面板。
    loginPending: raw.loginPending === true,
    connected: Boolean(runtime?.connected),
    liveSessions: runtime?.sessions?.size ?? 0,
    configPath: runtime?.config?.configPath,
    config: {
      reply: raw.reply ?? {},
      // 群聊判定用的默认兴趣表，面板要能展示「实际生效的是什么」
      groupGate: { defaultInterests: DEFAULT_INTERESTS },
      access: raw.access ?? {},
      // webuiToken 是 NapCat WebUI 的访问票据，和 apiKey 同级。
      // loginPage 那条链接里带了它（用户点开就要能免输），但配置段不该再回传一份明文。
      napcat: maskSecret(raw.napcat, 'webuiToken'),
      poll: raw.poll ?? {},
      rate: raw.rate ?? {},
      ownerIds: raw.ownerIds ?? [],
      persona: raw.persona ?? '',
      // 0 是「永久保存」的哨兵值，必须原样回传给面板，不能回退成 30。
      retentionDays: raw.retentionDays ?? 30,
      ownerHarnessTools: raw.ownerHarnessTools === true,
      // Absent means "follow the Host default"; the panel renders that as a choice.
      model: raw.model ?? null,
      memes: raw.memes ?? {},
      search: maskSecret(raw.search),
      weather: maskSecret(raw.weather),
      steam: maskSecret(raw.steam),
      image: raw.image ?? {},
      life: raw.life ?? {},
      qzoneProactive: raw.qzoneProactive ?? {},
      emotion: raw.emotion ?? {},
      memory: raw.memory ?? {},
      thoughts: raw.thoughts ?? {},
      endocrine: raw.endocrine ?? {},
      qzone: raw.qzone ?? {},
    },
    // 主动消息的运行状态。面板要能直接看到「今天发了几次、还剩几次、下次窗口几点」，
    // 否则只能翻 debug.log 猜她为什么没主动说话。
    proactive: runtime?.proactiveSnapshot?.() ?? { enabled: false },
    poll: runtime ? {
      enabled: runtime.config?.poll?.enabled !== false,
      intervalMs: runtime.config?.poll?.intervalMs ?? null,
      runs: runtime.pollRuns ?? 0,
      lastPollAt: runtime.lastPollAt ?? null,
    } : null,
    // 群聊「智能判断」的运行统计。runtime 一直在记（considered/replied/skipped），
    // 但以前没暴露给面板，面板上的统计卡永远是 0，看起来像功能没生效。
    groupGate: runtime ? {
      counts: { considered: 0, replied: 0, skipped: 0, ...(runtime.groupGateCounts ?? {}) },
      last: runtime.lastGroupGate ?? null,
    } : null,
    napcat: napcatStatus,
    endocrineEnabled: Boolean(runtime?.endocrine),
    // proactive 在上面已经返回过了（含 paused/mode/nextPing 等全部字段），这里不再重复定义。
    recentState: runtime?.recentState ? runtime.recentState.list({ status: 'all' }).slice(0, 30) : [],
    followups: runtime?.followups ? runtime.followups.list({ status: 'all' }).slice(0, 30) : [],
    runtimeClosed: Boolean(runtime?.closed),
    bootError: runtime?.bootError ? {
      code: runtime.bootErrorCode || 'STARTUP',
      stage: runtime.bootStage || '',
      message: runtime.bootError,
      ...(runtime.lockOwner ? { lockOwner: runtime.lockOwner } : {}),
      ...(runtime.bootEventPort ? { eventPort: runtime.bootEventPort } : {}),
      ...(runtime.bootEventPortCode ? { eventPortCode: runtime.bootEventPortCode } : {}),
    } : null,
    // 事件端口临时换了：面板要说清楚「这次用的是哪个」，否则用户改配置改了也对不上。
    eventPortFallback: runtime?.eventPortFallback
      ? {
        configured: runtime.eventPortFallback.configured,
        actual: runtime.eventPortFallback.actual,
        code: runtime.eventPortFallback.code,
      }
      : null,
    // 事件端口来自配置还是运行时实际值：NapCat 投递要打到同一个口。
    eventPort: runtime?.server?.port ?? (runtime?.eventPortFallback?.actual ?? null),
    loginPage: webuiUrl(raw),
  };
}

export function registerUi(ctx, runtime, configPath, { updater = null } = {}) {
  const getUpdater = () => runtime?.updater ?? updater;
  const webServer = ctx.get?.('webServer') ?? ctx.webServer;
  if (!webServer || typeof webServer.register !== 'function') return () => {};
  const disposers = [];

  const register = (path, handler) => {
    const attach = () => webServer.register({
      kind: 'exact',
      path,
      handler: async (req, res) => {
        try { await handler(req, res); }
        catch (error) { try { json(res, 500, { ok: false, error: String(error?.message ?? error) }); } catch {} }
      },
    });
    if (typeof ctx.effect === 'function') {
      disposers.push(ctx.effect(() => {
        const off = attach();
        let done = false;
        return () => {
          if (done) return;
          done = true;
          try { off?.(); } catch {}
        };
      }));
    } else {
      disposers.push(attach());
    }
  };

  const loadRaw = async () => JSON.parse(await readFile(configPath, 'utf8'));

  /**
   * 读配置；文件还不存在时返回一份模板并标记 missing。
   *
   * 首次安装就是这个状态：插件被装上了，但用户还没跑过 setup。
   * 以前 apply() 会因此直接抛异常，宿主跳过整个 bundle，面板根本不出现 ——
   * 新用户只能看到一行 stderr，连该填什么都不知道。
   * 现在面板照常挂上，只是渲染成「生成配置」的引导页。
   */
  const exists = async (path) => {
    try { await stat(path); return true; } catch (error) { if (error?.code === 'ENOENT') return false; throw error; }
  };
  const loadRawOrTemplate = async () => {
    const emptyTemplate = () => ({ ...bootstrapConfig({ selfId: '' }), loginPending: true });
    try { return { raw: await loadRaw(), missing: false }; }
    catch (error) {
      if (error?.code === 'ENOENT') return { raw: emptyTemplate(), missing: true };
      // 文件在、但 JSON 坏了（手改漏个引号、编辑器写一半断电、磁盘满留下半截）。
      // 以前这里直接把 SyntaxError 往上抛，/state 返回 500，面板拿不到 state 就
      // 整屏空白 —— 用户既看不到哪一行错了，也没有任何入口去修，只能自己找到
      // config.json 手改。先尝试从 .bak 恢复，失败后再备份坏文件、按模板重建。
      if (error instanceof SyntaxError) {
        const bakPath = `${configPath}.bak`;
        try {
          const recovered = JSON.parse(await readFile(bakPath, 'utf8'));
          if (recovered && typeof recovered === 'object' && !Array.isArray(recovered)) {
            return { raw: recovered, missing: false };
          }
        } catch { /* 没有可用备份，继续走损坏备份分支 */ }
        const backup = `${configPath}.corrupt-${new Date().toISOString().replace(/[:.]/g, '-')}`;
        try { await rename(configPath, backup); } catch { /* 备份失败也不该让面板打不开 */ }
        return { raw: emptyTemplate(), missing: true, corrupt: { backup, message: String(error.message ?? error) } };
      }
      throw error;
    }
  };

  register(`${PREFIX}/state`, async (req, res) => {
    if (req.method !== 'GET') return json(res, 405, { ok: false, error: 'method_not_allowed' });
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const { raw, missing, corrupt } = await loadRawOrTemplate();
    raw.__path = configPath;
    const state = publicState(runtime, raw);
    // runtimeReady 是面板判断「要不要提示重载」的唯一依据：
    // runtime 为 null 说明插件只是挂了面板，QQ 接入并没有在跑。
    return json(res, 200, {
      ...state,
      // 缺配置时给不出真链接：模板里的 webuiToken 是临时生成的，扫了也没用。
      // WebUI 登录 token 明文回传给面板显示与复制：它本来就坐在 loginPage 那条
      // 链接里，遮着没意义，反而让用户只能拿错的 token 去登 WebUI。
      webuiToken: String(raw?.napcat?.webuiToken ?? ''),
      loginPage: missing ? null : state.loginPage,
      missingConfig: missing,
      // 配置文件损坏过：面板要明说「旧的已备份到哪」，否则用户会以为设置被吞了。
      ...(corrupt ? { corruptConfig: corrupt } : {}),
      runtimeReady: Boolean(runtime),
      // 首次登录已经认到账号：配置已写回，但运行中的 runtime 还是旧 selfId，
      // 必须重启 DSH 才会真正接上。面板据此渲染醒目提示。
      ...(runtime?.needsRestart ? { needsRestart: runtime.needsRestart } : {}),
      configPath,
    });
  });

  // 首次配置：只问两个 QQ 号，token / secret / 端口全部由服务端随机生成。
  // 面板里不让用户手写密钥 —— 新用户根本没有这些值，让他填等于劝退。
  register(`${PREFIX}/bootstrap`, async (req, res) => {
    if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    let body;
    try { body = JSON.parse((await readBody(req)) || '{}'); }
    catch { return json(res, 400, { ok: false, error: '请求体不是合法 JSON' }); }
    // 首次配置不再要求填登录 QQ 号：扫码之后从 NapCat 日志里读出来，
    // 再写回 config.json 并提示用户重启 DSH。用户只需要扫码，不用先知道号。
    const selfId = String(body.selfId ?? '').trim();
    const owners = (Array.isArray(body.ownerIds) ? body.ownerIds : [body.ownerId])
      .map((value) => String(value ?? '').trim()).filter(Boolean);
    const template = bootstrapConfig({ selfId, ownerIds: owners });
    // selfId 留空 = 待登录。normalizeConfig 认这个标记，不会报「必须是 5–12 位数字」。
    if (!selfId) template.loginPending = true;
    // 先用 normalizeConfig 过一遍：非法号码在这里就报错，而不是写进磁盘等着插件起不来。
    try { normalizeConfig(template, configPath); }
    catch (error) { return json(res, 400, { ok: false, error: error.message }); }
    // 已经存在就别覆盖：可能是两个标签页都打开了首次配置那一屏。
    // 检查必须和写入放在同一个队列里 —— 否则两个标签页同时点「生成配置」，
    // 两边都能通过检查，后写的那份把前一份的 webuiToken 换掉，先打开的那个
    // 面板从此扫不上码。
    return serializeWrite(async () => {
      if (await exists(configPath)) {
        return json(res, 409, { ok: false, error: '配置已经存在了：' + configPath + '。刷新面板即可。', missingConfig: false });
      }
      try {
        await mkdir(dirname(configPath), { recursive: true, mode: 0o700 });
        await atomicWriteJson(configPath, JSON.stringify(template, null, 2) + '\n');
      } catch (error) {
        return json(res, 500, { ok: false, error: '写入配置失败：' + String(error?.message ?? error) });
      }
      return json(res, 200, { ok: true, configPath, napcatMode: template.napcat.mode, loginPending: template.loginPending === true });
    });
  });

  register(`${PREFIX}/config`, async (req, res) => {
    if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    // 从读文件到写回盘之间不能有第二个保存插进来，否则先写的那份会被整段抹掉。
    // 解析请求体留在锁外：那是纯 CPU、和磁盘无关，没必要占着队列。
    // 和 /bootstrap 以及其余 8 个 POST 端点保持一致：畸形请求体回 400，
    // 而不是让 JSON.parse 的 SyntaxError 冒到外层兜底变成 500。
    let body;
    try { body = JSON.parse((await readBody(req)) || '{}'); }
    catch { return json(res, 400, { ok: false, error: '请求体不是合法 JSON' }); }
    const patch = body == null ? {} : (body.patch ?? body);
    return serializeWrite(() => saveConfig(patch, res));
  });

  async function saveConfig(patch, res) {
    // 还没有配置文件时，保存只能走 /bootstrap：面板里根本没有 selfId 输入框，
    // 拿一份 selfId 为空的模板去过 normalizeConfig 只会得到一句「登录 QQ 号必须是 5–12 位数字」。
    const loaded = await loadRawOrTemplate();
    if (loaded.missing) {
      return json(res, 409, { ok: false, error: '还没有配置文件。请先在页面顶部填写登录 QQ 号，点「生成配置」。', missingConfig: true });
    }
    const raw = loaded.raw;
    for (const key of PATCHABLE.root) if (key in patch) raw[key] = patch[key];
    // Every section that has a whitelist is patchable. Deriving the list from
    // PATCHABLE means a section can never be silently left out of a save again.
    const sections = Object.keys(PATCHABLE).filter((key) => key !== 'root');
    for (const section of sections) {
      const incoming = pick(patch[section], PATCHABLE[section]);
      if (Object.keys(incoming).length) {
        const prev = raw[section] ?? {};
        const merged = { ...prev, ...incoming };
        if (section === 'life' && incoming.recentState && typeof incoming.recentState === 'object' && !Array.isArray(incoming.recentState)) {
          merged.recentState = { ...(prev.recentState && typeof prev.recentState === 'object' ? prev.recentState : {}), ...incoming.recentState };
        }
        if (section === 'qzoneProactive' && incoming.image && typeof incoming.image === 'object' && !Array.isArray(incoming.image)) {
          merged.image = { ...(prev.image && typeof prev.image === 'object' ? prev.image : {}), ...incoming.image };
        }
        raw[section] = merged;
      }
    }
    if (Array.isArray(raw.ownerIds)) raw.ownerIds = raw.ownerIds.map(String);
    if (raw.access) {
      for (const key of ['privateIds', 'groupIds', 'blockedUsers', 'blockedGroups']) {
        if (Array.isArray(raw.access[key])) raw.access[key] = raw.access[key].map(String);
      }
    }

    let normalized;
    try { normalized = normalizeConfig(raw, configPath); }
    catch (error) { return json(res, 400, { ok: false, error: error.message }); }

    const { __path, ...persisted } = raw;
    await atomicWriteJson(configPath, JSON.stringify(persisted, null, 2) + '\n');

    // Hot-apply the parts the running runtime reads per message; NapCat wiring needs a reload.
    let hot = true;
    // B19：工具注册与 image.enabled 相关，必须在覆盖 config 之前先记下来 ——
    // 覆盖之后两边永远相等，判断就成了死代码（B15 踩过同一个坑）。
    const imageWasEnabled = runtime?.config ? runtime.config.image?.enabled === true : false;
    // sharedAgent 变化必须 drop 所有会话：旧 agent 的 sessionId 格式不同（UUID vs 稳定），
    // 不 dispose 就会一直复用旧 agent，新模式不生效。
    const sharedAgentWas = runtime?.config ? runtime.config.reply?.sharedAgent === true : false;
    const personaWas = runtime?.config ? String(runtime.config.persona ?? "") : null;
    // ownerHarnessTools 决定管理员会话能不能拿到宿主全部工具（restrict 白名单不同），
    // 改了必须重建会话，否则旧 agent 还挂着旧白名单。和上面两个一样要先记旧值。
    const ownerHarnessToolsWas = runtime?.config ? runtime.config.ownerHarnessTools === true : false;
    if (runtime?.config) {
      runtime.config.reply = normalized.reply;
      runtime.config.access = normalized.access;
      runtime.config.persona = normalized.persona;
      runtime.config.ownerIds = normalized.ownerIds;
      runtime.config.retentionDays = normalized.retentionDays;
      // 以前漏了这一行：面板改了开关、存盘成功，但运行中的 runtime 仍读旧值，
      // 表现是「开关打开了但她就是不用工具」，要重启才生效。
      runtime.config.ownerHarnessTools = normalized.ownerHarnessTools === true;
      if (runtime.store) {
        runtime.store.retentionDays = normalized.retentionDays;
        // 从「永久」切回按天时，超期文件应立刻清掉，而不是等下一个 60s 周期。
        runtime.store.prune().catch(() => {});
      }
      const napcatChanged = runtime.config.napcat
        ? (normalized.napcat.mode !== runtime.config.napcat.mode
          || normalized.napcat.webuiPort !== runtime.config.napcat.webuiPort)
        : false;
      hot = !napcatChanged;
      // Behavioural flags do not rewire the child process, so they can hot-apply.
      const intervalChanged = (runtime.config.poll?.intervalMs ?? 60_000) !== normalized.poll.intervalMs
        || (runtime.config.poll?.enabled !== false) !== normalized.poll.enabled;
      runtime.config.poll = normalized.poll;
      // 动态调度每次 tick 都重新读配置，直接替换即可即时生效。
      runtime.config.qzoneProactive = normalized.qzoneProactive;
      // 念头与空间基础设置：同样每次用的时候现读 runtime.config，直接替换即可。
      // 以前这两段连白名单都没有，面板改了也存不进 —— 现在补上了，热更新也要跟上。
      runtime.config.thoughts = normalized.thoughts;
      runtime.config.endocrine = normalized.endocrine;
      runtime.config.qzone = normalized.qzone;
      // 情感配置每次读取，直接替换即可；开关变化由 runtime 侧判断。
      runtime.config.emotion = normalized.emotion;
      runtime.config.memory = normalized.memory;
      // 启动时关、现在打开 → 要真的把 store 建出来，否则开关开了也不记。
      // 不 await：面板保存不该因为补建存储而变慢；失败只记日志。
      runtime.applyHotConfig?.(normalized).catch((error) => {
        try { runtime.logger?.warn?.('热更新补建存储失败：' + String(error?.message ?? error)); } catch {}
      });
      // 虚拟人生 / 主动消息：tickProactive 每次 tick 都重新读 runtime.config.life，
      // 直接替换即可即时生效。之前漏了这一行，面板改完写进了磁盘，
      // 但运行中的实例还拿着旧对象，开关和上限都要重启才生效。
      runtime.config.life = normalized.life;
      // 生图：runtime.generateImageFor 每次调用都重新读 this.config.image，
      // 开关/数量/超时直接替换即可。
      //
      // 这里**不需要** dropSessions：生图走的是临时 agent（imagegen.mjs 里
      // 每次 agents.create 一个新的、用完立刻 dispose），不在 this.sessions 里，
      // 所以不存在「旧路由的会话残留」。反倒是 dropSessions 会清掉所有聊天会话，
      // 让每个正在聊的人丢掉上下文 —— 用一个高代价操作去解决一个不存在的问题。
      runtime.config.image = normalized.image;
      // 开关状态变了就要重建工具集：注册表是启动时建的，不重建的话
      // 打开生图她也调不到 qq_generate_image，关掉之后工具又还留着。
      if ((normalized.image?.enabled === true) !== imageWasEnabled) {
        try { runtime.reregisterTools?.(); } catch (error) {
          runtime.logger?.warn?.('生图工具重注册失败：' + String(error?.message ?? error));
        }
        // B13：只重建工具集还不够。
        //
        // 会话在创建时就把 restrict 白名单和人格文案定死了：关掉生图后，
        // 已经在聊的会话人格里还写着「你可以拍照」，工具却已注销；
        // 打开生图后，旧会话的白名单里没有 qq_generate_image，人格也没提，
        // 她仍然拍不了。
        //
        // 这两者都没法原地改，只能让会话重建。代价是这个会话的上下文重来一次，
        // 但用户在改开关时本来就预期行为会变；比「改了没反应」好。
        try {
          const dropped = runtime.dropSessions?.() ?? 0;
          if (dropped) runtime.logger?.info?.('生图开关变化：已重建 ' + dropped + ' 个会话以应用新能力');
        } catch (error) {
          runtime.logger?.warn?.('重建会话失败：' + String(error?.message ?? error));
        }
      }
      // 表情包：runtime 每次收到图片都重新读 this.config.memes，
      // 直接替换即可。autoSend / autoCollect 这类开关不必重启。
      runtime.config.memes = normalized.memes;
      // 搜索：AnySearchClient 在构造时拷贝了 apiKey/timeoutMs，
      // 光换 config 不够，得同时写回实例字段，否则改了 key 仍然用旧的。
      runtime.config.search = normalized.search;
      if (runtime.search) {
        runtime.search.apiKey = String(normalized.search?.apiKey ?? '').trim();
        runtime.search.timeoutMs = normalized.search.timeoutMs;
      }
      // 天气：和搜索同理，WeatherClient 在构造时拷了 host/key/经纬度，
      // 光换 config 不够，得写回实例，否则改完 key 还在用旧的。
      runtime.config.weather = normalized.weather;
  // Steam：配置对象换掉之后，client 里的 apiKey / 缓存时间也要跟着换。
  // 不调 reconfigure 的话，面板上改了 Key 仍然用旧的，表现是「保存了但不生效」。
  const steamChanged = JSON.stringify(runtime.config.steam) !== JSON.stringify(normalized.steam);
  runtime.config.steam = normalized.steam;
  if (steamChanged) {
    try { runtime.steam?.reconfigure?.(normalized.steam); } catch { /* 热更新失败不影响保存 */ }
  }
      if (runtime.weather) {
        runtime.weather.apiHost = String(normalized.weather?.apiHost ?? '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
        runtime.weather.apiKey = String(normalized.weather?.apiKey ?? '').trim();
        runtime.weather.latitude = normalized.weather?.latitude;
        runtime.weather.longitude = normalized.weather?.longitude;
        runtime.weather.timeoutMs = normalized.weather?.timeoutMs;
      }
      // 分段间隔在每次发送时读取，直接替换即可即时生效。
      runtime.config.rate = normalized.rate;
      // The route is read when an agent is created, so a changed model must also
      // invalidate every cached agent -- otherwise the old model keeps answering.
      const routeChanged = JSON.stringify(normalized.route) !== JSON.stringify(runtime.config.route ?? {});
      runtime.config.route = normalized.route;
      // RateLimiter 在构造时拷贝了配额字段，热更新时一并刷新，否则改 globalGapMs 不生效。
      if (runtime.rate) Object.assign(runtime.rate, {
        globalGapMs: normalized.rate.globalGapMs,
        peerGapMs: normalized.rate.peerGapMs,
        maxPerMinute: normalized.rate.maxPerMinute,
      });
      if (intervalChanged && typeof runtime.armPollTimer === 'function') runtime.armPollTimer();
      if (routeChanged && typeof runtime.dropSessions === 'function') runtime.dropSessions();
      if (runtime.config.napcat) runtime.config.napcat.autoOpenLogin = normalized.napcat.autoOpenLogin;
      // sharedAgent 或 persona 变化也要 drop 会话。
      // sharedAgent：sessionId 格式变了，旧 agent 必须销毁。
      // persona：system prompt 在 setup 中注入，改了要重建 agent 才生效。
      const sharedAgentIs = normalized.reply?.sharedAgent === true;
      const personaIs = String(normalized.persona ?? "");
      const ownerHarnessToolsIs = normalized.ownerHarnessTools === true;
      if (sharedAgentIs !== sharedAgentWas || personaIs !== personaWas
        || ownerHarnessToolsIs !== ownerHarnessToolsWas) {
        try { runtime.dropSessions?.(); } catch (error) {
          runtime.logger?.warn?.("重建会话失败：" + String(error?.message ?? error));
        }
      }
      if (runtime.config.napcat) {
        runtime.config.napcat.autoInstall = normalized.napcat.autoInstall;
        runtime.config.napcat.maxRestarts = normalized.napcat.maxRestarts;
      }
    }

    return json(res, 200, { ok: true, hot, note: hot ? '已即时生效' : 'NapCat 相关改动需重载插件后生效' });
  }

  // Every model the Host can currently route, grouped by provider. The panel uses
  // this instead of a hard-coded list so a provider gaining or losing a model is
  // reflected without shipping a new plugin version.
  register(`${PREFIX}/models`, async (req, res) => {
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const llm = ctx.get?.('llm');
    if (!llm || typeof llm.listProviders !== 'function') {
      return json(res, 200, { ok: true, groups: [], failures: [], note: 'Host 未提供模型目录服务' });
    }
    const defaultSelection = (() => {
      try { return ctx.get?.('agentDefaultModel')?.currentSelection?.() ?? null; } catch { return null; }
    })();
    const groups = [];
    const failures = [];
    for (const provider of llm.listProviders()) {
      try {
        const models = await llm.listModels(provider.id);
        if (!models?.length) continue;
        groups.push({
          id: provider.id,
          name: provider.name ?? provider.id,
          models: models.map(m => ({ id: m.id, name: m.name ?? m.id, ...(m.description ? { description: m.description } : {}) })),
        });
      } catch (error) {
        failures.push({ id: provider.id, name: provider.name ?? provider.id, message: String(error?.message ?? error) });
      }
    }
    return json(res, 200, { ok: true, default: defaultSelection, groups, failures });
  });

  // ---- sticker library ---------------------------------------------------
  const memes = () => runtime?.memes;

  // ---- endocrine ---------------------------------------------------------
  register(`${PREFIX}/endocrine`, async (req, res) => {
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const endocrine = runtime?.endocrine;
    if (!endocrine) return json(res, 200, { ok: true, enabled: false, snapshot: null });
    await endocrine.init();
    return json(res, 200, await endocrine.panelState());
  });

  register(`${PREFIX}/endocrine/action`, async (req, res) => {
    if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const endocrine = runtime?.endocrine;
    if (!endocrine) return json(res, 400, { ok: false, error: '内分泌模块未启用' });
    let body;
    try { body = JSON.parse((await readBody(req)) || '{}'); }
    catch { return json(res, 400, { ok: false, error: '请求体不是合法 JSON' }); }
    const out = await endocrine.action(body);
    if (!out?.ok) return json(res, 400, out);
    return json(res, 200, await endocrine.panelState());
  });

  // ---- virtual life ------------------------------------------------------
  register(`${PREFIX}/life`, async (req, res) => {
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const life = runtime?.life;
    if (!life) return json(res, 200, { ok: true, enabled: false, snapshot: null });
    await life.init();
    return json(res, 200, { ok: true, enabled: true, snapshot: life.snapshot() });
  });

  // Conversations the user can turn proactive messaging on/off for. Built from the
  // archive so only chats that actually exist are offered.
  register(`${PREFIX}/life/targets`, async (req, res) => {
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    // POST 保存勾选结果；GET 返回可选项。之前只有 GET，勾选只改浏览器内存，
    // 重启就全丢，用户会以为「设置又失效了」。
    if (req.method === 'POST') {
      let body;
      try { body = JSON.parse((await readBody(req)) || '{}'); }
      catch { return json(res, 400, { ok: false, error: '请求体不是合法 JSON' }); }
      const list = Array.isArray(body.targets) ? body.targets : null;
      if (!list) return json(res, 400, { ok: false, error: 'targets 必须是数组' });
      const clean = list.map((entry) => {
        if (!entry || typeof entry !== 'object') return null;
        const kind = entry.kind === 'group' ? 'group' : entry.kind === 'private' ? 'private' : '';
        const peerId = String(entry.peerId ?? '').trim();
        if (!kind || !/^\d{5,12}$/.test(peerId)) return null;
        return { kind, peerId, enabled: entry.enabled !== false };
      }).filter(Boolean).slice(0, 200);
      // 和 /config 共用同一条写队列：两边都是「读全量改几字段写回全量」，
      // 不排队就会互相覆盖。
      return serializeWrite(async () => {
        const loaded = await loadRawOrTemplate();
        if (loaded.missing) {
          return json(res, 409, { ok: false, error: '还没有配置文件。请先在页面顶部填写登录 QQ 号，点「生成配置」。', missingConfig: true });
        }
        const raw = loaded.raw;
        raw.life = { ...(raw.life ?? {}), proactiveTargets: clean };
        let normalized;
        try { normalized = normalizeConfig(raw, configPath); }
        catch (error) { return json(res, 400, { ok: false, error: error.message }); }
        const { __path, ...persisted } = raw;
        await atomicWriteJson(configPath, JSON.stringify(persisted, null, 2) + '\n');
        // 运行中的实例立刻用上新列表，不必重启。
        if (runtime?.config) runtime.config.life = normalized.life;
        return json(res, 200, { ok: true, saved: clean.length });
      });
    }
    const life = runtime?.life;
    if (!life) return json(res, 200, { ok: true, enabled: false, conversations: [] });
    const { raw } = await loadRawOrTemplate();
    const configured = new Map(
      (raw.life?.proactiveTargets ?? []).map((t) => [t.kind + ':' + t.peerId, t.enabled !== false]),
    );
    const conversations = (runtime.store?.conversations?.() ?? [])
      .filter((c) => c.kind === 'private' || c.kind === 'group')
      .map((c) => {
        const key = c.kind + ':' + c.peerId;
        return {
          kind: c.kind,
          peerId: String(c.peerId),
          // 旧索引没有 lastAt：从 time（秒）换算，别让面板整列空白。
      lastAt: c.lastAt ?? (Number.isFinite(Number(c.time)) ? Number(c.time) * 1000 : null),
          // Only entries present in the saved list are targets at all.
          selected: configured.has(key),
          enabled: configured.get(key) === true,
        };
      })
      .sort((a, b) => (b.lastAt ?? 0) - (a.lastAt ?? 0))
      .slice(0, 200);
    return json(res, 200, { ok: true, enabled: true, conversations });
  });


  register(`${PREFIX}/life/action`, async (req, res) => {
    if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const life = runtime?.life;
    if (!life) return json(res, 400, { ok: false, error: '虚拟人生未启用' });
    await life.init();
    let body;
    try { body = JSON.parse((await readBody(req)) || '{}'); }
    catch { return json(res, 400, { ok: false, error: '请求体不是合法 JSON' }); }
    const action = String(body.action ?? '');
    try {
      if (action === 'generate') {
        if (!runtime?.lifeGenerator) return json(res, 400, { ok: false, error: '生成器未启用' });
        // Generation calls a model and can take a while; the panel shows a spinner.
        const result = await runtime.lifeGenerator.generate({ force: body.force === true });
        return json(res, 200, result.ok ? { ...result, snapshot: life.snapshot() } : result);
      }
      if (action === 'clear') {
        const snapshot = await life.reset();
        return json(res, 200, { ok: true, snapshot });
      }
      // 改完上限/离散度/间隔之后，今天的窗口还是按旧参数算的。
      // 这个操作清掉「已触发」记录，让窗口按当前参数重算，不用等到明天。
      if (action === 'reset-today') {
        const result = await life.resetToday();
        return json(res, 200, { ok: true, ...result, proactive: runtime.proactiveSnapshot?.() ?? null });
      }
      // 手动触发一次主动消息，用来验证「开关打开后到底会不会发」。
      // 平时它只由 60 秒轮询驱动，出问题时无法复现，只能等到下一个窗口。
      if (action === 'test-proactive') {
        if (runtime.config.life?.proactive !== true) {
          return json(res, 400, { ok: false, error: '主动消息没开启（life.proactive 不是 true）' });
        }
        if (!runtime.connected) {
          return json(res, 400, { ok: false, error: 'QQ 未连接，先看 qq_status' });
        }
        const before = { sentToday: life.sentCount(new Date()), lastSentAt: life.lastSentAt() };
        const result = await runtime.triggerProactiveForTest();
        const after = { sentToday: life.sentCount(new Date()), lastSentAt: life.lastSentAt() };
        return json(res, 200, { ok: result.ok !== false, ...result, before, after });
      }
      return json(res, 400, { ok: false, error: '未知操作：' + action });
    } catch (error) {
      return json(res, 400, { ok: false, error: String(error?.message ?? error) });
    }
  });

  register(`${PREFIX}/proactive/pause`, async (req, res) => {
    if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    let body;
    try { body = JSON.parse((await readBody(req)) || '{}'); }
    catch { return json(res, 400, { ok: false, error: '请求体不是合法 JSON' }); }
    return serializeWrite(async () => {
      const loaded = await loadRawOrTemplate();
      if (loaded.missing) {
        return json(res, 409, { ok: false, error: '还没有配置文件。请先在页面顶部填写登录 QQ 号，点「生成配置」。', missingConfig: true });
      }
      const raw = loaded.raw;
      const nextPaused = typeof body.paused === 'boolean' ? body.paused : !(raw.life?.proactivePaused === true);
      raw.life = { ...(raw.life ?? {}), proactivePaused: nextPaused };
      let normalized;
      try { normalized = normalizeConfig(raw, configPath); }
      catch (error) { return json(res, 400, { ok: false, error: error.message }); }
      const { __path, ...persisted } = raw;
      await atomicWriteJson(configPath, JSON.stringify(persisted, null, 2) + '\n');
      if (runtime?.config) runtime.config.life = normalized.life;
      return json(res, 200, { ok: true, paused: nextPaused, proactive: runtime?.proactiveSnapshot?.() ?? null });
    });
  });

  register(`${PREFIX}/recent-state`, async (req, res) => {
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const store = runtime?.recentState;
    if (!store) return json(res, 400, { ok: false, error: '近期小状态未启用' });
    await store.init();
    if (req.method === 'GET') {
      return json(res, 200, { ok: true, items: store.list({ status: 'all' }) });
    }
    if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });
    let body;
    try { body = JSON.parse((await readBody(req)) || '{}'); }
    catch { return json(res, 400, { ok: false, error: '请求体不是合法 JSON' }); }
    const action = String(body.action ?? 'add');
    if (action === 'quick') {
      const added = await store.addQuick(String(body.text ?? ''));
      return json(res, 200, { ok: true, added, items: store.list({ status: 'all' }) });
    }
    if (action === 'add') {
      const item = await store.add(body.item ?? body);
      if (!item) return json(res, 400, { ok: false, error: '标题或详情不能为空' });
      return json(res, 200, { ok: true, item, items: store.list({ status: 'all' }) });
    }
    if (action === 'update') {
      const item = await store.update(String(body.id ?? ''), body.patch ?? body);
      if (!item) return json(res, 404, { ok: false, error: '未找到该条动态' });
      return json(res, 200, { ok: true, item, items: store.list({ status: 'all' }) });
    }
    if (action === 'done') {
      const item = await store.update(String(body.id ?? ''), { status: 'done' });
      if (!item) return json(res, 404, { ok: false, error: '未找到该条动态' });
      return json(res, 200, { ok: true, item, items: store.list({ status: 'all' }) });
    }
    if (action === 'delete') {
      await store.remove(String(body.id ?? ''));
      return json(res, 200, { ok: true, items: store.list({ status: 'all' }) });
    }
    return json(res, 400, { ok: false, error: '未知操作：' + action });
  });

  register(`${PREFIX}/followups`, async (req, res) => {
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const store = runtime?.followups;
    if (!store) return json(res, 400, { ok: false, error: '未闭环话题未启用' });
    await store.init();
    if (req.method === 'GET') {
      return json(res, 200, { ok: true, items: store.list({ status: 'all' }) });
    }
    if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });
    let body;
    try { body = JSON.parse((await readBody(req)) || '{}'); }
    catch { return json(res, 400, { ok: false, error: '请求体不是合法 JSON' }); }
    const action = String(body.action ?? 'add');
    if (action === 'add') {
      const item = await store.add({
        personId: body.personId,
        kind: body.kind === 'group' ? 'group' : 'private',
        topic: body.topic,
        dueAt: body.dueAt || (Date.now() + (Number(body.afterHours) || 12) * 3600_000),
      });
      if (!item) return json(res, 400, { ok: false, error: 'QQ号和话题不能为空' });
      return json(res, 200, { ok: true, item, items: store.list({ status: 'all' }) });
    }
    if (action === 'resolve') {
      await store.markStatus(String(body.id ?? ''), 'resolved');
      return json(res, 200, { ok: true, items: store.list({ status: 'all' }) });
    }
    if (action === 'delete') {
      await store.remove(String(body.id ?? ''));
      return json(res, 200, { ok: true, items: store.list({ status: 'all' }) });
    }
    return json(res, 400, { ok: false, error: '未知操作：' + action });
  });

  // ---- 主动发动态 --------------------------------------------------------
  register(`${PREFIX}/qzone/proactive`, async (req, res) => {
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const state = runtime?.qzoneProactive;
    if (!state) return json(res, 200, { ok: true, enabled: false, snapshot: null });
    await state.init();
    const cfg = runtime.config.qzoneProactive ?? {};
    return json(res, 200, {
      ok: true,
      enabled: cfg.enabled === true,
      config: cfg,
      qzoneEnabled: runtime.config.qzone?.enabled !== false,
      snapshot: state.snapshot(cfg),
    });
  });

  register(`${PREFIX}/qzone/action`, async (req, res) => {
    if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const state = runtime?.qzoneProactive;
    if (!state) return json(res, 400, { ok: false, error: '动态调度未启用' });
    await state.init();
    let body;
    try { body = JSON.parse((await readBody(req)) || '{}'); }
    catch { return json(res, 400, { ok: false, error: '请求体不是合法 JSON' }); }

    const action = String(body.action ?? '');
    try {
      if (action === 'post') {
        if (runtime.config.qzone?.enabled === false) {
          return json(res, 400, { ok: false, error: 'QQ 空间功能未启用' });
        }
        if (state.pending) {
          return json(res, 409, { ok: false, error: '还有一条待确认的动态，请先等它完成或清空' });
        }
        const cfg = runtime.config.qzoneProactive ?? {};
        const text = String(body.text ?? '').trim() || await runtime.composeQzoneForPanel(cfg);
        if (!text) return json(res, 400, { ok: false, error: '生成内容为空，请重试或手动填写' });
        // B24：落盘必须在锁内。以前这里是「先 setPending 再调发布入口」，
        // 而锁只在发布入口里检查 —— 定时轮询正在写文案（还没 pending）时点
        // 「立即发」，手动文案会先被写下去，然后发布入口返回 busy，
        // 那条 pending 留在库里：要么被定时那一轮盖掉，要么下一轮被发出去。
        //
        // 结果值用这次发布的真实返回，不要读 history[0]：被服务端拒绝时
        // 只清待定项、不写历史，history[0] 会是上一条成功记录。
        const outcome = await runtime.postQzoneNow({
          text,
          slotId: 'manual-' + Date.now(),
        });
        // 忙 = 这次压根没发，也没有落盘。用 409 明确告诉面板稍后重试，
        // 不要返回 200 让它以为已经提交。
        if (outcome?.status === 'busy') {
          return json(res, 409, {
            ok: false,
            status: 'busy',
            error: outcome.message || '上一条动态还在发布中，稍后再试',
            snapshot: state.snapshot(cfg),
          });
        }
        const after = state.snapshot(cfg);
        return json(res, 200, {
          ok: true,
          status: outcome?.status ?? 'unknown',
          tid: outcome?.tid ?? '',
          text,
          detail: outcome?.message ?? '',
          retriable: outcome?.retriable === true,
          snapshot: after,
        });
      }
      if (action === 'clear') {
        const snapshot = await state.reset();
        return json(res, 200, { ok: true, snapshot });
      }
      return json(res, 400, { ok: false, error: '未知操作：' + action });
    } catch (error) {
      return json(res, 400, { ok: false, error: String(error?.message ?? error) });
    }
  });

  // ---- 情感与关系 --------------------------------------------------------
  register(`${PREFIX}/emotion`, async (req, res) => {
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const store = runtime?.emotion;
    if (!store) return json(res, 200, { ok: true, enabled: false, profiles: [], stats: null });
    await store.init();
    const cfg = runtime.config.emotion ?? {};
    return json(res, 200, {
      ok: true,
      enabled: cfg.enabled === true,
      config: cfg,
      stats: store.stats(),
      profiles: store.list({ limit: cfg.maxProfiles ?? 50 }),
    });
  });

  register(`${PREFIX}/emotion/action`, async (req, res) => {
    if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const store = runtime?.emotion;
    if (!store) return json(res, 400, { ok: false, error: '情感系统未启用' });
    await store.init();
    let body;
    try { body = JSON.parse((await readBody(req)) || '{}'); }
    catch { return json(res, 400, { ok: false, error: '请求体不是合法 JSON' }); }
    const action = String(body.action ?? '');
    const peerId = String(body.peerId ?? '').trim();
    try {
      if (action === 'reset') {
        if (!peerId) return json(res, 400, { ok: false, error: '缺少 peerId' });
        const key = store.keyFor({ peerId, kind: 'private' });
        const { state, stage } = await store.reset(key);
        return json(res, 200, { ok: true, favor: state.favor, intimacy: state.intimacy, stage: stage.stageName });
      }
      if (action === 'set') {
        if (!peerId) return json(res, 400, { ok: false, error: '缺少 peerId' });
        const patch = {};
        if (body.favor !== undefined) patch.favor = Math.round(Math.min(100, Math.max(-100, Number(body.favor) || 0)));
        if (body.intimacy !== undefined) patch.intimacy = Math.round(Math.min(100, Math.max(0, Number(body.intimacy) || 0)));
        if (body.attitude !== undefined) patch.attitude = String(body.attitude).slice(0, 40);
        if (body.relationship !== undefined) patch.relationship = String(body.relationship).slice(0, 60);
        if (!Object.keys(patch).length) return json(res, 400, { ok: false, error: '没有要修改的字段' });
        const key = store.keyFor({ peerId, kind: 'private' });
        const { state, stage } = await store.set(key, patch);
        return json(res, 200, { ok: true, favor: state.favor, intimacy: state.intimacy, stage: stage.stageName });
      }
      return json(res, 400, { ok: false, error: '未知操作：' + action });
    } catch (error) {
      return json(res, 400, { ok: false, error: String(error?.message ?? error) });
    }
  });

  // ---- Steam 绑定 --------------------------------------------------------
  // 绑定只在面板里做：谁能绑 = 谁能打开这个面板（本机 + 管理员私聊）。
  // 不给聊天工具开口子，是因为 SteamID 是公开信息 —— 群里任何人都能拿到
  // 别人的 ID 绑上来，然后她会对着 A 说「你在玩 B 的游戏」。
  register(`${PREFIX}/steam/bindings`, async (req, res) => {
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const store = runtime?.steamBindings;
    if (!store) return json(res, 200, { ok: true, people: [] });
    try {
      await store.init();
      const people = Object.entries(store.people ?? {}).map(([qq, raw]) => ({
        qq,
        bindings: store.list(qq).map((b) => ({
          steamId: b.steamId, nickname: b.nickname, boundAt: b.boundAt, source: b.source,
        })),
      }));
      return json(res, 200, { ok: true, people });
    } catch (error) {
      return json(res, 500, { ok: false, error: String(error?.message ?? error) });
    }
  });

  register(`${PREFIX}/steam/action`, async (req, res) => {
    if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const store = runtime?.steamBindings;
    if (!store) return json(res, 400, { ok: false, error: 'Steam 绑定表未初始化' });
    await store.init();
    let body;
    try { body = JSON.parse((await readBody(req)) || '{}'); }
    catch { return json(res, 400, { ok: false, error: '请求体不是合法 JSON' }); }
    const action = String(body.action ?? '');
    const qq = String(body.qq ?? '').trim();
    try {
      if (action === 'bind') {
        if (!qq) return json(res, 400, { ok: false, error: '缺少 QQ 号' });
        if (!/^\d{5,12}$/.test(qq)) return json(res, 400, { ok: false, error: 'QQ 号格式不对' });
        const result = await store.bind(qq, String(body.steamId ?? ''), {
          nickname: String(body.nickname ?? ''),
          source: 'panel',
        });
        if (!result.ok) return json(res, 400, { ok: false, error: result.reason });
        // 绑完顺手探一次，把真实 Steam 昵称带回来 —— 面板上能一眼看出
        // 「这个 ID 到底是谁」，而不是只有一串数字。
        let probed = null;
        try {
          const st = await runtime.steam?.probe(result.binding.steamId, {});
          if (st) {
            probed = { nickname: st.nickname, state: st.state, inGame: st.inGame || null };
            if (st.nickname && !result.binding.nickname) {
              await store.bind(qq, result.binding.steamId, { nickname: st.nickname, source: 'panel' });
            }
          }
        } catch (error) {
          probed = { error: String(error?.message ?? error) };
        }
        return json(res, 200, { ok: true, duplicate: Boolean(result.duplicate), probed });
      }
      if (action === 'unbind') {
        if (!qq) return json(res, 400, { ok: false, error: '缺少 QQ 号' });
        const result = await store.unbind(qq, String(body.steamId ?? ''));
        if (!result.ok) return json(res, 400, { ok: false, error: result.reason });
        return json(res, 200, { ok: true, removed: result.removed });
      }
      if (action === 'probe') {
        const steamId = String(body.steamId ?? '').trim();
        if (!/^\d{17}$/.test(steamId)) return json(res, 400, { ok: false, error: 'SteamID 必须是 17 位数字' });
        const st = await runtime.steam?.probe(steamId, {});
        if (!st) return json(res, 400, { ok: false, error: 'Steam 未启用或查询失败' });
        return json(res, 200, {
          ok: true,
          nickname: st.nickname,
          state: st.state,
          inGame: st.inGame || null,
          recentGames: (st.recentGames ?? []).map((g) => g.name),
        });
      }
      return json(res, 400, { ok: false, error: '未知操作：' + action });
    } catch (error) {
      return json(res, 400, { ok: false, error: String(error?.message ?? error) });
    }
  });

  // ---- 长期记忆 ----------------------------------------------------------
  register(`${PREFIX}/memory`, async (req, res) => {
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const store = runtime?.memory;
    if (!store) return json(res, 200, { ok: true, enabled: false, people: [] });
    await store.init();
    const cfg = runtime.config.memory ?? {};
    return json(res, 200, {
      ok: true,
      enabled: cfg.enabled === true,
      config: cfg,
      ...store.snapshot({ limit: 100 }),
    });
  });

  register(`${PREFIX}/memory/action`, async (req, res) => {
    if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const store = runtime?.memory;
    if (!store) return json(res, 400, { ok: false, error: '长期记忆未启用' });
    await store.init();
    let body;
    try { body = JSON.parse((await readBody(req)) || '{}'); }
    catch { return json(res, 400, { ok: false, error: '请求体不是合法 JSON' }); }
    const action = String(body.action ?? '');
    const personId = String(body.personId ?? '').trim();
    try {
      if (action === 'forget') {
        if (!personId || !body.memoryId) return json(res, 400, { ok: false, error: '缺少 personId 或 memoryId' });
        const ok = await store.forget(personId, String(body.memoryId));
        return json(res, 200, { ok, deleted: ok });
      }
      if (action === 'add') {
        if (!personId || !body.text) return json(res, 400, { ok: false, error: '缺少 personId 或 text' });
        const result = await store.remember(personId, {
          text: String(body.text).slice(0, 400),
          kind: body.kind === 'fact' ? 'fact' : 'event',
          importance: Number(body.importance) || 1,
          factKey: String(body.factKey ?? '').slice(0, 40),
        });
        return json(res, 200, { ok: Boolean(result), id: result?.entry?.id ?? '' });
      }
      return json(res, 400, { ok: false, error: '未知操作：' + action });
    } catch (error) {
      return json(res, 400, { ok: false, error: String(error?.message ?? error) });
    }
  });

  register(`${PREFIX}/memes`, async (req, res) => {
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const lib = memes();
    if (!lib) return json(res, 200, { ok: true, enabled: false, stats: null, entries: [], pending: [] });
    await lib.init();
    const url = new URL(req.url, 'http://127.0.0.1');
    const limit = Math.min(500, Math.max(1, Number(url.searchParams.get('limit')) || 120));
    const pick = (e) => ({
      id: e.id, width: e.width, height: e.height, mediaType: e.mediaType,
      description: e.description ?? '', tags: e.tags ?? [], emotions: e.emotions ?? [],
      note: e.note ?? '', source: e.source ?? '', uses: e.uses ?? 0,
      classified: Boolean(e.classifiedAt), addedAt: e.addedAt,
    });
    return json(res, 200, {
      ok: true,
      enabled: true,
      stats: lib.stats(),
      entries: lib.entries.slice(-limit).reverse().map(pick),
      pending: lib.pending.slice(-limit).reverse().map(pick),
    });
  });

  register(`${PREFIX}/memes/action`, async (req, res) => {
    if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const lib = memes();
    if (!lib) return json(res, 400, { ok: false, error: '表情包图库未启用' });
    await lib.init();
    let body;
    try { body = JSON.parse((await readBody(req)) || '{}'); }
    catch { return json(res, 400, { ok: false, error: '请求体不是合法 JSON' }); }
    const action = String(body.action ?? '');
    try {
      if (action === 'approve') return json(res, 200, await lib.approve(String(body.id ?? '')));
      if (action === 'reject') return json(res, 200, await lib.reject(String(body.id ?? '')));
      if (action === 'remove') return json(res, 200, await lib.remove(String(body.id ?? '')));
      if (action === 'import') {
        if (typeof body.folder !== 'string' || !body.folder.trim() || body.folder.includes('\0')) {
          return json(res, 400, { ok: false, error: '导入目录路径不合法' });
        }
        const folderPath = resolve(body.folder.trim());
        let folderStat;
        try { folderStat = await stat(folderPath); }
        catch { return json(res, 400, { ok: false, error: '导入目录不存在或不可访问' }); }
        if (!folderStat.isDirectory()) {
          return json(res, 400, { ok: false, error: '导入路径不是目录' });
        }
        return json(res, 200, await lib.importFolder(folderPath, { note: String(body.note ?? '') }));
      }
      if (action === 'classify') {
        if (!runtime?.classifier) return json(res, 400, { ok: false, error: '分类器未启用' });
        return json(res, 200, await runtime.classifier.runOnce({ max: Math.min(40, Math.max(1, Number(body.max) || 8)) }));
      }
      return json(res, 400, { ok: false, error: '未知操作：' + action });
    } catch (error) {
      return json(res, 400, { ok: false, error: String(error?.message ?? error) });
    }
  });

  // One image, so the panel can show what is in the library without base64 blobs
  // inside the JSON listing.
  register(`${PREFIX}/memes/image`, async (req, res) => {
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const lib = memes();
    if (!lib) return json(res, 404, { ok: false, error: '表情包图库未启用' });
    await lib.init();
    const url = new URL(req.url, 'http://127.0.0.1');
    const id = String(url.searchParams.get('id') ?? '');
    const pending = url.searchParams.get('pending') === '1';
    const entry = (pending ? lib.pending : lib.entries).find((e) => e.id === id);
    if (!entry) return json(res, 404, { ok: false, error: '找不到这张图' });
    try {
      const bytes = await lib.bytesOf(entry, { pending });
      res.writeHead(200, { 'Content-Type': entry.mediaType, 'Cache-Control': 'max-age=3600', 'X-Content-Type-Options': 'nosniff' });
      res.end(bytes);
    } catch (error) {
      return json(res, 404, { ok: false, error: String(error?.message ?? error) });
    }
  });

  register(`${PREFIX}/napcat/open`, async (req, res) => {
    if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const { raw } = await loadRawOrTemplate();
    const port = raw.napcat?.webuiPort ?? 6099;
    let opened = false;
    // webuiToken 必须一起传：缺了它浏览器会打开 ?token=undefined，
    // NapCat 的 WebUI 直接拒绝登录，用户看到的是「点了没反应」。
    try {
      const { openLoginBrowser } = await import('./napcat.mjs');
      await openLoginBrowser({ napcat: { webuiPort: port, webuiToken: raw.napcat?.webuiToken ?? '' } });
      opened = true;
    }
    catch { opened = false; }
    return json(res, 200, { ok: true, url: webuiUrl(raw), opened });
  });

  register(`${PREFIX}/roster`, async (req, res) => {
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const cm = ctx.get?.('clientModules');
    if (!cm) return json(res, 200, { ok: false, error: 'clientModules service unavailable' });
    let graph = null;
    try { graph = cm.graph?.() ?? null; } catch (error) { graph = { error: String(error?.message ?? error) }; }
    let path = null;
    try { path = cm.clientPath?.('dsh-qq-access') ?? null; } catch (error) { path = { error: String(error?.message ?? error) }; }
    const rows = Array.isArray(graph) ? graph.filter((row) => JSON.stringify(row).includes('qq-access')) : null;
    return json(res, 200, {
      ok: true,
      clientPath: path,
      graphType: Array.isArray(graph) ? 'array' : typeof graph,
      graphSize: Array.isArray(graph) ? graph.length : null,
      qqAccessRows: rows,
    });
  });

  // 某一个模型支持哪些推理档位。和 /models 分开是因为它要对每个模型问一次
  // resolveModelInfo；面板只看用户当前选中的那一组，没必要一次问完 38 个。
  register(`${PREFIX}/model-reasoning`, async (req, res) => {
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const url = new URL(req.url, 'http://127.0.0.1');
    const provider = String(url.searchParams.get('provider') ?? '').trim();
    const model = String(url.searchParams.get('model') ?? '').trim();
    const empty = { ok: true, efforts: [], defaultEffort: null };
    if (!provider || !model) return json(res, 200, empty);
    const llm = ctx.get?.('llm');
    if (!llm || typeof llm.resolveModelInfo !== 'function') {
      return json(res, 200, { ...empty, note: 'Host 未提供模型详情服务' });
    }
    try {
      const info = await llm.resolveModelInfo(provider, model);
      const reasoning = info?.reasoning;
      // 没有 reasoning 段就是这个模型根本不给调，面板要能说出这一点，
      // 而不是显示一个空下拉框让人以为加载失败。
      if (!reasoning) return json(res, 200, { ...empty, supported: false });
      return json(res, 200, {
        ok: true,
        supported: true,
        efforts: (reasoning.efforts ?? []).map((effort) => ({
          id: String(effort.id),
          name: effort.name ?? String(effort.id),
          ...(effort.description ? { description: effort.description } : {}),
        })),
        defaultEffort: reasoning.defaultEffort === undefined || reasoning.defaultEffort === null
          ? null
          : String(reasoning.defaultEffort),
      });
    } catch (error) {
      return json(res, 200, { ...empty, ok: false, error: String(error?.message ?? error) });
    }
  });

  register(`${PREFIX}/reload-hint`, async (req, res) => {
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    return json(res, 200, { ok: true, hint: 'NapCat 模式/端口、人格与范围之外的持久化项，重载插件后生效' });
  });

  register(`${PREFIX}/update/status`, async (req, res) => {
    if (req.method !== 'GET') return json(res, 405, { ok: false, error: 'method_not_allowed' });
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const u = getUpdater();
    if (!u) return json(res, 200, { ok: true, available: false });
    return json(res, 200, { ok: true, available: true, ...(await u.status()) });
  });

  register(`${PREFIX}/update/check`, async (req, res) => {
    if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const u = getUpdater();
    if (!u) return json(res, 400, { ok: false, error: '热更新未启用' });
    const result = await u.checkForUpdate();
    return json(res, 200, { ok: true, ...result });
  });

  let updateInFlight = false;
  const ALLOWED_UPDATE_ORIGINS = ['https://github.com', 'https://api.github.com', 'https://objects.githubusercontent.com', 'https://codeload.github.com'];

  register(`${PREFIX}/update/apply`, async (req, res) => {
    if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const u = getUpdater();
    if (!u) return json(res, 400, { ok: false, error: '热更新未启用' });
    if (updateInFlight) return json(res, 409, { ok: false, error: '已有更新、回滚或重载任务正在进行中' });
    let body = {};
    try { body = JSON.parse((await readBody(req)) || '{}'); }
    catch { return json(res, 400, { ok: false, error: '请求体不是有效 JSON' }); }
    if (updateInFlight) return json(res, 409, { ok: false, error: '已有更新、回滚或重载任务正在进行中' });
    const version = String(body.version ?? '').trim();
    if (!/^[0-9A-Za-z][0-9A-Za-z._-]{0,39}$/.test(version)) {
      return json(res, 400, { ok: false, error: '目标版本号格式不合法' });
    }
    if (body.tarballPath !== undefined && body.tarballPath !== null && String(body.tarballPath).trim() !== '') {
      return json(res, 400, { ok: false, error: '不允许指定本地 tarballPath' });
    }
    const assetUrl = String(body.assetUrl ?? '').trim();
    if (!assetUrl) return json(res, 400, { ok: false, error: '缺少更新包下载地址' });
    let parsedAssetUrl;
    try { parsedAssetUrl = new URL(assetUrl); }
    catch { return json(res, 400, { ok: false, error: '更新包下载地址不是合法 URL' }); }
    const repoOk = (
      (parsedAssetUrl.origin === 'https://github.com' && parsedAssetUrl.pathname.startsWith('/Applepinea/dsh-qq-access/'))
      || (parsedAssetUrl.origin === 'https://codeload.github.com' && parsedAssetUrl.pathname.startsWith('/Applepinea/dsh-qq-access/'))
      || (parsedAssetUrl.origin === 'https://api.github.com' && parsedAssetUrl.pathname.startsWith('/repos/Applepinea/dsh-qq-access/'))
    );
    if (parsedAssetUrl.protocol !== 'https:' || parsedAssetUrl.username || parsedAssetUrl.password || !ALLOWED_UPDATE_ORIGINS.includes(parsedAssetUrl.origin) || !repoOk) {
      return json(res, 400, { ok: false, error: '更新包下载地址仅允许本插件 GitHub 仓库的 HTTPS 源' });
    }
    updateInFlight = true;
    try {
      const tarballPath = await u.downloadTarball(parsedAssetUrl.href, version);
      const entry = await u.installFromTarball(tarballPath, version);
      // 先把响应发回去或等切换完成：由于 switchVersion 会先停旧 UI 再启新 UI，
      // 这里直接 await switchVersion，在 finally 之后若响应未结束就返回结果。
      const result = await u.switchVersion(entry, { version, keepNapcat: true });
      return json(res, 200, result);
    } finally {
      updateInFlight = false;
    }
  });

  register(`${PREFIX}/update/rollback`, async (req, res) => {
    if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const u = getUpdater();
    if (!u) return json(res, 400, { ok: false, error: '热更新未启用' });
    if (updateInFlight) return json(res, 409, { ok: false, error: '已有更新、回滚或重载任务正在进行中' });
    updateInFlight = true;
    try {
      const result = await u.rollback({ keepNapcat: true });
      return json(res, 200, result);
    } finally {
      updateInFlight = false;
    }
  });

  register(`${PREFIX}/update/reload`, async (req, res) => {
    if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });
    if (!trusted(req)) return json(res, 403, { ok: false, error: '不受信任的访问来源' });
    const u = getUpdater();
    if (!u) return json(res, 400, { ok: false, error: '热更新未启用' });
    if (updateInFlight) return json(res, 409, { ok: false, error: '已有更新、回滚或重载任务正在进行中' });
    updateInFlight = true;
    try {
      const result = await u.reload({ keepNapcat: true });
      return json(res, 200, result);
    } finally {
      updateInFlight = false;
    }
  });

  return () => { for (const dispose of disposers) { try { dispose?.(); } catch {} } };
}

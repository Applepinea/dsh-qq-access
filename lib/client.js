window.__ModuleLoader__.load({
  id: "dsh-qq-access",
  factory: (require) => {
    const module = { exports: {} };
    const exports = module.exports;
    const React = require("react");
    const { createElement: h, useCallback, useEffect, useState } = React;

    const API = "/dsh-qq/api";
    // 统一的请求小助手：新加的「暂停主动 / 近期小状态完结删除」按钮都走它。
    // v2 里这几处只写了 api(...) 却从没定义过这个函数，一点按钮就 ReferenceError。
    const api = async (path, options = {}) => {
      const res = await fetch(API + path, {
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        ...options,
      });
      const text = await res.text();
      let data = null;
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          throw new Error("接口返回了无效的 JSON（HTTP " + res.status + "）");
        }
      }
      if (!res.ok) {
        const msg = (data && (data.error || data.message)) || ("请求失败（HTTP " + res.status + "）");
        throw new Error(String(msg));
      }
      return data ?? {};
    };
    // 项目主页。只放图标按钮，不在界面上明文显示链接。
    const REPO_URL = "https://github.com/Applepinea/dsh-qq-access";
    const CSS_ID = "dsh-qq-access/panel-v5.css";
    const CSS = [
      ".qqa{max-width:780px;display:flex;flex-direction:column;gap:14px;color:var(--dsw-alias-label-primary);height:100%;max-height:min(100%, calc(100vh - 88px));min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-gutter:stable;scrollbar-width:thin;padding-right:8px;box-sizing:border-box}",
      ".qqa::-webkit-scrollbar{width:10px}",
      ".qqa::-webkit-scrollbar-thumb{background:rgba(127,127,127,.35);border-radius:999px;border:3px solid transparent;background-clip:content-box}",
      ".qqa::-webkit-scrollbar-thumb:hover{background:rgba(127,127,127,.55);background-clip:content-box}",
      ".qqa::-webkit-scrollbar-track{background:transparent}",
      ".qqa h2{margin:0;font-size:16px;font-weight:500;line-height:24px}",
      ".qqa .sub{color:var(--dsw-alias-label-tertiary);font-size:12.5px;line-height:19px;margin:0}",
            ".qqa .sec-head{font-size:12px;font-weight:600;letter-spacing:.04em;color:var(--dsw-alias-label-tertiary);padding:10px 4px 2px;margin-top:6px;border-bottom:1px solid var(--dsw-alias-border-l2);scroll-margin-top:104px}",
      ".qqa .card{scroll-margin-top:104px}",
      ".qqa .card{border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;padding:14px 16px;display:flex;flex-direction:column;gap:0}",
      ".qqa .cardT{font-size:13px;font-weight:600;line-height:20px;display:flex;align-items:center;gap:8px;padding-bottom:8px}",
      ".qqa .row{display:flex;justify-content:space-between;align-items:center;gap:10px 16px;flex-wrap:wrap;padding:9px 0}",
      ".qqa .card>.row{border-bottom:.5px solid var(--dsw-alias-border-l2)}",
      ".qqa .card>.row:last-child{border-bottom:none;padding-bottom:2px}",
      ".qqa .row>div:first-child{flex:1;min-width:180px}",
      ".qqa .lbl{font-size:13px;line-height:19px}",
      ".qqa .hint{color:var(--dsw-alias-label-tertiary);font-size:11.5px;line-height:17px;margin-top:3px}",
      ".qqa input[type=text],.qqa input[type=number],.qqa select,.qqa textarea{background:transparent;border:1px solid var(--dsw-alias-border-l2);border-radius:6px;color:var(--dsw-alias-label-primary);font-size:12.5px;padding:5px 8px;outline:none;font-family:inherit;transition:border-color .15s ease,box-shadow .15s ease}",
      ".qqa input[type=text]:focus-visible,.qqa input[type=number]:focus-visible,.qqa select:focus-visible,.qqa textarea:focus-visible{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px rgba(127,127,127,.18)}",
      ".qqa input[type=text],.qqa select{height:28px;min-width:190px}",
      ".qqa select{color-scheme:dark light}",
      ".qqa select option,.qqa select optgroup{background-color:var(--dsw-alias-bg-layer-2,#1f1f24);color:var(--dsw-alias-label-primary,#f3f4f6)}",
      ".qqa input[type=number]{height:28px;min-width:84px;width:104px;text-align:right}",
      ".qqa textarea{width:100%;min-height:110px;line-height:18px;resize:vertical;margin-top:6px;box-sizing:border-box}",
      ".qqa button{background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary-foreground,#fff);border:none;border-radius:6px;font-size:12.5px;height:30px;padding:0 12px;cursor:pointer;transition:opacity .15s ease,background-color .15s ease,border-color .15s ease}",
      ".qqa button:hover:not(:disabled){opacity:.9}",
      ".qqa button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}",
      ".qqa button.primary{background:var(--dsw-alias-brand-primary,rgba(127,127,127,.28));color:var(--dsw-alias-label-primary-foreground,#fff);font-weight:600}",
      ".qqa button.ghost{background:rgba(127,127,127,.06);border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary)}",
      ".qqa button.ghost:hover:not(:disabled){background:rgba(127,127,127,.1);opacity:1}",
      // 纯图标按钮：正方形、无文字。和 ghost 一样的外观，只是宽度收窄。
      ".qqa button.icon{width:30px;padding:0;display:inline-flex;align-items:center;justify-content:center}",
      ".qqa button.icon svg{display:block}",
      ".qqa button:disabled{opacity:.5;cursor:default}",
      ".qqa .topbar{position:sticky;top:0;z-index:20;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:8px 10px;border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:rgba(127,127,127,.10);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 2px 12px rgba(0,0,0,.18)}",
      ".qqa .tabbtn{display:inline-flex;align-items:center;gap:5px;padding:0 10px;height:28px;font-size:12.5px;border-radius:7px}",
      ".qqa .tabdot{width:6px;height:6px;border-radius:999px;background:#d97706;display:inline-block}",
      ".qqa .tabcnt{font-size:10.5px;line-height:14px;padding:0 5px;border-radius:999px;background:rgba(127,127,127,.18);color:inherit}",
      ".qqa .quicknav.sticky.navstack{flex-direction:column;align-items:stretch;gap:6px}",
      ".qqa .navstack-top{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}",
      ".qqa .subnav{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;padding:6px 0 0;border-top:.5px solid var(--dsw-alias-border-l2)}",
      ".qqa .subnav a.active{background:rgba(127,127,127,.20);color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-brand-primary,#3b82f6);font-weight:500}",
      ".qqa .setup-steps{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:8px 10px;border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:rgba(127,127,127,.06)}",
      ".qqa .setup-step{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:var(--dsw-alias-label-tertiary);padding:2px 8px;border-radius:999px}",
      ".qqa .setup-step.cur{color:var(--dsw-alias-label-primary);background:rgba(59,130,246,.16);border:.5px solid rgba(59,130,246,.45);font-weight:600}",
      ".qqa .setup-step.done{color:var(--dsw-alias-label-secondary)}",
      ".qqa details.trouble{border:.5px solid var(--dsw-alias-border-l2);border-radius:8px;background:rgba(127,127,127,.06);padding:8px 12px;font-size:12.5px;line-height:1.75}",
      ".qqa details.trouble summary{cursor:pointer;font-weight:600;color:var(--dsw-alias-label-secondary);user-select:none}",
      ".qqa .subnav a{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px;text-decoration:none;padding:2px 8px;border-radius:999px;border:.5px solid var(--dsw-alias-border-l2);white-space:nowrap;transition:background-color .15s ease,color .15s ease}",
            ".qqa .mode-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0 4px}",
      "@media (max-width:600px){.qqa .mode-grid{grid-template-columns:1fr}}",
      ".qqa .mode-box{border:1px solid var(--dsw-alias-border-l2);border-radius:9px;padding:11px 12px;background:rgba(127,127,127,.04);display:flex;flex-direction:column;gap:6px;transition:border-color .15s ease,background-color .15s ease}",
      ".qqa .mode-box.on{border-color:var(--dsw-alias-brand-primary,#3b82f6);background:rgba(59,130,246,.12)}",
      ".qqa .mode-top{display:flex;align-items:center;justify-content:space-between;gap:8px}",
      ".qqa .mode-title{font-size:13px;font-weight:600}",
      ".qqa .subsec{margin-top:10px;border:.5px solid var(--dsw-alias-border-l2);border-radius:9px;background:rgba(127,127,127,.03);padding:2px 12px}",
      ".qqa .subsec-head{display:flex;align-items:center;justify-content:space-between;padding:9px 0;font-size:12.5px;font-weight:600;color:var(--dsw-alias-label-secondary);cursor:pointer;user-select:none}",
      ".qqa .subsec-head .tag{font-weight:400;font-size:11px;color:var(--dsw-alias-label-tertiary);margin-left:6px}",
      ".qqa .subsec-body{border-top:.5px solid var(--dsw-alias-border-l2);padding-bottom:6px}",
      ".qqa .subsec-body>.row{border-bottom:.5px solid var(--dsw-alias-border-l2)}",
      ".qqa .subsec-body>.row:last-child{border-bottom:none}",
      ".qqa .warnbar{margin:8px 0 2px;padding:8px 10px;border-radius:8px;font-size:12px;background:rgba(245,158,11,.14);border:1px solid rgba(245,158,11,.3);color:#fcd34d}",
      ".qqa .subnav a:hover{background:rgba(127,127,127,.12);color:var(--dsw-alias-label-primary)}",

      ".qqa .badge{font-size:11px;line-height:16px;padding:1px 8px;border-radius:999px;background:rgba(127,127,127,.15);color:var(--dsw-alias-label-secondary)}",
      ".qqa .ok{background:rgba(46,160,67,.16);color:var(--dsw-alias-label-primary)}",
      ".qqa .bad{background:rgba(220,53,69,.16);color:var(--dsw-alias-label-primary)}",
      ".qqa .msg{font-size:12px;line-height:18px;white-space:pre-line}",
      ".qqa .msg.err{color:var(--dsw-alias-state-error-primary)}",
      ".qqa .sw{display:inline-flex;align-items:center;gap:6px;font-size:12.5px}",
      ".qqa .quicknav{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;padding:8px 10px;border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:rgba(127,127,127,.05)}",
      ".qqa .quicknav a{color:var(--dsw-alias-link,var(--dsw-alias-brand-primary));font-size:12px;line-height:18px;text-decoration:none;padding:2px 6px;border-radius:6px;white-space:nowrap}",
      ".qqa .quicknav a:hover{background:rgba(127,127,127,.12);text-decoration:underline}",
      // 15 个链接平铺成一片时，找「生图」得一个一个念。按语义分成四组小胶囊，
      // 每组前有 2 个字的组名，眼睛先跳到组再找条目，比线性扫快。
      ".qqa .quicknav .qngrp{display:inline-flex;flex-wrap:wrap;align-items:center;gap:0 2px;padding:1px 7px 1px 8px;border-radius:8px;background:rgba(127,127,127,.055)}",
      ".qqa .quicknav .qng{font-size:11px;line-height:18px;color:var(--dsw-alias-label-tertiary);margin-right:3px;user-select:none}",
      ".qqa .quicknav .qnlbl{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);margin-right:2px}",
      // UI 优化：跳转条吸顶。面板有 18 张卡片，滚到中间时原来那条已经看不见了，
      // 想跳到另一张卡只能先滚回顶部。sticky 在 .qqa 这个滚动容器里生效，不需要 JS。
      ".qqa .quicknav.sticky{position:sticky;top:0;z-index:20;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:8px 10px;border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:rgba(127,127,127,.10);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 2px 12px rgba(0,0,0,.18)}",
      // 吸底保存条：只在页尾那一条，滚到任何位置都贴着底边。
      // 原来保存按钮只在最上和最下，改中间的设置时两个都不在视野里，很容易改完忘了存。
      ".qqa .savebar{position:sticky;bottom:0;z-index:16;display:flex;align-items:center;gap:10px;padding:8px 10px;border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:rgba(127,127,127,.12);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 -2px 12px rgba(0,0,0,.18)}",
      ".qqa .savebar .grow{flex:1;min-width:0}",
      // 卡片折叠按钮：放在标题行右端，纯图标。
      ".qqa .cardT button.fold{margin-left:auto;background:transparent;border:none;color:var(--dsw-alias-label-tertiary);height:22px;width:22px;padding:0;display:inline-flex;align-items:center;justify-content:center;border-radius:5px}",
      ".qqa .cardT button.fold:hover{background:rgba(127,127,127,.14);color:var(--dsw-alias-label-primary)}",
      // 折叠后卡片只剩标题一行，加个浅底把「它被收起来了」和「它是空卡片」区分开。
      ".qqa .card.folded>.cardT{opacity:.75}",
      ".qqa .card.folded{padding:10px 16px;gap:0}",
    ].join("");

    function ensureCss() {
      for (const oldId of ["dsh-qq-access/panel.css", "dsh-qq-access/panel-v2.css", "dsh-qq-access/panel-v3.css", "dsh-qq-access/panel-v4.css"]) {
        const legacy = document.getElementById(oldId);
        if (legacy && legacy.parentNode) legacy.parentNode.removeChild(legacy);
      }
      let el = document.getElementById(CSS_ID);
      if (!el) {
        el = document.createElement("style");
        el.id = CSS_ID;
        document.head.appendChild(el);
      }
      if (el.textContent !== CSS) el.textContent = CSS;
    }

    const splitIds = (value) => String(value ?? "").split(/[,\s]+/).map((x) => x.trim()).filter(Boolean);

    const CARD_IDS = {
      "模型": "card-model", "自动回复": "card-reply", "回复范围": "card-access",
      "虚拟人生": "card-life", "主动发动态": "card-qzone", "情感与关系": "card-emotion", "内分泌": "card-endocrine",
      "长期记忆": "card-memory", "表情包": "card-memes", "回复节奏": "card-rate",
      "Steam": "card-steam", "生图": "card-image", "人格设定": "card-persona",
      "归档": "card-archive", "链接解析": "card-link", "NapCat": "card-napcat",
      "主动消息": "card-proactive", "近期小状态（模型自动维护）": "card-recent-state",
    };
    function Card(props) {
      // UI 优化：按标题自动分配锚点 id，调用处写法不变（面板测试按源码文本校验）。
      const domId = props.id || CARD_IDS[props.title];
      // 18 张设置卡片平铺时一屏放不下一张半，想翻到「生图」要滚很久，所以可折叠。
      //
      // 只有拿到稳定 domId 的卡片才给折叠按钮。引导屏那几张（「接下来」「NapCat 状态」
      // 「配置教程」「管理员」）标题是动态的或没登记，domId 是 undefined —— 它们本来就
      // 要求全文可见，折叠是干扰；而且共用同一个 undefined 键会让折叠状态互相串台。
      //
      // useState 无条件调用：Hook 数量必须恒定，即使这张卡不允许折叠。
      const foldable = Boolean(domId);
      const [foldedRaw, setFolded] = useState(() => {
        if (!foldable) return false;
        try { return window.localStorage.getItem("qqa.fold." + domId) === "1"; } catch (e) { return false; }
      });
      const folded = foldable && foldedRaw;
      const toggleFold = () => {
        if (!foldable) return;
        setFolded((v) => {
          const next = !v;
          try { window.localStorage.setItem("qqa.fold." + domId, next ? "1" : "0"); } catch (e) { /* 隐私模式下不可写 */ }
          return next;
        });
      };
      return h("div", { className: "card" + (folded ? " folded" : ""), id: domId },
        h("div", { className: "cardT" },
          props.title,
          foldable ? h("button", {
            className: "fold", type: "button",
            title: folded ? "展开" : "折叠",
            "aria-label": folded ? "展开" : "折叠",
            "aria-expanded": folded ? "false" : "true",
            onClick: toggleFold,
          }, folded ? "▸" : "▾") : null,
        ),
        folded ? null : props.children,
      );
    }

    function Switch(props) {
      return h("label", { className: "sw" },
        h("input", { type: "checkbox", checked: Boolean(props.checked), onChange: (e) => props.onChange(e.target.checked), disabled: props.disabled }),
        h("span", null, props.checked ? "已开启" : "已关闭"));
    }


    // 常见城市的大致经纬度（市区级，误差几公里完全够用）。
    // 唯一用途是交叉校验：面板里「城市」和经纬度有没有明显打架。
    // 之前城市名被默认值覆盖过而经纬度没动，界面上看不出任何异常，
    // 只能等查回来的天气不对才发现地点错了。
    const CITY_POINTS = {
      杭州: [30.27, 120.16], 上海: [31.23, 121.47], 北京: [39.90, 116.41],
      广州: [23.13, 113.26], 深圳: [22.54, 114.06], 成都: [30.57, 104.07],
      重庆: [29.56, 106.55], 南京: [32.06, 118.80], 武汉: [30.59, 114.31],
      西安: [34.34, 108.94], 厦门: [24.48, 118.09], 天津: [39.13, 117.20],
      苏州: [31.30, 120.58], 青岛: [36.07, 120.38], 长沙: [28.23, 112.94],
      合肥: [31.82, 117.23], 郑州: [34.75, 113.63], 沈阳: [41.81, 123.43],
      哈尔滨: [45.80, 126.53], 昆明: [25.04, 102.72], 福州: [26.07, 119.30],
      宁波: [29.87, 121.55], 无锡: [31.49, 120.31], 温州: [27.99, 120.70],
      南昌: [28.68, 115.86], 贵阳: [26.65, 106.63], 兰州: [36.06, 103.83],
      济南: [36.65, 117.12], 大连: [38.91, 121.61], 太原: [37.87, 112.55],
      香港: [22.32, 114.17], 台北: [25.03, 121.56], 澳门: [22.19, 113.54],
      华盛顿: [38.90, -77.04], 纽约: [40.71, -74.01], 洛杉矶: [34.05, -118.24],
      旧金山: [37.77, -122.42], 西雅图: [47.61, -122.33],
      伦敦: [51.51, -0.13], 巴黎: [48.86, 2.35], 柏林: [52.52, 13.40],
      东京: [35.68, 139.69], 大阪: [34.69, 135.50], 首尔: [37.57, 126.98],
      新加坡: [1.35, 103.82], 吉隆坡: [3.14, 101.69], 曼谷: [13.76, 100.50],
      悉尼: [-33.87, 151.21], 墨尔本: [-37.81, 144.96],
    };

    function haversineKm(lat1, lon1, lat2, lon2) {
      const rad = Math.PI / 180;
      const dLat = (lat2 - lat1) * rad;
      const dLon = (lon2 - lon1) * rad;
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
      return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
    }

    // 返回 { km } = 明显对不上；返回 null = 没法判断（城市不在表里，或经纬度不是数字）。
    function cityDistanceWarning(city, lat, lon) {
      const point = CITY_POINTS[String(city ?? "").trim()];
      if (!point) return null;
      // Number("") 是 0，会被当成合法坐标，所以空串要先挡掉。
      if (String(lat ?? "").trim() === "" || String(lon ?? "").trim() === "") return null;
      const la = Number(lat);
      const lo = Number(lon);
      if (!Number.isFinite(la) || !Number.isFinite(lo)) return null;
      if (la < -90 || la > 90 || lo < -180 || lo > 180) return null;
      const km = haversineKm(la, lo, point[0], point[1]);
      return km > 200 ? { km: Math.round(km) } : null;
    }

    // 首次配置 4 步进度条（无状态纯展示，不占 QqPanel hook 槽位）。
    function SetupSteps(props) {
      const current = Number(props.current) || 1;
      const items = ["1. 生成配置", "2. 重启并下载", "3. 扫码登录", "4. 启用插件"];
      return h("div", { className: "setup-steps", "aria-label": "首次配置进度" },
        items.map((label, idx) => {
          const step = idx + 1;
          const cls = "setup-step" + (step < current ? " done" : (step === current ? " cur" : ""));
          return h("span", { key: label, className: cls }, (step < current ? "✓ " : "") + label);
        }),
      );
    }

    // 独立子组件：扫码完成后的「立即热重载生效」按钮（避免改动 QqPanel 的 useState 顺序）。
    function HotReloadButton(props) {
      const [busy, setBusy] = useState(false);
      const [err, setErr] = useState("");
      const onReload = async () => {
        setBusy(true); setErr("");
        try {
          const data = await api("/update/reload", { method: "POST" });
          if (!data || !data.ok) throw new Error((data && data.error) || "热重载失败");
          if (typeof props.onDone === "function") await props.onDone();
        } catch (e) {
          setErr(String((e && e.message) || e));
        } finally {
          setBusy(false);
        }
      };
      return h("div", { style: { display: "flex", flexDirection: "column", gap: "6px" } },
        h("div", null,
          h("button", { className: "primary", onClick: onReload, disabled: busy }, busy ? "正在重载…" : "立即重载生效（免重启 DSH）"),
        ),
        err ? h("div", { className: "msg err" }, "热重载未成功：" + err + "（仍可按下方步骤重启 DSH 生效）") : null,
      );
    }

    // 独立子组件：管理热更新状态与按钮，避免改动 QqPanel 的 useState 顺序。
    function HotUpdateBar() {
      const [info, setInfo] = useState(null);
      const [check, setCheck] = useState(null);
      const [busy, setBusy] = useState(false);
      const [note, setNote] = useState("");
      const [err, setErr] = useState("");

      const refresh = useCallback(async () => {
        try {
          const data = await api("/update/status");
          if (data && data.ok && data.available) {
            setInfo(data);
            if (data.lastCheck) setCheck(data.lastCheck);
          }
        } catch (e) { /* 忽略静默拉取失败 */ }
      }, []);

      useEffect(() => { refresh(); }, [refresh]);

      const onCheck = async () => {
        setBusy(true); setErr(""); setNote("");
        try {
          const data = await api("/update/check", { method: "POST" });
          if (!data || !data.ok) throw new Error((data && data.error) || "检查更新失败");
          setCheck(data);
          setNote(data.hasUpdate ? ("发现新版本 v" + data.latestVersion) : ("当前已是最新版本 v" + data.currentVersion));
        } catch (e) {
          setErr(String(e && e.message || e));
        } finally {
          setBusy(false);
        }
      };

      const onApply = async () => {
        if (!check || !check.hasUpdate || !check.assetUrl) return;
        setBusy(true); setErr(""); setNote("正在下载并热切换，请稍候…");
        try {
          const data = await api("/update/apply", {
            method: "POST",
            body: JSON.stringify({ version: check.latestVersion, assetUrl: check.assetUrl, integrity: check.integrity || "" }),
          });
          if (!data || !data.ok) throw new Error((data && data.error) || "热更新失败");
          setNote("已切换到 v" + data.version + "（NapCat 未中断），刷新页面即可加载最新面板。");
          await refresh();
        } catch (e) {
          setErr(String(e && e.message || e));
          setNote("");
        } finally {
          setBusy(false);
        }
      };

      const onRollback = async () => {
        setBusy(true); setErr(""); setNote("正在回滚上一版本…");
        try {
          const data = await api("/update/rollback", { method: "POST" });
          if (!data || !data.ok) throw new Error((data && data.error) || "回滚失败");
          setNote("已回滚到 v" + data.version + "，刷新页面即可加载对应面板。");
          await refresh();
        } catch (e) {
          setErr(String(e && e.message || e));
          setNote("");
        } finally {
          setBusy(false);
        }
      };

      if (!info) return null;
      return h("div", {
        className: "card",
        style: { padding: "10px 14px", display: "flex", flexDirection: "column", gap: "6px" },
      },
        h("div", { className: "row", style: { padding: 0 } },
          h("div", { className: "sub" },
            "插件版本 v" + (info.activeVersion || info.currentVersion || "-")
              + (info.previousVersion ? "（可回滚至 v" + info.previousVersion + "）" : ""),
          ),
          h("div", { className: "row", style: { padding: 0, gap: "8px", flex: "none" } },
            h("button", { className: "ghost", disabled: busy, onClick: onCheck }, busy ? "处理中…" : "检查更新"),
            (check && check.hasUpdate && check.assetUrl)
              ? h("button", { className: "primary", disabled: busy, onClick: onApply }, "热更新到 v" + check.latestVersion)
              : null,
            info.canRollback
              ? h("button", { className: "ghost", disabled: busy, onClick: onRollback }, "回滚上一版")
              : null,
          ),
        ),
        note ? h("div", { className: "hint" }, note) : null,
        err ? h("div", { className: "msg err", style: { margin: 0 } }, err) : null,
      );
    }

    // 独立双行吸顶导航组件：第一行大分组 + 第二行卡片快捷跳转，随滚动自动切换与高亮。
    function StickyNav(props) {
      const { tabs, tabLinks, activeTab, setActiveTab, dirty, busy, save } = props;
      const [activeCard, setActiveCard] = useState("");
      const [lockUntil, setLockUntil] = useState(0);

      const tabIds = (tabs || []).map(([id]) => id).join(",");
      useEffect(() => {
        if (typeof document === "undefined" || typeof window === "undefined") return;
        const container = document.querySelector(".qqa");
        if (!container || typeof container.addEventListener !== "function") return;

        let raf = 0;
        const syncByScroll = () => {
          raf = 0;
          if (Date.now() < lockUntil) return;
          const navEl = document.querySelector(".qqa .quicknav.sticky");
          const cRect = typeof container.getBoundingClientRect === "function"
            ? container.getBoundingClientRect()
            : { top: 0 };
          const navH = navEl && typeof navEl.getBoundingClientRect === "function"
            ? navEl.getBoundingClientRect().height
            : 88;
          const threshold = cRect.top + navH + 28;

          let nextTab = tabs[0] ? tabs[0][0] : "daily";
          for (const [id] of tabs) {
            const sec = document.getElementById("sec-" + id);
            if (!sec || typeof sec.getBoundingClientRect !== "function") continue;
            if (sec.getBoundingClientRect().top <= threshold) nextTab = id;
          }
          setActiveTab((prev) => (prev === nextTab ? prev : nextTab));

          const links = tabLinks[nextTab] || [];
          let nextCard = links[0] ? links[0][0] : "";
          for (const [cardId] of links) {
            const el = document.getElementById(cardId);
            if (!el || typeof el.getBoundingClientRect !== "function") continue;
            if (el.getBoundingClientRect().top <= threshold + 16) nextCard = cardId;
          }
          setActiveCard((prev) => (prev === nextCard ? prev : nextCard));
        };

        const onScroll = () => {
          if (raf) return;
          if (typeof window.requestAnimationFrame === "function") {
            raf = window.requestAnimationFrame(syncByScroll);
          } else {
            syncByScroll();
          }
        };

        syncByScroll();
        container.addEventListener("scroll", onScroll, { passive: true });
        return () => {
          container.removeEventListener("scroll", onScroll);
          if (raf && typeof window.cancelAnimationFrame === "function") window.cancelAnimationFrame(raf);
        };
      }, [tabIds, setActiveTab, lockUntil]);

      const jumpTo = (id) => (e) => {
        if (e && e.preventDefault) e.preventDefault();
        setActiveCard(id);
        setLockUntil(Date.now() + 450);
        const el = document.getElementById(id);
        if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
      };

      return h("div", { className: "quicknav sticky", style: { flexDirection: "column", alignItems: "stretch", gap: "6px" } },
        h("div", { className: "navstack-top" },
          h("div", { style: { display: "flex", gap: "6px", flexWrap: "wrap" } },
            tabs.map(([id, label, badgeText, hasDot]) =>
              h("button", {
                key: id,
                className: "tabbtn " + (activeTab === id ? "primary" : "ghost"),
                onClick: () => {
                  setActiveTab(id);
                  setLockUntil(Date.now() + 450);
                  const firstCard = (tabLinks[id] && tabLinks[id][0]) ? tabLinks[id][0][0] : "";
                  setActiveCard(firstCard);
                  const el = document.getElementById("sec-" + id);
                  if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
                },
              },
                label,
                badgeText ? h("span", { className: "tabcnt" }, badgeText) : null,
                hasDot ? h("span", { className: "tabdot", title: id === "daily" ? "主动消息已暂停" : "连接或运行状态需留意" }) : null,
              )
            ),
          ),
          h("div", { style: { display: "flex", alignItems: "center", gap: "8px" } },
            dirty ? h("span", { style: { color: "var(--dsw-alias-warning, #d97706)", fontSize: "12px" } }, "未保存") : null,
            h("button", { onClick: save, disabled: busy, style: { height: "28px", padding: "0 12px" } }, busy ? "保存中…" : (dirty ? "保存设置 *" : "保存设置")),
          ),
        ),
        h("div", { className: "subnav" },
          (tabLinks[activeTab] || []).map(([id, text]) =>
            h("a", {
              key: id,
              href: "#" + id,
              className: activeCard === id ? "active" : "",
              onClick: jumpTo(id),
            }, text)
          ),
        ),
      );
    }

    function QqPanel() {
      const [state, setState] = useState(null);
      const [form, setForm] = useState(null);
      const [busy, setBusy] = useState(false);
      const [msg, setMsg] = useState("");
      const [err, setErr] = useState("");
      // Model picker state. `catalog` is what the Host can route right now;
      // choosing "follow default" leaves config.model unset.
      const [catalog, setCatalog] = useState({ groups: [], default: null, failures: [] });
      // 「推理等级」的可选档位由宿主按「服务商 + 模型」现算：不同模型支持的档位不一样，
      // 写死一份列表迟早会和服务端对不上，写进去的等级就会被 Host 拒掉。
      const [reasoning, setReasoning] = useState({ provider: "", model: "", efforts: [], defaultEffort: null, supported: true, error: "" });
      // Sticker library snapshot: stats + the two lists the panel renders.
      const [memes, setMemes] = useState(null);
      // Virtual life snapshot: the generated week plus wardrobe and meal pools.
      const [life, setLife] = useState(null);
      // Per-conversation proactive switches, loaded from the archive.
      const [targets, setTargets] = useState([]);
      // 主动发动态：调度快照 + 上次发布结果。
      const [qzone, setQzone] = useState(null);
      // 情感与关系：档案列表 + 统计。
      const [emotion, setEmotion] = useState(null);
      // 长期记忆：按人汇总的记忆档案。
      const [memory, setMemory] = useState(null);
      const [endocrine, setEndocrine] = useState(null);
      // 本周安排默认折叠：一周 7 天的详细日程很长，默认展开会把下面所有设置挤下去。
      const [weekOpen, setWeekOpen] = useState(false);
      // 主动消息测试结果，只在点过按钮后显示。
      const [proactiveTest, setProactiveTest] = useState(null);
      // 有没有未保存的改动。只在用户改了表单之后置真，
      // 加载和保存成功时清零 —— 否则刷新完就显示「有未保存修改」，等于误导。
      const [dirty, setDirty] = useState(false);
      // 首次配置：没有配置文件时面板只显示这一屏。
      // 只问两个 QQ 号；token / secret / webuiToken / 端口全部由服务端 bootstrapConfig 随机生成，
      // 让新用户手打密钥等于劝退。
      const [boot, setBoot] = useState({ ownerId: "", busy: false, done: false });
      // 「配置教程」抽屉：把 README 里的首次配置流程和 NapCat WebUI 说明搬进来。
      // 很多人是在装完之后才发现「NapCat 只在后台跑、没有窗口」的 ——
      // 让他们不用去翻 GitHub 就能看到。
      const [showGuide, setShowGuide] = useState(false);
  // Steam 绑定表：只在面板里可改（聊天里没有绑定工具）。
  const [steamBindings, setSteamBindings] = useState(null);
  // 绑定表单做成「多行草稿」：绑定成功后那一行变成「✓ 已绑定」，
  // 并自动多出一个空行，方便一次绑好几个账号，不用反复点。
  const [steamDrafts, setSteamDrafts] = useState([{ id: 1, qq: "", steamId: "", done: false }]);
  const [steamBindBusy, setSteamBindBusy] = useState(false);
      const [recentQuick, setRecentQuick] = useState("");
      const [fuPeer, setFuPeer] = useState("");
      const [fuTopic, setFuTopic] = useState("");
      const [fuHours, setFuHours] = useState("12");
      const [activeTab, setActiveTab] = useState("daily");
      const [proactiveStatusOpen, setProactiveStatusOpen] = useState(false);
      const [recentHistoryOpen, setRecentHistoryOpen] = useState(false);
      const [proactiveAdvOpen, setProactiveAdvOpen] = useState(false);
      const [proactiveTargetOpen, setProactiveTargetOpen] = useState(false);
      const toggleProactivePause = async () => {
        try {
          const r = await api("/proactive/pause", { method: "POST", body: JSON.stringify({ paused: !(state?.proactive?.paused) }) });
          if (r && r.ok) {
            setForm((prev) => prev ? { ...prev, lifeProactivePaused: r.paused } : prev);
            await load({ keepSecrets: true });
          } else if (r && r.error) {
            setErr(String(r.error));
          }
        } catch (e) { setErr(String(e && e.message || e)); }
      };
      const recentAction = async (payload) => {
        try {
          const r = await api("/recent-state", { method: "POST", body: JSON.stringify(payload) });
          if (r && r.ok) { setRecentQuick(""); await load({ keepSecrets: true }); }
          else if (r && r.error) setErr(r.error);
        } catch (e) { setErr(String(e && e.message || e)); }
      };
      const followupAction = async (payload) => {
        try {
          const r = await api("/followups", { method: "POST", body: JSON.stringify(payload) });
          if (r && r.ok) { setFuTopic(""); await load({ keepSecrets: true }); }
          else if (r && r.error) setErr(r.error);
        } catch (e) { setErr(String(e && e.message || e)); }
      };
      const applyLifePreset = (preset) => {
        if (preset === "quiet") {
          patch("debounceSec")(5);
          patch("lifeProactiveWindowEnabled")(true); patch("lifeProactiveAutoEnabled")(false);
          patch("lifeFollowupsEnabled")(false);
          patch("lifeMaxPerDay")(2); patch("lifeMinGap")(180);
        } else if (preset === "daily") {
          patch("debounceSec")(8);
          patch("lifeProactiveWindowEnabled")(true); patch("lifeProactiveAutoEnabled")(true);
          patch("lifeFollowupsEnabled")(true);
          patch("lifeMaxPerDay")(5); patch("lifeMinGap")(90);
          patch("recentStateEnabled")(true); patch("recentStateInject")(true);
        } else if (preset === "active") {
          patch("debounceSec")(3.5);
          patch("lifeProactiveWindowEnabled")(false); patch("lifeProactiveAutoEnabled")(true);
          patch("lifeFollowupsEnabled")(true);
          patch("lifeMaxPerDay")(8); patch("lifeMinGap")(45);
          patch("recentStateEnabled")(true); patch("recentStateInject")(true);
        }
        setMsg("已套用预设（点击保存后生效）");
      };

      const load = useCallback(async ({ keepSecrets = false } = {}) => {
        setErr("");
        try {
          const res = await fetch(API + "/state", { credentials: "same-origin" });
          const data = await res.json();
          if (!data.ok) throw new Error(data.error || "读取失败");
          setState(data);
          // The catalog is advisory: a failure here must not break the whole panel.
          try {
            const cat = await (await fetch(API + "/models", { credentials: "same-origin" })).json();
            if (cat.ok) setCatalog({ groups: cat.groups ?? [], default: cat.default ?? null, failures: cat.failures ?? [] });
          } catch (e) { /* keep the previous catalog */ }
          const chosen = data.config.model ?? null;
          setForm((prev) => ({
            replyPrivate: data.config?.reply?.private !== false,
            replyGroup: data.config?.reply?.group ?? "off",
            smartThreshold: data.config?.reply?.smartThreshold ?? 3,
            selfNames: (data.config?.reply?.selfNames ?? []).join(","),
            interests: (data.config?.reply?.interests ?? []).join(","),
            learnInterests: data.config?.reply?.learnInterests !== false,
            avoidRepeat: data.config?.reply?.avoidRepeat !== false,
            repeatThreshold: data.config?.reply?.repeatThreshold ?? 0.7,
            sharedAgent: data.config?.reply?.sharedAgent === true,
            privateIds: (data.config?.access?.privateIds ?? []).join(","),
            groupIds: (data.config?.access?.groupIds ?? []).join(","),
            blockedUsers: (data.config?.access?.blockedUsers ?? []).join(","),
            blockedGroups: (data.config?.access?.blockedGroups ?? []).join(","),
            // 「私聊范围」下拉框要能显示当前值。以前只初始化了 groupMode，
            // privateMode 缺失时下拉框落回第一项（所有人），配置其实是对的。
            privateMode: data.config?.access?.privateMode ?? "all",
            groupMode: data.config?.access?.groupMode ?? "all",
            ownerIds: (data.config.ownerIds ?? []).join(","),
            persona: data.config.persona ?? "",
            retentionDays: data.config.retentionDays ?? 30,
            retentionForever: Number(data.config.retentionDays ?? 30) === 0,
            napcatMode: data.config?.napcat?.mode ?? "managed",
            autoOpenLogin: data.config?.napcat?.autoOpenLogin !== false,
            loginGraceSec: Math.round((data.config?.napcat?.loginGraceMs ?? 20000) / 1000),
            webuiPort: data.config?.napcat?.webuiPort ?? 6099,
            pollSeconds: Math.round((data.config.poll?.intervalMs ?? 60000) / 1000),
            debounceSec: Math.round((data.config.reply?.debounceMs ?? 1200) / 1000 * 10) / 10,
            commaSplit: data.config.reply?.commaSplit !== false,
            pollEnabled: data.config.poll?.enabled !== false,
            segmentMinSec: (data.config.rate?.segmentMinMs ?? 1000) / 1000,
            segmentMaxSec: (data.config.rate?.segmentMaxMs ?? 10000) / 1000,
            segmentPerCharMs: data.config.rate?.segmentPerCharMs ?? 60,
            linkParse: data.config.reply?.linkParse !== false,
            linkMaxImages: data.config.reply?.linkMaxImages ?? 9,
            lifeEnabled: data.config.life?.enabled !== false,
            lifeInject: data.config.life?.inject !== false,
            lifeAutoRefresh: data.config.life?.autoRefresh !== false,
            lifeProactive: data.config.life?.proactive === true,
            lifeProactivePrivate: data.config.life?.proactivePrivate !== false,
            lifeProactiveGroup: data.config.life?.proactiveGroup === true,
            lifeProactiveDensity: data.config.life?.proactiveDensity ?? 'balanced',
            lifeProactiveSilenceHours: data.config.life?.proactiveSilenceHours ?? 24,
            lifeMaxPerDay: data.config.life?.proactiveMaxPerDay ?? 5,
            lifeSpread: data.config.life?.proactiveSpread ?? 0.5,
            lifeMinGap: data.config.life?.proactiveMinGapMinutes ?? 90,
            lifeJitter: data.config.life?.proactiveJitterMinutes ?? 45,
            lifeGrace: data.config.life?.proactiveGraceMinutes ?? 30,
            // 会话空闲多久回收，界面用分钟。0 = 永不回收。
            idleMinutes: Math.round((data.config.reply?.idleMs ?? 1800000) / 60000),
            // 开关状态由 idleMs === 0 推导，不单独存 —— 只存一个真值来源，避免两处打架。
            neverEvict: Number(data.config.reply?.idleMs ?? 1800000) === 0,
            contextMessages: data.config.reply?.contextMessages ?? 20,
            maxLiveSessions: data.config.reply?.maxLiveSessions ?? 64,
            lifeHint: data.config.life?.proactiveHint ?? '',
            lifeProactiveWindowEnabled: typeof data.config.life?.proactiveWindowEnabled === 'boolean'
              ? data.config.life.proactiveWindowEnabled
              : (data.config.life?.proactiveMode !== 'auto' && data.config.life?.proactiveMode !== 'off'),
            lifeProactiveAutoEnabled: typeof data.config.life?.proactiveAutoEnabled === 'boolean'
              ? data.config.life.proactiveAutoEnabled
              : (data.config.life?.proactiveMode === 'auto' || data.config.life?.proactiveMode === 'both'),
            lifeFollowupsEnabled: data.config.life?.followupsEnabled !== false,
            lifeProactivePaused: data.config.life?.proactivePaused === true,
            recentStateEnabled: data.config.life?.recentState?.enabled !== false,
            recentStateInject: data.config.life?.recentState?.inject !== false,
            wxEnabled: data.config.weather?.enabled === true,
            wxHost: data.config.weather?.apiHost ?? '',
            // 服务端不回传明文 key。keepSecrets 时保留用户正在输入的草稿，
            // 否则每次刷新都会把刚粘贴进去的 key 清掉，看起来像没保存成功。
            // memeFolder 是「导入文件夹」按钮的临时参数，不进 config.json，
            // 但它必须在表单里有个值：load() 是整对象替换，漏掉它就成了 undefined，
            // 用户刚粘进去的路径会在保存后（或任何一次重载后）凭空消失。
            memeFolder: keepSecrets ? (prev?.memeFolder ?? '') : '',
            wxKey: keepSecrets ? (prev?.wxKey ?? '') : '',
            wxHasKey: data.config.weather?.hasApiKey === true,
            steamEnabled: data.config.steam?.enabled === true,
            // 和 wxKey 同样的掩码规则：服务端不回传明文，留空表示不改。
            steamKey: keepSecrets ? (prev?.steamKey ?? '') : '',
            steamHasKey: data.config.steam?.hasApiKey === true,
            // 缓存时间用秒显示，配置里是毫秒。0 = 每次都查（调试时用）。
            steamCacheSec: Math.round((data.config.steam?.cacheTtlMs ?? 60000) / 1000),
            steamWithGames: data.config.steam?.withGames !== false,
            steamInject: data.config.steam?.inject !== false,
            steamInjectProactive: data.config.steam?.injectProactive !== false,
            steamPrivateOnly: data.config.steam?.privateOnly !== false,
            // 生图：走 DSH 的 provider 路由。默认豆包生图，但要用户明确打开。
            imgEnabled: data.config.image?.enabled === true,
            imgProvider: data.config.image?.provider ?? 'doubao',
            imgModel: data.config.image?.model ?? 'image-gen',
            imgTimeoutSec: Math.round((data.config.image?.timeoutMs ?? 120000) / 1000),
            imgMaxPerTurn: data.config.image?.maxPerTurn ?? 3,
            wxCity: data.config.weather?.city ?? '华盛顿',
            wxLat: data.config.weather?.latitude ?? 38.90,
            wxLon: data.config.weather?.longitude ?? -77.04,
            // 这三个字段以前漏了初始化，导致面板永远显示「关」，
            // 而且每次保存都把 true 写成 false —— 看起来就是「勾了没保存上」。
            // 默认值必须和 config.mjs 的 normalize 保持一致，否则会互相打架。
            memesEnabled: data.config.memes?.enabled !== false,
            memesAutoCollect: data.config.memes?.autoCollect === true,
            memesRequireApproval: data.config.memes?.requireApproval !== false,
            memesVision: data.config.memes?.visionClassify !== false,
            memesAutoSend: data.config.memes?.autoSend === true,
            memesAutoSendChance: data.config.memes?.autoSendChance ?? 0.15,
            qzEnabled: data.config.qzoneProactive?.enabled === true,
            qzMaxPerDay: data.config.qzoneProactive?.maxPerDay ?? 1,
            qzDailyChance: data.config.qzoneProactive?.dailyChance ?? 100,
            qzTimeTone: data.config.qzoneProactive?.timeTone !== false,
            emEnabled: data.config.emotion?.enabled === true,
            emPerSession: data.config.emotion?.perSession === true,
            emUseModel: data.config.emotion?.useModel !== false,
            emProvider: data.config.emotion?.provider ?? "",
            emModel: data.config.emotion?.model ?? "",
            emInject: data.config.emotion?.inject !== false,
            emPrivacy: data.config.emotion?.privacyLevel ?? 1,
            emThreshold: data.config.emotion?.significanceThreshold ?? 5,
            memEnabled: data.config.memory?.enabled === true,
            memInject: data.config.memory?.inject !== false,
            memUseModel: data.config.memory?.useModel === true,
            memHalfLife: data.config.memory?.halfLifeDays ?? 30,
            memRecall: data.config.memory?.recallLimit ?? 4,
            memFacts: data.config.memory?.factLimit ?? 6,
            memMinScore: data.config.memory?.minScore ?? 0.12,
            memQuota: data.config.memory?.dailyQuota ?? 12,
            qzWindowStart: data.config.qzoneProactive?.windowStart ?? "08:00",
            qzWindowEnd: data.config.qzoneProactive?.windowEnd ?? "23:00",
            qzMinGap: data.config.qzoneProactive?.minGapMinutes ?? 180,
            qzTopic: data.config.qzoneProactive?.topic ?? "",
            qzUseLife: data.config.qzoneProactive?.useLife !== false,
            qzAllowDetails: data.config.qzoneProactive?.allowDetails !== false,
            qzImage: data.config.qzoneProactive?.image?.enabled === true,
            qzImageMax: data.config.qzoneProactive?.image?.maxImages ?? 1,
            qzRight: data.config.qzoneProactive?.right ?? "default",
            modelFollowDefault: !chosen,
            modelProvider: chosen?.provider ?? "",
            modelId: chosen?.model ?? "",
            modelReasoningEffort: chosen?.reasoningEffort ?? "",
            endoEnabled: data.config.endocrine?.enabled === true,
            endoInject: data.config.endocrine?.inject !== false,
            endoScope: data.config.endocrine?.injectScope ?? "owner-private",
            endoAutoEvents: data.config.endocrine?.autoEvents !== false,
            endoAutoFlare: data.config.endocrine?.autoFlare === true,
            endoMoodFromEmotion: data.config.endocrine?.moodFromEmotion !== false,
            endoCycleLength: data.config.endocrine?.cycleLength ?? 28,
          }));
          // 表单刚和服务端对齐，此刻没有未保存的东西。
          setDirty(false);
        } catch (error) { setErr(String(error.message || error)); }
      }, []);

      const loadMemes = useCallback(async () => {
        try {
          const res = await fetch(API + "/memes", { credentials: "same-origin" });
          const data = await res.json();
          if (data.ok) setMemes(data);
        } catch { /* the panel keeps the previous snapshot */ }
      }, []);

      // Steam 绑定表：只有面板能改。聊天里没有绑定工具 ——
      // SteamID 是公开信息，群里任何人都能拿到别人的 ID 绑到自己身上。
      const loadSteamBindings = useCallback(async () => {
        try {
          const res = await fetch(API + "/steam/bindings", { credentials: "same-origin" });
          const data = await res.json();
          if (data.ok) setSteamBindings(data.people || []);
        } catch { /* 保留上一次的快照 */ }
      }, []);

      const steamAction = async (action, extra = {}) => {
        setErr(""); setMsg("");
        const res = await fetch(API + "/steam/action", {
          method: "POST", credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action, ...extra }),
        });
        const data = await res.json();
        if (!data.ok) throw new Error(data.error || "操作失败");
        return data;
      };

      const setSteamDraft = (id, patch) => {
        setSteamDrafts((list) => (list || []).map((d) => (d.id === id ? { ...d, ...patch } : d)));
      };

      const removeSteamDraft = (id) => {
        setSteamDrafts((list) => {
          const next = (list || []).filter((d) => d.id !== id);
          // 至少留一行空的，否则界面上会出现「无处可填」的空区
          return next.length ? next : [{ id: Date.now(), qq: "", steamId: "", done: false }];
        });
      };

      const steamBindSubmit = async (draftId) => {
        const draft = (steamDrafts || []).find((d) => d.id === draftId);
        if (!draft) return;
        const qq = String(draft.qq || "").trim();
        const steamId = String(draft.steamId || "").trim();
        if (!/^\d{5,12}$/.test(qq)) { setErr("QQ 号格式不对"); return; }
        if (!/^\d{17}$/.test(steamId)) { setErr("SteamID 必须是 17 位数字（SteamID64）"); return; }
        setSteamBindBusy(true); setErr(""); setMsg("");
        try {
          const data = await steamAction("bind", { qq, steamId });
          // 这一行变成「✓ 已绑定」，然后自动补一个空行。
          // 保留已绑定的行而不是清空，是为了让人看得见刚才绑了什么、
          // 也方便发现「绑错了」当场解绑。
          setSteamDrafts((list) => {
            const marked = (list || []).map((d) => (d.id === draftId ? { ...d, done: true } : d));
            const hasEmpty = marked.some((d) => !d.done);
            return hasEmpty ? marked : [...marked, { id: Date.now(), qq: "", steamId: "", done: false }];
          });
          if (data.probed && data.probed.nickname) {
            setMsg("已绑定：" + data.probed.nickname + "（" + (data.probed.inGame ? "正在玩 " + data.probed.inGame : data.probed.state) + "）");
          } else if (data.probed && data.probed.error) {
            setMsg("已绑定，但查询失败：" + data.probed.error);
          } else {
            setMsg(data.duplicate ? "这个绑定已经存在" : "已绑定");
          }
          await loadSteamBindings();
        } catch (error) {
          setErr(String(error.message || error));
          // 失败时撤回「已绑定」标记，让这一行还能改着重试
          setSteamDrafts((list) => (list || []).map((d) => (d.id === draftId ? { ...d, done: false } : d)));
        }
        finally { setSteamBindBusy(false); }
      };

      const steamUnbind = async (qq, steamId) => {
        setErr(""); setMsg("");
        try {
          await steamAction("unbind", { qq, steamId });
          setMsg("已解绑");
          await loadSteamBindings();
        } catch (error) { setErr(String(error.message || error)); }
      };

      const loadLife = useCallback(async () => {
        try {
          const res = await fetch(API + "/life", { credentials: "same-origin" });
          const data = await res.json();
          if (data.ok) setLife(data);
        } catch { /* keep the previous snapshot */ }
      }, []);

      const loadQzone = useCallback(async () => {
        try {
          const res = await fetch(API + "/qzone/proactive", { credentials: "same-origin" });
          const data = await res.json();
          if (data.ok) setQzone(data);
        } catch { /* keep the previous snapshot */ }
      }, []);

      const loadMemory = useCallback(async () => {
        try {
          const res = await fetch(API + "/memory", { credentials: "same-origin" });
          const data = await res.json();
          if (data.ok) setMemory(data);
        } catch { /* keep the previous snapshot */ }
      }, []);

      const loadEmotion = useCallback(async () => {
        try {
          const res = await fetch(API + "/emotion", { credentials: "same-origin" });
          const data = await res.json();
          if (data.ok) setEmotion(data);
        } catch { /* keep the previous snapshot */ }
      }, []);

      const loadEndocrine = useCallback(async () => {
        try {
          const res = await fetch(API + "/endocrine", { credentials: "same-origin" });
          const data = await res.json();
          if (data.ok) setEndocrine(data);
        } catch { /* keep the previous snapshot */ }
      }, []);

      const endocrineAction = async (action, extra = {}) => {
        setBusy(true); setErr(""); setMsg("");
        try {
          const res = await fetch(API + "/endocrine/action", {
            method: "POST", credentials: "same-origin",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ action, ...extra }),
          });
          const data = await res.json();
          if (!data.ok) throw new Error(data.error || "操作失败");
          setEndocrine(data);
          setMsg("已更新内分泌状态");
        } catch (error) { setErr(String(error.message || error)); }
        finally { setBusy(false); }
      };

      const loadTargets = useCallback(async () => {
        try {
          const res = await fetch(API + "/life/targets", { credentials: "same-origin" });
          const data = await res.json();
          if (data.ok) setTargets(data.conversations ?? []);
        } catch { /* keep the previous list */ }
      }, []);
      const saveTargets = async () => {
        setBusy(true); setErr(""); setMsg("");
        try {
          // 只把勾上的发过去。服务端拿到的就是完整的目标列表，
          // 取消勾选等于从列表里移除，不需要额外的删除语义。
          const picked = targets
            .filter((t) => t.selected === true)
            .map((t) => ({ kind: t.kind, peerId: t.peerId, enabled: t.enabled !== false }));
          const res = await fetch(API + "/life/targets", {
            method: "POST", credentials: "same-origin",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ targets: picked }),
          });
          const data = await res.json();
          if (!data.ok) throw new Error(data.error || "保存失败");
          setMsg("已保存 " + data.saved + " 个会话");
          await loadTargets();
        } catch (error) { setErr(String(error.message || error)); }
        finally { setBusy(false); }
      };


      useEffect(() => { ensureCss(); load(); loadMemes(); loadLife(); loadSteamBindings(); loadTargets(); loadQzone(); loadEmotion(); loadMemory(); loadEndocrine(); }, [load, loadMemes, loadLife, loadSteamBindings, loadTargets, loadQzone, loadEmotion, loadMemory, loadEndocrine]);

      // 首次下载 / 等扫码时自动轮询状态。
      //
      // 这一屏以前是死的：NapCat 下载到 37%、扫码成功后状态都变了，页面却一直
      // 停在「正在等你扫码」，用户只能自己刷新浏览器 —— 看起来像卡死了。
      // 只在「待登录 / 需要重启」这两屏开轮询，正常面板不打扰。
      // 依赖只用布尔值：load() 每次都 setState 一个新对象，直接把 state 放进依赖里，
      // 会让 effect 每轮重建 —— 旧定时器刚设上就被清掉，永远等不到 2.5 秒。
      const pendingLogin = Boolean(state && state.loginPending && !state.needsRestart);
      useEffect(() => {
        if (!pendingLogin) return undefined;
        let inFlight = false;
        let cancelled = false;
        const timer = setInterval(() => {
          if (inFlight || cancelled) return;
          inFlight = true;
          Promise.resolve(load()).finally(() => { inFlight = false; });
        }, 2500);
        return () => { cancelled = true; clearInterval(timer); };
      }, [pendingLogin, load]);

      // 关页面/刷新前的二次确认。面板很长，用户改了上面的设置后
      // 往往滚不到底部，看不到那个「有未保存的修改」。
      useEffect(() => {
        if (!dirty) return undefined;
        const onBeforeUnload = (e) => { e.preventDefault(); e.returnValue = ''; };
        window.addEventListener('beforeunload', onBeforeUnload);
        return () => window.removeEventListener('beforeunload', onBeforeUnload);
      }, [dirty]);

      // 换了服务商或模型就把档位菜单重新问一遍宿主。
      // 请求回来时用户可能已经又切走了，那时的结果要丢掉（alive 标记），
      // 否则面板会拿上一个模型的档位去配当前模型。
      useEffect(() => {
        if (!form || form.modelFollowDefault) return undefined;
        const provider = form.modelProvider;
        const model = form.modelId;
        if (!provider || !model) return undefined;
        let alive = true;
        (async () => {
          try {
            const res = await fetch(
              API + "/model-reasoning?provider=" + encodeURIComponent(provider) + "&model=" + encodeURIComponent(model),
              { credentials: "same-origin" },
            );
            const data = await res.json();
            if (!alive) return;
            setReasoning({
              provider,
              model,
              efforts: Array.isArray(data.efforts) ? data.efforts : [],
              defaultEffort: data.defaultEffort ?? null,
              supported: data.supported !== false,
              error: data.ok === false ? String(data.error ?? "") : "",
            });
          } catch (error) {
            if (alive) setReasoning({ provider, model, efforts: [], defaultEffort: null, supported: true, error: String(error.message || error) });
          }
        })();
        return () => { alive = false; };
      }, [form?.modelFollowDefault, form?.modelProvider, form?.modelId]);

      // 只影响界面、不进入保存请求的字段。改它们不该提示「有未保存的修改」。
      //
      // 目前只有一个：memeFolder 是「导入文件夹」按钮的临时参数，
      // 传完就丢，不写进 config.json。
      //
      // 其余看起来像「界面开关」的（modelFollowDefault、retentionForever、
      // emUseModel 这些）都别加进来 —— 它们虽然只控制显示哪个输入框，
      // 但会改变实际提交的值，改了必须保存。
      const TRANSIENT_FIELDS = new Set(['memeFolder', 'neverEvict']);

      // 所有表单修改都走这里，所以只在这一处置脏标记。
      const patch = (key) => (value) => {
        if (!TRANSIENT_FIELDS.has(key)) setDirty(true);
        setForm((prev) => ({ ...prev, [key]: value }));
      };

      const save = async () => {
        setBusy(true); setErr(""); setMsg("");
        try {
          const body = {
            patch: {
              reply: {
                private: form.replyPrivate,
                group: form.replyGroup,
                smartThreshold: Math.round(Math.min(10, Math.max(1, Number(form.smartThreshold) || 3))),
                selfNames: String(form.selfNames || "").split(/[,，\s]+/).map((x) => x.trim()).filter(Boolean).slice(0, 10),
                interests: String(form.interests || "").split(/[,，\n]+/).map((x) => x.trim()).filter(Boolean).slice(0, 100),
                learnInterests: Boolean(form.learnInterests),
                // 这里不能用 `|| 1.2`：Number('0') 是 0，属于 falsy，
                // 填 0 会被悄悄存成 1.2 秒 —— 而 0 是一个有意义的合法值（每条立刻处理）。
                // 只在「解析不出数字」时才回退默认。
                // 是否按逗号分段。默认开（真人聊天就是一句一发），
                // 关了只按换行切 —— 代码、JSON、长英文句子就不会被切碎。
                commaSplit: Boolean(form.commaSplit),
                debounceMs: (() => {
                  const raw = Number(form.debounceSec);
                  const sec = Number.isFinite(raw) ? raw : 1.2;
                  return Math.round(Math.min(600, Math.max(0, sec)) * 1000);
                })(),
                avoidRepeat: Boolean(form.avoidRepeat),
      sharedAgent: Boolean(form.sharedAgent),
                repeatThreshold: Math.min(1, Math.max(0.5, Number(form.repeatThreshold) || 0.7)),
                linkParse: Boolean(form.linkParse),
                linkMaxImages: Math.round(Math.min(20, Math.max(0, Number(form.linkMaxImages) || 0))),
                // 0 是「永不回收」的哨兵值，必须原样发出去。
                idleMs: (() => {
                  const raw = Number(form.idleMinutes);
                  if (!Number.isFinite(raw) || raw <= 0) return 0;
                  return Math.round(Math.min(1440, Math.max(1, raw)) * 60000);
                })(),
                contextMessages: Math.round(Math.min(100, Math.max(0, Number(form.contextMessages) || 0))),
                maxLiveSessions: Math.round(Math.min(1000, Math.max(1, Number(form.maxLiveSessions) || 64))),
              },
              access: {
                // 这里提交的是「用户当前选中的值」，必须读 form，不能读 data ——
                // data 是本次 fetch 的响应，在这个位置还没声明（TDZ）。
                // 上一版误把 load() 的初始化写到了这里，导致 save() 一进 try 就抛
                // "Cannot access 'data' before initialization"，所有保存全部失败。
                privateMode: form.privateMode ?? "all",
                privateIds: splitIds(form.privateIds),
                groupMode: form.groupMode,
                // 以前只提交上面三项：手写在文件里的黑名单不会被擦掉（服务端按键合并），
                // 但用户也没法在面板里添加它们 —— 把群模式改成 allowlist 而 groupIds 为空时，
                // 等于所有群都不收。
                groupIds: splitIds(form.groupIds),
                blockedUsers: splitIds(form.blockedUsers),
                blockedGroups: splitIds(form.blockedGroups),
              },
              ownerIds: splitIds(form.ownerIds),
              life: {
                enabled: Boolean(form.lifeEnabled),
                inject: Boolean(form.lifeInject),
                autoRefresh: Boolean(form.lifeAutoRefresh),
                proactive: Boolean(form.lifeProactive),
                proactivePrivate: Boolean(form.lifeProactivePrivate),
                proactiveGroup: Boolean(form.lifeProactiveGroup),
                proactiveDensity: ['restrained', 'balanced', 'active', 'custom'].includes(form.lifeProactiveDensity) ? form.lifeProactiveDensity : 'balanced',
                proactiveSilenceHours: Math.round(Math.min(168, Math.max(1, Number(form.lifeProactiveSilenceHours) || 24))),
                proactiveMaxPerDay: Math.round(Math.min(24, Math.max(0, Number(form.lifeMaxPerDay) || 0))),
                proactiveSpread: Math.round(Math.min(2, Math.max(0.05, Number(form.lifeSpread) || 0.5)) * 100) / 100,
                proactiveMinGapMinutes: Math.round(Math.min(720, Math.max(10, Number(form.lifeMinGap) || 90))),
                proactiveJitterMinutes: Math.round(Math.min(240, Math.max(0, Number(form.lifeJitter) || 0))),
                proactiveGraceMinutes: Math.round(Math.min(180, Math.max(5, Number(form.lifeGrace) || 30))),
                proactiveHint: String(form.lifeHint ?? '').trim().slice(0, 500),
                proactiveWindowEnabled: Boolean(form.lifeProactiveWindowEnabled),
                proactiveAutoEnabled: Boolean(form.lifeProactiveAutoEnabled),
                proactiveMode: (form.lifeProactiveWindowEnabled && form.lifeProactiveAutoEnabled)
                  ? 'both'
                  : form.lifeProactiveAutoEnabled
                    ? 'auto'
                    : form.lifeProactiveWindowEnabled
                      ? 'window'
                      : 'off',
                followupsEnabled: Boolean(form.lifeFollowupsEnabled),
                proactivePaused: Boolean(form.lifeProactivePaused),
                recentState: {
                  enabled: Boolean(form.recentStateEnabled),
                  inject: Boolean(form.recentStateInject),
                  maxPerKind: 2,
                },
              },
              endocrine: {
                enabled: Boolean(form.endoEnabled),
                inject: Boolean(form.endoInject),
                injectScope: String(form.endoScope || 'owner-private'),
                autoEvents: Boolean(form.endoAutoEvents),
                autoFlare: Boolean(form.endoAutoFlare),
                moodFromEmotion: Boolean(form.endoMoodFromEmotion),
                cycleLength: Math.round(Math.min(45, Math.max(21, Number(form.endoCycleLength) || 28))),
              },
              steam: (() => {
                const raw = String(form.steamKey ?? '').trim();
                const base = {
                  enabled: Boolean(form.steamEnabled),

                  // 缓存时间：0 表示每次都查。上限一天。
                  cacheTtlMs: Math.round(Math.min(86400, Math.max(0, Number(form.steamCacheSec) || 0)) * 1000),
                  withGames: Boolean(form.steamWithGames),
                  inject: Boolean(form.steamInject),
                  injectProactive: Boolean(form.steamInjectProactive),
                  privateOnly: Boolean(form.steamPrivateOnly),
                };
                if (!raw) return base;
                // Steam Web API key 是 32 位十六进制。形状不对就不发，保留原值 ——
                // 和 weather 那边同一个理由：粘错一整段文字比没填更难排查。
                if (!/^[0-9A-Fa-f]{32}$/.test(raw)) {
                  throw new Error('Steam API Key 格式不对：应当是 32 位十六进制字符');
                }
                return { ...base, apiKey: raw };
              })(),
              image: {
                enabled: Boolean(form.imgEnabled),
                provider: String(form.imgProvider ?? '').trim() || 'doubao',
                model: String(form.imgModel ?? '').trim() || 'image-gen',
                timeoutMs: Math.round(Math.min(600, Math.max(10, Number(form.imgTimeoutSec) || 120)) * 1000),
                maxPerTurn: Math.round(Math.min(6, Math.max(1, Number(form.imgMaxPerTurn) || 3))),
              },
              weather: (() => {
                // 和风的 API Key 是 32 位十六进制或类似短串，绝不可能是一段文字。
                // 之前这里直接把输入框内容塞进 apiKey，结果人格设定被当成 key 存进去，
                // 存进去之后面板显示「已保存」，看起来完全正常，实际整个 weather 段是坏的。
                // 所以这里做一次形状校验：不像 key 就不发，让它保留原来的值。
                const raw = String(form.wxKey ?? '').trim();
                const base = {
                  enabled: Boolean(form.wxEnabled),
                  apiHost: String(form.wxHost ?? '').trim(),
                  // 城市只用于提示词。以前这里写 `|| '华盛顿'`：输入框是空的（比如面板
                  // 没初始化这个字段）就会把用户填过的城市悄悄改回默认值。现在空就不发，
                  // 服务端的分段合并会保留原值。
                  ...(String(form.wxCity ?? '').trim() ? { city: String(form.wxCity).trim() } : {}),
                  latitude: (() => {
                    const s = String(form.wxLat ?? '').trim();
                    const n = s === '' ? NaN : Number(s);
                    return Number.isFinite(n) ? n : 38.90;
                  })(),
                  longitude: (() => {
                    const s = String(form.wxLon ?? '').trim();
                    const n = s === '' ? NaN : Number(s);
                    return Number.isFinite(n) ? n : -77.04;
                  })(),
                };
                if (!raw) return base;
                if (!/^[A-Za-z0-9._-]{8,128}$/.test(raw)) {
                  throw new Error('API Key 格式不对：应当是一串字母数字（不含空格和换行），长度 8–128');
                }
                return { ...base, apiKey: raw };
              })(),
              qzoneProactive: {
                enabled: Boolean(form.qzEnabled),
                maxPerDay: Math.round(Math.min(6, Math.max(0, Number(form.qzMaxPerDay) || 0))),
                // 空输入回退到 100（默认），而不是 0：0 是「永不发」这个明确选择，
                // 不该被一个没填的输入框意外选中。
                dailyChance: Number.isFinite(Number(form.qzDailyChance)) && String(form.qzDailyChance).trim() !== ''
                  ? Math.round(Math.min(100, Math.max(0, Number(form.qzDailyChance))))
                  : 100,
                timeTone: Boolean(form.qzTimeTone),
                windowStart: String(form.qzWindowStart || "08:00"),
                windowEnd: String(form.qzWindowEnd || "23:00"),
                minGapMinutes: Math.round(Math.min(1440, Math.max(30, Number(form.qzMinGap) || 180))),
                topic: String(form.qzTopic || "").slice(0, 500),
                useLife: Boolean(form.qzUseLife),
                allowDetails: Boolean(form.qzAllowDetails),
                // 可见范围：配图说说是带照片的，公开面比纯文字大。
                // 「default」= 不传 ugc_right，沿用账号自己的设置，行为和以前一致。
                right: String(form.qzRight || "default"),
                // 动态配图：这里只记录「允不允许」，真正能不能拍还取决于
                // 【生图】开关与 dsh-connect-doubao 是否就绪 —— 面板上有说明。
                image: {
                  enabled: Boolean(form.qzImage),
                  maxImages: Math.round(Math.min(3, Math.max(1, Number(form.qzImageMax) || 1))),
                },
              },
              emotion: {
                enabled: Boolean(form.emEnabled),
                perSession: Boolean(form.emPerSession),
                useModel: Boolean(form.emUseModel),
                provider: String(form.emProvider || "").trim(),
                model: String(form.emModel || "").trim(),
                inject: Boolean(form.emInject),
                privacyLevel: Math.round(Math.min(2, Math.max(0, Number(form.emPrivacy) || 0))),
                significanceThreshold: Math.round(Math.min(30, Math.max(1, Number(form.emThreshold) || 5))),
              },
              memory: {
                enabled: Boolean(form.memEnabled),
                inject: Boolean(form.memInject),
                useModel: Boolean(form.memUseModel),
                halfLifeDays: Math.round(Math.min(3650, Math.max(1, Number(form.memHalfLife) || 30))),
                recallLimit: Math.round(Math.min(20, Math.max(0, Number(form.memRecall) || 0))),
                factLimit: Math.round(Math.min(20, Math.max(0, Number(form.memFacts) || 0))),
                minScore: Math.min(1, Math.max(0, Number(form.memMinScore) || 0)),
                dailyQuota: Math.round(Math.min(100, Math.max(0, Number(form.memQuota) || 0))),
              },
              memes: {
                enabled: Boolean(form.memesEnabled),
                autoCollect: Boolean(form.memesAutoCollect),
                requireApproval: Boolean(form.memesRequireApproval),
                visionClassify: Boolean(form.memesVision),
                autoSend: Boolean(form.memesAutoSend),
                autoSendChance: Math.min(1, Math.max(0, Number(form.memesAutoSendChance) || 0)),
              },
              // 保存前必须校验「服务商 + 模型」这对组合是否真的存在。
              //
              // 之前这里直接用 form.modelProvider / form.modelId，而那两个值
              // 可能已经过时：宿主目录变了、模型下线了、或者换服务商时没重选模型。
              // 面板上显示的是校验后的值，看起来一切正常，但保存下去的是那个
              // 不存在的组合 —— 运行时就变成「agent 建得出来但模型不响应」，
              // 主动消息静默失败，只在 debug.log 里留下一行空回合。
              // 校验不过就退回「跟随默认」，宁可丢一次选择，也不要写坏配置。
              model: (() => {
                if (form.modelFollowDefault) return null;
                const groups = catalog?.groups ?? [];
                const provider = groups.find((g) => g.id === form.modelProvider);
                if (!provider) return null;
                if (!(provider.models ?? []).some((m) => m.id === form.modelId)) return null;
                // 等级和 provider/model 是同一个选择对象的三件套，一起写或者都不写。
                // 空值 = 服务商默认，干脆省掉这个键，别存一个空串。
                const effort = String(form.modelReasoningEffort ?? '').trim();
                // 只有在「已经拿到这个模型的档位表、表里确实没有这一档」时才丢掉它；
                // 否则会把还在加载中的合法设置一起扔掉，等于保存时悄悄改设置。
                const tableReady = reasoning.provider === provider.id && reasoning.model === form.modelId && reasoningEfforts.length > 0;
                const unsupported = tableReady && !reasoningEfforts.some((r) => r.id === effort);
                return { provider: provider.id, model: form.modelId, ...(effort && !unsupported ? { reasoningEffort: effort } : {}) };
              })(),
              persona: form.persona,
              // Clamp and round here: the backend requires a strict integer in 1..3650 and
              // an emptied field would otherwise fail the entire save.
              // 0 是后端约定的「永久保存」哨兵值；勾选后忽略输入框里的天数。
              retentionDays: form.retentionForever
                ? 0
                : Math.round(Math.min(3650, Math.max(1, Number(form.retentionDays) || 30))),
              napcat: {
                mode: form.napcatMode,
                webuiPort: (() => {
                  const s = String(form.webuiPort ?? '').trim();
                  const p = Number(s);
                  if (s === '' || !Number.isInteger(p) || p < 1 || p > 65535) {
                    throw new Error('WebUI 端口必须是 1–65535 之间的整数');
                  }
                  return p;
                })(),
                autoOpenLogin: form.autoOpenLogin !== false,
                loginGraceMs: Math.max(0, Number(form.loginGraceSec) || 0) * 1000,
              },
              poll: {
                enabled: Boolean(form.pollEnabled),
                intervalMs: Math.round(Math.min(3600, Math.max(15, Number(form.pollSeconds) || 60)) * 1000),
              },
              rate: {
                segmentMinMs: Math.round(Math.min(30, Math.max(0, Number(form.segmentMinSec) || 0)) * 1000),
                segmentMaxMs: Math.round(Math.min(60, Math.max(0, Number(form.segmentMaxSec) || 0)) * 1000),
                segmentPerCharMs: Math.round(Math.min(500, Math.max(0, Number(form.segmentPerCharMs) || 0))),
              },
            },
          };
          const res = await fetch(API + "/config", {
            method: "POST", credentials: "same-origin",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
          });
          const data = await res.json();
          if (!data.ok) throw new Error(data.error || "保存失败");
          setMsg(data.hot ? "已保存并即时生效" : "已保存；NapCat 相关改动需重载插件后生效");
          // 保存后不能直接 load()：那会把整个 form 重置，用户刚填的 API Key 立刻被清空。
          // 服务端本来也不会回传明文 key，所以重载只会让输入框变空，看起来像没保存成功。
          // 这里只把「已保存」标记更新一下，输入框内容保留到用户自己改。
          if (form.wxKey && String(form.wxKey).trim()) setForm((f) => ({ ...f, wxHasKey: true, wxKey: "" }));
          if (form.steamKey && String(form.steamKey).trim()) setForm((f) => ({ ...f, steamHasKey: true, steamKey: "" }));
          // 先落脏标记：服务端已经接受这次保存了，后面的重载失败不该让它看起来没存上。
          setDirty(false);
          // 重载表单是「锦上添花」：失败只影响显示，不影响已保存的结果。
          // 单独包一层，避免它把 setDirty 的结论或已保存提示冲掉。
          try {
            await load({ keepSecrets: true });
            await loadEndocrine();
          } catch (reloadError) {
            setMsg("已保存，但面板没能重新读取最新配置（刷新页面即可）");
          }
        } catch (error) { setErr(String(error.message || error)); }
        finally { setBusy(false); }
      };

      const runBootstrap = async () => {
        setBoot((prev) => ({ ...prev, busy: true }));
        setErr(""); setMsg("");
        try {
          const res = await fetch(API + "/bootstrap", {
            method: "POST", credentials: "same-origin",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ ownerIds: splitIds(boot.ownerId) }),
          });
          const data = await res.json();
          if (!data.ok) throw new Error(data.error || "生成配置失败");
          setBoot((prev) => ({ ...prev, busy: false, done: true }));
          setMsg(
            "配置已生成：" + data.configPath + "。"
            + "现在请完全退出 DeepSeek Harness 再重新启动 —— 重启后才会开始下载 NapCat（首次约 118 MB），"
            + "下载完会自动打开扫码页。"
          );
          await load();
        } catch (error) {
          setBoot((prev) => ({ ...prev, busy: false }));
          setErr(String(error.message || error));
        }
      };

      const openLogin = async () => {
        setBusy(true); setErr(""); setMsg("");
        try {
          const res = await fetch(API + "/napcat/open", { method: "POST", credentials: "same-origin" });
          const data = await res.json();
          if (!data.ok) throw new Error(data.error || "无法打开登录页");
          setMsg((data.opened ? "已打开登录页：" : "请手动打开：") + data.url);
        } catch (error) { setErr(String(error.message || error)); }
        finally { setBusy(false); }
      };

      // 复制到剪贴板：面板要让用户把 WebUI 登录 token 抄走（127.0.0.1 是安全上下文，
      // clipboard API 可用；失败时提示手动选中复制）。
      const copyText = async (text) => {
        if (!text) return;
        try {
          await navigator.clipboard.writeText(text);
          setMsg("已复制到剪贴板");
        } catch {
          setErr("复制失败，请手动选中复制");
        }
      };

      // 还没有配置文件：先让用户把账号填了。这一屏是唯一一处不依赖 runtime 的渲染，
      // 也是新人装完插件后看到的第一屏 —— 之前这里根本没机会渲染，因为插件已经抛异常了。
      // 还没有配置文件：只问一个「管理员号（可留空）」，登录 QQ 号扫码后自动认。
      // 这一屏是新人装完插件后看到的第一屏，所以要把「接下来会发生什么」写清楚。
      if (state && state.missingConfig) {
        // 配置损坏时服务端已经把它备份并重建了模板。必须在这里说清楚，
        // 否则用户只会看到「首次配置」屏，以为自己的设置被静默清空了。
        const corrupt = state.corruptConfig;
        const ownerTrim = String(boot.ownerId || "").trim();
        const ownerInvalid = ownerTrim !== "" && !splitIds(ownerTrim).every((id) => /^[1-9]\d{4,11}$/.test(id));
        return h("div", { className: "qqa" },
          h(SetupSteps, { current: 1 }),
          corrupt ? h(Card, { title: "配置文件已损坏" },
            h("div", { className: "hint", style: { marginTop: 0 } },
              "config.json 不是合法的 JSON，插件没法读它，所以按「首次配置」处理了。原来的文件没有删，已备份到："),
            h("div", { className: "hint", style: { wordBreak: "break-all", userSelect: "all" } }, String(corrupt.backup || "")),
            h("div", { className: "hint" }, "报错位置：" + String(corrupt.message || "")),
            h("div", { className: "hint" }, "想找回原来的设置，就把备份文件改回 config.json 再修掉语法错误；不想找就直接在下面重新生成一份。"),
          ) : null,
          h("div", { className: "row" },
            h("div", null,
              h("h2", null, "QQ 接入 · 首次配置"),
              h("p", { className: "sub" }, "不用填登录 QQ 号。点下面的按钮生成配置，插件会自动下载并启动 NapCat，打开扫码页；你扫完码，它会自己认出登录的是哪个号。")),
          ),
          h(Card, { title: "管理员（可留空）" },
            h("div", { className: "row" },
              h("div", null,
                h("div", { className: "lbl" }, "管理员 QQ 号"),
                h("div", { className: "hint" }, "用另一个号私聊它来管理插件；留空就只能在本机 Harness 里管，之后随时能改"),
                ownerInvalid ? h("div", { className: "msg err", style: { marginTop: "4px" } }, "请输入 5–12 位数字 QQ 号，或留空") : null),
              h("input", {
                type: "text", value: boot.ownerId, placeholder: "可留空",
                onChange: (e) => setBoot((prev) => ({ ...prev, ownerId: e.target.value })),
              }),
            ),
          ),
          h("div", { className: "row" },
            h("button", { onClick: runBootstrap, disabled: boot.busy || ownerInvalid }, boot.busy ? "生成中…" : "生成配置并开始登录"),
          ),
          h("div", { className: "hint" }, "生成配置只写文件，不会立刻下载。生成后需要完全退出并重新启动 DSH，重启后才会开始下载 NapCat（首次约 118 MB）并自动打开扫码页。"),
          msg ? h("div", { className: "msg" }, msg) : null,
          err ? h("div", { className: "msg err" }, err) : null,
        );
      }

      // 已生成配置、但还没扫码：selfId 为空。只显示「等待扫码」这一屏，
      // 中间不能显示正常面板 —— 那时什么都不能配，全是无效输入。
      if (state && state.loginPending && !state.needsRestart) {
        const nap = state.napcat ?? {};
        const pct = Number(nap.progressPercent);
        const hasPct = Number.isFinite(pct) && pct > 0;
        // 只有 NapCat 真的跑起来过（有进度文本 / 有状态）才显示进度卡片，
        // 否则这一屏就是在等用户重启，显示「正在准备 NapCat」是误导。
        const running = Boolean(nap.progress) || (nap.state && nap.state !== "idle");
        return h("div", { className: "qqa" },
          h(SetupSteps, { current: running ? 3 : 2 }),
          running
            ? h("div", {
                className: "msg",
                style: { fontSize: "15px", fontWeight: 600, padding: "12px 14px", lineHeight: 1.7 },
              },
                "📱 正在等你扫码登录。",
                h("br"),
                "用手机 QQ 扫一下——扫码页没自动弹出的话，点下面的「打开 NapCat 登录页」。",
              )
            : h("div", {
                className: "msg",
                style: { fontSize: "15px", fontWeight: 600, padding: "12px 14px", lineHeight: 1.7 },
              },
                "✅ 配置已生成。",
                h("br"),
                "请完全退出 DeepSeek Harness，再重新启动 —— NapCat 的下载和扫码都在重启之后才开始。",
              ),
          running
            ? h(Card, { title: "NapCat 状态" },
                h("div", { className: "hint" }, String(nap.progress || nap.state) + " · 这一步不需要再重启 DSH"),
                hasPct
                  ? h("div", {
                      style: {
                        marginTop: "8px",
                        height: "8px",
                        borderRadius: "4px",
                        background: "rgba(127,127,127,0.22)",
                        overflow: "hidden",
                      },
                    },
                    h("div", {
                      style: {
                        width: Math.min(100, Math.max(0, pct)) + "%",
                        height: "100%",
                        background: "#4c8dff",
                        transition: "width .3s ease",
                      },
                    }),
                  )
                  : null,
                h("div", { className: "row" },
                  h("div", null,
                    h("div", { className: "lbl" }, "WebUI 登录 token"),
                    h("div", { className: "hint" }, "登录 NapCat WebUI 时输入的密码，不是 OneBot token。想换新 token 直接在 WebUI 里改即可，插件会自动采纳，不会再被打回。")),
                  h("div", { style: { display: "flex", gap: "6px", alignItems: "center" } },
                    h("input", { type: "text", readOnly: true, value: (state && state.webuiToken) || "", style: { fontFamily: "ui-monospace, Consolas, monospace", fontSize: "12px" } }),
                    h("button", { className: "ghost", onClick: () => copyText((state && state.webuiToken) || "") }, "复制"),
                  ),
                ),
                h("div", { className: "row" },
                  h("button", { className: "primary", onClick: openLogin, disabled: busy }, "打开 NapCat 登录页"),
                  state && state.loginPage && /^https?:\/\//i.test(state.loginPage) ? h("a", { href: state.loginPage, target: "_blank", rel: "noopener noreferrer", className: "hint" }, "免登录直达（链接内已带 token）") : null,
                  state && state.loginPage ? h("button", { className: "ghost", onClick: () => copyText(state.loginPage) }, "复制链接") : null,
                  h("button", { className: "ghost", onClick: () => load(), disabled: busy }, "刷新状态"),
                ),
              )
            : h(Card, { title: "接下来" },
                h("ol", { style: { margin: 0, paddingLeft: "20px", lineHeight: 1.9 } },
                  h("li", null, "托盘图标右键 → 退出（不要只关窗口，要完全退出）"),
                  h("li", null, "重新打开 DeepSeek Harness"),
                  h("li", null, "插件会自动下载 NapCat（首次约 118 MB）并打开扫码页"),
                  h("li", null, "用手机 QQ 扫码登录"),
                ),
              ),
          nap.error ? h("div", { className: "msg err" }, String(nap.error)) : null,
          msg ? h("div", { className: "msg" }, msg) : null,
          err ? h("div", { className: "msg err" }, err) : null,
          h("details", { className: "trouble" },
            h("summary", null, "(๑•̀ㅂ•́)و✧ 遇到问题别慌（点开查看排障提示）"),
            h("div", { style: { marginTop: "6px" } },
              "如果碰到 NapCat token 报错、扫码登不上去、一直卡在等待、或者莫名其妙连不上 —— 先别急着重装 ✌️"),
            h("div", { style: { marginTop: "6px" } },
              "大多数情况只要 ",
              h("b", null, "乖乖重启一次 DSH"),
              " 就好啦 (´｡• ᵕ •｡`) ♡ 重启会把配置重新读一遍，卡住的状态基本都能解开～"),
            h("div", { className: "hint", style: { marginTop: "6px" } },
              "要是重启两次还是不行，把面板上的报错发给我，我陪你一起看 (๑·̃ ₃ ·̃๑)"),
          ),
        );
      }

      if (state && state.needsRestart) {
        const who = String(state.needsRestart.selfId || "");
        return h("div", { className: "qqa" },
          h(SetupSteps, { current: 4 }),
          h("div", {
            className: "msg",
            style: { fontSize: "16px", fontWeight: 600, padding: "14px 16px", lineHeight: 1.7 },
          },
            "✅ 已登录 QQ " + who + "，配置已写回。",
            h("br"),
            "点下面的按钮即可直接热重载生效（不用重启 DSH）。",
          ),
          h(HotReloadButton, { onDone: () => load() }),
          h(Card, { title: "如果热重载未生效（手动方式）" },
            h("div", { className: "hint", style: { marginBottom: "6px" } },
              "现在请完全退出 DeepSeek Harness，再重新启动 —— QQ 接入才会真正开始工作。"),
            h("ol", { style: { margin: 0, paddingLeft: "20px", lineHeight: 1.9 } },
              h("li", null, "托盘图标右键 → 退出（不要只关窗口，要完全退出）"),
              h("li", null, "重新打开 DeepSeek Harness"),
              h("li", null, "这一屏会变成正常面板，QQ 接入自动启动"),
            ),
          ),
          err ? h("div", { className: "msg err" }, err) : null,
        );
      }

      if (!form) return h("div", { className: "qqa" }, h("h2", null, "QQ 接入"), err ? h("div", { className: "msg err" }, err) : h("p", { className: "sub" }, "读取中…"));

      // Live preview of the resulting delay so the numbers stay meaningful.
      const seconds = (value) => { const num = Number(value); return Number.isFinite(num) ? num : 0; };
      const gapFor = (text) => {
        const min = Math.min(seconds(form.segmentMinSec), seconds(form.segmentMaxSec)) * 1000;
        const max = Math.max(seconds(form.segmentMinSec), seconds(form.segmentMaxSec)) * 1000;
        const perChar = Math.max(0, seconds(form.segmentPerCharMs));
        return (Math.min(max, Math.max(min, min + [...String(text)].length * perChar)) / 1000).toFixed(1);
      };

      // Everything the picker needs, derived once per render.
      const providerGroups = catalog.groups ?? [];
      const providerNames = providerGroups.map((g) => g.id);
      // 下拉框显示的必须是 form 里真正存着的值。
      // 以前这里是「找不到就退回列表第一项」：面板显示一个合法组合，
      // form 里躺着另一个，保存时写下去的既不是看到的也不是想要的。
      const storedProviderMissing = Boolean(form.modelProvider && !providerNames.includes(form.modelProvider));
      const activeProvider = form.modelProvider || (providerGroups[0]?.id ?? "");
      const modelsForProvider = providerGroups.find((g) => g.id === activeProvider)?.models ?? [];
      const storedModelMissing = Boolean(form.modelId && !modelsForProvider.some((m) => m.id === form.modelId));
      const activeModel = form.modelId || (modelsForProvider[0]?.id ?? "");
      const defaultLabel = catalog.default && catalog.default.provider
        ? catalog.default.provider + " / " + catalog.default.model
          + (catalog.default.reasoningEffort ? " · 推理 " + catalog.default.reasoningEffort : "")
        : "（未设置）";
      const totalModels = providerGroups.reduce((sum, g) => sum + (g.models ?? []).length, 0);
      // 已存的组合是不是真的存在？不存在时下拉框会显示成「失效项」（见下面的 option），
      // 让人一眼看出配置是坏的，而不是看到一个被悄悄替换掉的合法值。
      const storedModelInvalid = Boolean(!form.modelFollowDefault && (storedProviderMissing || storedModelMissing));
      // 只有当前这组 provider/model 的菜单才算数：请求还在路上时
      // 不能拿上一组的档位凑数，那正是「显示一个、存下去另一个」的老毛病。
      const reasoningEfforts = reasoning.provider === activeProvider && reasoning.model === activeModel
        ? (reasoning.efforts ?? [])
        : [];
      const activeReasoning = form.modelReasoningEffort || "";
      const reasoningMissing = Boolean(activeReasoning && !reasoningEfforts.some((r) => r.id === activeReasoning));
      // 城市名和经纬度明显对不上时给个提示。查天气只用经纬度，
      // 所以真正错的是哪一边要靠人来判断。
      const cityWarning = cityDistanceWarning(form.wxCity, form.wxLat, form.wxLon);
      const memeStats = memes && memes.enabled ? memes.stats : null;
      const lifeAction = async (action, extra = {}) => {
        setBusy(true); setErr(""); setMsg("");
        try {
          const res = await fetch(API + "/life/action", {
            method: "POST", credentials: "same-origin",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ action, ...extra }),
          });
          const data = await res.json();
          if (!data.ok) throw new Error(data.error || data.reason || "操作失败");
          setMsg(action === "generate"
            ? "生成完成：" + (data.counts?.days ?? 0) + " 天 · " + (data.counts?.outfits ?? 0) + " 套穿搭 · " + (data.counts?.meals ?? 0) + " 条餐食"
            : "已完成");
          await loadLife();
        } catch (error) { setErr(String(error.message || error)); }
        finally { setBusy(false); }
      };
      /**
       * 立刻触发一次主动消息。
       *
       * 平时它只在日程窗口到点后才发，而窗口基本都在晚上 —— 想验证一次要等半天。
       * 这个按钮走的是同一个 tickProactive，只是塞了一个「现在到期」的假窗口，
       * 所以配额、最小间隔、目标筛选照样生效，测出来的结果就是线上的真实行为。
       */
      const testProactive = async () => {
        setBusy(true); setErr(""); setMsg(""); setProactiveTest(null);
        try {
          const res = await fetch(API + "/life/action", {
            method: "POST", credentials: "same-origin",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ action: "test-proactive" }),
          });
          const data = await res.json();
          if (!data.ok) {
            // 没发出去也有原因可看（没到窗口 / 额度用完 / 间隔不够），
            // 所以这里不抛错，把 reason 显示出来更有用。
            setProactiveTest({ ok: false, reason: data.reason, detail: data.detail, error: data.error });
          } else {
            setProactiveTest({ ok: true, segments: data.segments, text: data.text, after: data.after });
            await loadLife();
          }
        } catch (error) { setErr(String(error.message || error)); }
        finally { setBusy(false); }
      };


      /**
       * 重抽今天的主动消息安排。
       *
       * 只清 fired（已触发记录），不动 sent（真实发送记录）——
       * 清掉 sent 会让配额从零开始，一天能发出的次数就超过上限了。
       */
      const reseedToday = async () => {
        setBusy(true); setErr(""); setMsg("");
        try {
          const res = await fetch(API + "/life/action", {
            method: "POST", credentials: "same-origin",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ action: "reset-today" }),
          });
          const data = await res.json();
          if (!data.ok) throw new Error(data.error || "重抽失败");
          const wins = data.proactive?.windowsToday ?? [];
          setMsg("已重抽：" + (wins.length ? "今天 " + wins.join("、") : "今天没有安排"));
          await load({ keepSecrets: true });
        } catch (error) { setErr(String(error.message || error)); }
        finally { setBusy(false); }
      };

      const qzoneAction = async (action, extra = {}) => {
        setBusy(true); setErr(""); setMsg("");
        try {
          const res = await fetch(API + "/qzone/action", {
            method: "POST", credentials: "same-origin",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ action, ...extra }),
          });
          const data = await res.json();
          if (!data.ok) throw new Error(data.error || "操作失败");
          if (action === "post") {
            // status 决定用哪种语气报结果：uncertain 绝不能显示成「已发布」。
            setMsg(data.status === "sent"
              ? "已发布并确认出现在空间：" + data.text
              : data.status === "uncertain"
                ? "已提交但没能在列表里确认，请到空间核对后再决定是否重发：" + data.text
                : "发布未成功：" + data.text);
          } else {
            setMsg("已清空动态记录");
          }
          await loadQzone();
        } catch (error) { setErr(String(error.message || error)); }
        finally { setBusy(false); }
      };

      const memoryAction = async (action, extra = {}) => {
        setBusy(true); setErr(""); setMsg("");
        try {
          const res = await fetch(API + "/memory/action", {
            method: "POST", credentials: "same-origin",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ action, ...extra }),
          });
          const data = await res.json();
          if (!data.ok) throw new Error(data.error || "操作失败");
          setMsg(action === "forget" ? "已忘掉这条" : "已记住");
          await loadMemory();
        } catch (error) { setErr(String(error.message || error)); }
        finally { setBusy(false); }
      };

      const emotionAction = async (action, extra = {}) => {
        setBusy(true); setErr(""); setMsg("");
        try {
          const res = await fetch(API + "/emotion/action", {
            method: "POST", credentials: "same-origin",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ action, ...extra }),
          });
          const data = await res.json();
          if (!data.ok) throw new Error(data.error || "操作失败");
          setMsg(action === "reset" ? "已重置该档案" : "已更新：好感 " + data.favor + " / 亲密 " + data.intimacy + " / " + data.stage);
          await loadEmotion();
        } catch (error) { setErr(String(error.message || error)); }
        finally { setBusy(false); }
      };

      const memeAction = async (action, extra = {}) => {
        setBusy(true); setErr(""); setMsg("");
        try {
          const res = await fetch(API + "/memes/action", {
            method: "POST", credentials: "same-origin",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ action, ...extra }),
          });
          const data = await res.json();
          if (!data.ok) throw new Error(data.error || data.reason || "操作失败");
          const summary = action === "import"
            ? "导入完成：扫描 " + data.scanned + " 张，新增 " + data.added + " 张"
            : action === "classify"
              ? "分类完成：" + data.classified + " 张" + (data.remaining ? "，还剩 " + data.remaining + " 张" : "")
              : "已完成";
          setMsg(summary);
          await loadMemes();
        } catch (error) { setErr(String(error.message || error)); }
        finally { setBusy(false); }
      };

      const napcat = state && state.napcat;
      const online = Boolean(state && state.connected);

      return h("div", { className: "qqa" },
        h("div", { className: "row" },
          h("div", null,
            h("h2", null, "QQ 接入"),
            h("p", { className: "sub" },
              (state.nickname ? state.nickname + "（" + (state.selfId || "-") + "）" : "账号 " + (state.selfId || "-"))
              + " · NapCat " + (napcat ? (napcat.version || "") + " · " + (napcat.state || "-") : "-")),
          ),
          h("div", { className: "row" },
            h("span", { className: "badge " + (online ? "ok" : "bad") }, online ? "在线" : "未连接"),
            // 项目主页：只显示 GitHub 图标，不明文暴露链接。
            h("button", {
              className: "ghost icon",
              title: "在 GitHub 上查看项目",
              "aria-label": "在 GitHub 上查看项目",
              onClick: () => window.open(REPO_URL, "_blank", "noopener,noreferrer"),
            },
              h("svg", {
                width: "16", height: "16", viewBox: "0 0 16 16",
                fill: "currentColor", "aria-hidden": "true",
              },
                h("path", {
                  fillRule: "evenodd",
                  d: "M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.012 8.012 0 0 0 16 8c0-4.42-3.58-8-8-8z",
                }),
              ),
            ),
            h("button", { className: "ghost", onClick: () => setShowGuide((v) => !v) }, showGuide ? "收起教程" : "配置教程"),
            h("button", { className: "ghost", onClick: () => load(), disabled: busy }, "刷新"),
          ),
        ),

        h(HotUpdateBar, null),
        // UI 优化：17 个卡片平铺时改一个开关要滚很久。这里给出分组跳转条，
        // 用原生锚点（面板滚动容器里也能用，不需要 JS 滚动逻辑）。
        state.bootError ? h("div", { className: "msg err" },
          "启动失败（" + String(state.bootError.code || "STARTUP") + "）：" + String(state.bootError.message || "")
            + (state.bootError.lockOwner ? "；锁占用进程 " + String(state.bootError.lockOwner.pid ?? "-") : "")
            + (state.bootError.eventPort
              ? "；事件端口 " + state.bootError.eventPort + (state.bootError.eventPortCode ? "（" + state.bootError.eventPortCode + "）" : "")
              : "")
            + (state.napcat && state.napcat.state !== "stopped" ? "。NapCat 仍在运行，可先打开 WebUI。" : ""),
          state.bootError.code === "EVENT_PORT" ? h("div", { className: "hint", style: { marginTop: "6px" } },
            "改法：把 config.json 的 events.port 换一个（例如 " + ((Number(state.bootError.eventPort) || 5701) + 1000)
              + "），或者管理员 PowerShell 执行 net stop winnat 后重开 DSH。改完必须完全退出 DSH 再启动，"
              + "面板里的「刷新」不会重读配置。") : null,
        ) : null,
        // 事件端口临时回退了：静默换口最坑，NapCat 投递和这里必须对得上，
        // 所以把「配置写的」和「这次实际用的」都摆出来。
        state.eventPortFallback ? h("div", { className: "msg err" },
          "事件端口 " + String(state.eventPortFallback.configured ?? "-") + " 不可用（"
            + String(state.eventPortFallback.code || "-") + "），这次临时改用 "
            + String(state.eventPortFallback.actual) + " 才连上。",
          h("div", { className: "hint", style: { marginTop: "6px" } },
            "要永久生效：把 config.json 的 events.port 改成 "
              + String(state.eventPortFallback.actual) + "，然后完全退出 DSH 再启动。"),
        ) : null,

        // UI 优化：合并原本重叠的双吸顶栏为单一 .topbar（左 Tab + 状态微标，右 保存设置 *），
        // 下方紧跟当前 Tab 的轻量胶囊跳转条（不吸顶，滚过即收起，留出更多视口空间）。
        (() => {
          const paused = Boolean(state && state.proactive && state.proactive.paused);
          const activeRecentCount = state && Array.isArray(state.recentState)
            ? state.recentState.filter((i) => i.status === "active").length
            : 0;
          const sysWarn = Boolean(state && (state.runtimeClosed || state.connected === false));
          const tabs = [
            ["daily", "总览与日常", paused ? "已暂停" : (activeRecentCount > 0 ? String(activeRecentCount) : null), paused],
            ["persona", "角色与记忆", null, false],
            ["extras", "互动与扩展", null, false],
            ["system", "系统与模型", null, sysWarn],
          ];
          const tabLinks = {
            daily: [
              ["card-reply", "自动回复"],
              ["card-access", "回复范围"],
              ["card-rate", "回复节奏"],
              ["card-proactive", "主动消息"],
              ["card-recent-state", "近期状态"],
            ],
            persona: [
              ["card-persona", "人格"],
              ["card-life", "虚拟人生"],
              ["card-emotion", "情感"],
              ["card-endocrine", "内分泌"],
              ["card-memory", "记忆"],
            ],
            extras: [
              ["card-qzone", "主动动态"],
              ["card-memes", "表情包"],
              ["card-image", "生图"],
              ["card-link", "链接解析"],
              ["card-steam", "Steam"],
            ],
            system: [
              ["card-model", "模型"],
              ["card-napcat", "NapCat"],
              ["card-archive", "归档"],
            ],
          };
          return h(StickyNav, { tabs, tabLinks, activeTab, setActiveTab, dirty, busy, save });
        })(),
        // 配置教程抽屉。内容要能独立看懂：首次配置两步、为什么重启两次、
        // 以及最容易被忽略的「NapCat 只在后台跑、没有窗口」。
        showGuide
          ? h(Card, { title: "配置教程" },
              h("div", { style: { lineHeight: 1.9, fontSize: "13px" } },
                h("div", {
                  style: {
                    border: "2px solid rgba(214,90,60,0.6)",
                    background: "rgba(214,90,60,0.10)",
                    borderRadius: "8px",
                    padding: "12px 14px",
                    margin: "0 0 18px",
                  },
                },
                  h("div", { style: { fontWeight: 700, fontSize: "14px", marginBottom: "8px" } }, "⚠ 改完配置一定要点最下方的「保存设置」"),
                  h("div", { style: { marginBottom: "8px" } }, "面板上的输入框、开关、下拉框都只是本地草稿。不点保存，它们不会写进 config.json，刷新页面就全变回去了。"),
                  h("div", { style: { marginBottom: "6px" } }, "正确顺序：改完 → 滚到页面最底部 → 点「保存设置」→ 看到「已保存」→ 需要重启的再重启 DSH。"),
                  h("div", { className: "hint", style: { margin: "6px 0 0" } }, "按钮上带 * 号（显示成「保存设置 *」）说明还有未保存的修改。这个星号是最可靠的判断依据。"),
                ),
                h("div", {
                  style: {
                    border: "1px solid rgba(214,148,50,0.55)",
                    background: "rgba(214,148,50,0.10)",
                    borderRadius: "8px",
                    padding: "12px 14px",
                    margin: "0 0 20px",
                  },
                },
                  h("div", { style: { fontWeight: 700, fontSize: "14px", marginBottom: "8px" } }, "★ 哪些改动要重启、哪些立刻生效"),
                  h("div", { style: { marginBottom: "6px" } }, "立刻生效（保存按钮会提示「已即时生效」）：回复节奏、批量窗口、生图开关与数量、Steam 开关、虚拟生活、表情包、情感、记忆、访问控制、人格。"),
                  h("div", { style: { marginBottom: "6px" } }, "要重启 DSH：NapCat 相关（模式、端口、自动打开浏览器）、模型服务商与模型名、生图的服务商与模型名。"),
                  h("div", { className: "hint", style: { margin: "6px 0 0" } }, "拿不准就重启一次，不会有副作用。"),
                ),
                // 快速跳转：8 个章节锚点。教程很长，没有这个用户只能一路滚。
                // <a href="#id"> 在面板的滚动容器里也能用，不需要 JS。
                h("div", { style: {
                  display: "flex", flexWrap: "wrap", gap: "8px",
                  padding: "12px 14px", margin: "20px 0 20px",
                  border: "1px solid rgba(127,127,127,0.28)",
                  borderRadius: "8px", background: "rgba(127,127,127,0.06)",
                } },
                  h("div", { style: { width: "100%", fontWeight: 600, fontSize: "12.5px", marginBottom: "2px" } }, "快速跳转"),
                  h("a", { href: "#guide-save", style: { fontSize: "12.5px", padding: "3px 10px", borderRadius: "999px", border: "1px solid rgba(127,127,127,0.35)", textDecoration: "none", color: "inherit", background: "rgba(127,127,127,0.10)" } }, "1. 保存机制"),
                  h("a", { href: "#guide-login", style: { fontSize: "12.5px", padding: "3px 10px", borderRadius: "999px", border: "1px solid rgba(127,127,127,0.35)", textDecoration: "none", color: "inherit", background: "rgba(127,127,127,0.10)" } }, "2. 首次登录"),
                  h("a", { href: "#guide-key", style: { fontSize: "12.5px", padding: "3px 10px", borderRadius: "999px", border: "1px solid rgba(127,127,127,0.35)", textDecoration: "none", color: "inherit", background: "rgba(127,127,127,0.10)" } }, "3. 获取 Key"),
                  h("a", { href: "#guide-ext", style: { fontSize: "12.5px", padding: "3px 10px", borderRadius: "999px", border: "1px solid rgba(127,127,127,0.35)", textDecoration: "none", color: "inherit", background: "rgba(127,127,127,0.10)" } }, "4. 扩展功能"),
                  h("a", { href: "#guide-reply", style: { fontSize: "12.5px", padding: "3px 10px", borderRadius: "999px", border: "1px solid rgba(127,127,127,0.35)", textDecoration: "none", color: "inherit", background: "rgba(127,127,127,0.10)" } }, "5. 回复与人格"),
                  h("a", { href: "#guide-panel", style: { fontSize: "12.5px", padding: "3px 10px", borderRadius: "999px", border: "1px solid rgba(127,127,127,0.35)", textDecoration: "none", color: "inherit", background: "rgba(127,127,127,0.10)" } }, "6. 面板说明"),
                  h("a", { href: "#guide-restore", style: { fontSize: "12.5px", padding: "3px 10px", borderRadius: "999px", border: "1px solid rgba(127,127,127,0.35)", textDecoration: "none", color: "inherit", background: "rgba(127,127,127,0.10)" } }, "7. 配置恢复"),
                  h("a", { href: "#guide-tips", style: { fontSize: "12.5px", padding: "3px 10px", borderRadius: "999px", border: "1px solid rgba(127,127,127,0.35)", textDecoration: "none", color: "inherit", background: "rgba(127,127,127,0.10)" } }, "8. 使用建议"),
                ),
                h("div", { style: { marginBottom: "8px" } }, "本文介绍 DSH QQ 插件的安装初始化、功能配置及常见问题处理。建议第一次使用时按照章节顺序操作，熟悉插件后再根据自己的需求调整各项设置。"),
                h("div", { id: "guide-save", style: { fontWeight: 600, fontSize: "15px", margin: "24px 0 10px" } }, "1. 修改配置前，先了解保存机制"),
                h("div", { style: { marginBottom: "8px" } }, "⚠️ 修改配置后，一定要点击页面最下方的「保存设置」。"),
                h("div", { style: { marginBottom: "8px" } }, "面板上的输入框、开关和下拉选项在修改时都只是临时草稿，并不会立即写入 `config.json`。只有点击「保存设置」后，修改才会真正生效并保存到本地。"),
                h("div", { style: { marginBottom: "8px" } }, "每次修改配置后，按照以下步骤操作："),
                h("ol", { style: { margin: "0 0 10px", paddingLeft: "22px" } },
                  h("li", null, "完成需要的修改。"),
                  h("li", null, "滚动到页面最底部，点击「保存设置」。"),
                  h("li", null, "看到「已保存」提示后，说明配置已经写入。"),
                  h("li", null, "根据配置项的要求决定是否重启 DSH。"),
                ),
                h("div", { style: { marginBottom: "8px" } }, "保存按钮显示为「保存设置 *」时，说明还有修改没有保存。看到这个星号，就意味着当前配置尚未提交。"),
                h("div", { style: { fontWeight: 600, fontSize: "13.5px", margin: "18px 0 10px" } }, "哪些配置需要重启？"),
                h("div", { style: { marginBottom: "8px" } }, "插件中的配置分为两种生效方式："),
                h("table", { style: { borderCollapse: "collapse", width: "100%", margin: "0 0 10px", fontSize: "12.5px" } },
                  h("tr", null,
                    h("th", { style: { border: "1px solid rgba(127,127,127,0.3)", padding: "6px 8px", textAlign: "left", fontWeight: 600 } }, "保存后立即生效"),
                    h("th", { style: { border: "1px solid rgba(127,127,127,0.3)", padding: "6px 8px", textAlign: "left", fontWeight: 600 } }, "保存后需要重启 DSH"),
                  ),
                  h("tr", null,
                    h("td", { style: { border: "1px solid rgba(127,127,127,0.3)", padding: "6px 8px", textAlign: "left", fontWeight: 400 } }, "回复节奏、批量窗口"),
                    h("td", { style: { border: "1px solid rgba(127,127,127,0.3)", padding: "6px 8px", textAlign: "left", fontWeight: 400 } }, "NapCat 相关配置"),
                  ),
                  h("tr", null,
                    h("td", { style: { border: "1px solid rgba(127,127,127,0.3)", padding: "6px 8px", textAlign: "left", fontWeight: 400 } }, "生图开关、生成数量"),
                    h("td", { style: { border: "1px solid rgba(127,127,127,0.3)", padding: "6px 8px", textAlign: "left", fontWeight: 400 } }, "模型服务商、模型名称"),
                  ),
                  h("tr", null,
                    h("td", { style: { border: "1px solid rgba(127,127,127,0.3)", padding: "6px 8px", textAlign: "left", fontWeight: 400 } }, "Steam 开关"),
                    h("td", { style: { border: "1px solid rgba(127,127,127,0.3)", padding: "6px 8px", textAlign: "left", fontWeight: 400 } }, "生图服务商、生图模型"),
                  ),
                  h("tr", null,
                    h("td", { style: { border: "1px solid rgba(127,127,127,0.3)", padding: "6px 8px", textAlign: "left", fontWeight: 400 } }, "虚拟生活"),
                    h("td", { style: { border: "1px solid rgba(127,127,127,0.3)", padding: "6px 8px", textAlign: "left", fontWeight: 400 } }, ""),
                  ),
                  h("tr", null,
                    h("td", { style: { border: "1px solid rgba(127,127,127,0.3)", padding: "6px 8px", textAlign: "left", fontWeight: 400 } }, "表情包"),
                    h("td", { style: { border: "1px solid rgba(127,127,127,0.3)", padding: "6px 8px", textAlign: "left", fontWeight: 400 } }, ""),
                  ),
                  h("tr", null,
                    h("td", { style: { border: "1px solid rgba(127,127,127,0.3)", padding: "6px 8px", textAlign: "left", fontWeight: 400 } }, "情感与关系"),
                    h("td", { style: { border: "1px solid rgba(127,127,127,0.3)", padding: "6px 8px", textAlign: "left", fontWeight: 400 } }, ""),
                  ),
                  h("tr", null,
                    h("td", { style: { border: "1px solid rgba(127,127,127,0.3)", padding: "6px 8px", textAlign: "left", fontWeight: 400 } }, "长期记忆"),
                    h("td", { style: { border: "1px solid rgba(127,127,127,0.3)", padding: "6px 8px", textAlign: "left", fontWeight: 400 } }, ""),
                  ),
                  h("tr", null,
                    h("td", { style: { border: "1px solid rgba(127,127,127,0.3)", padding: "6px 8px", textAlign: "left", fontWeight: 400 } }, "访问控制"),
                    h("td", { style: { border: "1px solid rgba(127,127,127,0.3)", padding: "6px 8px", textAlign: "left", fontWeight: 400 } }, ""),
                  ),
                  h("tr", null,
                    h("td", { style: { border: "1px solid rgba(127,127,127,0.3)", padding: "6px 8px", textAlign: "left", fontWeight: 400 } }, "人格设定"),
                    h("td", { style: { border: "1px solid rgba(127,127,127,0.3)", padding: "6px 8px", textAlign: "left", fontWeight: 400 } }, ""),
                  ),
                ),
                h("div", { style: { marginBottom: "8px" } }, "保存时，面板也会提示配置是否已经即时生效。"),
                h("div", { style: { marginBottom: "8px" } }, "不确定某项配置是否需要重启时，保存后重新启动一次 DSH 即可。"),
                h("div", { id: "guide-login", style: { fontWeight: 600, fontSize: "15px", margin: "24px 0 10px" } }, "2. 首次启动与 QQ 登录"),
                h("div", { style: { fontWeight: 600, fontSize: "13.5px", margin: "18px 0 10px" } }, "2.1 完成首次登录"),
                h("div", { style: { marginBottom: "8px" } }, "插件安装完成并填写 QQ 号码后，需要使用手机 QQ 扫码登录 NapCat。"),
                h("div", { style: { marginBottom: "8px" } }, "首次启动需要经过两次启动流程，属于正常的初始化过程。"),
                h("div", { style: { marginBottom: "8px" } }, "第一次启动："),
                h("ol", { style: { margin: "0 0 10px", paddingLeft: "22px" } },
                  h("li", null, "启动 DSH，插件会自动下载 NapCat，文件约 100 MB，面板会显示下载进度。"),
                  h("li", null, "下载完成后，会弹出扫码登录窗口。"),
                  h("li", null, "使用手机 QQ 扫描二维码，完成登录。"),
                  h("li", null, "登录成功后，插件会自动将 QQ 号码写入配置。"),
                ),
                h("div", { style: { marginBottom: "8px" } }, "第二次启动："),
                h("div", { style: { marginBottom: "8px" } }, "扫码成功后，重新启动 DSH。这次插件才会正式开始收发 QQ 消息。"),
                h("div", { style: { marginBottom: "8px" } }, "NapCat 默认在后台运行，不会一直显示独立窗口。需要查看运行情况时，可以在面板的【NapCat 状态】卡片中查看；需要重新扫码时，点击「打开 NapCat 登录页」即可。"),
                h("div", { style: { fontWeight: 600, fontSize: "13.5px", margin: "18px 0 10px" } }, "2.2 启动 DSH 时总是弹出 NapCat 网页？"),
                h("div", { style: { marginBottom: "8px" } }, "这通常不是登录异常，也不代表每次都需要重新扫码。插件可能会在启动时自动打开 NapCat WebUI，以便检查登录状态。"),
                h("div", { style: { marginBottom: "8px" } }, "如果账号已经正常登录，直接关闭网页即可，不影响消息收发。"),
                h("div", { style: { marginBottom: "8px" } }, "不想让它自动弹出网页，可以选择以下任意一种方式关闭。"),
                h("div", { style: { marginBottom: "8px" } }, "方法一：在面板中修改（推荐）"),
                h("ol", { style: { margin: "0 0 10px", paddingLeft: "22px" } },
                  h("li", null, "打开【NapCat】卡片。"),
                  h("li", null, "关闭「需要登录时自动打开 WebUI 浏览器」。"),
                  h("li", null, "点击「保存设置」。"),
                  h("li", null, "重启 DSH。"),
                ),
                h("div", { style: { marginBottom: "8px" } }, "之后需要扫码时，再手动点击「打开 NapCat 登录页」即可。"),
                h("div", { style: { marginBottom: "8px" } }, "方法二：让 Agent 修改配置"),
                h("div", { style: { marginBottom: "8px" } }, "可以将下面的指令发送给有本地文件读写权限的 DSH 或其他 Agent："),
                h("div", { style: { fontFamily: "ui-monospace, Consolas, monospace", fontSize: "12px", background: "rgba(127,127,127,0.12)", padding: "8px 10px", borderRadius: "6px", margin: "0 0 10px", wordBreak: "break-all" } }, "帮我把 C:\\Users\\你的用户名\\.dsh-qq-access\\config.json 里的 napcat.autoOpenLogin 改成 false，其它字段不要动，改完告诉我。"),
                h("div", { style: { marginBottom: "8px" } }, "修改完成后，重启 DSH。"),
                h("div", { style: { marginBottom: "8px" } }, "配置文件中还包含 NapCat Token 等敏感信息，所以一定要明确要求 Agent 不要改动其他字段。"),
                h("div", { style: { marginBottom: "8px" } }, "方法三：手动修改"),
                h("div", { style: { marginBottom: "8px" } }, "配置文件位于："),
                h("div", { style: { fontFamily: "ui-monospace, Consolas, monospace", fontSize: "12px", background: "rgba(127,127,127,0.12)", padding: "8px 10px", borderRadius: "6px", margin: "0 0 10px", wordBreak: "break-all" } }, "%USERPROFILE%\\.dsh-qq-access\\config.json"),
                h("div", { style: { marginBottom: "8px" } }, "找到 napcat 配置段，将 \"autoOpenLogin\": true 改为 \"autoOpenLogin\": false。"),
                h("div", { style: { marginBottom: "8px" } }, "保存文件并重启 DSH 即可。"),
                h("div", { style: { marginBottom: "8px" } }, "修改前建议先备份 config.json，避免误改其他配置。文件中保存着 NapCat Token，修改不当可能导致需要重新扫码登录。"),
                // ── 2.3 更新插件 ─────────────────────────────────────
                h("div", { style: { fontWeight: 600, fontSize: "13.5px", margin: "18px 0 10px" } }, "2.3 更新插件时要注意什么"),
                h("div", { style: { marginBottom: "8px" } }, "更新插件必须先关掉 DSH，再换包，最后重新启动。"),
                h("ol", { style: { margin: "0 0 10px", paddingLeft: "22px" } },
                  h("li", null, "关掉 DSH。"),
                  h("li", null, "执行 dsh plugin remove / add，或替换 tgz 安装包。"),
                  h("li", null, "重新启动 DSH。"),
                ),
                // 这条是真实事故：一边跑一边换包，旧实例变成僵尸，占着端口，
                // 新实例起不来，表现是「插件面板正常、QQ 也登着，但她一条都不回」。
                h("div", { className: "hint", style: { margin: "6px 0 10px" } },
                  "不要一边运行一边换包。那样会留下一个已经失效、却仍在占着端口的旧实例：",
                  "面板看着一切正常，她也收得到消息，但就是一条都不回。"),
                h("div", { style: { marginBottom: "8px" } }, "怎么判断是不是这种情况？看 debug.log，如果每分钟出现一条："),
                h("div", { style: { fontFamily: "ui-monospace, Consolas, monospace", fontSize: "12px", background: "rgba(127,127,127,0.12)", padding: "8px 10px", borderRadius: "6px", margin: "0 0 10px", wordBreak: "break-all" } },
                  "QQ 自动回复失败 (Error) Error: cannot get required service \"agents\" in inactive context"),
                h("div", { style: { marginBottom: "8px" } }, "那就重启一次 DSH，问题会消失。1.4.1 起插件会自己识别并退出，但那只是兜底。"),

                h("div", { id: "guide-key", style: { fontWeight: 600, fontSize: "15px", margin: "24px 0 10px" } }, "3. 获取 API Key"),
                h("div", { style: { marginBottom: "8px" } }, "插件支持接入和风天气与 Steam。两项服务都有免费的使用额度，不配置也不会影响基本聊天，只是无法使用对应功能。"),
                h("div", { style: { fontWeight: 600, fontSize: "13.5px", margin: "18px 0 10px" } }, "3.1 和风天气"),
                h("div", { style: { marginBottom: "8px" } }, "和风天气用于获取虚拟人物所在地的天气信息。"),
                h("div", { style: { marginBottom: "8px" } }, "获取 Key："),
                h("ol", { style: { margin: "0 0 10px", paddingLeft: "22px" } },
                  h("li", null, "打开和风天气开发平台（dev.qweather.com），使用邮箱注册。"),
                  h("li", null, "登录控制台，进入「项目管理」并创建项目。"),
                  h("li", null, "在项目中点击「添加数据」，选择天气预报相关服务。"),
                  h("li", null, "返回项目页面，复制 API Key。"),
                ),
                h("div", { style: { marginBottom: "8px" } }, "填写配置："),
                h("ol", { style: { margin: "0 0 10px", paddingLeft: "22px" } },
                  h("li", null, "打开插件面板中的【虚拟人生】卡片。"),
                  h("li", null, "将 API Key 填入天气配置栏。"),
                  h("li", null, "填写城市名称和对应的经纬度。"),
                  h("li", null, "点击「保存设置」。"),
                ),
                h("div", { style: { marginBottom: "8px" } }, "几个容易出错的地方："),
                h("ul", { style: { margin: "0 0 10px", paddingLeft: "22px" } },
                  h("li", null, "API Key 长度为 8–128 位，只能包含字母、数字以及 . _ -，不要把其他说明文字一起复制进去。"),
                  h("li", null, "天气查询实际使用的是经纬度，城市名称主要用于提示词。经纬度填错会导致查询地点不正确。"),
                  h("li", null, "和风天气公共域名 api.qweather.com 正在停用。如果需要填写 API Host，请使用控制台提供的地址。"),
                  h("li", null, "免费版有每日调用额度限制。超过额度后，天气功能可能会退化为根据季节推测天气，而不是直接报错。"),
                ),
                h("div", { style: { fontWeight: 600, fontSize: "13.5px", margin: "18px 0 10px" } }, "3.2 Steam"),
                h("div", { style: { marginBottom: "8px" } }, "Steam 接入后，插件可以获取绑定账号的游戏状态，例如当前正在玩的游戏。"),
                h("div", { style: { marginBottom: "8px" } }, "获取 Key："),
                h("ol", { style: { margin: "0 0 10px", paddingLeft: "22px" } },
                  h("li", null, "打开 Steam API Key 申请页面（steamcommunity.com/dev/apikey）。"),
                  h("li", null, "使用 Steam 账号登录。"),
                  h("li", null, "在「Domain Name」中填写 localhost 即可。"),
                  h("li", null, "同意相关条款，点击 Register。"),
                  h("li", null, "页面会显示一串 32 位十六进制 Key，复制备用。"),
                ),
                h("div", { style: { marginBottom: "8px" } }, "填写配置："),
                h("ol", { style: { margin: "0 0 10px", paddingLeft: "22px" } },
                  h("li", null, "打开面板中的【Steam】卡片。"),
                  h("li", null, "将 Key 粘贴到 API Key 输入框。"),
                  h("li", null, "开启「接入 Steam 状态」。"),
                  h("li", null, "点击「保存设置」。"),
                  h("li", null, "在下方的「绑定表」中填写 QQ 号码和对应的 17 位 SteamID64。"),
                  h("li", null, "点击「绑定」完成关联。"),
                ),
                h("div", { style: { marginBottom: "8px" } }, "注意事项："),
                h("ul", { style: { margin: "0 0 10px", paddingLeft: "22px" } },
                  h("li", null, "Steam 隐私设置中的「游戏详情」必须设为公开，否则插件可能无法获取游戏时长等信息。"),
                  h("li", null, "如果游戏详情设置为私密，API 可能返回空对象而不报错，容易误以为账号没有游戏记录。"),
                  h("li", null, "API Key 绑定在 Steam 账号上，长期有效。需要更换时，先到 Steam 端注销原来的 Key。"),
                  h("li", null, "Key 只保存在本地，面板只会返回是否保存成功的状态，不会回传明文。"),
                  h("li", null, "更换绑定账号时，先在「绑定表」中点击「解绑」，再重新绑定即可。"),
                ),
                h("div", { style: { marginBottom: "8px" } }, "如何查找 SteamID64？"),
                h("div", { style: { marginBottom: "8px" } }, "打开 Steam 个人资料页面，查看浏览器地址栏。"),
                h("div", { style: { marginBottom: "8px" } }, "如果地址是 steamcommunity.com/profiles/7656119xxxxxxxxxx，其中的 17 位数字就是 SteamID64。"),
                h("div", { style: { marginBottom: "8px" } }, "如果使用的是自定义地址，例如 /id/xxx，可以在 Steam 客户端的「编辑个人资料」中查找，也可以使用第三方查询工具。不要向不可信的网站提供账号凭据。"),
                h("div", { id: "guide-ext", style: { fontWeight: 600, fontSize: "15px", margin: "24px 0 10px" } }, "4. 扩展功能"),
                h("div", { style: { marginBottom: "8px" } }, "以下功能可以按需启用，不使用时保持默认设置即可。"),
                h("div", { style: { fontWeight: 600, fontSize: "13.5px", margin: "18px 0 10px" } }, "4.1 生图"),
                h("div", { style: { marginBottom: "8px" } }, "生图功能允许她根据聊天内容主动生成图片，并通过 QQ 发送。"),
                h("div", { style: { marginBottom: "8px" } }, "使用前必须安装 dsh-connect-doubao。"),
                h("div", { style: { marginBottom: "8px" } }, "本插件本身不提供生图模型，而是调用 dsh-connect-doubao 注册的「豆包 生图」能力。因此，需要先安装该插件，并完成豆包扫码登录。"),
                h("div", { style: { marginBottom: "8px" } }, "在 DSH 终端中执行："),
                h("div", { style: { fontFamily: "ui-monospace, Consolas, monospace", fontSize: "12px", background: "rgba(127,127,127,0.12)", padding: "8px 10px", borderRadius: "6px", margin: "0 0 10px", wordBreak: "break-all" } }, "dsh plugin --profile desktop add dsh-connect-doubao"),
                h("div", { style: { marginBottom: "8px" } }, "安装完成后，打开 dsh-connect-doubao 的面板，扫码登录豆包。"),
                h("div", { style: { marginBottom: "8px" } }, "完成以上步骤后，再回到本插件的【生图】卡片进行配置。"),
                h("div", { style: { marginBottom: "8px" } }, "配置步骤："),
                h("ol", { style: { margin: "0 0 10px", paddingLeft: "22px" } },
                  h("li", null, "开启「允许她自己发图」。"),
                  h("li", null, "「服务商」保持为 doubao。"),
                  h("li", null, "「生图模型」保持为 image-gen。"),
                  h("li", null, "设置「每次最多发几张」，范围为 1–6。"),
                  h("li", null, "设置「超时（秒）」，默认值为 120。"),
                  h("li", null, "点击「保存设置」。"),
                ),
                h("div", { style: { marginBottom: "8px" } }, "服务商和模型使用默认值即可，一般不需要修改。"),
                h("div", { style: { marginBottom: "8px" } }, "参数说明："),
                h("ul", { style: { margin: "0 0 10px", paddingLeft: "22px" } },
                  h("li", null, "每次最多发几张：限制一次最多发送多少张图片。豆包通常一次返回 1–3 张，超过设置数量的图片只发送前几张。"),
                  h("li", null, "超时（秒）：限制单次生图请求的等待时间。一般生图需要 10–30 秒，默认 120 秒。如果超过设定时间仍未完成，插件会放弃本次生成，避免一直占用当前回复流程。"),
                ),
                h("div", { style: { marginBottom: "8px" } }, "其他说明："),
                h("ul", { style: { margin: "0 0 10px", paddingLeft: "22px" } },
                  h("li", null, "生图会消耗豆包额度，与聊天分开计费。"),
                  h("li", null, "修改生图开关、生成数量和超时时间后，保存即可生效。"),
                  h("li", null, "修改服务商或生图模型后，需要重启 DSH。"),
                  h("li", null, "豆包生成的图片会先下载为字节数据，再通过 QQ 发送。不能直接转发本机上的图片路径，否则 QQ 无法正常发送。"),
                  h("li", null, "不需要主动生图时，关闭「允许她自己发图」即可，其他配置会保留。"),
                ),
                h("div", { style: { marginBottom: "8px" } }, "如果出现「没有找到生图路由」或「生图模型没有开始回应」等提示，先检查 dsh-connect-doubao 是否安装，以及豆包是否已经完成登录。"),
                h("div", { style: { fontWeight: 600, fontSize: "13.5px", margin: "18px 0 10px" } }, "4.2 表情包"),
                h("div", { style: { marginBottom: "8px" } }, "表情包功能默认开启。"),
                h("div", { style: { marginBottom: "8px" } }, "如果不希望她直接使用未经筛选的新图片，可以开启「需要审核」。新图片会先进入待审核池，通过审核后才会被使用。"),
                h("div", { style: { marginBottom: "8px" } }, "「视觉分类」用于对图片进行分类。如果希望减少模型调用，可以关闭该选项。"),
                h("div", { style: { fontWeight: 600, fontSize: "13.5px", margin: "18px 0 10px" } }, "4.3 QQ 空间"),
                h("div", { style: { marginBottom: "8px" } }, "开启后，她可以主动发布 QQ 空间说说，也可以评论其他人的动态。"),
                h("div", { style: { marginBottom: "8px" } }, "如果觉得她发布得太频繁，可以调低「每日发布机会」。"),

                // ── 4.3.0 可见范围 ───────────────────────────────────
                h("div", { style: { fontWeight: 600, fontSize: "13px", margin: "16px 0 8px" } }, "说说可见范围"),
                h("div", { style: { marginBottom: "8px" } }, "「主动发动态」卡片里有一项「说说可见范围」，对定时动态、面板「立即发一条」和 qq_qzone_publish 都生效。"),
                h("ul", { style: { margin: "0 0 10px", paddingLeft: "22px" } },
                  h("li", null, "跟随账号默认：不指定，用 QQ 空间自己的设置。默认就是这一项。"),
                  h("li", null, "公开 / 好友可见 / 仅自己可见。"),
                ),
                h("div", { className: "hint", style: { margin: "6px 0 10px" } },
                  "配图说说是带照片的，公开面比纯文字大 —— 不确定就先设成「好友可见」或「仅自己可见」。"),

                // ── 4.3.1 配图 ───────────────────────────────────────
                h("div", { style: { fontWeight: 600, fontSize: "13px", margin: "16px 0 8px" } }, "给说说配图"),
                h("div", { style: { marginBottom: "8px" } }, "打开「发说说时配一张图」后，她会按说说正文自己拍一张，随说说一起发出去。"),
                h("div", { style: { marginBottom: "8px" } }, "这个开关只决定「允不允许配图」。真正出图要靠【生图】，所以有三项前置条件："),
                h("ol", { style: { margin: "0 0 10px", paddingLeft: "22px" } },
                  h("li", null, "【生图】卡片里的开关是打开的。"),
                  h("li", null, "已安装 dsh-connect-doubao（安装方法见第 4.1 节）。"),
                  h("li", null, "已在那个插件的面板里登录豆包。"),
                ),
                h("div", { className: "hint", style: { margin: "6px 0 10px" } },
                  "任何一项没就绪，说说照样发出去，只是不带图。配图是附加项，不会因为拍不出图就让整条说说发不出去。"),
                h("div", { style: { marginBottom: "8px" } }, "每条最多采用 1–3 张，默认 1 张。一次生图可能返回多张，这里限制的是「最多采用几张」——调大不会多生成，也不会变慢。"),
                h("div", { className: "hint", style: { margin: "6px 0 10px" } },
                  "如果【生图】是关着的，面板会在开关下面直接标红提示 —— 不用去翻日志。"),

                // ── 4.3.2 浏览器 ─────────────────────────────────────
                h("div", { style: { fontWeight: 600, fontSize: "13px", margin: "16px 0 8px" } }, "会不会弹出浏览器窗口？"),
                h("div", { style: { marginBottom: "8px" } }, "不会。发说说、发带图说说、读说说、评论、删除，全部走 QQ 空间的 HTTP 接口，不启动任何浏览器。"),
                h("div", { style: { marginBottom: "8px" } }, "配图也一样：豆包生图走的是 API，浏览器只在那个插件里扫码登录时用一次。"),
                h("div", { className: "hint", style: { margin: "6px 0 10px" } },
                  "唯一会打开浏览器的是 NapCat 登录（见第 2.2 节），和发说说无关，而且那个开关默认就可以关掉。"),
                h("div", { style: { fontWeight: 600, fontSize: "13.5px", margin: "18px 0 10px" } }, "4.4 联网与天气"),
                h("div", { style: { marginBottom: "8px" } }, "需要查询最新资讯或天气时，再配置对应的 API Key。"),
                h("div", { style: { marginBottom: "8px" } }, "没有配置 Key 也不影响基本聊天，只是无法使用依赖这些服务的功能。"),
                h("div", { id: "guide-reply", style: { fontWeight: 600, fontSize: "15px", margin: "24px 0 10px" } }, "5. 回复方式与人格设置"),
                h("div", { style: { fontWeight: 600, fontSize: "13.5px", margin: "18px 0 10px" } }, "5.1 群聊回复"),
                h("div", { style: { marginBottom: "8px" } }, "插件默认会回复私聊消息，群聊消息则只归档、不主动回复。"),
                h("div", { style: { marginBottom: "8px" } }, "如果希望她参与群聊，需要调整群聊回复模式。"),
                h("div", { style: { marginBottom: "8px" } }, "选择「智能判断」后，还需要填写「她的名字」和「感兴趣的话题」。"),
                h("div", { style: { marginBottom: "8px" } }, "智能判断的处理方式如下："),
                h("ul", { style: { margin: "0 0 10px", paddingLeft: "22px" } },
                  h("li", null, "在群聊中被直接叫到时，会触发回复。"),
                  h("li", null, "没有被叫到时，会根据消息内容进行评分。"),
                  h("li", null, "评分达到设定的阈值后，才会主动参与讨论。"),
                ),
                h("div", { style: { marginBottom: "8px" } }, "如果觉得她在群里太活跃，可以适当调高回复阈值。"),
                h("div", { style: { fontWeight: 600, fontSize: "13.5px", margin: "18px 0 10px" } }, "5.2 人格设定"),
                h("div", { style: { marginBottom: "8px" } }, "如果觉得她的语气、性格或聊天习惯不符合预期，可以在人格配置中进行调整。"),
                h("div", { style: { marginBottom: "8px" } }, "人格主要影响说话方式和交流风格，不会替代系统提示词。留空时使用插件默认人设。"),
                h("div", { style: { marginBottom: "8px" } }, "另外，人格设定不会改变插件本身的功能。例如，修改人格不会移除生图、天气查询或 Steam 状态获取能力，这些能力由插件代码实现。"),
                h("div", { id: "guide-panel", style: { fontWeight: 600, fontSize: "15px", margin: "24px 0 10px" } }, "6. 面板配置说明"),
                h("div", { style: { marginBottom: "8px" } }, "以下按照面板从上到下的顺序介绍各个模块。已经在前面详细介绍过的功能，这里只说明配置用途，避免重复操作步骤。"),
                h("div", { style: { marginBottom: "8px" } }, "模型：默认选择「跟随宿主默认」。需要单独指定模型时，再选择对应的服务商和模型。更换服务商后记得重新选择模型。"),
                h("div", { style: { marginBottom: "8px" } }, "自动回复：控制私聊和群聊的自动回复开关，以及群聊判断所需的名字、感兴趣的话题等配置。"),
                h("div", { style: { marginBottom: "8px", padding: "10px 12px", background: "rgba(127,127,127,0.08)", borderRadius: "8px" } },
                  h("div", { style: { fontWeight: 600, marginBottom: "6px" } }, "共享会话模式（两种模式的区别）"),
                  h("div", { style: { marginBottom: "4px" } }, "无论开关如何，她都会注入最近对话、长期记忆、情感状态和念头。也就是说「她记得你」这件事不依赖这个开关。"),
                  h("div", { style: { marginBottom: "4px" } }, "关闭（默认）：每轮生成时只用注入的上下文，不保留内部推理过程。token 消耗低（约 4,700/轮），适合日常轻聊。"),
                  h("div", { style: { marginBottom: "4px" } }, "开启：同一个对话始终使用同一个 AI 会话，她保留完整的推理链和工具调用历史。主动消息也知道你们聊过什么（比如「上次那个面试怎么样了？」）。token 消耗较高（约 35,000/轮），适合深度陪伴。"),
                  h("div", null, "两种模式可以随时切换，不需要重启。切换后旧会话会自动清理并重建。"),
                ),
                h("div", { style: { marginBottom: "8px" } }, "链接解析：控制是否提取消息中链接的标题、封面，以及最多附带多少张图片。"),
                h("div", { style: { marginBottom: "8px" } }, "虚拟人生：设置她自己的作息、穿搭、三餐等日常信息，天气 Key 也在这里填写。"),
                h("div", { style: { marginBottom: "8px" } }, "主动发动态：控制是否主动发布 QQ 空间动态，可以通过「每日发布机会」调整频率。"),
                h("div", { style: { marginBottom: "8px" } }, "情感与关系：管理好感度、亲密度和八维情绪等状态。"),
                h("div", { style: { marginBottom: "8px" } }, "长期记忆：保存和整理重要聊天内容。关闭「用模型提炼」可以减少模型调用，但可能影响记忆准确性。"),
                h("div", { style: { marginBottom: "8px" } }, "表情包：管理表情包的使用、审核和视觉分类。"),
                h("div", { style: { marginBottom: "8px" } }, "回复节奏：调整批量窗口、分段间隔和每分钟回复上限。"),
                h("div", { style: { marginBottom: "8px" } }, "Steam：接入 Steam 游戏状态，并管理 QQ 号码与 SteamID64 的绑定关系。"),
                h("div", { style: { marginBottom: "8px" } }, "生图：管理生图开关、服务商、模型、生成数量和超时时间。"),
                h("div", { style: { marginBottom: "8px" } }, "回复范围：设置哪些私聊和群聊可以触发回复。可以使用白名单，也可以屏蔽指定群聊。"),
                h("div", { style: { marginBottom: "8px" } }, "NapCat：管理 NapCat 相关配置，包括自动打开浏览器、启动宽限期等。一般不需要修改。"),
                h("div", { style: { marginBottom: "8px" } }, "归档：管理聊天记录的保留时间，默认保留 30 天。需要长期保存时，可以开启「永久保存」。"),
                h("div", { style: { marginBottom: "8px" } }, "会话与上下文：控制历史消息数量和会话保留时间。增加历史消息数量有助于保持对话连贯性，但会增加 Token 消耗和请求耗时。"),
                h("div", { style: { marginBottom: "8px" } }, "虚拟生活与主动消息：管理她的日常作息和主动联系行为。消息过于频繁时，可以调低每日上限或调大最小间隔。"),
                h("div", { style: { marginBottom: "8px" } }, "长期记忆与情感：管理记忆整理、关系状态和情绪变化。"),
                h("div", { style: { marginBottom: "8px" } }, "其他配置"),
                h("div", { style: { marginBottom: "8px" } }, "管理员：填写自己的 QQ 号码，用于通过私聊远程管理插件。"),
                h("div", { id: "guide-restore", style: { fontWeight: 600, fontSize: "15px", margin: "24px 0 10px" } }, "7. 配置恢复"),
                h("div", { style: { fontWeight: 600, fontSize: "13.5px", margin: "18px 0 10px" } }, "7.1 重置配置"),
                h("div", { style: { marginBottom: "8px" } }, "如果配置文件损坏，或者需要重新进行首次配置，可以通过重命名配置文件来重置。"),
                h("div", { style: { marginBottom: "8px" } }, "⚠️ 不要直接删除 config.json。"),
                h("div", { style: { marginBottom: "8px" } }, "文件中保存着 NapCat Token 等重要信息。直接删除可能导致登录状态丢失，需要重新扫码。"),
                h("div", { style: { marginBottom: "8px" } }, "操作步骤："),
                h("ol", { style: { margin: "0 0 10px", paddingLeft: "22px" } },
                  h("li", null, "打开配置文件目录：%USERPROFILE%\\.dsh-qq-access\\"),
                  h("li", null, "找到 config.json。"),
                  h("li", null, "将它重命名为 config.json.bak。"),
                  h("li", null, "重新启动 DSH。"),
                ),
                h("div", { style: { marginBottom: "8px" } }, "如果插件支持在配置文件缺失时自动创建默认配置，就会重新进入首次配置流程。"),
                h("div", { style: { fontWeight: 600, fontSize: "13.5px", margin: "18px 0 10px" } }, "7.2 只修改了部分配置，其他设置会丢失吗？"),
                h("div", { style: { marginBottom: "8px" } }, "正常情况下不会。"),
                h("div", { style: { marginBottom: "8px" } }, "面板每次保存只会提交实际修改过的配置项，不会主动覆盖其他未修改的设置。因此，遇到单项功能异常时，优先检查对应配置，不必直接重置整个配置文件。"),
                h("div", { style: { marginBottom: "8px" } }, "如果通过 Agent 或文本编辑器直接修改 config.json，建议先备份文件，并确认只修改了目标字段。"),
                h("div", { id: "guide-tips", style: { fontWeight: 600, fontSize: "15px", margin: "24px 0 10px" } }, "8. 使用建议"),
                h("ul", { style: { margin: "0 0 10px", paddingLeft: "22px" } },
                  h("li", null, "修改配置后，先确认保存成功，再刷新页面或重启 DSH。"),
                  h("li", null, "模型、生图服务商和 NapCat 配置变更后，记得重启。"),
                  h("li", null, "使用扩展功能前，确认所需的前置插件和 API Key 已经配置好。"),
                  h("li", null, "不熟悉的配置项建议先保留默认值，确认功能正常后再逐步调整。"),
                  h("li", null, "定期备份 config.json，不要随意删除或覆盖。"),
                  h("li", null, "不要公开 API Key、NapCat Token 等敏感信息。"),
                ),
                h("div", { style: { marginBottom: "8px" } }, "以上就是插件的主要配置方法。大部分功能都可以直接通过面板完成，不需要手动修改配置文件。"),
              ),
            )
          : null,

        h("div", { id: "sec-daily", className: "sec-head" }, "总览与日常"),
        h("div", { style: {} },
        h(Card, { title: "自动回复" },
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "避免重复说过的话"),
              h("div", { className: "hint" }, "她连续几轮说同一句（开场白、口头禅、同一个梗）时，先带着「你刚才已经说过」重问一次；重问后仍重复就照发，不会把回复吞掉")),
            h(Switch, { checked: form.avoidRepeat, onChange: (v) => patch("avoidRepeat")(v) }),
          ),
          form.avoidRepeat
            ? h("div", { className: "row" },
                h("div", null,
                  h("div", { className: "lbl" }, "复读相似度阈值"),
                  h("div", { className: "hint" }, "越高越严格。0.7 能抓住「加语气词、换标点、多一句尾巴」这类改写；0.9 只拦几乎逐字相同的。范围 0.5–1")),
                h("input", { type: "number", min: 0.5, max: 1, step: 0.05, value: form.repeatThreshold, onChange: (e) => patch("repeatThreshold")(e.target.value) }),
              )
            : null,
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "共享会话模式"),
              h("div", { className: "hint" }, "无论开关如何，她都会注入最近对话、长期记忆、情感状态和念头。开启后额外记住完整推理过程和工具调用历史，主动消息也知道你们聊过什么；关闭则每次全新推理（省 token）。会话回收后下次自动恢复。"),
            ),
            h(Switch, { checked: form.sharedAgent, onChange: (v) => patch("sharedAgent")(v) }),
          ),
          h("div", { className: "row" },
            h("div", null, h("div", { className: "lbl" }, "私聊自动回复"), h("div", { className: "hint" }, "关闭后仍会归档消息，只是不再自动生成回复")),
            h(Switch, { checked: form.replyPrivate, onChange: patch("replyPrivate") }),
          ),
          h("div", { className: "row" },
            h("div", null, h("div", { className: "lbl" }, "群聊回复"), h("div", { className: "hint" }, "默认关闭：群消息只归档不回。打开后「智能」= 被 @ / 被引用 / 被叫名字，或内容她感兴趣时才回")),
            h("select", { value: form.replyGroup, onChange: (e) => patch("replyGroup")(e.target.value) },
              h("option", { value: "off" }, "不回复（只归档）"),
              h("option", { value: "mention" }, "仅被 @ 时回复"),
              h("option", { value: "smart" }, "智能判断"),
              h("option", { value: "all" }, "每条都回复"),
            ),
          ),
          form.replyGroup === "smart"
            ? h("div", null,
                h("div", { className: "row" },
                  h("div", null, h("div", { className: "lbl" }, "回复阈值"), h("div", { className: "hint" }, "分数达到才回；调高更安静，调低更爱说话（1–10）")),
                  h("input", { type: "number", min: 1, max: 10, value: form.smartThreshold, onChange: (e) => patch("smartThreshold")(e.target.value) }),
                ),
                h("div", { className: "row" },
                  h("div", null, h("div", { className: "lbl" }, "她的名字"), h("div", { className: "hint" }, "被叫到这些名字就回，逗号分隔；QQ 号总是算在内")),
                  h("input", { type: "text", placeholder: "小鱼, 小助手", value: form.selfNames, onChange: (e) => patch("selfNames")(e.target.value) }),
                ),
                h("div", { className: "hint" }, "感兴趣的话题词（逗号或换行分隔；留空用内置默认表）"),
                h("textarea", {
                  value: form.interests,
                  onChange: (e) => patch("interests")(e.target.value),
                  placeholder: "游戏, 动漫, 电影, 编程, 考试, 吃饭, 猫, 天气",
                }),
                h("div", { className: "row" },
                  h("div", null, h("div", { className: "lbl" }, "从对话里学习兴趣"), h("div", { className: "hint" }, "她回过的群消息里出现的话题会加权，随时间衰减")),
                  h(Switch, { checked: form.learnInterests, onChange: (v) => patch("learnInterests")(v) }),
                ),
                state && state.groupGate
                  ? h("div", { className: "hint" },
                      "已判定 " + (state.groupGate.counts?.considered ?? 0) + " 条 · 回复 " + (state.groupGate.counts?.replied ?? 0) +
                      " · 跳过 " + (state.groupGate.counts?.skipped ?? 0) +
                      " · 学到 " + (state.groupGate.learnedTopics ?? 0) + " 个话题" +
                      (state.groupGate.last
                        ? "｜最近一条：" + (state.groupGate.last.reply ? "回复" : "跳过") +
                          "（score=" + state.groupGate.last.score + "，" + state.groupGate.last.detail + "）"
                        : ""))
                  : null,
              )
            : null,
        ),

        ),
        h("div", { style: {} },
        h(Card, { title: "回复范围" },
          h("div", { className: "row" },
            h("div", null, h("div", { className: "lbl" }, "私聊范围")),
            h("select", { value: form.privateMode, onChange: (e) => patch("privateMode")(e.target.value) },
              h("option", { value: "all" }, "所有人"),
              h("option", { value: "allowlist" }, "仅白名单"),
              h("option", { value: "disabled" }, "全部忽略"),
            ),
          ),
          h("div", { className: "row" },
            h("div", null, h("div", { className: "lbl" }, "私聊白名单"), h("div", { className: "hint" }, "QQ 号，逗号分隔；仅白名单模式生效")),
            h("input", { type: "text", value: form.privateIds, onChange: (e) => patch("privateIds")(e.target.value), placeholder: "123456789" }),
          ),
          h("div", { className: "row" },
            h("div", null, h("div", { className: "lbl" }, "群消息")),
            h("select", { value: form.groupMode, onChange: (e) => patch("groupMode")(e.target.value) },
              h("option", { value: "all" }, "全部接收"),
              h("option", { value: "allowlist" }, "仅白名单群"),
              h("option", { value: "disabled" }, "全部忽略"),
            ),
          ),
          h("div", { className: "row" },
            h("div", null, h("div", { className: "lbl" }, "群白名单"), h("div", { className: "hint" }, "群号，逗号分隔；仅白名单群模式生效")),
            h("input", { type: "text", value: form.groupIds, onChange: (e) => patch("groupIds")(e.target.value), placeholder: "123456789" }),
          ),
          h("div", { className: "row" },
            h("div", null, h("div", { className: "lbl" }, "屏蔽的 QQ"), h("div", { className: "hint" }, "这些人的消息一律忽略，优先于其它设置")),
            h("input", { type: "text", value: form.blockedUsers, onChange: (e) => patch("blockedUsers")(e.target.value) }),
          ),
          h("div", { className: "row" },
            h("div", null, h("div", { className: "lbl" }, "屏蔽的群"), h("div", { className: "hint" }, "这些群一条都不收")),
            h("input", { type: "text", value: form.blockedGroups, onChange: (e) => patch("blockedGroups")(e.target.value) }),
          ),
          h("div", { className: "row" },
            h("div", null, h("div", { className: "lbl" }, "管理员 QQ"), h("div", { className: "hint" }, "可用插件工具操作 QQ；群内仍按普通成员处理")),
            h("input", { type: "text", value: form.ownerIds, onChange: (e) => patch("ownerIds")(e.target.value) }),
          ),
        ),

        ),
        h("div", { style: {} },
        h(Card, { title: "回复节奏" },
          // 分段规则。放在卡片最前面：这是最容易「看起来坏了」的一项 ——
          // 切太碎像刷屏，切不开又像不分段。
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "按逗号分段"),
              h("div", { className: "hint" },
                "开着时「在呢，刚忙完，怎么了」会拆成三条发出去，像真人打字。",
                "关掉后只按换行分段，适合她经常发代码、JSON、英文长句的场景。"),
            ),
            h(Switch, { checked: form.commaSplit !== false, onChange: (v) => patch("commaSplit")(v) }),
          ),
          h("div", { className: "hint", style: { margin: "0 0 10px" } },
            "代码块和行内代码永远整块保留，不受这一项影响。"),
          // 会话回收：空闲多久之后销毁内存里的 agent。
          // 这个值直接决定「隔一会儿再聊，她还记不记得刚才说到哪」。
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "会话保留时间（分钟）"),
              h("div", { className: "hint" }, form.sharedAgent ? "共享会话模式下回收只是释放内存：下次聊天自动恢复完整历史，连续感不受影响。填 0 表示永不回收。范围 0–1440" : "隔这么久没说话，就把这个对话的上下文从内存里清掉。下次再聊会重新补最近 20 条历史，但「上次说到哪」的连续感会弱一些。填 0 表示永不清理。范围 0–1440")),
            h("input", {
              type: "number", min: 0, max: 1440, value: form.idleMinutes,
              disabled: form.neverEvict === true,
              onChange: (e) => patch("idleMinutes")(e.target.value),
            }),
          ),
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "永不回收"),
              h("div", { className: "hint" }, form.sharedAgent ? "共享会话模式下此项作用减弱：即使回收，历史也通过恢复机制保留。此选项只控制内存占用。" : "打开后所有对话的上下文一直留着，只能靠重启 DSH 释放。聊过的人多时会占内存，但她的连续感最好")),
            h(Switch, {
              checked: form.neverEvict === true,
              onChange: (v) => { patch("neverEvict")(v); if (v) patch("idleMinutes")(0); else if (Number(form.idleMinutes) <= 0) patch("idleMinutes")(30); },
            }),
          ),
          // 每次新建会话时补多少条历史。
          // 重启 DSH、或空闲超过「会话保留时间」之后，agent 会重建 ——
          // 重建后她能看到多少「之前聊过什么」，完全由这个数决定。
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "重建后补多少条历史"),
              h("div", { className: "hint" }, form.sharedAgent ? "共享会话模式下此项作用减弱：完整历史由会话自动保持，此选项只影响额外注入的上下文。范围 0–100，默认 20" : "重启或空闲回收后，新会话会把最近这么多条聊天记录重新读一遍。调大她更容易接上「上次说到哪」，代价是每次请求变长。范围 0–100，默认 20")),
            h("input", {
              type: "number", min: 0, max: 100, value: form.contextMessages,
              onChange: (e) => patch("contextMessages")(e.target.value),
            }),
          ),
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "批量窗口（秒）"),
              h("div", { className: "hint" }, "她话还没说完就回了？把这个调大。收到消息后等这么久、确认没有新消息才回复，窗口内的几句合并成一轮。默认 1.2 秒；5–10 秒多数人觉得最自然，60 秒等于每分钟统一处理一次。范围 0–600 秒，改完即时生效")),
            h("input", {
              type: "number", min: 0, max: 600, step: 0.1, value: form.debounceSec,
              onChange: (e) => patch("debounceSec")(e.target.value),
            }),
          ),
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "轮询间隔（秒）"),
              h("div", { className: "hint" }, "多久向 NapCat 查一次最近消息，补上推送丢失的部分。范围 15–3600 秒")),
            h("input", {
              type: "number", min: 15, max: 3600, value: form.pollSeconds,
              onChange: (e) => patch("pollSeconds")(e.target.value),
            }),
          ),
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "轮询补漏"),
              h("div", { className: "hint" }, "每个周期向 NapCat 查一次最近消息，防止推送丢失（5 分钟前的只归档不回复）")),
            h(Switch, { checked: form.pollEnabled, onChange: patch("pollEnabled") }),
          ),
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "分段最小间隔（秒）"),
              h("div", { className: "hint" }, "拆成多条发送时，相邻两条之间至少等这么久")),
            h("input", {
              type: "number", min: 0, max: 30, step: 0.1, value: form.segmentMinSec,
              onChange: (e) => patch("segmentMinSec")(e.target.value),
            }),
          ),
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "分段最大间隔（秒）"),
              h("div", { className: "hint" }, "再长也不会超过这个上限，避免长句卡太久")),
            h("input", {
              type: "number", min: 0, max: 60, step: 0.1, value: form.segmentMaxSec,
              onChange: (e) => patch("segmentMaxSec")(e.target.value),
            }),
          ),
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "每字追加（毫秒）"),
              h("div", { className: "hint" }, "越长的句子等得越久，更像真人打字；0 = 固定用最小间隔")),
            h("input", {
              type: "number", min: 0, max: 500, step: 10, value: form.segmentPerCharMs,
              onChange: (e) => patch("segmentPerCharMs")(e.target.value),
            }),
          ),
          h("div", { className: "hint" },
            "当前效果：「好的」等 " + gapFor("好的") + " 秒，「今天过得怎么样呀，要不要一起打游戏」等 "
            + gapFor("今天过得怎么样呀，要不要一起打游戏") + " 秒。改完保存即时生效。"),
        ),

        ),
        h("div", { style: {} },
        h(Card, { title: "主动消息" },
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "启用主动消息"),
              h("div", { className: "hint" }, "走现有轮询，不新增定时器。开启后所有主动策略与参数都在这张卡片里管理")),
            h("div", { style: { display: "flex", alignItems: "center", gap: "8px" } },
              form.lifeProactive
                ? h("button", {
                    className: (state && state.proactive && state.proactive.paused) ? "primary" : "ghost",
                    style: { height: "26px", padding: "0 10px", fontSize: "12px" },
                    onClick: toggleProactivePause,
                  }, (state && state.proactive && state.proactive.paused) ? "恢复主动" : "暂停主动")
                : null,
              h(Switch, { checked: form.lifeProactive, onChange: (v) => patch("lifeProactive")(v) }),
            ),
          ),
          !form.lifeProactive ? null : h("div", null,
            // 触发时机：同模块双开关（可单开，也可同时开启）
            h("div", { style: { paddingTop: "8px" } },
              h("div", { className: "lbl" }, "触发时机（可单开，也可同时开启）"),
              h("div", { className: "mode-grid" },
                h("div", { className: "mode-box " + (form.lifeProactiveWindowEnabled !== false ? "on" : "") },
                  h("div", { className: "mode-top" },
                    h("span", { className: "mode-title" }, "随机时间窗（原有版本）"),
                    h(Switch, { checked: form.lifeProactiveWindowEnabled !== false, onChange: (v) => patch("lifeProactiveWindowEnabled")(v) }),
                  ),
                  h("div", { className: "hint" }, "按虚拟人生日程里的「想说点什么」窗口和随机抖动挑时间发送"),
                ),
                h("div", { className: "mode-box " + (form.lifeProactiveAutoEnabled === true ? "on" : "") },
                  h("div", { className: "mode-top" },
                    h("span", { className: "mode-title" }, "模型自主选择时间"),
                    h(Switch, { checked: form.lifeProactiveAutoEnabled === true, onChange: (v) => patch("lifeProactiveAutoEnabled")(v) }),
                  ),
                  h("div", { className: "hint" }, "由未闭环话题和预约驱动，允许模型输出 [SKIP] 暂不打扰。双开时优先处理自主触发"),
                ),
              ),
              (form.lifeProactiveWindowEnabled === false && form.lifeProactiveAutoEnabled !== true)
                ? h("div", { className: "warnbar" }, "两个时机策略均已关闭，不会发送主动消息。")
                : null,
            ),
            // 快捷预设
            h("div", { className: "row" },
              h("div", null,
                h("div", { className: "lbl" }, "快捷预设"),
                h("div", { className: "hint" }, "一键填入推荐的时机策略和频率参数，点「保存设置」后生效")),
              h("div", { style: { display: "flex", gap: "6px", flexWrap: "wrap" } },
                h("button", { className: "ghost", title: "仅随机窗口 · 2次/天 · 最小间隔180分钟 · 关闭未闭环话题", onClick: () => applyLifePreset("quiet") }, "安静省心"),
                h("button", { className: "ghost", title: "双开（随机窗口 + 模型自主） · 5次/天 · 最小间隔90分钟", onClick: () => applyLifePreset("daily") }, "自然日常"),
                h("button", { className: "ghost", title: "仅模型自主 · 8次/天 · 最小间隔45分钟", onClick: () => applyLifePreset("active") }, "高互动"),
              ),
            ),
            // 发送范围
            h("div", { className: "row" },
              h("div", null,
                h("div", { className: "lbl" }, "允许私聊主动"),
                h("div", { className: "hint" }, "私聊总闸门；具体给谁发在下方「目标会话与内容方向」勾选")),
              h(Switch, { checked: form.lifeProactivePrivate, onChange: (v) => patch("lifeProactivePrivate")(v) }),
            ),
            h("div", { className: "row" },
              h("div", null,
                h("div", { className: "lbl" }, "允许群聊主动"),
                h("div", { className: "hint" }, "默认关闭：群聊里没人叫你就不该说话")),
              h(Switch, { checked: form.lifeProactiveGroup, onChange: (v) => patch("lifeProactiveGroup")(v) }),
            ),
            // 核心频率
            h("div", { className: "row" },
              h("div", null,
                h("div", { className: "lbl" }, "主动密度预设"),
                h("div", { className: "hint" }, "一键填入每天上限、最小间隔和静默保底时长；手改下方任意一项自动切为自定义")),
              h("select", {
                value: form.lifeProactiveDensity || "balanced",
                onChange: (e) => {
                  const v = e.target.value;
                  patch("lifeProactiveDensity")(v);
                  const presets = {
                    restrained: { max: 2, gap: 180, silence: 48 },
                    balanced: { max: 5, gap: 90, silence: 24 },
                    active: { max: 8, gap: 45, silence: 10 },
                  };
                  if (presets[v]) {
                    patch("lifeMaxPerDay")(presets[v].max);
                    patch("lifeMinGap")(presets[v].gap);
                    patch("lifeProactiveSilenceHours")(presets[v].silence);
                  }
                },
              },
                h("option", { value: "restrained" }, "克制（2次/天 · 静默48h保底）"),
                h("option", { value: "balanced" }, "均衡（5次/天 · 静默24h保底）"),
                h("option", { value: "active" }, "热情（8次/天 · 静默10h保底）"),
                h("option", { value: "custom" }, "自定义"),
              ),
            ),
            h("div", { className: "row" },
              h("div", null,
                h("div", { className: "lbl" }, "每天最多几次"),
                h("div", { className: "hint" }, "上限，不是固定值。明确约定提醒（如「10点叫我」）不受最小间隔拦截")),
              h("input", { type: "number", min: 0, max: 24, value: form.lifeMaxPerDay, onChange: (e) => { patch("lifeMaxPerDay")(e.target.value); patch("lifeProactiveDensity")("custom"); } }),
            ),
            h("div", { className: "row" },
              h("div", null,
                h("div", { className: "lbl" }, "最小间隔（分钟）"),
                h("div", { className: "hint" }, "两次普通主动消息之间至少隔这么久，避免时间点挤在一起")),
              h("input", { type: "number", min: 10, max: 720, value: form.lifeMinGap, onChange: (e) => { patch("lifeMinGap")(e.target.value); patch("lifeProactiveDensity")("custom"); } }),
            ),
            h("div", { className: "row" },
              h("div", null,
                h("div", { className: "lbl" }, "静默保底唤醒（小时）"),
                h("div", { className: "hint" }, "仅在「没有待触发预约」且非深夜（00:00–07:30）/非睡觉日程时，超过该时长唤醒模型一次由它决定发或跳过")),
              h("input", { type: "number", min: 1, max: 168, value: form.lifeProactiveSilenceHours ?? 24, onChange: (e) => { patch("lifeProactiveSilenceHours")(e.target.value); patch("lifeProactiveDensity")("custom"); } }),
            ),
            h("div", { className: "row" },
              h("div", null,
                h("div", { className: "lbl" }, "未闭环话题（模型自动记录）"),
                h("div", { className: "hint" },
                  form.lifeProactiveAutoEnabled === true
                    ? "开启后，模型会在聊天后自动记下值得回头再问的事，优先主动跟进"
                    : "开启后会自动记录；需同时开启「模型自主选择时间」才会主动触发跟进")),
              h(Switch, { checked: form.lifeFollowupsEnabled !== false, onChange: (v) => patch("lifeFollowupsEnabled")(v) }),
            ),
            // 折叠区 1：高级节奏与随机参数
            h("div", { className: "subsec" },
              h("div", { className: "subsec-head", onClick: () => setProactiveAdvOpen((v) => !v) },
                h("span", null, "高级节奏与随机参数", h("span", { className: "tag" }, "离散度 / 随机幅度 / 补发窗口")),
                h("span", null, proactiveAdvOpen ? "收起 ▴" : "展开 ▾"),
              ),
              !proactiveAdvOpen ? null : h("div", { className: "subsec-body" },
                h("div", { className: "row" },
                  h("div", null,
                    h("div", { className: "lbl" }, "次数离散程度"),
                    h("div", { className: "hint" }, "标准差 ÷ 均值。0.1 很集中；0.5 标准钟形；1.0 接近均匀分布（默认 0.5）")),
                  h("input", { type: "number", min: 0.05, max: 2, step: 0.05, value: form.lifeSpread, onChange: (e) => patch("lifeSpread")(e.target.value) }),
                ),
                h("div", { className: "row" },
                  h("div", null,
                    h("div", { className: "lbl" }, "时间随机幅度（分钟）"),
                    h("div", { className: "hint" }, "日程「大概这个点」前后浮动多少；0 = 精确按日程，同一天固定")),
                  h("input", { type: "number", min: 0, max: 240, value: form.lifeJitter, onChange: (e) => patch("lifeJitter")(e.target.value) }),
                ),
                h("div", { className: "row" },
                  h("div", null,
                    h("div", { className: "lbl" }, "到点后多久内补发（分钟）"),
                    h("div", { className: "hint" }, "过了这个宽度还没轮询到，这条就跳过，不补发")),
                  h("input", { type: "number", min: 5, max: 180, value: form.lifeGrace, onChange: (e) => patch("lifeGrace")(e.target.value) }),
                ),
              ),
            ),
            // 折叠区 2：目标会话与内容方向
            h("div", { className: "subsec" },
              h("div", { className: "subsec-head", onClick: () => setProactiveTargetOpen((v) => !v) },
                h("span", null, "目标会话与内容方向", h("span", { className: "tag" }, "勾选对象 / 说话偏好 / 重抽")),
                h("span", null, proactiveTargetOpen ? "收起 ▴" : "展开 ▾"),
              ),
              !proactiveTargetOpen ? null : h("div", { className: "subsec-body" },
                h("div", { style: { padding: "8px 0 6px" } },
                  h("div", { className: "lbl" }, "主动消息会话"),
                  h("div", { className: "hint" }, "只有勾选的会话才会收到主动消息；列表来自本地归档"),
                  !targets.length
                    ? h("div", { className: "hint" }, "还没有可选的会话——先和她聊几句，再回来刷新")
                    : h("div", null, targets.slice(0, 30).map((t, idx) => h("div", { key: t.kind + ":" + t.peerId, className: "row" },
                        h("div", null,
                          h("div", { className: "lbl" }, (t.kind === "group" ? "群 " : "私聊 ") + t.peerId),
                          h("div", { className: "hint" }, t.lastAt ? "最近活跃 " + new Date(t.lastAt).toLocaleString() : "无活跃记录")),
                        h(Switch, {
                          checked: t.selected === true,
                          onChange: (v) => setTargets((prev) => prev.map((x, i) => i === idx ? { ...x, selected: v, enabled: v } : x)),
                        }),
                      ))),
                  h("div", { style: { display: "flex", gap: "8px", marginTop: "6px" } },
                    h("button", { className: "ghost", onClick: loadTargets, disabled: busy }, "刷新会话列表"),
                    h("button", { className: "ghost", onClick: saveTargets, disabled: busy }, "保存勾选"),
                  ),
                ),
                h("div", { style: { padding: "8px 0 6px", borderTop: ".5px solid var(--dsw-alias-border-l2)" } },
                  h("div", { className: "lbl" }, "内容方向"),
                  h("div", { className: "hint" }, "长期遵循的偏好，比如「多聊生活小事，别总问我在干嘛」；留空则按日程念头或对话语境发挥"),
                  h("textarea", {
                    value: form.lifeHint,
                    maxLength: 500,
                    placeholder: "例：多分享自己遇到的小事，不要每次都用问句结尾",
                    onChange: (e) => patch("lifeHint")(e.target.value),
                    style: { minHeight: "60px" },
                  }),
                ),
                h("div", { className: "row" },
                  h("div", null,
                    h("div", { className: "lbl" }, "重新抽取今天的安排"),
                    h("div", { className: "hint" }, "按当前的上限、离散度、最小间隔重算今天的次数和时间点，已发次数照常保留")),
                  h("button", { className: "ghost", disabled: busy, onClick: reseedToday }, busy ? "处理中…" : "重抽"),
                ),
              ),
            ),
            // 折叠区 3：状态摘要与测试（默认折叠）
            h("div", { className: "subsec" },
              h("div", { className: "subsec-head", onClick: () => setProactiveStatusOpen((v) => !v) },
                h("span", null, "状态摘要与测试", h("span", { className: "tag" }, "默认折叠")),
                h("span", null, proactiveStatusOpen ? "收起 ▴" : "展开 ▾"),
              ),
              !proactiveStatusOpen ? null : h("div", { className: "subsec-body" },
                (() => {
                  const st = state?.proactive;
                  if (!st) return null;
                  const last = st.lastSentAt ? new Date(st.lastSentAt).toLocaleString("zh-CN") : "还没发过";
                  const wins = (st.windowsToday ?? []).length ? st.windowsToday.join("、") : "今天没有安排";
                  return h("div", { className: "hint", style: { padding: "8px 0 4px", lineHeight: "20px" } },
                    "策略：" + (st.mode === "both" ? "随机窗口 + 模型自主" : st.mode === "auto" ? "仅模型自主" : st.mode === "window" ? "仅随机窗口" : "均未开启") +
                    (st.paused ? " · 已暂停" : ""),
                    h("br"),
                    "今天已发 " + (st.sentToday ?? 0) + " / " + (st.maxPerDay ?? 0) + " 次，还剩 " + (st.remaining ?? 0) + " 次",
                    h("br"),
                    "今天的窗口：" + wins + "（到点后 " + (st.graceMinutes ?? 30) + " 分钟内有效）",
                    h("br"),
                    "上次发送：" + last + " · 待问话题：" + (st.openFollowupsCount || 0),
                    st.nextPing ? h("span", null, h("br"), "下次预约：" + new Date(st.nextPing.dueAt).toLocaleTimeString() + "（" + st.nextPing.reason + "）") : null,
                    st.lastSkipReason ? h("span", null, h("br"), "上次跳过：" + st.lastSkipReason) : null,
                    h("br"),
                    "目标：" + ((st.targets ?? []).length ? st.targets.join("、") : "没有勾选任何会话"),
                  );
                })(),
                h("div", { className: "row" },
                  h("div", null,
                    h("div", { className: "lbl" }, "立即测试"),
                    h("div", { className: "hint" }, "马上发一条，不用等日程窗口。会占用当天的次数和最小间隔")),
                  h("button", { className: "ghost", onClick: testProactive, disabled: busy }, busy ? "发送中…" : "发一条试试"),
                ),
                !proactiveTest ? null : h("div", { className: "hint", style: { paddingBottom: "4px" } },
                  proactiveTest.ok
                    ? "已发出 " + (proactiveTest.segments?.length ?? 1) + " 条：" + (proactiveTest.segments ?? [proactiveTest.text]).join(" / ")
                    : "没发出去（" + (proactiveTest.reason || proactiveTest.error) + "）" + (proactiveTest.detail ? "：" + proactiveTest.detail : ""),
                ),
              ),
            ),
          ),
        ),
        ),
        h("div", { style: {} },
        h(Card, { title: "近期小状态（模型自动维护）" },
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "启用并注入对话"),
              h("div", { className: "hint" }, "由模型在周计划生成与日常聊天中自动填写和淡出「在推游戏/番、最近烦的事、最近迷上的东西」")),
            h(Switch, { checked: form.recentStateEnabled !== false, onChange: (v) => { patch("recentStateEnabled")(v); patch("recentStateInject")(v); } }),
          ),
          (() => {
            const allRecent = state && Array.isArray(state.recentState) ? state.recentState : [];
            const activeRecent = allRecent.filter((item) => item.status === "active");
            const pastRecent = allRecent.filter((item) => item.status !== "active");
            const renderRecentItem = (item) => h("div", { key: item.id, className: "row" },
              h("div", null,
                h("div", { className: "lbl" }, "[" + item.kind + "] " + item.title + (item.status !== "active" ? "（" + item.status + "）" : "")),
                item.detail && item.detail !== item.title ? h("div", { className: "hint" }, item.detail) : null,
              ),
              h("div", { style: { display: "flex", gap: "6px" } },
                item.status === "active" ? h("button", { className: "ghost", onClick: () => recentAction({ action: "done", id: item.id }) }, "完结") : null,
                h("button", { className: "ghost", onClick: () => recentAction({ action: "delete", id: item.id }) }, "删除"),
              ),
            );
            return [
              ...activeRecent.slice(0, 8).map(renderRecentItem),
              pastRecent.length ? h("div", { key: "rs-hist", style: { marginTop: "6px" } },
                h("button", { className: "ghost", style: { padding: "3px 8px", fontSize: "12px" }, onClick: () => setRecentHistoryOpen((v) => !v) },
                  recentHistoryOpen ? "收起历史" : ("查看历史（" + pastRecent.length + "）")),
                recentHistoryOpen ? h("div", { style: { marginTop: "6px" } }, pastRecent.slice(0, 8).map(renderRecentItem)) : null,
              ) : null,
            ];
          })(),
        ),

        ),
        h("div", { id: "sec-persona", className: "sec-head" }, "角色与记忆"),
        h("div", { style: {} },
        h(Card, { title: "人格设定" },
          h("div", { className: "hint" }, "只影响自动回复时的语气与习惯；不会覆盖系统提示。"),
          h("textarea", { value: form.persona, onChange: (e) => patch("persona")(e.target.value), placeholder: "你是一名友好自然的 AI QQ 助手…" }),
        ),

        ),
        h("div", { style: {} },
        h(Card, { title: "虚拟人生" },
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "启用虚拟人生"),
              h("div", { className: "hint" }, "给她一份连续的日程、穿搭和三餐；生成一次按周循环，不每天调用模型")),
            h(Switch, { checked: form.lifeEnabled, onChange: (v) => patch("lifeEnabled")(v) }),
          ),
          !form.lifeEnabled ? null : h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "把当前状态注入对话"),
              h("div", { className: "hint" }, "聊天时她知道「现在在干嘛、穿什么、吃什么」，不额外调用模型")),
            h(Switch, { checked: form.lifeInject, onChange: (v) => patch("lifeInject")(v) }),
          ),
          !form.lifeEnabled ? null : h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "每周自动更新"),
              h("div", { className: "hint" }, "每周一自动生成新一周，并参考上周避免重复主题、活动、餐食和穿搭；关闭后只能手动生成")),
            h(Switch, { checked: form.lifeAutoRefresh, onChange: (v) => patch("lifeAutoRefresh")(v) }),
          ),
          !form.lifeEnabled ? null : h("div", { className: "hint" },
            life && life.snapshot && life.snapshot.ready
              ? "已生成：" + (life.snapshot.counts?.days ?? 0) + " 天日程 · " + (life.snapshot.counts?.outfits ?? 0) + " 套穿搭 · " + (life.snapshot.counts?.meals ?? 0) + " 条餐食" +
                (life.snapshot.weekStart ? " · 本周从 " + life.snapshot.weekStart : "") +
                (life.snapshot.needsRefresh ? (form.lifeAutoRefresh ? " · 待自动更新" : " · 待更新（自动更新已关闭）") : "")
              : "还没有生成日程"),
          !form.lifeEnabled ? null : h("div", { className: "row" },
            h("button", { className: "ghost", onClick: () => lifeAction("generate", { force: true }), disabled: busy }, busy ? "生成中…" : "生成 / 重新生成"),
            h("button", { className: "ghost", onClick: loadLife, disabled: busy }, "刷新"),
            h("button", { className: "ghost", onClick: () => lifeAction("clear"), disabled: busy }, "清空"),
          ),
          // 本周安排：默认整块折叠，标题下面什么都不显示。
          // 主题摘要是 7 个短语连成一行，也很长，所以一起收进去。
          !form.lifeEnabled || !life || !life.snapshot || !life.snapshot.ready ? null : h("div", null,
            h("div", { className: "row" },
              h("div", { className: "lbl" }, "本周安排"),
              h("button", { className: "ghost", onClick: () => setWeekOpen((v) => !v) }, weekOpen ? "收起" : "展开"),
            ),
            !weekOpen ? null : h("div", { style: { marginTop: "8px" } },
              h("div", { className: "hint", style: { marginBottom: "10px" } },
                Object.values(life.snapshot.week ?? {}).map((d) => d.theme).join(" · ")),
              ["0","1","2","3","4","5","6"].map((idx) => {
                const day = life.snapshot.week?.[idx];
                if (!day) return null;
                const name = ["周一","周二","周三","周四","周五","周六","周日"][Number(idx)];
                return h("div", { key: idx, style: { marginBottom: "12px" } },
                  h("div", { className: "lbl" }, name + " · " + (day.theme || "") + " · " + (day.mood || "")),
                  h("div", { className: "hint" }, (day.timeline ?? []).map((item) => {
                    const start = String(Math.floor(item.start / 60)).padStart(2, "0") + ":" + String(item.start % 60).padStart(2, "0");
                    const endRaw = item.end >= 1440 ? "24:00" : String(Math.floor(item.end / 60)).padStart(2, "0") + ":" + String(item.end % 60).padStart(2, "0");
                    return start + "-" + endRaw + " " + item.activity + (item.location ? "（" + item.location + "）" : "");
                  }).join("　")),
                  (day.proactiveWindows ?? []).length
                    ? h("div", { className: "hint" }, "想说话：" + day.proactiveWindows.map((w) => w.at + " " + (w.intent || "")).join("；"))
                    : null,
                );
              }),
            ),
          ),
          !form.lifeEnabled ? null : h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "按真实天气生成"),
              h("div", { className: "hint" }, "接和风天气，把未来一周的实际温度和阴晴写进生成提示词。不开就只能按月份猜，容易出现大晴天穿羽绒服")),
            h(Switch, { checked: form.wxEnabled, onChange: (v) => patch("wxEnabled")(v) }),
          ),
          !form.lifeEnabled || !form.wxEnabled ? null : h("div", { className: "row" },
            h("div", null, h("div", { className: "lbl" }, "API Host"), h("div", { className: "hint" }, "控制台-设置里那个 xxx.qweatherapi.com，公共域名正在停用")),
            h("input", { type: "text", placeholder: "abcxyz.qweatherapi.com", value: form.wxHost, onChange: (e) => patch("wxHost")(e.target.value) }),
          ),
          !form.lifeEnabled || !form.wxEnabled ? null : h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "API Key"),
              h("div", { className: "hint" }, form.wxHasKey ? "已保存。留空保存表示不改；要换就填新的" : "控制台-项目管理里创建，用 X-QW-Api-Key 认证，不用 JWT")),
            h("input", { type: "password", placeholder: form.wxHasKey ? "已保存（留空不改）" : "粘贴你的 API Key", value: form.wxKey, onChange: (e) => patch("wxKey")(e.target.value) }),
          ),
          !form.lifeEnabled || !form.wxEnabled ? null : h("div", { className: "row" },
            h("div", null, h("div", { className: "lbl" }, "城市"), h("div", { className: "hint" }, "只用于提示词里点名，实际查询用下面的经纬度")),
            h("input", { type: "text", value: form.wxCity, onChange: (e) => patch("wxCity")(e.target.value) }),
          ),


          !form.lifeEnabled || !form.wxEnabled || !cityWarning ? null : h("div", { className: "hint", style: { color: "#c80" } },
            "城市写的是「" + String(form.wxCity ?? "").trim() + "」，但经纬度离它大约 " + cityWarning.km + " 公里。实际查天气用的是经纬度，确认一下哪边才是对的。"),
          !form.lifeEnabled || !form.wxEnabled ? null : h("div", { className: "row" },
            h("div", null, h("div", { className: "lbl" }, "纬度 / 经度"), h("div", { className: "hint" }, "默认是华盛顿白宫，一个公开地标，不代表任何真实住址。和风 v1 接口按坐标查，最多两位小数；换成你自己的位置")),
            h("div", { style: { display: "flex", gap: "8px" } },
              h("input", { type: "number", step: "0.01", value: form.wxLat, onChange: (e) => patch("wxLat")(e.target.value) }),
              h("input", { type: "number", step: "0.01", value: form.wxLon, onChange: (e) => patch("wxLon")(e.target.value) }),
            ),
          ),

        ),

        ),
        h("div", { style: {} },
        h(Card, { title: "情感与关系" },
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "启用情感系统"),
              h("div", { className: "hint" }, "记录每个人对你的好感与亲密度，分四阶段演进；她的语气会随之变化。")),
            h(Switch, { checked: form.emEnabled, onChange: (v) => patch("emEnabled")(v) }),
          ),
          form.emEnabled
            ? h("div", null,
                h("div", { className: "row" },
                  h("div", null, h("div", { className: "lbl" }, "注入到对话里"), h("div", { className: "hint" }, "关闭后仍然记录，但聊天时她不会考虑当前关系")),
                  h(Switch, { checked: form.emInject, onChange: (v) => patch("emInject")(v) }),
                ),
                h("div", { className: "row" },
                  h("div", null, h("div", { className: "lbl" }, "用模型判断变化"), h("div", { className: "hint" }, "关闭则用关键词启发式，省一次模型调用但更粗糙")),
                  h(Switch, { checked: form.emUseModel, onChange: (v) => patch("emUseModel")(v) }),
                ),
                form.emUseModel
                  ? h("div", { className: "row" },
                      h("div", null, h("div", { className: "lbl" }, "分析模型"), h("div", { className: "hint" }, "留空沿用主模型")),
                      h("div", { style: { display: "flex", gap: "6px" } },
                        h("input", { type: "text", placeholder: "provider", value: form.emProvider, onChange: (e) => patch("emProvider")(e.target.value) }),
                        h("input", { type: "text", placeholder: "model", value: form.emModel, onChange: (e) => patch("emModel")(e.target.value) }),
                      ),
                    )
                  : null,
                h("div", { className: "row" },
                  h("div", null, h("div", { className: "lbl" }, "隐私级别"), h("div", { className: "hint" }, "0=完全不注入 1=只给阶段 2=连数值一起")),
                  h("select", { value: form.emPrivacy, onChange: (e) => patch("emPrivacy")(e.target.value) },
                    h("option", { value: 0 }, "0 · 保密"),
                    h("option", { value: 1 }, "1 · 基础"),
                    h("option", { value: 2 }, "2 · 详细"),
                  ),
                ),
                h("div", { className: "row" },
                  h("div", null, h("div", { className: "lbl" }, "按会话隔离"), h("div", { className: "hint" }, "关闭时同一个人在不同群里共用一份关系")),
                  h(Switch, { checked: form.emPerSession, onChange: (v) => patch("emPerSession")(v) }),
                ),
                h("div", { className: "row" },
                  h("div", null, h("div", { className: "lbl" }, "重要记忆阈值"), h("div", { className: "hint" }, "单轮变化合计达到这个值才记进长期记忆")),
                  h("input", { type: "number", min: 1, max: 30, value: form.emThreshold, onChange: (e) => patch("emThreshold")(e.target.value) }),
                ),
              )
            : null,
          emotion && emotion.enabled
            ? h("div", null,
                h("div", { className: "hint" },
                  "共 " + (emotion.stats?.users ?? 0) + " 份档案 · 累计 " + (emotion.stats?.totalTurns ?? 0) + " 轮对话" +
                  ((emotion.stats?.positiveTurns || emotion.stats?.negativeTurns)
                    ? "（正面 " + (emotion.stats?.positiveTurns ?? 0) + " / 负面 " + (emotion.stats?.negativeTurns ?? 0) + "）"
                    : "")),
                (emotion.profiles ?? []).length
                  ? h("div", null, (emotion.profiles ?? []).slice(0, 8).map((p) =>
                      h("div", { className: "row", key: p.userKey },
                        h("div", null,
                          h("div", { className: "lbl" }, p.userKey + " · " + p.stage),
                          h("div", { className: "hint" }, "好感 " + p.favor + " / 亲密 " + p.intimacy + " · " + p.totalTurns + " 轮 · " + p.attitude)),
                        h("button", {
                          className: "ghost",
                          onClick: () => emotionAction("reset", { peerId: p.userKey }),
                          disabled: busy,
                          style: { height: "24px", padding: "0 8px", fontSize: "11.5px" },
                        }, "重置"),
                      )))
                  : h("div", { className: "hint" }, "还没有档案。聊天几轮后会自动出现。"),
              )
            : null,
          h("div", { className: "row" },
            h("button", { className: "ghost", onClick: loadEmotion, disabled: busy }, "刷新"),
          ),
        ),

        ),
        h("div", { style: {} },
        h(Card, { title: "内分泌" },
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "启用内分泌"),
              h("div", { className: "hint" }, "14 个腺体激素的昼夜节律、28 天周期和可选疾病状态。只影响语气和精力，不参与权限、拒绝或安全判定。")),
            h(Switch, { checked: form.endoEnabled, onChange: (v) => patch("endoEnabled")(v) }),
          ),
          !form.endoEnabled ? null : h("div", null,
            h("div", { className: "row" },
              h("div", null,
                h("div", { className: "lbl" }, "注入到对话里"),
                h("div", { className: "hint" }, "只给主观感受，不给激素数值和临床标签；人格、关系和规则始终优先")),
              h(Switch, { checked: form.endoInject, onChange: (v) => patch("endoInject")(v) }),
            ),
            h("div", { className: "row" },
              h("div", null,
                h("div", { className: "lbl" }, "注入范围"),
                h("div", { className: "hint" }, "群聊和非主人私聊永远只给很粗的精力描述，不暴露周期和疾病")),
              h("select", { value: form.endoScope, onChange: (e) => patch("endoScope")(e.target.value) },
                h("option", { value: "owner-private" }, "仅主人私聊"),
                h("option", { value: "private" }, "所有私聊（群聊仍脱敏）"),
                h("option", { value: "all" }, "私聊 + 群聊（群聊仍脱敏）"),
              ),
            ),
            h("div", { className: "row" },
              h("div", null, h("div", { className: "lbl" }, "用聊天事件推动激素"), h("div", { className: "hint" }, "主人私聊里熬夜 / 被吓 / 吃饱时加一个短期脉冲，20 分钟最多一次")),
              h(Switch, { checked: form.endoAutoEvents, onChange: (v) => patch("endoAutoEvents")(v) }),
            ),
            h("div", { className: "row" },
              h("div", null, h("div", { className: "lbl" }, "允许随机疾病加重"), h("div", { className: "hint" }, "默认关闭，避免每轮读状态都随机发病")),
              h(Switch, { checked: form.endoAutoFlare, onChange: (v) => patch("endoAutoFlare")(v) }),
            ),
            h("div", { className: "row" },
              h("div", null, h("div", { className: "lbl" }, "用情感状态驱动心情"), h("div", { className: "hint" }, "只在主人私聊里，从八维情绪取主导项；群友聊天不改身体状态")),
              h(Switch, { checked: form.endoMoodFromEmotion, onChange: (v) => patch("endoMoodFromEmotion")(v) }),
            ),
            h("div", { className: "row" },
              h("div", null, h("div", { className: "lbl" }, "周期长度"), h("div", { className: "hint" }, "范围 21–45 天，默认 28 天")),
              h("input", { type: "number", min: 21, max: 45, value: form.endoCycleLength, onChange: (e) => patch("endoCycleLength")(e.target.value) }),
            ),
            endocrine && endocrine.snapshot
              ? h("div", null,
                  h("div", { className: "hint" },
                    "周期：" + (endocrine.snapshot.cycle ? endocrine.snapshot.cycle.phaseLabel + " 第 " + endocrine.snapshot.cycle.day + "/" + endocrine.snapshot.cycle.length + " 天" : "—")
                    + " · 活跃疾病：" + ((endocrine.snapshot.diseases ?? []).filter((d) => d.severity > 0).map((d) => d.name).join("、") || "无")),
                  h("div", { className: "hint" },
                    "偏高：" + ((endocrine.snapshot.hormones ?? []).filter((hormone) => hormone.level === "high").slice(0, 4).map((hormone) => hormone.name).join("、") || "无")
                    + "；偏低：" + ((endocrine.snapshot.hormones ?? []).filter((hormone) => hormone.level === "low").slice(0, 4).map((hormone) => hormone.name).join("、") || "无")),
                  h("div", { style: { marginTop: "8px" } },
                    (endocrine.snapshot.hormones ?? []).slice(0, 10).map((hormone) => h("div", { className: "row", key: hormone.id, style: { alignItems: "center", gap: "8px" } },
                      h("div", { className: "lbl", style: { width: "74px", margin: 0 } }, hormone.name),
                      h("div", { style: { flex: 1, height: "6px", borderRadius: "999px", background: "rgba(127,127,127,.18)", overflow: "hidden" } },
                        h("div", { style: { width: Math.max(0, Math.min(100, Number(hormone.value) || 0)) + "%", height: "100%", borderRadius: "999px", background: "var(--dsw-alias-state-business-primary)" } })),
                      h("div", { className: "hint", style: { width: "34px", textAlign: "right", margin: 0 } }, String(Math.round(Number(hormone.value) || 0))),
                    )),
                  ),
                )
              : h("div", { className: "hint" }, "状态加载中…"),
            h("div", { className: "row" },
              (endocrine?.scenarios ?? []).map((s) => h("button", { key: s.id, className: "ghost", onClick: () => endocrineAction("scenario", { name: s.id }), disabled: busy }, s.label)),
              h("button", { className: "ghost", onClick: loadEndocrine, disabled: busy }, "刷新"),
            ),
            h("div", { className: "row" },
              h("button", { className: "ghost", onClick: () => endocrineAction("cycleAdvance", { n: 1 }), disabled: busy }, "周期 +1 天"),
              h("button", { className: "ghost", onClick: () => endocrineAction("cycleReset"), disabled: busy }, "回到经期"),
            ),
          ),
        ),
        ),
        h("div", { style: {} },
        h(Card, { title: "长期记忆" },
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "启用长期记忆"),
              h("div", { className: "hint" }, "按人记住她聊过的事。同一个人在群里和私聊共用一份记忆——群里说过的事，私聊里也记得。")),
            h(Switch, { checked: form.memEnabled, onChange: (v) => patch("memEnabled")(v) }),
          ),
          form.memEnabled
            ? h("div", null,
                h("div", { className: "row" },
                  h("div", null, h("div", { className: "lbl" }, "注入到对话里"), h("div", { className: "hint" }, "关闭后仍然记录，但聊天时她想不起来")),
                  h(Switch, { checked: form.memInject, onChange: (v) => patch("memInject")(v) }),
                ),
                h("div", { className: "row" },
                  h("div", null, h("div", { className: "lbl" }, "用模型挑选记忆"), h("div", { className: "hint" }, "关闭则用启发式，省一次模型调用但更粗糙")),
                  h(Switch, { checked: form.memUseModel, onChange: (v) => patch("memUseModel")(v) }),
                ),
                h("div", { className: "row" },
                  h("div", null, h("div", { className: "lbl" }, "记忆半衰期（天）"), h("div", { className: "hint" }, "越久越难想起来，但不会被删除")),
                  h("input", { type: "number", min: 1, max: 3650, value: form.memHalfLife, onChange: (e) => patch("memHalfLife")(e.target.value) }),
                ),
                h("div", { className: "row" },
                  h("div", null, h("div", { className: "lbl" }, "召回条数 / 常驻事实"), h("div", { className: "hint" }, "每轮最多想起几条相关的事；事实不占这个额度")),
                  h("div", { style: { display: "flex", gap: "6px", alignItems: "center" } },
                    h("input", { type: "number", min: 0, max: 20, value: form.memRecall, onChange: (e) => patch("memRecall")(e.target.value) }),
                    h("span", { className: "hint" }, "/"),
                    h("input", { type: "number", min: 0, max: 20, value: form.memFacts, onChange: (e) => patch("memFacts")(e.target.value) }),
                  ),
                ),
                h("div", { className: "row" },
                  h("div", null, h("div", { className: "lbl" }, "每日记忆配额"), h("div", { className: "hint" }, "每人每天最多记几条，防止塞满上下文")),
                  h("input", { type: "number", min: 0, max: 100, value: form.memQuota, onChange: (e) => patch("memQuota")(e.target.value) }),
                ),
              )
            : null,
          memory && memory.enabled
            ? h("div", null,
                h("div", { className: "hint" }, "共记住 " + memory.totalPeople + " 个人"),
                (memory.people ?? []).length
                  ? h("div", null, (memory.people ?? []).slice(0, 6).map((p) =>
                      h("div", { key: p.personId, style: { marginTop: "6px" } },
                        h("div", { className: "lbl" }, p.personId + " · " + p.facts + " 条事实 / " + p.events + " 条事件"),
                        (p.memories ?? []).slice(0, 4).map((m) =>
                          h("div", { className: "hint", key: m.id, style: { display: "flex", justifyContent: "space-between", gap: "8px" } },
                            h("span", null, "· " + m.time + "  " + m.text),
                            h("button", {
                              className: "ghost",
                              onClick: () => memoryAction("forget", { personId: p.personId, memoryId: m.id }),
                              disabled: busy,
                              style: { height: "20px", padding: "0 6px", fontSize: "11px" },
                            }, "忘掉"),
                          )),
                      )))
                  : h("div", { className: "hint" }, "还没有记忆。聊几轮后会自动出现。"),
              )
            : null,
          h("div", { className: "row" },
            h("button", { className: "ghost", onClick: loadMemory, disabled: busy }, "刷新"),
          ),
        ),

        ),
        h("div", { id: "sec-extras", className: "sec-head" }, "互动与扩展"),
        h("div", { style: {} },
        h(Card, { title: "主动发动态" },
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "自动发 QQ 空间说说"),
              h("div", { className: "hint" }, "在下面的时间窗内，由模型自己写一条日常说说发出去。需要 QQ 空间功能可用。")),
            h(Switch, { checked: form.qzEnabled, onChange: (v) => patch("qzEnabled")(v) }),
          ),
          form.qzEnabled
            ? h("div", null,
                h("div", { className: "row" },
                  h("div", null, h("div", { className: "lbl" }, "每天最多几条"), h("div", { className: "hint" }, "0 = 关闭；1–6")),
                  h("input", { type: "number", min: 0, max: 6, value: form.qzMaxPerDay, onChange: (e) => patch("qzMaxPerDay")(e.target.value) }),
                ),
                h("div", { className: "row" },
                  h("div", null,
                    h("div", { className: "lbl" }, "每日发送概率"),
                    h("div", { className: "hint" }, "每天先抽一次签，抽中才按下面的时间窗发。100% = 每天都发，0% = 永不发。")),
                  h("div", { style: { display: "flex", gap: "8px", alignItems: "center" } },
                    h("input", {
                      type: "range", min: 0, max: 100, step: 5,
                      value: form.qzDailyChance,
                      onChange: (e) => patch("qzDailyChance")(e.target.value),
                      style: { width: "150px" },
                    }),
                    h("span", { style: { minWidth: "42px", textAlign: "right" } }, String(form.qzDailyChance ?? 100) + "%"),
                  ),
                ),
                h("div", { className: "row" },
                  h("div", { className: "hint" }, "快捷："),
                  h("div", { style: { display: "flex", gap: "6px", flexWrap: "wrap" } },
                    [100, 70, 50, 30, 10].map((v) =>
                      h("button", {
                        key: "chance-" + v,
                        className: "ghost",
                        onClick: () => patch("qzDailyChance")(v),
                        style: { height: "24px", padding: "0 8px", fontSize: "11.5px" },
                      }, v + "%")),
                  ),
                ),
                h("div", { className: "row" },
                  h("div", null, h("div", { className: "lbl" }, "时间窗"), h("div", { className: "hint" }, "只在开始到结束之间发，避免凌晨发动态")),
                  h("div", { style: { display: "flex", gap: "6px", alignItems: "center" } },
                    h("input", { type: "text", placeholder: "08:00", value: form.qzWindowStart, onChange: (e) => patch("qzWindowStart")(e.target.value) }),
                    h("span", { className: "hint" }, "→"),
                    h("input", { type: "text", placeholder: "23:00", value: form.qzWindowEnd, onChange: (e) => patch("qzWindowEnd")(e.target.value) }),
                  ),
                ),
                h("div", { className: "row" },
                  h("div", null, h("div", { className: "lbl" }, "最小间隔（分钟）"), h("div", { className: "hint" }, "两条动态之间至少隔这么久")),
                  h("input", { type: "number", min: 30, max: 1440, value: form.qzMinGap, onChange: (e) => patch("qzMinGap")(e.target.value) }),
                ),
                h("div", { className: "row" },
                  h("div", null,
                    h("div", { className: "lbl" }, "按时间调整内容"),
                    h("div", { className: "hint" }, "语气跟随发布时段：清晨、中午、傍晚、深夜各写各的，避免半夜发「早安」。")),
                  h(Switch, { checked: form.qzTimeTone, onChange: (v) => patch("qzTimeTone")(v) }),
                ),
                form.qzTimeTone && qzone && qzone.snapshot && qzone.snapshot.tone
                  ? h("div", { className: "hint" },
                      "当前时段：" + qzone.snapshot.tone.label + "（" + qzone.snapshot.tone.window + "）— " + qzone.snapshot.tone.mood)
                  : null,
                h("div", { className: "row" },
                  h("div", null, h("div", { className: "lbl" }, "用当前生活状态当素材"), h("div", { className: "hint" }, "把今天在做什么、穿搭、三餐作为写动态的参考")),
                  h(Switch, { checked: form.qzUseLife, onChange: (v) => patch("qzUseLife")(v) }),
                ),
                h("div", { className: "row" },
                  h("div", null, h("div", { className: "lbl" }, "允许提到具体地点"), h("div", { className: "hint" }, "关闭后只说「在外面」这类模糊说法")),
                  h(Switch, { checked: form.qzAllowDetails, onChange: (v) => patch("qzAllowDetails")(v) }),
                ),
                // ── 可见范围 ──────────────────────────────────────────
                // 配图说说是带照片的，公开面比纯文字大得多，所以这项要能改。
                // 默认「跟随账号」＝不传 ugc_right，保持和以前完全一样的行为。
                h("div", { className: "row" },
                  h("div", null,
                    h("div", { className: "lbl" }, "说说可见范围"),
                    h("div", { className: "hint" },
                      "对定时动态、面板「立即发一条」和 qq_qzone_publish 都生效。",
                      "「跟随账号」表示不指定，用 QQ 空间自己的默认设置。"),
                  ),
                  h("select", {
                    value: form.qzRight,
                    onChange: (e) => patch("qzRight")(e.target.value),
                  },
                    h("option", { value: "default" }, "跟随账号默认"),
                    h("option", { value: "public" }, "公开"),
                    h("option", { value: "friends" }, "好友可见"),
                    h("option", { value: "private" }, "仅自己可见"),
                  ),
                ),
                // 「仅自己可见」时配图其实没什么意义，提醒一句免得以后忘了。
                form.qzRight === "private"
                  ? h("div", { className: "hint" },
                      "当前是「仅自己可见」：说说只有你自己能看到，配图也一样。")
                  : null,

                // ── 动态配图 ──────────────────────────────────────────
                // 这个开关只决定「允不允许配图」。真正出图要靠【生图】里的豆包，
                // 所以旁边必须写清楚前置条件，否则用户打开后发出去的还是纯文字，
                // 只会以为开关坏了。
                h("div", { className: "row", style: { marginTop: "10px" } },
                  h("div", null,
                    h("div", { className: "lbl" }, "发说说时配一张图"),
                    h("div", { className: "hint" },
                      "她按说说正文自己拍一张，随说说一起发出去。",
                      "需要先开启【生图】，并装好 dsh-connect-doubao 且登录豆包 ——",
                      "任一项没就绪时，说说照发，只是没有图。"),
                  ),
                  h(Switch, { checked: form.qzImage, onChange: (v) => patch("qzImage")(v) }),
                ),
                form.qzImage
                  ? h("div", { className: "row" },
                      h("div", null,
                        h("div", { className: "lbl" }, "每条最多几张"),
                        h("div", { className: "hint" }, "1–3。一次生图可能返回多张，这里限制最多采用几张；调大不会多生成。"),
                      ),
                      h("input", {
                        type: "number", min: 1, max: 3,
                        value: form.qzImageMax,
                        onChange: (e) => patch("qzImageMax")(e.target.value),
                      }),
                    )
                  : null,
                // 生图没开时，配图开关永远出不了图 —— 直接说清楚，别让人去翻日志。
                form.qzImage && !form.imgEnabled
                  ? h("div", { className: "hint", style: { color: "rgba(214,90,60,0.95)" } },
                      "⚠ 【生图】现在是关闭的，所以她拍不出图 —— 先去那张卡片里打开它。")
                  : null,
                h("div", { className: "hint" }, "内容方向（可留空）"),
                h("textarea", {
                  value: form.qzTopic,
                  onChange: (e) => patch("qzTopic")(e.target.value),
                  placeholder: "比如：最近在学做饭，偶尔吐槽加班，喜欢拍天空",
                }),
              )
            : null,
          qzone && qzone.snapshot
            ? h("div", null,
                h("div", { className: "hint" },
                  qzone.snapshot.daily
                    ? "今日抽签：" + qzone.snapshot.daily.chance + "% 概率，掷出 " + qzone.snapshot.daily.value + " → " +
                      (qzone.snapshot.daily.pass ? "今天发" : "今天跳过（不补发）")
                    : null),
                h("div", { className: "hint" },
                  "今天 " + qzone.snapshot.today + " 的计划：" +
                  ((qzone.snapshot.slots ?? []).length
                    ? (qzone.snapshot.slots ?? []).map((s) => s.at + (s.tone ? "「" + s.tone.label + "」" : "") + (s.fired ? "（已发）" : "")).join(" · ")
                    : "无（时间窗太窄或每天条数为 0）")),
                qzone.snapshot.pending
                  ? h("div", { className: "hint" }, "有一条待确认的动态（第 " + qzone.snapshot.pending.attempts + " 次尝试）：" + qzone.snapshot.pending.text)
                  : null,
                (qzone.snapshot.history ?? []).length
                  ? h("div", null,
                      h("div", { className: "hint" }, "最近发布："),
                      (qzone.snapshot.history ?? []).slice(0, 5).map((item) =>
                        h("div", { className: "hint", key: item.at + item.slotId },
                          "· [" + item.status + "] " + item.text)),
                    )
                  : h("div", { className: "hint" }, "还没有发布记录。"),
              )
            : null,
          h("div", { className: "row" },
            h("button", { className: "ghost", onClick: () => qzoneAction("post"), disabled: busy }, busy ? "发送中…" : "立即发一条"),
            h("button", { className: "ghost", onClick: loadQzone, disabled: busy }, "刷新"),
            h("button", { className: "ghost", onClick: () => qzoneAction("clear"), disabled: busy }, "清空记录"),
          ),
          h("div", { className: "hint" }, "「立即发一条」用的是同一套生成与确认流程，不会占用今天还没到点的计划槽位。"),
        ),

        ),
        h("div", { style: {} },
        h(Card, { title: "表情包" },
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "启用表情包图库"),
              h("div", { className: "hint" }, "开启后她可以用 qq_meme_search / qq_meme_send 找图发图；关闭只是隐藏工具，图库文件不动")),
            h(Switch, { checked: form.memesEnabled, onChange: (v) => patch("memesEnabled")(v) }),
          ),
          !form.memesEnabled ? null : h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "自动收集群里的图"),
              h("div", { className: "hint" }, "收到图片时按概率收进图库")),
            h(Switch, { checked: form.memesAutoCollect, onChange: (v) => patch("memesAutoCollect")(v) }),
          ),
          !form.memesEnabled || !form.memesAutoCollect ? null : h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "收集后需人工审核"),
              h("div", { className: "hint" }, "先进待审核池，你在下面点「入库」才真正可用")),
            h(Switch, { checked: form.memesRequireApproval, onChange: (v) => patch("memesRequireApproval")(v) }),
          ),
          !form.memesEnabled ? null : h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "用视觉模型自动分类"),
              h("div", { className: "hint" }, "每批图片调一次模型，生成描述/标签/情绪用于检索；关闭则按文件名和手动标签")),
            h(Switch, { checked: form.memesVision, onChange: (v) => patch("memesVision")(v) }),
          ),
          // 自动配表情的总开关。
          //
          // 以前只有下面那个「概率」输入框，没有开关 —— memesAutoSend 在 config、
          // normalize、提交逻辑里都有，唯独面板上没控件，所以这个功能永远打不开：
          // 概率写得再高，autoSend 一直是 false，回复后一张表情也不会补。
          !form.memesEnabled ? null : h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "回复后自动配一张表情"),
              h("div", { className: "hint" }, "开启后她回完话会按概率从图库挑一张发；关闭就只用文字")),
            h(Switch, { checked: form.memesAutoSend, onChange: (v) => patch("memesAutoSend")(v) }),
          ),
          !form.memesEnabled || !form.memesAutoSend ? null : h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "自动配表情的概率"),
              h("div", { className: "hint" }, "0 = 从不，0.15 = 约七分之一")),
            h("input", {
              type: "number", min: 0, max: 1, step: 0.05, value: form.memesAutoSendChance,
              onChange: (e) => patch("memesAutoSendChance")(e.target.value),
            }),
          ),
          !form.memesEnabled ? null : h("div", { className: "hint" },
            memeStats
              ? "图库 " + memeStats.total + " 张 · 已分类 " + memeStats.classified + " · 待审核 " + memeStats.pending
              : "图库读取中…"),
          !form.memesEnabled ? null : h("div", { className: "row" },
            h("button", { className: "ghost", onClick: () => memeAction("classify"), disabled: busy }, "立即分类"),
            h("button", { className: "ghost", onClick: loadMemes, disabled: busy }, "刷新图库"),
          ),
          !form.memesEnabled ? null : h("div", { className: "row" },
            h("input", {
              type: "text", value: form.memeFolder ?? "", placeholder: "本地表情包文件夹，例如 D:\\stickers",
              onChange: (e) => patch("memeFolder")(e.target.value),
            }),
            h("button", { className: "ghost", onClick: () => memeAction("import", { folder: form.memeFolder ?? "" }), disabled: busy }, "导入文件夹"),
          ),
          !form.memesEnabled || !memeStats ? null : h("div", { className: "hint" },
            "手动放图：把图片放进 " + (memeStats.root || "数据目录/memes") + " 的 images 文件夹后点「刷新图库」；或用上面的「导入文件夹」（子目录名会自动成为标签）。"),
          !form.memesEnabled || !memes || !(memes.pending ?? []).length ? null : h("div", null,
            h("div", { className: "lbl" }, "待审核（" + memes.pending.length + "）"),
            h("div", { className: "hint" }, "这些图还没进图库。点「入库」通过，「丢弃」删除。"),
            h("div", { className: "row" }, memes.pending.slice(0, 6).map((item) =>
              h("div", { key: item.id, className: "row" },
                // 缩略图：以前只有一串「宽×高 描述」，完全看不出是什么图就让人点「入库」。
                // 服务端 /memes/image 早就支持 pending=1，只是前端没用。
                h("img", {
                  src: API + "/memes/image?id=" + encodeURIComponent(item.id) + "&pending=1",
                  alt: item.description || item.id,
                  loading: "lazy",
                  style: { width: "56px", height: "56px", objectFit: "cover", borderRadius: "6px", flex: "0 0 auto" },
                }),
                h("span", { className: "hint" }, item.width + "×" + item.height + " " + (item.description || item.id)),
                h("button", { className: "ghost", onClick: () => memeAction("approve", { id: item.id }), disabled: busy }, "入库"),
                h("button", { className: "ghost", onClick: () => memeAction("reject", { id: item.id }), disabled: busy }, "丢弃"),
              ),
            )),
          ),
          !form.memesEnabled || !memes || !(memes.entries ?? []).length ? null : h("div", null,
            h("div", { className: "lbl" }, "最近入库（" + memes.entries.length + "）"),
            h("div", { className: "hint" }, memes.entries.slice(0, 8).map((item) =>
              (item.description || item.note || item.id) + ((item.emotions ?? []).length ? "［" + item.emotions.join("/") + "］" : "")
            ).join(" · ")),
          ),
        ),

        ),
        h("div", { style: {} },
        h(Card, { title: "生图" },
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "允许她自己发图"),
              h("div", { className: "hint" }, "打开后，想发图时会调用豆包生图，画完直接发出去。需要一个能生图的服务商（默认用已安装的豆包插件）。")),
            h(Switch, { checked: form.imgEnabled, onChange: (v) => patch("imgEnabled")(v) }),
          ),
          !form.imgEnabled ? null : h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "服务商"),
              h("div", { className: "hint" }, "生图走 Harness 的模型路由。默认 doubao（dsh-connect-doubao 注册的「豆包 生图」）。")),
            h("input", { type: "text", placeholder: "doubao", value: form.imgProvider, onChange: (e) => patch("imgProvider")(e.target.value) }),
          ),
          !form.imgEnabled ? null : h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "生图模型"),
              h("div", { className: "hint" }, "默认 image-gen。改了要重启 DSH 才生效。")),
            h("input", { type: "text", placeholder: "image-gen", value: form.imgModel, onChange: (e) => patch("imgModel")(e.target.value) }),
          ),
          !form.imgEnabled ? null : h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "超时（秒）"),
              h("div", { className: "hint" }, "生图一般 10–30 秒。等太久没出来就放弃，免得卡住整个回复。范围 10–600")),
            h("input", { type: "number", min: 10, max: 600, value: form.imgTimeoutSec, onChange: (e) => patch("imgTimeoutSec")(e.target.value) }),
          ),
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "每次最多发几张"),
              h("div", { className: "hint" }, "范围 1–6。豆包一次通常回 1–3 张，超过这个数的只发前几张。开太多会明显变慢，也更容易触发风控。")),
            h("input", { type: "number", min: 1, max: 6, value: form.imgMaxPerTurn, onChange: (e) => patch("imgMaxPerTurn")(e.target.value) }),
          ),
          !form.imgEnabled ? null : h("div", { className: "hint", style: { marginTop: 8 } },
            "生图会消耗豆包额度，且每次都要十几秒。不要让她每句话都发图。"),
        ),
        ),
        h("div", { style: {} },
        h(Card, { title: "链接解析" },
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "解析聊天里的链接"),
              h("div", { className: "hint" }, "识别 B站 / 小黑盒 / X / 小红书 / YouTube / Instagram，把标题、封面和图集发出来；视频只发链接，不下载文件")),
            h(Switch, { checked: form.linkParse, onChange: (v) => patch("linkParse")(v) }),
          ),
          form.linkParse ? h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "最多图片数"),
              h("div", { className: "hint" }, "图集最多发几张，0 = 只发文字和链接")),
            h("input", {
              type: "number", min: 0, max: 20, value: form.linkMaxImages,
              onChange: (e) => patch("linkMaxImages")(e.target.value),
            }),
          ) : null,
          h("div", { className: "hint" }, "解析结果会同时作为上下文交给模型，她知道链接里是什么。读取失败时只发原链接。"),
        ),

        ),
        h("div", { style: {} },
        h(Card, { title: "Steam" },
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "接入 Steam 状态"),
              h("div", { className: "hint" }, "打开后她知道你此刻在玩什么、在线还是离线，可以在聊天里自然提起。需要先填 Steam Web API Key。")),
            h(Switch, { checked: form.steamEnabled, onChange: (v) => patch("steamEnabled")(v) }),
          ),
          !form.steamEnabled ? null : h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "API Key"),
              h("div", { className: "hint" }, "在 steamcommunity.com/dev/apikey 申请，32 位十六进制。" + (form.steamHasKey ? "当前已保存，留空表示不修改。" : ""))),
            h("input", { type: "password", placeholder: form.steamHasKey ? "已保存（留空不改）" : "粘贴 32 位 Key", value: form.steamKey, onChange: (e) => patch("steamKey")(e.target.value) }),
          ),
          !form.steamEnabled ? null : h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "缓存时间（秒）"),
              h("div", { className: "hint" }, "多久才真正问一次 Steam。调大省请求，调小更实时；填 0 表示每次都查。范围 0–86400")),
            h("input", { type: "number", min: 0, max: 86400, value: form.steamCacheSec, onChange: (e) => patch("steamCacheSec")(e.target.value) }),
          ),
          !form.steamEnabled ? null : h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "一起拉游戏时长"),
              h("div", { className: "hint" }, "关掉可少一个请求。开启需要 Steam 的「游戏详情」设为公开，否则拿不到时长。")),
            h(Switch, { checked: form.steamWithGames, onChange: (v) => patch("steamWithGames")(v) }),
          ),
          !form.steamEnabled ? null : h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "聊天时注入状态"),
              h("div", { className: "hint" }, "打开后她本来就知道你在玩什么，不用你问。关掉后她不知道，但在面板里仍然能看到状态。")),
            h(Switch, { checked: form.steamInject, onChange: (v) => patch("steamInject")(v) }),
          ),
          !form.steamEnabled ? null : h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "主动消息也注入"),
              h("div", { className: "hint" }, "打开后她主动找你时会知道你在玩什么，但提示词里明确要求不要每次都提这件事。")),
            h(Switch, { checked: form.steamInjectProactive, onChange: (v) => patch("steamInjectProactive")(v) }),
          ),
          !form.steamEnabled ? null : h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "只在私聊注入"),
              h("div", { className: "hint" }, "建议保持开启。群里还有别人，把你正在玩什么说出去不太合适。")),
            h(Switch, { checked: form.steamPrivateOnly, onChange: (v) => patch("steamPrivateOnly")(v) }),
          ),
          // 绑定表放在同一张卡片里：它属于 Steam 功能的一部分，
          // 分成两张卡会让人以为要分别开两个开关。
          h("div", { style: { marginTop: "16px", paddingTop: "12px", borderTop: "1px solid rgba(127,127,127,0.2)" } },
            h("div", { style: { fontWeight: 600, marginBottom: "6px" } }, "绑定表（QQ → Steam）"),
            h("div", { className: "hint", style: { marginBottom: "8px" } },
              "把 QQ 号和 Steam 账号关联起来。只有这里能绑，聊天里不能 —— SteamID 是公开信息，允许在群里绑的话，任何人都能把别人的 ID 绑到自己身上。"),
            (steamBindings || []).length === 0
              ? h("div", { className: "hint" }, "还没有任何绑定。")
              : (steamBindings || []).map((row) => h("div", { key: row.qq, className: "row", style: { alignItems: "flex-start" } },
                  h("div", null,
                    h("div", { className: "lbl" }, "QQ " + row.qq),
                    (row.bindings || []).map((b) => h("div", { key: b.steamId, className: "hint" },
                      b.steamId + (b.nickname ? "（" + b.nickname + "）" : ""),
                      // 这里以前是字符串 + 一个 h(...) 元素：字符串拼接会把虚拟节点
                      // 转成 "[object Object]"，于是每行绑定后面都多出一段这串字，
                      // 按钮本身也不显示。逗号分隔（多个子节点）才对。
                      h("button", { className: "ghost", style: { marginLeft: "6px", padding: "1px 8px" },
                          onClick: () => steamUnbind(row.qq, b.steamId) }, "解绑"))),
                  ),
                )),
            h("div", { className: "row", style: { marginTop: "10px" } },
              h("div", null,
                h("div", { className: "lbl" }, "新增绑定"),
                h("div", { className: "hint" }, "填 QQ 号和 17 位 SteamID64。绑完会立刻探一次，把 Steam 昵称带回来。")),
              h("div", { style: { display: "flex", flexDirection: "column", gap: "6px" } },
                ...(steamDrafts || []).map((draft, index) => h("div", { key: draft.id, style: { display: "flex", gap: "6px", alignItems: "center" } },
                  h("input", { type: "text", placeholder: "QQ 号", style: { width: "120px" }, value: draft.qq,
                    onChange: (e) => setSteamDraft(draft.id, { qq: e.target.value }) }),
                  h("input", { type: "text", placeholder: "7656119xxxxxxxxxx", style: { width: "180px" }, value: draft.steamId,
                    onChange: (e) => setSteamDraft(draft.id, { steamId: e.target.value }) }),
                  draft.done
                    ? h("span", { className: "hint", style: { color: "rgba(80,180,110,1)" } }, "✓ 已绑定")
                    : h("button", { className: "ghost", disabled: steamBindBusy, onClick: () => steamBindSubmit(draft.id) },
                        steamBindBusy ? "绑定中…" : "绑定"),
                  (steamDrafts || []).length > 1
                    ? h("button", { className: "ghost", style: { padding: "1px 8px" },
                        onClick: () => removeSteamDraft(draft.id) }, "×")
                    : null,
                )),
              ),
            ),
          ),
        ),
        ),
        h("div", { id: "sec-system", className: "sec-head" }, "系统与模型"),
        h("div", { style: {} },
        h(Card, { title: "模型" },
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "跟随宿主默认"),
              h("div", { className: "hint" }, "开启时使用 DSH 全局默认模型（当前：" + defaultLabel + "）；关闭后可任选下面列出的任意模型")),
            h(Switch, {
              checked: form.modelFollowDefault,
              onChange: (v) => {
                // 关掉「跟随默认」时，下拉框必须立刻有合法值。否则 form 里还是空的，
                // 用户看到的是列表第一项，保存下去却是 null（又变回跟随默认）。
                setDirty(true);
                setForm((prev) => {
                  if (v) return { ...prev, modelFollowDefault: true };
                  const provider = providerNames.includes(prev.modelProvider) ? prev.modelProvider : (providerGroups[0]?.id ?? "");
                  const models = providerGroups.find((g) => g.id === provider)?.models ?? [];
                  const model = models.some((m) => m.id === prev.modelId) ? prev.modelId : (models[0]?.id ?? "");
                  return { ...prev, modelFollowDefault: false, modelProvider: provider, modelId: model, modelReasoningEffort: "" };
                });
              },
            }),
          ),
          form.modelFollowDefault ? null : h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "服务商"),
              h("div", { className: "hint" }, "共 " + providerGroups.length + " 个可用服务商，合计 " + totalModels + " 个模型")),
            h("select", {
              value: activeProvider,
              onChange: (e) => {
                // 换服务商时必须把模型重置为新服务商的第一个。
                // 否则旧服务商的模型 ID 会留在 form 里 —— 那正是「面板看着正常、
                // 存下去是坏组合」的来源。
                const next = e.target.value;
                const models = providerGroups.find((g) => g.id === next)?.models ?? [];
                setDirty(true);
                setForm((prev) => ({ ...prev, modelProvider: next, modelId: models[0]?.id ?? "", modelReasoningEffort: "" }));
              },
            },
              // 存着的服务商在宿主目录里已经没有了：把它作为一项显示出来，
              // 别让下拉框默默跳到第一个服务商 —— 那看起来像「已选中」。
              storedProviderMissing
                ? h("option", { key: "__missing_provider__", value: form.modelProvider }, form.modelProvider + "（宿主已无此服务商）")
                : null,
              providerGroups.map((g) => h("option", { key: g.id, value: g.id }, g.name + "（" + (g.models ?? []).length + "）")),
            ),
          ),
          form.modelFollowDefault ? null : h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "模型"),
              h("div", { className: "hint" }, "列表来自宿主实时目录，服务商增删模型无需更新插件")),
            h("select", {
              value: activeModel,
              onChange: (e) => {
                // 换模型就换了一套档位，旧等级留着等于往不支持它的模型上写。
                const next = e.target.value;
                setDirty(true);
                setForm((prev) => ({ ...prev, modelId: next, modelReasoningEffort: "" }));
              },
            },
              // 同理：模型 ID 不属于当前服务商时也显示出来，而不是替换成第一个。
              storedModelMissing
                ? h("option", { key: "__missing_model__", value: form.modelId }, form.modelId + "（该服务商下没有这个模型）")
                : null,
              modelsForProvider.map((m) => h("option", { key: m.id, value: m.id }, m.name === m.id ? m.id : m.name + "（" + m.id + "）")),
            ),
          ),
          form.modelFollowDefault ? null : h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "推理等级"),
              h("div", { className: "hint" },
                reasoning.error
                  ? "读取宿主模型详情失败：" + reasoning.error
                  : reasoningEfforts.length
                    ? "越高越慢、越费 token；这里只列这个模型真正支持的档位"
                    : reasoning.provider === activeProvider && reasoning.model === activeModel
                      ? "这个模型没有可调档位，会用服务商自己的默认"
                      : "正在读取宿主支持的档位…")),
            h("select", {
              value: activeReasoning,
              onChange: (e) => patch("modelReasoningEffort")(e.target.value),
            },
              // 存着的档位在这个模型上不存在时也要显示出来，
              // 否则下拉框会默默跳到「服务商默认」，看起来像没设过。
              reasoningMissing
                ? h("option", { key: "__missing_effort__", value: activeReasoning }, activeReasoning + "（该模型没有这一档）")
                : null,
              h("option", { value: "" }, reasoning.defaultEffort ? "服务商默认（" + reasoning.defaultEffort + "）" : "服务商默认"),
              reasoningEfforts.map((r) => h("option", { key: r.id, value: r.id }, r.name === r.id ? r.id : r.name + "（" + r.id + "）")),
            ),
          ),
          (catalog.failures ?? []).length
            ? h("div", { className: "hint" }, "部分服务商读取失败：" + catalog.failures.map((f) => f.name + "（" + f.message + "）").join("；"))
            : null,
          providerGroups.length === 0
            ? h("div", { className: "hint" }, "宿主未返回任何可用模型；此时只能跟随默认。")
            : null,
          // 已存的模型在宿主目录里找不到：明确提示，并说明保存会退回默认。
          // 不说的话，用户看到的是「列表里明明有个合法选项」，根本不知道配置是坏的。
          storedModelInvalid
            ? h("div", { className: "hint", style: { color: "#c33" } },
              "已保存的模型 " + form.modelProvider + " / " + form.modelId + " 在宿主当前目录里不存在（这个服务商下没有该模型）。",
              h("br"),
              "带着它保存会让主动消息和回复静默失败。重新选一个再保存；直接保存会退回「跟随默认」。",
            )
            : null,
          h("div", { className: "hint" }, "切换模型后保存即生效：插件会丢弃已缓存的会话，下一条消息用新模型重开。"),
        ),

        ),
        h("div", { style: {} },
        h(Card, { title: "NapCat" },
          h("div", { className: "row" },
            h("div", null, h("div", { className: "lbl" }, "托管模式"), h("div", { className: "hint" }, "managed = 插件负责起停；external = 连接已有实例")),
            h("select", { value: form.napcatMode, onChange: (e) => patch("napcatMode")(e.target.value) },
              h("option", { value: "managed" }, "托管（managed）"),
              h("option", { value: "external" }, "外部（external）"),
            ),
          ),
          h("div", { className: "row" },
            h("div", null, h("div", { className: "lbl" }, "WebUI 端口"), h("div", { className: "hint" }, "避开 Windows 排除端口段（6038–6137 等）")),
            h("input", { type: "number", value: form.webuiPort, onChange: (e) => patch("webuiPort")(e.target.value) }),
          ),
          // 每次重启 DSH 都被弹一次 NapCat WebUI 的开关。
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "需要登录时自动打开 WebUI 浏览器"),
              h("div", { className: "hint" }, "关掉之后永远不会自动弹窗；要扫码时点下面的按钮手动打开")),
            h(Switch, { checked: form.autoOpenLogin, onChange: (v) => patch("autoOpenLogin")(v) }),
          ),
          form.autoOpenLogin
            ? h("div", { className: "row" },
                h("div", null,
                  h("div", { className: "lbl" }, "启动宽限期（秒）"),
                  h("div", { className: "hint" }, "NapCat 冷启动要几秒，这段时间连不上不算「需要登录」，不会弹窗。建议 20 秒")),
                h("input", { type: "number", min: 0, max: 300, value: form.loginGraceSec, onChange: (e) => patch("loginGraceSec")(e.target.value) }),
              )
            : null,
          h("div", { className: "row" },
            h("button", { className: "ghost", onClick: openLogin, disabled: busy }, "打开 NapCat 登录页"),
            state && state.loginPage ? h("span", { className: "hint" }, state.loginPage) : null,
          ),
        ),

        ),
        h("div", { style: {} },
        h(Card, { title: "归档" },
          h("div", { className: "row" },
            h("div", null,
              h("div", { className: "lbl" }, "永久保存"),
              h("div", { className: "hint" }, "打开后不再按天删除，所有归档一直留着；关掉则按下面的天数自动清理。")),
            h(Switch, { checked: form.retentionForever, onChange: (v) => patch("retentionForever")(v) }),
          ),
          form.retentionForever
            ? h("div", { className: "hint" }, "当前策略：永久保存。归档只会随你手动删除或卸载插件而消失。")
            : h("div", { className: "row" },
                h("div", null,
                  h("div", { className: "lbl" }, "本地归档保留天数"),
                  h("div", { className: "hint" }, "收到和发出的每条消息按天存成一个文件，超期自动删除。默认 30 天，范围 1–3650。")),
                h("input", {
                  type: "number", min: 1, max: 3650, value: form.retentionDays,
                  onChange: (e) => patch("retentionDays")(e.target.value),
                }),
              ),
          h("div", { className: "hint" }, "这个值影响三件事：qq_read_history 能读到多久以前、qq_search_messages 能搜到多久以前、以及主动消息会话列表里还能看到哪些聊天。永久保存会让这三处都不设时间下限。"),
        ),

        ),
        // msg / err 放在保存条之前：保存条是吸底的，提示落在它下面会被压在屏幕外。
        msg ? h("div", { className: "msg" }, msg) : null,
        err ? h("div", { className: "msg err" }, err) : null,
        // UI 优化：保存条吸底。原来保存按钮只在最上和最下，改中间的设置时
        // 两个都不在视野里；用户只能记着「等会儿滚到底再存」，然后就忘了。
        // 常驻显示而不只在 dirty 时出现，是因为它同时充当「这里有未保存内容」的锚点。
        dirty ? h("div", { className: "savebar" },
          h("div", { className: "grow" },
            h("div", { style: { color: "var(--dsw-alias-warning, #d97706)", fontSize: "12.5px" } }, "有未保存的修改"),
          ),
          h("button", { className: "ghost", onClick: () => { setDirty(false); load(); }, disabled: busy }, "放弃修改"),
          h("button", { onClick: save, disabled: busy }, busy ? "保存中…" : (dirty ? "保存设置 *" : "保存设置")),
        ) : null,
      );
    }

    function QqIcon() {
      return h("svg", { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" },
        h("path", { d: "M21 11.5a8.4 8.4 0 0 1-8.5 8.5 8.7 8.7 0 0 1-3.8-.9L3 21l1.9-5.7A8.4 8.4 0 0 1 12.5 3 8.4 8.4 0 0 1 21 11.5z" }));
    }

    const PANEL_ID = "qq-access";
    const inject = ["slots"];

    function apply(ctx) {
      try { if (typeof window !== "undefined") window.__qqAccessClient = { applied: true, at: Date.now() }; } catch (e) {}
      ctx.effect(
        () => ctx.slots.inject("sidebar.panellist", () => ctx.slots.register(
          { name: "sidebar.panellist", id: PANEL_ID, order: 7, label: () => "QQ 接入" },
          QqIcon,
        ), "qq-access: sidebar entry"),
        "qq-access: sidebar entry",
      );
      ctx.effect(
        () => ctx.slots.inject("settings.section", () => ctx.slots.register(
          { name: "settings.section", id: "qq-access", order: 6, label: () => "QQ 接入" },
          QqPanel,
        ), "qq-access: settings fallback"),
        "qq-access: settings fallback",
      );
      ctx.effect(
        () => ctx.slots.inject("main", () => ctx.slots.register(
          { name: "main", key: PANEL_ID, inject: () => ({}) },
          QqPanel,
        ), "qq-access: main panel"),
        "qq-access: main panel",
      );
    }

    exports.apply = apply;
    exports.inject = inject;
    exports.QqPanel = QqPanel;
    return module.exports;
  },
});

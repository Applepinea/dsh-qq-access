import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

import { bodyCue, createEngine, panelSnapshot, DRUGS, SCENARIOS } from './engine.mjs';

const SAVE_DEBOUNCE_MS = 2000;
const SAVE_INTERVAL_MS = 5 * 60_000;
const EVENT_GAP_MS = 20 * 60_000;
const TYPE_DEFAULT = 1;

function emotionLabel(id) {
  return ({
    happy: '开心',
    excited: '兴奋',
    anxious: '焦虑',
    angry: '生气',
    sad: '低落',
    tired: '疲惫',
    close: '亲近',
  })[id] || id;
}

function moodFromEmotion(state) {
  const emotions = state?.emotions || {};
  let id = '';
  let value = 0;
  for (const [key, raw] of Object.entries(emotions)) {
    const n = Number(raw) || 0;
    if (n > value) { value = n; id = key; }
  }
  if (!id || value < 25) return null;
  const map = {
    joy: 'happy',
    anticipation: 'excited',
    fear: 'anxious',
    anger: 'angry',
    sadness: 'sad',
    disgust: 'angry',
    trust: 'close',
    surprise: 'excited',
  };
  const moodId = map[id];
  if (!moodId) return null;
  const intensity = Math.max(20, Math.min(100, Math.round(value)));
  const effects = {
    happy: [{ hormone: 'cortisol', delta: -3, tauSec: 600 }, { hormone: 'melatonin', delta: -2, tauSec: 600 }],
    excited: [{ hormone: 'epinephrine', delta: 6, tauSec: 300 }, { hormone: 'dopamine', delta: 6, tauSec: 600 }],
    anxious: [{ hormone: 'cortisol', delta: 7, tauSec: 600 }, { hormone: 'epinephrine', delta: 6, tauSec: 300 }],
    angry: [{ hormone: 'epinephrine', delta: 8, tauSec: 300 }, { hormone: 'cortisol', delta: 5, tauSec: 600 }],
    sad: [{ hormone: 'cortisol', delta: 4, tauSec: 600 }, { hormone: 'testosterone', delta: -4, tauSec: 900 }, { hormone: 'leptin', delta: -3, tauSec: 600 }],
    close: [{ hormone: 'cortisol', delta: -4, tauSec: 600 }, { hormone: 'progesterone', delta: 3, tauSec: 900 }],
  }[moodId] || [];
  return { id: moodId, label: emotionLabel(moodId), intensity, valence: 0.5, arousal: moodId === 'tired' ? 0.2 : 0.5, effects };
}

export class EndocrineStore {
  constructor({ dataDir, config = {}, logger = console } = {}) {
    this.config = config;
    this.logger = logger;
    this.directory = join(dataDir, 'endocrine');
    this.statePath = join(this.directory, 'state.json');
    this.engine = null;
    this.initPromise = null;
    this.saveTimer = null;
    this.saveChain = Promise.resolve();
    this.lastSavedAt = 0;
    this.lastEventAt = Object.create(null);
    this.lastMoodSignature = '';
    this.lastDisease = null;
  }

  async init() {
    if (this.engine) return this;
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      await mkdir(this.directory, { recursive: true, mode: 0o700 });
      let saved = null;
      try {
        saved = JSON.parse(await readFile(this.statePath, 'utf8'));
      } catch (error) {
        if (error?.code !== 'ENOENT') {
          const backup = `${this.statePath}.corrupt-${new Date().toISOString().replace(/[:.]/g, '-')}`;
          try { await rename(this.statePath, backup); } catch { /* best effort */ }
          this.logger.warn?.('[dsh-qq-access] 内分泌状态损坏，已备份并重建：' + backup);
        }
      }
      this.engine = createEngine({
        state: saved && saved.version === TYPE_DEFAULT ? saved : null,
        cycleLength: this.config.cycleLength ?? 28,
        autoFlare: this.config.autoFlare === true,
      });
      this.lastSavedAt = Date.now();
      // 第一次启用时立即落一份初始状态，避免刚打开就被强退、下次又回到空白。
      if (!saved) await this.saveNow();
      return this;
    })().catch((err) => {
      this.initPromise = null;
      throw err;
    });
    return this.initPromise;
  }

  serialize() {
    if (!this.engine) return null;
    this.engine.tick(Date.now());
    return this.engine.serialize();
  }

  saveNow() {
    if (!this.engine) return Promise.resolve();
    const payload = this.serialize();
    const tmp = `${this.statePath}.${randomUUID()}.tmp`;
    this.saveChain = this.saveChain.then(async () => {
      await writeFile(tmp, JSON.stringify(payload, null, 2) + '\n', { mode: 0o600 });
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          await rename(tmp, this.statePath);
          break;
        } catch (err) {
          if ((err?.code === 'EPERM' || err?.code === 'EBUSY') && attempt < 2) {
            await new Promise((r) => setTimeout(r, 50 * (attempt + 1)));
            continue;
          }
          throw err;
        }
      }
      this.lastSavedAt = Date.now();
    }).catch(async (error) => {
      try { await rm(tmp, { force: true }); } catch { /* best effort */ }
      this.logger.warn?.('[dsh-qq-access] 内分泌状态保存失败：' + String(error?.message ?? error));
    });
    return this.saveChain;
  }

  scheduleSave() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.saveNow();
    }, SAVE_DEBOUNCE_MS);
    this.saveTimer.unref?.();
  }

  maybeSave() {
    if (Date.now() - this.lastSavedAt >= SAVE_INTERVAL_MS) this.scheduleSave();
  }

  async state(now = Date.now()) {
    await this.init();
    this.maybeSave();
    return this.engine.state(now);
  }

  promptBlock({ audience = 'owner-private' } = {}) {
    if (!this.engine) return '';
    const state = this.engine.state();
    return bodyCue(state, {
      audience,
      includeCycle: audience === 'owner-private',
      includeDisease: audience === 'owner-private',
    });
  }

  async snapshot() {
    await this.init();
    return panelSnapshot(await this.state());
  }

  async observeMessage(message, { owner = false } = {}) {
    if (!this.engine || this.config.autoEvents === false || !owner) return false;
    const text = String(message?.text ?? '');
    if (!text) return false;
    const now = Date.now();
    const hour = new Date(now).getHours();
    const fire = (kind) => {
      if (now - (this.lastEventAt[kind] || 0) < EVENT_GAP_MS) return false;
      this.lastEventAt[kind] = now;
      return true;
    };
    let changed = false;
    if ((hour >= 23 || hour < 5) && fire('stayUp')) {
      this.engine.applyScenario('stayUp');
      changed = true;
    }
    if (/(吓死|好吓人|害怕|恐怖|吓到|惊了)/.test(text) && fire('scare')) {
      this.engine.applyScenario('scare');
      changed = true;
    }
    if (/(吃撑|吃饱|好饱|夜宵|火锅|烧烤|外卖|干饭)/.test(text) && fire('full')) {
      this.engine.applyScenario('full');
      changed = true;
    }
    if (changed) this.scheduleSave();
    return changed;
  }

  async syncMoodFromEmotion(emotionState) {
    if (!this.engine || this.config.moodFromEmotion === false) return false;
    const mood = moodFromEmotion(emotionState);
    if (!mood) {
      if (this.lastMoodSignature === 'calm') return false;
      this.lastMoodSignature = 'calm';
      this.engine.clearMood();
      this.scheduleSave();
      return true;
    }
    const signature = `${mood.id}:${mood.intensity}`;
    if (signature === this.lastMoodSignature) return false;
    this.lastMoodSignature = signature;
    this.engine.setMood(mood);
    this.scheduleSave();
    return true;
  }

  async action(input = {}) {
    await this.init();
    const action = String(input.action || 'status');
    let out = { ok: true };
    if (action === 'push') out = this.engine.push(input.hormone, input.delta);
    else if (action === 'inject') out = this.engine.inject(input.hormone, input.delta == null ? 20 : input.delta);
    else if (action === 'drug') out = this.engine.takeDrug(input.drug);
    else if (action === 'scenario') out = this.engine.applyScenario(input.name);
    else if (action === 'trigger') out = this.engine.triggerDisease(input.disease);
    else if (action === 'relief') out = this.engine.reliefDisease(input.disease, input.relief);
    else if (action === 'cure') out = this.engine.cureDisease(input.disease);
    else if (action === 'cycleAdvance') out = this.engine.advanceCycle(input.n == null ? 1 : input.n);
    else if (action === 'cycleSet') out = this.engine.setCycleDay(input.day);
    else if (action === 'cycleReset') out = this.engine.resetCycle();
    else if (action === 'mood') out = this.engine.setMood({
      id: input.mood,
      label: input.label || emotionLabel(input.mood) || input.mood,
      intensity: input.intensity,
      valence: input.valence,
      arousal: input.arousal,
      effects: input.effects,
    });
    else if (action === 'moodClear') out = this.engine.clearMood();
    else if (action === 'mental') out = this.engine.setMental({ load: input.load, protect: input.protect, sensitization: input.sensitization, state: input.state });
    else if (action === 'mentalClear') out = this.engine.clearMental();
    else if (action !== 'status' && action !== 'preview') out = { ok: false, error: 'unknown action: ' + action };
    if (out?.ok) this.scheduleSave();
    return out;
  }

  async panelState() {
    await this.init();
    return {
      ok: true,
      enabled: true,
      config: {
        inject: this.config.inject !== false,
        injectScope: this.config.injectScope || 'owner-private',
        autoEvents: this.config.autoEvents !== false,
        autoFlare: this.config.autoFlare === true,
        moodFromEmotion: this.config.moodFromEmotion !== false,
      },
      snapshot: await this.snapshot(),
      scenarios: Object.values(SCENARIOS).map((x) => ({ id: x.id, label: x.label })),
      drugs: DRUGS.map((x) => ({ id: x.id, name: x.name, note: x.note, intro: x.intro })),
    };
  }

  async close() {
    if (this.saveTimer) { clearTimeout(this.saveTimer); this.saveTimer = null; }
    await this.saveNow();
  }
}
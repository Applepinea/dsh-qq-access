# 内分泌模块

这是 `dsh-qq-access` 内置的身体状态模块。

## 来源

核心激素引擎、17 个疾病数据和药物/场景表取自：

- https://github.com/shiliman/dsh-fatfish-endocrine
- MIT License，见同目录 `LICENSE`

本目录的 `upstream.mjs` 保留上游实现，额外增加了：

- 状态恢复 `createEngine({ state })`
- `serialize()` 持久化快照
- 可注入随机源和 `autoFlare` 开关

## 提示词边界

`engine.mjs` 的 `bodyCue()` 是 QQ 专用适配层，刻意不直接复用上游的
`renderStateText()`：

- 只输出主观感受，不输出激素名称、数值、疾病名或精神标签
- 群聊只输出粗粒度精力，不暴露周期和疾病
- 不参与人格、关系、权限、拒绝和不可逆动作的判定
- 不诊断对方，不提供药物、剂量或治疗建议

`dsh-qq-access` 在 QQ agent 的 `systemPrompt` 中以 `order: 490` 注入，
低于 persona 的 500，确保人格和关系规则优先。

## 持久化

状态保存在：

```text
<dataDir>/endocrine/state.json
```

损坏文件会重命名为 `.corrupt-<timestamp>`，然后按空状态重建。
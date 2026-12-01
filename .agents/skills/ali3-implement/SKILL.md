---
name: ali3-implement
description: "按已确认的阿里三编码计划实施一个或多个 DEV 任务，完成最小代码变更和单元验证；适用于用户要求开始编码或执行指定 DEV 任务的场景。"
---

# 阿里三编码实施

最短用法：

```text
$ali3-implement
$ali3-implement DEV-01
```

不要要求用户重复任务目录、允许文件、测试命令或禁止事项；优先从当前仓库的活动任务和编码计划读取。

## 自动定位

1. 用户给出任务编号或 DEV 时直接使用。
2. 否则检查 `docs/ai/runs/*/00-run-plan.md` 和 `03-coding-plan.md`：只有一个活动任务和一个可执行 DEV 时自动选择。
3. 有多个合理候选时，只询问“选择哪个任务/DEV”，列出候选，不要求用户重述上下文。
4. 找不到已确认计划时停止编码，提示先使用 `$ali3-plan <需求>`；G1 未确认时只请求一句确认。

## 执行

1. 读取目标仓库规则、选中任务实际存在的计划和用例（完整流程为 `01`～`04`，精简流程为 `00`）、[效率与范围控制](../ali3-dev/references/efficiency.md)、[统一实现规则](../ali3-dev/references/implementation.md) 和 [交付证据规则](../ali3-dev/references/delivery-evidence.md)。
   涉及原型还原时读取 [UI 还原规则](../ali3-dev/references/ui-reconstruction.md)；计划要求 Playwright 时读取 [Playwright 规则](../ali3-dev/references/playwright-e2e.md)。
2. 只实施选中 DEV 的允许范围；保持最小改动，不处理无关问题。
3. 只完成对应单元测试和最小定向检查；数据库、E2E、真实外部 API和全量回归留给主控验收。记录实际命令、退出码、结果和证据。
4. 在主控/集成工作树中更新 `03-coding-plan.md` 和 `05-unit-test-report.md`；在 Orca 子工作树中不要修改治理文档，只返回关联 AC/DEV、修改文件、命令结果、证据、未验证项和风险，交主控汇总。
5. 不自行创建其他 Agent。需要并行时仅输出 Orca 任务单，由用户创建并选择模型；禁止模型或 CLI 内置子 Agent和私有工作树。

未经明确授权不得提交、推送、合并、部署或操作生产/共享数据库。

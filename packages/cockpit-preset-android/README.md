# @dsh-android/cockpit-preset

日常/专家两套预设，挂 `conversation.input.left`（list/session，additive，不占 `input.activity` 的 single 槽）。切换只换下一条模型请求的预设，历史消息、工作区文件、任务进度全部保留。`agentPresets.recompose` 未证实为公开 API，故用 `ctx.agentPresets.setActive` 特性检测 + 降级，不硬调。

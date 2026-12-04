# @dsh-android/cockpit-shared

共享基座，无 UI。`policy.js` 的 `UI_POLICY` 是「首屏与官方一模一样」的唯一开关；`scripts/cockpit-verify.mjs` 会断言其默认值全部为收起。

- `registerRoute(ctx, path, handler)`：官方 `ctx.webServer.register` + `ctx.connection.requestRejection` 围栏
- `createStore` / `asHookSource`：bare observable，符合 `slots.md` 的 `hooks` 契约
- `redact` / `safeEnv`：日志与诊断出口统一脱敏（sk- / ghp_ / Bearer / AKIA…）

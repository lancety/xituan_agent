# Merchant iOS TestFlight 瞬间崩溃（CDPDebugAPI / hermesvm）

## 现象

- App：`au.com.xituan.merchant` **4.4.0 (10)**，TestFlight
- 打开即崩（Launch→Crash ~80ms），JS 未起
- `Termination Reason: DYLD 4 Symbol missing`
- 缺失符号：`facebook::hermes::cdp::CDPDebugAPI::addConsoleMessage`
- Referenced from：`React.framework`；Expected in：`hermesvm.framework`

## 根因

包内两个预编译框架 flavor 不一致：

| 框架 | 4.4.0 (10) 实际状态 | 依据 |
|------|---------------------|------|
| `React.framework` | **Debug** | 未定义引用 `CDPDebugAPI::addConsoleMessage` |
| `hermesvm.framework` | **Release** | 不导出该符号，dyld 直接 `SIGABRT` |

与业务 JS、OTA、`expo-updates` 无关。

RN 0.86 的 `pod install` 装的是 **Debug** tarball。Xcode 编译阶段才用 `replace_hermes_version.js` / `replace-rncore-version.js` 按配置换成 Release。这两个脚本在 `.last_build_configuration` 已写着 `Release` 时会跳过替换；Hermes 的 marker 还在 `Pods/` 根上，pod 重装不一定清掉。marker 和磁盘上的二进制可以不一致，于是 Debug React 配上 Release Hermes。

`replace_hermes_version.js` 在 0.86.3 里仍有「没有 marker 就当成 Debug、不替换」。完整修复在更新的 RN（marker 放进 pod，且缺 marker 必须按当前配置解压）。

## 本地构建防护

`build:local:prod:ios`（merchant / customer 的 `scripts/build-local-ios.cjs`）：

- 默认会删掉 `ios/Pods`，marker 一起消失。只有 `XITUAN_IOS_REUSE_PODS=1` 时才额外清 marker。
- archive 完成后对 `React` / `hermesvm` 跑 `nm`。任一侧带 CDP 符号就中止，不导出 IPA。

## 发版

- 已上架的 4.4.0 (10) 修不了，必须新 build。
- 本地：`npm run build:local:prod:ios`。不要用 `XITUAN_IOS_REUSE_PODS=1` 带着旧 Pods 打正式包。
- 日志应出现 `prebuilt flavor: React CDP imports=false hermesvm CDP exports=false`。
- `npm run build:prod:ios`（EAS）不走这个脚本。

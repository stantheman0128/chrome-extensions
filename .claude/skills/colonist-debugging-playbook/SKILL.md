---
name: colonist-debugging-playbook
description: colonist-stats-tracker 除錯手冊：pips/⛔/手牌 recon/log 數字不對、稽核出現 ✗、測試紅、行為時好時壞時的診斷流程與工具箱。觸發時機：任何「數字不對」「時好時壞」「audit 有 ✗」「測試紅了」的除錯任務開始時。
---

# colonist 除錯手冊

本專案的 bug 有個特徵：**資料層問題常被誤判成邏輯層問題**（capture 掉 frame 看起來像幾何錯、銀行缺牌看起來像稽核 bug）。先分層，再動手。

## 何時不用本 skill

- 還沒有 bug、要改功能 → [colonist-change-control]。
- 想懂「為什麼設計成這樣」→ [colonist-architecture-contract]。
- 想查「以前是不是踩過這個」→ [colonist-failure-archaeology]（除錯前值得花 2 分鐘掃一遍，9 條裡有你要的機率很高）。

## 第一步：症狀速查表（先對號，別直接翻代碼）

| 症狀 | 先查 | 已知同型案例 |
|---|---|---|
| PIP 數字不準（部分角點） | 幾何公式消費點 `board.js:13-18`；跑 `npm run test:oracle` | F1（z=1 錯 80 版，已修） |
| ⛔ 整局 0 或明顯低估 | 顯示值走哪條優先序分支（`content.js` 的 `blockedLossOf`）；`__cstAudit()` 看 wsKept vs victory | F3（權威源繞過後路） |
| 第二局/換局後功能失靈 | reset 時序：誰清了幾何？`gameSettings.id` 換局偵測有沒有觸發 | F4（reset 競賽） |
| 少算事件、resync 結果每次不同 | 虛擬清單 dedup 提交時機（textContent 到位才 add） | F5（空殼漏讀） |
| 對手手牌 recon 崩（已知全消失/unknown 暴增） | type-14/15/16 handler 的語義（互斥、遮牌） | F6（recon collapse） |
| audit 出現 ✗（actual < pred） | **先查銀行缺牌**（type-48）與 capture 掉 frame，再懷疑幾何 | 已凍結限制：假 ✗ 留作數據 |
| 面板 UI 互動壞（拖曳/偵測） | class hash 前綴比對、img draggable、z-index 反推陷阱 | F8 |

## 工具箱（實機，在 colonist.io 分頁 console）

```js
__cstAudit()        // 稽核總覽：geometry audit N ✓/M ✗/K –、⛔ 的 [wsKept ✓/✗ victory] 行
__cstWS.save()      // 把本局 WS frames 存檔（下載 cst-ws-frames*.json）——回報 bug 必附
__cstWS.dump()      // 當下 dump 到 console
__cstWS.logTypes()  // 整局 gameLogState type 去重統計（逆向新事件用）
```

離線工具（repo 根）：

```bash
node tools/ingest-ws-dump.js "path/to/cst-ws-frames.json" <fixture-name>
# 把真實對局 dump 轉成 test fixture + oracle；已有 audit-endstate 檔時會做計數核對（verification gate）
node tools/verify-colonist-corner-geometry.js "path/to/cst-ws-frames.json"
# 不 import board.js、從 type-4 快照獨立暴搜幾何、用 type-47 當裁判——懷疑幾何時的獨立第二意見
```

## 核心方法 1：oracle-driven（拿 colonist 自己當裁判）

**Justifying failure**：合成測資曾把錯公式的期望值一起寫死，全綠但全錯（F1/F2 拖了 80 版）。

規則：期望值只能來自——①colonist 每骰廣播的真實產出（gameLogState type-47）②局末 Victory 表精確值 ③不 import board.js 的獨立幾何實作。你自己手算或用被測代碼算出來的期望值，一律不算數。改 oracle fixtures 受權責分離約束（`tests/ORACLE_POLICY.md`）。

## 核心方法 2：不猜、要封包（重現不了就不修）

流程（以開放中的 recon 過量 bug 為範本）：
1. 拿到症狀描述 → 先問有沒有 `__cstWS.save()` 的 dump、哪位玩家、大約哪一骰。
2. 沒有 → 記錄症狀、教 Stan 下次怎麼抓，**停**。不要「看起來像就修」。
3. 有 → `ingest-ws-dump.js` 轉 fixture → replay 找到確切偏移事件 → 先寫一個會紅的 golden 測試 → 再修 → 測試綠 + A/B 對比（同一 dump 跑舊版/新版，比 ✓/✗/– 計數）。

## 核心方法 3：對抗壓測（時序/持久化類改動的完成門檻）

**Justifying failure**：⛔ 持久化正常局全綠，被獨立對抗審查連續逼出 8+ 個邊緣洞（F9）。

規則：凡改動涉及 persist、debounce、跨局狀態、lifecycle 時序——自測綠不算完成。請一個**獨立** AI（沒看過你實作過程的）專門攻擊：亂序、晚到、重播、中途 reload、ENDED 後事件。它交回的會紅 stress test 就是你的 TDD 規格。歷史上這流程抓到的洞（8+）比自測多一個量級。

## 收尾自查

修完問自己：①有沒有一個測試在修之前是紅的？（沒有 = 你可能修了不存在的 bug）②`npm test` + `npm run test:oracle` 全綠？③這個根因該不該補進 [colonist-failure-archaeology]？（新型失敗 → 補一條，格式照舊）

## Provenance and maintenance

來源：findings/colonist.md（2026-07-02）+ CHANGELOG 失敗史。重驗：`node -e "console.log('tools exist:', require('fs').existsSync('tools/ingest-ws-dump.js'), require('fs').existsSync('tools/verify-colonist-corner-geometry.js'))"`（在 repo 根跑，期望 true true）；`__cstWS` API 名單查 `grep -n "save\|dump\|logTypes" colonist-stats-tracker/ws-inspector.js | head -5`。

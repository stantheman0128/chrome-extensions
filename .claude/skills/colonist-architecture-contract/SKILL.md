---
name: colonist-architecture-contract
description: colonist-stats-tracker 的承重設計決策與不變量：資料源權威層級、⛔ 優先序、geomReady 閘門、content.js 不拆紅線、注入與測試架構。觸發時機：要加新功能、動架構、想重構、或不理解「為什麼這裡這麼繞」的時候——動手改變任何一條之前必讀對應段落。
---

# colonist 架構契約

這裡每條決策都有屍體墊底。想推翻任何一條，先讀完它的「為什麼」，然後帶著新證據來，不要帶著審美來。

## 何時不用本 skill

- 日常小修、不碰架構 → [colonist-change-control] 就夠。
- 協定欄位語義 → [colonist-ws-protocol]。

## 契約 1：資料源權威層級（混合是刻意的，不是過渡期）

- **WebSocket（id=130 MessagePack）是引擎權威**：資源細分、⛔、pips、幾何稽核全走 WS。理由：WS 帶完整結構化狀態；DOM log 的空殼漏讀/karma 重讀/hash class 這些老 bug 在 WS 路徑不存在。
- **DOM log 是安全網 + 特定功能的來源**：玩家交易敘述、回合計時仍依賴 DOM。自 1.153 起，同局 WS 歷史一旦可用，type-14/15/16 同時提供偷牌總數和對手明細。type-16 的牌種維持未知；缺少 WS 歷史時才走 DOM 偷牌備援。
- 注入架構：MAIN world 跑 `msgpack.js`+`ws-inspector.js`（document_start 攔 WS），isolated world 跑 `board.js`+`content.js`（document_idle，收 postMessage 建模+UI）。manifest.json:25-37。

## 契約 2：⛔ 顯示值優先序（不可重排）

```
局末 Victory 精確值 → WS 幾何 blockedLoss（persist、抗 F5、綁 gameId 自我重置）→ log 差額法（僅幾何未就緒時的 fallback）
```

為什麼：純 log 反推「被擋當下該 tile 有幾個建築」**數學上不可能**（棋盤是 canvas、placement 史不在 log），差額法必然高估。曾有人把 WS 無條件設為唯一權威 → ⛔ 整局 0（failure F3）。promote 一個資料源前，先讓它以 oracle 身份並行驗證一段時間。

## 契約 3：geomReady 閘門

幾何相關計算放行條件：tiles/corners 非空 **且** `cornerDiag(b).phantom === 0`（有建築卻 resolve 不到 tile = 幾何還沒好）。**map-agnostic：不准寫死 19 tiles / 54 corners**——會誤傷變體地圖與小型測試 fixture。違反的代價：空 shell 把已知差額翻成假 0 或假衝突（failure F9 系列）。

## 契約 4：content.js 不拆（明確紅線）

~4700 行單一 IIFE 維持不拆，只有 FILE MAP + 分區註解（content.js:17-40）。理由：MV3 無 build step，手動 global namespace 拆檔會失去 ES module live-binding——`let` 宣告的 `panel`/`lifecycle`/`gameSig` 被 reassign 後，其他 namespace 拿到的是舊參照，**第二局 reset 後默默失準且測試測不到**。兩輪獨立評估（mapping workflow + Codex）都判不值得。
- 未來真要拆：bundler + ESM，絕不手動 namespace。
- 「先重構成單一 `CST.ctx` 活物件」的中間路線：**[待 Stan 確認 2026-07-03，問卷 C3]**，確認前不走。
- 注意：`wsBoard` 是 `const` + `Object.assign` 原地 mutate，安全；危險的是 `let` 重新賦值的那幾個。

## 契約 5：測試架構

- 測試在 **monorepo 根 `tests/`**（77 個 .test.js），不放子資料夾。理由：CI 逐資料夾偵測 manifest.json 打包 zip，測試放子資料夾會被打進 extension 發布包。
- oracle 權責分離（`tests/ORACLE_POLICY.md`）：oracle fixtures 與 board.js 不可同 change 修改；oracle 值來源限「獨立幾何實作」或「colonist 真實廣播」。
- `tools/generate-oracle-fixtures.js` 的 OFFSETS 刻意**不 import board.js**（獨立第二實作），這是防循環驗證的設計，別「順手 DRY 掉」。

## 契約 6：不變量（每條附為什麼）

- `processedLog` 去重容忍 index 跳號（colonist log 65→68 是正常的），判準是「沒處理過」不是「連號」。
- 已讀提交時機 = `textContent` 非空（掛載≠渲染，failure F5）。
- turn-time 只在 `lifecycle === PLAYING` 記錄（`recordTurn` 用 `Date.now()` 算間隔，ENDED 晚到 row 會產生假回合，1.147）；但 steal/trade 計數在 ENDED **不** gate（事件數，晚到仍合法）——這兩條方向相反是對的，別「統一」它們。
- 新局偵測靠 `gameSettings.id` 變化，不靠 DOM 事件順序（failure F4）。
- colonist 的 class 帶 per-deploy hash：一律 `[class*="prefix"]` 前綴比對。
- 面板 z-index 2147483647：判斷遮擋不可用 `elementFromPoint` 反推，用「畫面中央是否為 canvas」。

## 已凍結（查過、決定不做，別重提案）

- type-28 級的 per-tile 稽核細分（抵銷盲點，CP 值低）。
- 中途開擴充的局補救 ⛔（重連快照無放置史，不可能）。
- Rush 模式 turn-time（type-141 無 playerColor 無時間戳且同時回合，算不出）。
- 銀行缺牌假 ✗ 的抑制（留作數據是刻意的）。

## Provenance and maintenance

來源：findings/colonist.md（2026-07-02 考古）+ todo_colonist_content_split 評估史 + CHANGELOG。重驗：FILE MAP 還在否 `sed -n '17,40p' colonist-stats-tracker/content.js`；ORACLE_POLICY 存在否 `ls tests/ORACLE_POLICY.md`；⛔ 優先序分支 `grep -n "blockedLossOf" colonist-stats-tracker/content.js | head -3`。

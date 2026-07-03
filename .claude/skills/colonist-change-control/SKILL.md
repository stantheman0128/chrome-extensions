---
name: colonist-change-control
description: 改 colonist-stats-tracker 任何檔案（board.js/content.js/ws-inspector.js/tests）之前必讀的改碼紀律：跑什麼測試、什麼算 verified、版號與 commit 規則、什麼不准做。觸發時機：被要求修 bug、加功能、重構、升級依賴、或任何會產生 diff 的工作開始前。
---

# colonist 改碼紀律

你正在改一個「錯誤代價以月計」的專案：一條幾何公式曾錯 80 個版本沒人發現（見 [colonist-failure-archaeology]）。以下規則每條都對應一次真實付費的失敗，不是官樣文章。

## 何時不用本 skill

- 只讀代碼、分析、回答問題（不產生 diff）→ 不需要。
- 想知道「為什麼架構長這樣、能不能重構」→ 先讀 [colonist-architecture-contract]。
- 在除錯、找根因 → [colonist-debugging-playbook]。

## 鐵律 1：宣稱 verified = 存在可重跑的紅燈證據

**Justifying failure**：`tilesOfCorner` z=1 公式 1.46 引入時 CHANGELOG 與註解都標了「verified」，但從沒拿真實對局驗過 → 錯了約 80 版（1.46→1.85），半個盤的 pips 和 ⛔ 一起歪（CHANGELOG.md:98）。

執行規則：
- 你說「verified」之前，必須指得出一個「改壞它就會紅」的測試，或一份真實對局 fixture 當裁判。
- 拿系統自己的產出當裁判（colonist type-47 廣播、局末 Victory 表），**絕不自己編測資當期望值**——合成測資曾把錯公式的期望值一起寫死，越測越自信（1.85 有四個這種測試被校正）。
- 做不到就寫「unverified」+ 缺什麼證據。unverified 不丟臉，謊報 verified 才致命。

## 鐵律 2：改前改後必跑的驗證（指令可直接複製）

```bash
cd C:/Users/stans/Projects/chrome-extensions
npm test              # 期望：# tests 446 / # pass 446 / # fail 0（約 13s；2026-07-02 verified）
npm run test:oracle   # 期望：# tests 22 / # pass 22 / # fail 0（約 1.3s；含 oracle drift 偵測）
```

- 改了 `board.js` / `content.js` 相關邏輯 → 兩個都跑。
- 測試數字會隨版本成長；判準是 **fail 0**，不是恰好 446。
- oracle 測試紅了先看是不是你動到 oracle fixtures——那有權責分離規則（見鐵律 4）。

## 鐵律 3：版號與 commit

- **每個功能 = 一個版號**：`colonist-stats-tracker/manifest.json` version bump + `CHANGELOG.md` 一條 + 一個 commit。不攢批。
- **monorepo 紀律：`git add <指定路徑>`，禁 `git add -A`**——工作區常有其他 extension 的 in-flight 改動、截圖、zip（曾把別專案的檔案掃進 colonist commit）。
- 純文件/工具改動（不影響 extension 行為）不 bump manifest 版號。
- 已知舊分支 `codex-colonist-1.136`、`cursor/colonist-1.138-oracle-fix` 掛著（2026-07-02 觀察）——rebase 共享歷史前先確認沒有別的 AI session 在動工作區。

## 鐵律 4：oracle 權責分離

`tests/ORACLE_POLICY.md` 是憲法：**同一個變更不能同時改 oracle fixtures（JSON）和 board.js**。oracle 值只能來自「不 import board.js 的獨立幾何」（`tools/generate-oracle-fixtures.js` 的 OFFSETS 自帶）或 colonist 自己的廣播。理由：oracle 跟著產品碼一起改 = 循環驗證 = 沒驗證。

## 鐵律 5：push 與「完成」的定義

- jsdom 測不到的行為（UI、實機時序、真實對局數據）：**「BUILD 綠 + 測試綠」不等於完成**。實機驗證清單：reload 擴充 → 重整 colonist.io 分頁 → 玩一局到 Victory → console 跑 `__cstAudit()` → 期望 `geometry audit: N ✓ / 0 ✗` 且 `[wsKept ✓ victory]`。
- push 邊界：行為類改動未經 Stan 實機驗證前不 push。純引擎改（有 oracle 測試覆蓋）能否由 AI 自行判斷 push——**[待 Stan 確認 2026-07-03，問卷 C2]**，確認前一律保守：不 push，留本地 commit 等驗證。
- CI（`.github/workflows/package-extensions.yml`）：push 後自動 `npm test`，紅了不打包。這是最後防線，不是你的第一道驗證。

## Provenance and maintenance

來源：2026-07-02 考古（skill-distillation/findings/colonist.md）+ CHANGELOG 1.46-1.147 失敗史。易變事實重驗指令：
- 測試數：`cd C:/Users/stans/Projects/chrome-extensions && npm test 2>&1 | tail -3`
- 版本：`grep '"version"' colonist-stats-tracker/manifest.json`
- 舊分支還在否：`git branch -a | grep -E "codex-colonist|cursor/colonist"`

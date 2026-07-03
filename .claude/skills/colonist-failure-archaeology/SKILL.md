---
name: colonist-failure-archaeology
description: colonist-stats-tracker 歷史上付過代價的失敗編年史（症狀→根因→教訓），接手本專案前必讀一次；改幾何/持久化/recon/log 讀取相關代碼前，先查這裡有沒有踩過同型的坑。觸發時機：冷啟動接手、想知道「這段代碼為什麼這麼防禦性」、準備動 board.js 或 content.js 的核心邏輯。
---

# colonist 失敗考古：別再打一次已經輸過的仗

每條格式：症狀 → 根因 → 現況 → **通則教訓**（下次遇到類似的，先問自己什麼）。證據都可在 CHANGELOG.md 與 git log 對到。狀態日期：2026-07-03。

## F1. tilesOfCorner z=1 公式錯了 80 版（全專案最貴的一課）

- **症狀**：Stan 長期回報 PIP 不準、⛔ 半個盤數字歪，時好時壞查不出。
- **根因**：1.46 引入 corner→tile 鄰接公式時 z=1 分支寫錯（`(x,y)(x+1,y)(x+1,y-1)`，正解 `(x,y)(x-1,y+1)(x,y+1)`）。CHANGELOG 標了「verified」但從未拿真實對局驗過。同一條公式同時餵 pips 和 ⛔ 兩大功能 → 錯誤被放大到半個盤。
- **現況**：已修（1.85）。`board.js:13-18` 是正解，由 `tests/ws-geometry-independent.test.js` 用 colonist type-47 廣播當裁判釘死。
- **教訓**：①「verified」而沒有可重跑證據＝謊報。②一條公式有多個消費點時，它是錯誤放大器，驗證優先級最高。③修好後要用「系統自己的真實輸出」釘死，不是再寫一個自己編的測試。

## F2. 合成測資把錯公式的期望值一起寫死（F1 拖 80 版的幫兇）

- **症狀**：幾何反覆修、反覆全綠、反覆被實機打臉。
- **根因**：四個合成測試的期望值是用當時（錯的）公式算出來的 → 公式錯測試也綠，越測越自信。
- **現況**：已校正；`tests/ORACLE_POLICY.md` 建立 oracle 權責分離。
- **教訓**：測試的期望值來源必須獨立於被測代碼。問自己：「這個期望值是誰算的？」答案若是「被測系統自己」，這不是測試，是同義反覆。

## F3. ⛔ 整局讀 0，警報狂噴沒人看（1.54）

- **症狀**：Cards blocked 全程 0；console 裡 `⛔ oracle: WS 0 vs est 11` 每局狂噴。
- **根因**：1.46 讓 WS board 無條件成為 ⛔ 權威並直接 return，但它當時 under-count，繞過了局末精確值與 log 差額兩條後路。
- **現況**：已修；權威層級見 [colonist-architecture-contract]。
- **教訓**：①升級某資料源為權威前，先讓它以 oracle 身份並行跑一段、數字對得上再 promote。②沒有警報管道的驗證等於沒驗證——console 裡沒人看的 mismatch 行，跟沒寫一樣。

## F4. 第二局不 F5 就沒 pips（reset 時序競賽，1.86）

- **症狀**：同分頁連玩兩局，第二局要手動 F5 才有 PIP。
- **根因**：1.83 的 `resetAccrual` 把幾何一起清了，而 DOM 驅動的新局重置比 WS type-4 完整快照**晚約 1 秒** → 剛載好的 54 角點被清掉 → 之後只帶角點編號的落子 diff 全變 phantom。
- **現況**：已修：reset 只清累積值不碰幾何；`applyFullState` 用 `gameSettings.id` 自我偵測換局；DOM reset 不再碰 WS 板。
- **教訓**：兩個資料源各自觸發 reset 就是時序競賽。reset 函式要最小權責（清自己該清的），跨局偵測交給資料自己的識別欄位（gameId），不靠事件順序。

## F5. 虛擬捲動空殼漏讀（一致性殺手，v1.36 期）

- **症狀**：少算一次擲骰、resync 每次結果略不同、self 細分時好時壞——「不確定性」型 bug。
- **根因**：colonist 的虛擬清單先掛空殼節點（有 data-index、內容未 render），舊碼在空殼階段就 `seenIndices.add(idx)` → 該 row 永遠被跳過，事件永久遺失。
- **現況**：已修：等 `textContent` 非空才提交已讀；board.js 用 `processedLog` Set 去重（容忍 colonist log index 跳號如 65→68）。守門測試 `tests/log-completeness.test.js`。
- **教訓**：掛載與渲染是兩個 frame。任何「看到節點就標已處理」的 dedup 都有這個洞——提交時機必須是「內容到位」。

## F6. type-16 對手互偷 recon collapse（1.126 修）

- **症狀**：對手被偷 1 張，面板上他的已知資源全消失、unknown 暴增。
- **根因**：type-16 handler 直接呼叫共用的 `reconLoseOne`（把每種已知資源都 −1 當保證下限）——但「被偷 1 張不知哪張」的語義跟「確定失去某張」不同，共用函式的前提被違反。
- **現況**：已修：獨立函式 `reconStealOne` 負 unknown 模型（unknown 優先扣 → 單一資源精確扣 → 全已知時讓 unknown 變負當上限），不動共用函式縮小回歸面。測試 `tests/hand-recon.test.js:122+`。
- **教訓**：呼叫共用函式前驗證它的語義前提。修法上「開新的窄函式」常優於「改共用函式」——回歸面小一個量級。

## F7. 對手 recon 過量（未結案，開放中）

- **症狀**：實機 `ours=13(?2) ws=10 panel=10 ⚠️`——理論上 `projectRecon` 會 trim 到 handCount，卻顯示 13。
- **現況**：**未修**。前任立了規矩：不猜。要 Stan 提供 `__cstWS.save()` 封包 + 哪位玩家 + 大約哪一骰，replay 出確切過量事件、做 golden 測試，才動手。**[待 Stan 提供 dump，問卷 C4]**
- **教訓**：重現不了的 bug 不修——「看起來像的修法」只會把症狀推到更難查的地方。

## F8. UI 兩連坑：拖曳與 Settings 偵測

- **拖曳**：Resources 欄拖不動出現 🚫。根因：header 裡的 `<img>` 預設 `draggable=true` 搶走手勢；加 `draggable=false` 後 selection-drag 仍搶。修法兩層缺一不可：`iconImg draggable="false"` + header `dragstart → preventDefault()`。
- **Settings 自動縮放**：連猜兩次都錯（opacity、祖先可見性），因 colonist class 帶 per-deploy hash。最終解：殼永遠掛著、用 `children.length>0` 判開關；全畫面偵測用「畫面正中央是否為 canvas」（自家面板 z-index 2147483647 永遠最上層，`elementFromPoint` 反推必然失敗）。
- **教訓**：①colonist 的 class 一律 `[class*="prefix"]` 前綴比對。②想知道「我被誰蓋住」時，若自己在最上層，反推法整類不可行，要換觀測目標。

## F9. 正常局全綠、只有邊緣壞（1.88→1.97 Codex 對抗系列）

- **症狀**：⛔ 持久化上線後正常對局全對，但被對抗審查連續逼出 8+ 個洞：1 秒 tick 鏡像慢、600ms debounce 窗掉資料、first-sight baseline 抹掉已累積值、ENDED 後漏最後一 block、空幾何 shell 顯示歸 0、hover 與 headline 不一致、跨局殘留、無 geomReady 就 audit 出假衝突。
- **根因**：多個獨立的時序/就緒粒度/persist-scope 問題——每個都只在特定邊緣觸發。
- **現況**：已修（含移除整套 mirror 改讀 board 即時值 + 綁 gameId 自我重置）。
- **教訓**：時序與持久化類改動，「正常路徑綠」的資訊量趨近於零。必須對抗壓測：請另一個獨立 AI/工程師專門寫「會紅的 stress test」當規格再修（流程見 [colonist-debugging-playbook] 的對抗壓測節）。

## 已凍結的限制（查過了，別重做）

- (player,resource) 聚合稽核看不到同號同資源互相抵銷的錯（需 type-28 細分，CP 值低）。
- 中途 F5 重置該局稽核計數；中途才開擴充的局 ⛔ 救不回（重連快照無放置史）。
- 銀行缺牌/掉 frame 造成的 audit 假 ✗ 不抑制、留作數據——看到 ✗ 先查銀行。

## Provenance and maintenance

來源：CHANGELOG.md 1.46-1.147 + skill-distillation/findings/colonist.md（2026-07-02 考古實跑驗證）。重驗：`grep -n "1.85.0\|1.86.0\|1.54.0" colonist-stats-tracker/CHANGELOG.md`（F1/F3/F4 條目應在）；F7 開放狀態查 `git log --oneline --grep="recon" -5`（若已有修復 commit 則本檔 F7 過時，更新之）。

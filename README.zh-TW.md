🌐 [English](README.md) | [繁體中文](README.zh-TW.md)

# Stan Chrome Extensions

基於 Manifest V3 打造的輕量級 Chrome 擴充功能合集。

> **README 由 GitHub Actions 自動生成。**
> 欲修改擴充功能的說明，請編輯對應資料夾內的 `DESCRIPTION.md`。

---

## 快速下載

| # | 擴充功能 | 版本 | 下載 |
|---|---------|------|------|
| 1 | [服務狀態監控 for ChatGPT](#ext-chatgpt-status-monitor) | `1.0.0` | [![下載 chatgpt-status-monitor](https://img.shields.io/badge/下載-chatgpt--status--monitor.zip-blue?style=for-the-badge&logo=googlechrome)](https://github.com/stantheman0128/chrome-extensions/releases/latest/download/chatgpt-status-monitor.zip) |
| 2 | [Claude 服務狀態監控](#ext-claude-status-monitor) | `1.2.1` | [![下載 claude-status-monitor](https://img.shields.io/badge/下載-claude--status--monitor.zip-red?style=for-the-badge&logo=googlechrome)](https://github.com/stantheman0128/chrome-extensions/releases/latest/download/claude-status-monitor.zip) |
| 3 | [Colonist.io Stats Tracker](#ext-colonist-stats-tracker) | `1.153.0` | [![下載 colonist-stats-tracker](https://img.shields.io/badge/下載-colonist--stats--tracker.zip-green?style=for-the-badge&logo=googlechrome)](https://github.com/stantheman0128/chrome-extensions/releases/latest/download/colonist-stats-tracker.zip) |
| 4 | [Dcard 文章排版優化](#ext-dcard-article-formatter) | `1.0` | [![下載 dcard-article-formatter](https://img.shields.io/badge/下載-dcard--article--formatter.zip-orange?style=for-the-badge&logo=googlechrome)](https://github.com/stantheman0128/chrome-extensions/releases/latest/download/dcard-article-formatter.zip) |
| 5 | [Remove Glasp Remnants](#ext-glasp-remnants-remover) | `1.0` | [![下載 glasp-remnants-remover](https://img.shields.io/badge/下載-glasp--remnants--remover.zip-9B59B6?style=for-the-badge&logo=googlechrome)](https://github.com/stantheman0128/chrome-extensions/releases/latest/download/glasp-remnants-remover.zip) |
| 6 | [YouTube 精確時間](#ext-youtube-video-upload-time) | `9.11` | [![下載 youtube-video-upload-time](https://img.shields.io/badge/下載-youtube--video--upload--time.zip-blue?style=for-the-badge&logo=googlechrome)](https://github.com/stantheman0128/chrome-extensions/releases/latest/download/youtube-video-upload-time.zip) |

---

## 擴充功能列表

<a id="ext-chatgpt-status-monitor"></a>

### 1. 服務狀態監控 for ChatGPT

**資料夾：** `chatgpt-status-monitor/`

**版本:** `1.0.0`

在 chatgpt.com 頁面即時顯示 OpenAI 與 ChatGPT 的服務狀態，資料來源為公開的 [status.openai.com](https://status.openai.com)。徽章安靜地待在 ChatGPT 分頁的角落，一出狀況就變色，讓你在開始除錯前就先分清楚是自己的網路問題，還是 OpenAI 那邊掛了。

**功能特色**

- 角落浮動狀態徽章，顏色對應目前整體狀態（綠色代表正常、黃色代表效能降低、橘色代表部分中斷、紅色代表重大中斷）
- 點擊徽章展開雙欄儀表板：左側為 OpenAI 各服務的 30 天運行時間軸，右側為進行中的事件
- 事件卡片顯示最新狀態（監控中／已確認／調查中）與中斷時長，點擊可展開完整的更新時間軸
- 滑過時間軸上的任一天可預覽當天事件，點擊某一天則把當天完整詳情釘到側欄
- 涵蓋狀態頁回報的每個 OpenAI 元件：ChatGPT、Codex、Sora、語音模式、登入、API 等
- 每 30 秒自動刷新，頁尾「更新於」時間即時跳動，並提供手動刷新按鈕
- 中英雙語介面（English 與繁體中文），一鍵切換
- 徽章與面板皆可拖曳、縮放，字級可調，所有偏好都存在本機
- 採用 Shadow DOM，完全不碰、也不會改動 ChatGPT 頁面本身的樣式

**運作方式**

- 透過 OpenAI 狀態 API（`summary.json` 與 `incidents.json`）讀取公開服務狀態，不需登入、不需帳號、不含任何個人資料
- 由背景 service worker 負責抓取並快取資料，content script 每 30 秒輪詢一次，讓徽章保持即時

**隱私**

本擴充功能不收集、不傳輸、也不儲存任何個人資料。你的顯示偏好（徽章位置、面板大小、字級、語言）只透過 `chrome.storage.local` 存在你的裝置上。沒有分析追蹤，沒有第三方伺服器。

**非官方說明**

這是一個獨立工具，與 OpenAI 沒有任何隸屬、背書或贊助關係。「ChatGPT」與「OpenAI」為 OpenAI 的商標，此處僅用來說明本工具所監控的服務。

**一鍵下載**

[![下載 chatgpt-status-monitor](https://img.shields.io/badge/下載-chatgpt--status--monitor.zip-blue?style=for-the-badge&logo=googlechrome)](https://github.com/stantheman0128/chrome-extensions/releases/latest/download/chatgpt-status-monitor.zip)

**安裝方式**
1. 點上方按鈕下載 `.zip` 並解壓縮
2. 開啟 Chrome，前往 `chrome://extensions`
3. 啟用右上角的**開發人員模式**
4. 點擊**載入未封裝項目**，選擇解壓縮後的 `chatgpt-status-monitor` 資料夾

---

<a id="ext-claude-status-monitor"></a>

### 2. Claude 服務狀態監控

**資料夾：** `claude-status-monitor/`

**版本:** `1.2.1`

在 Claude.ai 網頁版（含 Claude Code 網頁版）即時顯示 Claude 服務狀態，資料來源為 [status.claude.com](https://status.claude.com)。

**功能特色**

- 於頁面右下角顯示浮動狀態徽章，顏色對應目前整體狀態（綠色＝正常、黃色＝輕微、橘色＝重大、紅色＝嚴重）
- 點擊徽章展開雙欄儀表板：左側為各服務元件 30 天 Uptime 條狀圖，右側為進行中的事件
- 事件卡片顯示最新狀態（Monitoring / Identified / Investigating），點擊可展開查看完整更新時間軸
- Hover 條狀圖可看到該天日期與事件狀態
- 點擊空白區域即可收起面板；展開 / 收起均帶有平滑動畫
- 每 30 秒自動刷新，Footer 時間即時跳動，並提供手動 Refresh 按鈕
- 使用 Shadow DOM 完全隔離樣式，不影響 Claude.ai 原有介面
- 暖色深色主題設計，配色與 Claude.ai 風格一致

**技術細節**

- 透過 Atlassian Statuspage 公開 API（`summary.json`、`incidents/unresolved.json`、`incidents.json`）取得即時狀態與歷史資料
- 採用 Service Worker（`background.js`）統一發送 API 請求並快取（25 秒 TTL），支援手動強制刷新
- Content Script 每 30 秒主動 Poll + `chrome.alarms` 每 30 秒推送，確保資料即時更新

**一鍵下載**

[![下載 claude-status-monitor](https://img.shields.io/badge/下載-claude--status--monitor.zip-red?style=for-the-badge&logo=googlechrome)](https://github.com/stantheman0128/chrome-extensions/releases/latest/download/claude-status-monitor.zip)

**安裝方式**
1. 點上方按鈕下載 `.zip` 並解壓縮
2. 開啟 Chrome，前往 `chrome://extensions`
3. 啟用右上角的**開發人員模式**
4. 點擊**載入未封裝項目**，選擇解壓縮後的 `claude-status-monitor` 資料夾

---

<a id="ext-colonist-stats-tracker"></a>

### 3. Colonist.io Stats Tracker

**資料夾：** `colonist-stats-tracker/`

**版本:** `1.153.0`

在 [colonist.io](https://colonist.io/) 對局中即時統計擲骰分佈、各玩家資源與對局數據的浮動面板。它直接讀取遊戲自己的 WebSocket 訊息（colonist 為了畫出畫面，本來就會傳到你瀏覽器的棋盤、骰子、手牌等狀態），所以多數數字是精確的，重新整理也記得住。

**功能**
- **擲骰分佈直方圖**：2–12 每個點數的出現次數、百分比，以及和理論機率（2.78%、5.56% … 16.67%）的偏差（綠：偏高、紅：偏低、灰：接近），附 ⚖️ χ² 公平度徽章。擲骰次數來自 WebSocket 記錄，快節奏的對局也不會漏算。
- **玩家資源追蹤**：每位玩家的 🌲木、🧱磚、🐑羊、🌾麥、⛰️礦。你自己的手牌是從協定直接讀到的精確分佈（不用猜）；對手的手牌則由 WebSocket 帶的公開事件（產出、交易、建造、偷牌）重建，總數對齊 colonist 自己的計數。型別真的無法確定的牌（對手互相偷牌那種），會放進 `?` 欄，而不是硬湊一個數字。
- **⛔ 被卡田損失**：你本來會產出、卻因強盜壓在你某塊地上而拿不到的牌。由重建的棋盤模型即時計算（強盜地塊 × 相鄰建築 × 該地號碼），遊戲進行中就精準，局末再對齊 colonist 結算畫面的數值。
- **Setup pips（⚅）**：每位玩家的開局棋盤強度，可切換兩種讀法——涵蓋（他踩到的不重複號碼地塊）與每次擲骰期望張數（依建築加權、城市算兩倍、扣掉被強盜壓住的地）。
- **更多數據**：獲得、棄牌（擲出 7）、偷到、被騎士偷走、交易的牌，以及平均每回合時間；hover 可看每種資源與每位對手的細項。
- **輕量浮動面板**：可拖曳、可調大小、可最小化，支援鍵盤快捷鍵（D／R／S／C），可一鍵重置。
- **抗重整、抗斷線**：F5 後會用 colonist 重送的遊戲記錄把進行中的對局與數據重建回來；當前這局與你的終生紀錄都存在本機。
- **SPA 支援**：換局、換頁都會自動重新掛上；同一分頁開新的一局會乾淨地重置。

**技術細節**
- Manifest V3，無背景 Service Worker、無 `<all_urls>` 權限，只在 `colonist.io` 網域下啟動。
- 被動讀取遊戲的 WebSocket 封包（由 MessagePack 解碼），加上畫面上已顯示的遊戲記錄與玩家面板；不會自己開連線、不送出、不上傳任何資料。
- 唯一宣告的權限是 `storage`，用來把進行中的對局與你的對局紀錄存在自己的裝置上（`chrome.storage.local`）。

**備註**：對手的牌種被 colonist 隱藏，所以對手細分是「盡可能」的重建；真正不確定的部分（對手互相偷的遮牌）會以 `?` 欄標示，而非隱藏。你自己的手牌，以及骰子、棋盤、卡田損失等數值則是精確的。

---

**免責聲明**：本工具為非官方的同好作品，與 Colonist／colonist.io **無隸屬關係**，亦未經其背書或贊助。「Colonist」及所有遊戲名稱與美術素材，版權均屬其各自所有者。本擴充功能不蒐集、不上傳任何資料（[隱私政策](https://github.com/stantheman0128/chrome-extensions/blob/master/colonist-stats-tracker/PRIVACY.md)）。

**一鍵下載**

[![下載 colonist-stats-tracker](https://img.shields.io/badge/下載-colonist--stats--tracker.zip-green?style=for-the-badge&logo=googlechrome)](https://github.com/stantheman0128/chrome-extensions/releases/latest/download/colonist-stats-tracker.zip)

**安裝方式**
1. 點上方按鈕下載 `.zip` 並解壓縮
2. 開啟 Chrome，前往 `chrome://extensions`
3. 啟用右上角的**開發人員模式**
4. 點擊**載入未封裝項目**，選擇解壓縮後的 `colonist-stats-tracker` 資料夾

---

<a id="ext-dcard-article-formatter"></a>

### 4. Dcard 文章排版優化

**資料夾：** `dcard-article-formatter/`

**版本:** `1.0`

一鍵優化 Dcard 文章排版，讓閱讀體驗大幅提升。

- **自動分行**：在句號、問號、驚嘆號等標點後自動換行，將整坨文字牆變成清楚的段落
- **標點符號修正**：自動將中文語境中的半形標點（, ! ? : ;）轉換為全形標點（，！？：；）
- **中英文間距**：自動在中文與英文/數字之間加入空格（盤古之白），提升可讀性
- **段落間距優化**：增加行高與段落間距，讓文章視覺更舒適
- **一鍵切換**：右下角浮動按鈕，一鍵排版 / 一鍵還原，隨時切換
- **SPA 導航支援**：完整支援 Dcard 的單頁應用程式導航，切換文章自動重置
- **僅在文章頁啟動**：只在 Dcard 文章頁面（`/f/看板/p/文章ID`）顯示按鈕，不干擾其他頁面

**一鍵下載**

[![下載 dcard-article-formatter](https://img.shields.io/badge/下載-dcard--article--formatter.zip-orange?style=for-the-badge&logo=googlechrome)](https://github.com/stantheman0128/chrome-extensions/releases/latest/download/dcard-article-formatter.zip)

**安裝方式**
1. 點上方按鈕下載 `.zip` 並解壓縮
2. 開啟 Chrome，前往 `chrome://extensions`
3. 啟用右上角的**開發人員模式**
4. 點擊**載入未封裝項目**，選擇解壓縮後的 `dcard-article-formatter` 資料夾

---

<a id="ext-glasp-remnants-remover"></a>

### 5. Remove Glasp Remnants

**資料夾：** `glasp-remnants-remover/`

**版本:** `1.0`

自動移除 Glasp 擴充功能在每個網頁上留下的多餘 UI 元素。如果你已經解除安裝 Glasp，卻仍在各網站看到它的側邊欄或螢光標記，這個擴充功能會靜默地將其清除乾淨。

**功能特色**
- 適用於所有網址（`<all_urls>`）
- 在頁面載入時清除既有的 `.glasp-extension` 元素
- 使用 `MutationObserver` 監聽 DOM 變化，即時移除動態注入的元素

**一鍵下載**

[![下載 glasp-remnants-remover](https://img.shields.io/badge/下載-glasp--remnants--remover.zip-9B59B6?style=for-the-badge&logo=googlechrome)](https://github.com/stantheman0128/chrome-extensions/releases/latest/download/glasp-remnants-remover.zip)

**安裝方式**
1. 點上方按鈕下載 `.zip` 並解壓縮
2. 開啟 Chrome，前往 `chrome://extensions`
3. 啟用右上角的**開發人員模式**
4. 點擊**載入未封裝項目**，選擇解壓縮後的 `glasp-remnants-remover` 資料夾

---

<a id="ext-youtube-video-upload-time"></a>

### 6. YouTube 精確時間

**資料夾：** `youtube-video-upload-time/`

**版本:** `9.11`

將 YouTube 模糊的相對時間戳記（例如：*「2 年前」*）替換為精確到秒的本地上傳日期與時間。

**功能特色**
- **影片播放頁面** — 將精確日期時間（例如 `2023-04-15 09:32:07`）直接注入影片資訊欄，與觀看次數並排顯示
- **首頁／頻道頁／搜尋結果** — 透過 `IntersectionObserver` 在影片縮圖旁顯示精確上傳日期，僅在影片進入可視範圍時才發送請求
- **Stream 讀取** — 找到日期立即停止下載，不等整份頁面傳輸完畢，大幅降低網路流量與記憶體使用
- **持久化 cache（`chrome.storage.local`）** — 日期跨分頁、跨刷新永久保留，重複看到同一影片瞬間顯示、完全不發請求
- 依照使用者的本地時區顯示日期時間
- 相容 YouTube 2024+ 新版首頁 UI（`yt-lockup-view-model`）
- SPA 換頁後即時更新，不殘留舊影片的日期
- 支援 Shorts、播放清單（Watch Later、Liked Videos）、推薦欄、訂閱頁、觀看紀錄等所有有影片的頁面

**v9.0 更新**
- Stream 讀取 HTML（`ReadableStream` 逐 chunk 掃描），找到日期立即 `cancel()`，每次 fetch 流量從 ~500KB 降至數十 KB
- `chrome.storage.local` 持久化 cache：日期不再只存在記憶體，關閉分頁後仍保留，重複瀏覽接近零消耗
- 修正 Watch History 頁面日期跑進 description 的版面問題（精確鎖定 `ytd-video-meta-block #metadata-line`）

**v8.0 更新**
- 新增支援：推薦欄（watch page 右側）、Watch Later、Liked Videos、自訂播放清單
- 新增支援：Shorts shelf（`ytd-reel-item-renderer`）及 Shorts URL 格式解析
- 修復：SPA 換頁後推薦欄不更新（`yt-navigate-finish` 觸發全面清除並重新掃描）
- 新增注入備援目標（`#meta`、`#details`），提高對未知頁面類型的相容性

**一鍵下載**

[![下載 youtube-video-upload-time](https://img.shields.io/badge/下載-youtube--video--upload--time.zip-blue?style=for-the-badge&logo=googlechrome)](https://github.com/stantheman0128/chrome-extensions/releases/latest/download/youtube-video-upload-time.zip)

**安裝方式**
1. 點上方按鈕下載 `.zip` 並解壓縮
2. 開啟 Chrome，前往 `chrome://extensions`
3. 啟用右上角的**開發人員模式**
4. 點擊**載入未封裝項目**，選擇解壓縮後的 `youtube-video-upload-time` 資料夾

---

## 專案結構

```
chrome-extensions/
├── chatgpt-status-monitor/
│   ├── CHANGELOG.md
│   ├── DESCRIPTION.en.md
│   ├── DESCRIPTION.md
│   ├── PRIVACY.md
│   ├── README.md
│   ├── background.js
│   ├── content.js
│   ├── manifest.json
│   └── model.js
├── claude-status-monitor/
│   ├── CHANGELOG.md
│   ├── DESCRIPTION.en.md
│   ├── DESCRIPTION.md
│   ├── PRIVACY.md
│   ├── background.js
│   ├── content.js
│   └── manifest.json
├── colonist-stats-tracker/
│   ├── DESCRIPTION.en.md
│   ├── DESCRIPTION.md
│   ├── PRIVACY.md
│   ├── ROADMAP.md
│   ├── STORE_LISTING.md
│   ├── background.js
│   ├── board.js
│   ├── content.js
│   ├── manifest.json
│   ├── msgpack.js
│   ├── popup.html
│   ├── popup.js
│   ├── preview.html
│   └── ws-inspector.js
├── dcard-article-formatter/
│   ├── DESCRIPTION.en.md
│   ├── DESCRIPTION.md
│   ├── content.js
│   └── manifest.json
├── glasp-remnants-remover/
│   ├── DESCRIPTION.en.md
│   ├── DESCRIPTION.md
│   ├── content.js
│   └── manifest.json
└── youtube-video-upload-time/
    ├── CHANGELOG.md
    ├── DESCRIPTION.en.md
    ├── DESCRIPTION.md
    ├── PRIVACY.md
    ├── content.js
    └── manifest.json
```

## 新增擴充功能

在 repo 根目錄建立新子目錄並放入 `manifest.json`，
下次推送到 main 時 GitHub Actions 將自動打包、更新 Release 並重新生成此 README。

## 授權條款

MIT

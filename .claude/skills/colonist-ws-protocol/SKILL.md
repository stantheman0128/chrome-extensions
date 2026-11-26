---
name: colonist-ws-protocol
description: colonist.io WebSocket 協定字典的操作版（MessagePack 訊息結構、gameLogState 事件 type 全表、resId 對照、協定硬限制），改 board.js 的事件 handler、新增 type 支援、解讀 __cstWS dump、除錯 WS 路徑時必查。
---

# colonist WS 協定操作手冊

字典由 2026-06-19~21 實測釘死，2026-07-02 考古與 code 交叉驗證仍準。**Justifying failure**：type-16 handler 曾因不理解「遮牌偷竊」語義直接套共用扣牌函式，造成對手 recon 全面崩潰（failure F6）——改任何 handler 前先查這裡的語義欄。

## 何時不用本 skill

- 不碰 WS 路徑的 UI/樣式改動 → 不需要。
- 「為什麼 WS 是權威、混合架構」→ [colonist-architecture-contract]。

## 外層結構

握手 JSON（`Connected`/`SessionEstablished`）後全是 MessagePack 二進位（`msgpack.js` 解碼）。每包 `{ id, data }`：
- `id=136`：心跳（~1/秒）→ 忽略。
- `id=130`：**遊戲狀態**，`data:{ type, payload, sequence }`，sequence 單調遞增可排序去重。
- `id=133`、`id=139`：未逆向（遇到需要時才逆向，用 `__cstWS.logTypes()` 抓樣本）。

## id=130 的主要 type

| type | 意義 | 關鍵欄位與消費注意 |
|---|---|---|
| 4 | 開局完整快照 | `payload.gameState`：19 tiles（`tileHexStates` x,y,type,diceNumber）、54 corners（`tileCornerStates` x,y,z；z∈{0,1}）、72 edges、9 ports、robber 位置、銀行、玩家狀態。消費：`applyFullState`，**fromDiff=false**（歷史重播不觸發 accrueBlocked，刻意的——見 memory 舊案）。換局偵測靠 `gameSettings.id`。 |
| 91 | 狀態 diff（主力） | `payload.diff` 只給變動部分：`mapState.tileCornerStates."<idx>"={owner,buildingType}` 是 **placement 唯一權威**（log 與 canvas 都拿不到）；`gameLogState."<n>"` append-only 結構化 log（去重靠唯一遞增 index）；`bankState.resourceCards`；`playerStates`（**對手 cards 全 0 只露張數**——反作弊，別想繞）。 |
| 28 | 資源產出分配 | `[{owner,tileIndex,distributionType,card}]`（誰從哪塊拿到什麼）。 |
| 48 | 銀行缺牌 | `cardEnum,count,bankCount`；**count = 該資源本骰應發總額（截斷前）**，是稽核的權威對照值（1.130/1.131 用法）。 |
| 141 | Rush 模式骰子 | `{firstDice,secondDice}` **無 playerColor 無時間戳** → Rush 的 turn-time 算不出（已凍結）。正常局骰是 gameLog type-10。 |

## gameLogState.text.type 事件字典（動手牌的看「牌種」欄）

| type | 事件 | 欄位 | 牌種 | handler 注意 |
|---|---|---|---|---|
| 10 | 擲骰 | firstDice,secondDice,playerColor | – | turn-time 的邊界訊號 |
| 47 | 產出/發牌 | cardsToBroadcast,distributionType(0骰/1開局),playerColor | ✅ | **oracle 裁判**：幾何測試以它為準 |
| 21 | 拿2張（YoP） | cardEnums | ✅ | gained |
| 55 | 棄牌（骰7） | playerColor,cardEnums | ✅ | disc |
| 86 | 壟斷 | playerColor=施放者,amountStolen,cardEnum | ✅ | 多人局受害方拆分不可得（硬限制） |
| 116 | 銀行/港交易 | given/receivedCardEnums，**無對手** | ✅ | 全 N:1；玩家間交易是 115 |
| 115 | 玩家交易 | playerColor=出價者,acceptingPlayerColor,given/received | ✅ | 雙向精確重建 |
| 118 | 交易喊價 | wanted/offered | – | 未成交，**不動牌** |
| 14 | 自己偷到人 | playerColor=**被偷者**,cardEnums=偷到的牌 | ✅ | 私密（只發給自己）；與 16 互斥 |
| 15 | 自己被偷 | playerColor=**小偷**,cardEnums=被偷的牌 | ✅ | 同上；注意 14/15 的 playerColor 是「對方」 |
| 16 | 對手互偷（旁觀通知） | playerColorThief,playerColorVictim,cardBacks | ❌遮牌 | **recon 唯一 unknown 來源**；扣牌走 `reconStealOne` 負 unknown 模型，**禁用共用 reconLoseOne**（F6） |
| 11 | robber 移動 | pieceEnum:5,tileInfo,playerColor=移動者 | – | 騎士偷牌另走 14/15/16 |
| 49 | tile 被擋無產出 | tileInfo（無 playerColor） | – | |
| 4 / 5 | 開局擺放 / 建造 | playerColor,pieceEnum（0=路,2=村,3=城）,isVp | – | **type-5 不帶角點編號**；建築位置權威在 tileCornerStates |
| 66 / 68 | 成就易主 | achievementEnum（66 單欄/68 新舊雙欄） | – | 不動牌 |
| 20 | 打發展卡 | cardEnum | – | 不直接動資源 |
| 64 | 疑似買發展卡 | 只 playerColor | – | **未定**；−3（羊麥礦）靠 reconcile 兜 |
| 1/2/44/45/58/60/74 | markers/系統 | – | – | 45=局末 |

**resId 對照（處處通用）**：`tileType == resourceType == cardEnum`：**1=lumber 木、2=brick 磚、3=wool 羊、4=grain 麥、5=ore 礦**。

## 協定硬限制（別立做不到的目標）

1. 對手手牌「型別」永遠拿不到（cards 全 0），recon 只能事件流重建 + unknown。
2. 3+ 人局的 type-16 帶偷牌者與受害者，但不揭露牌種。1.153 用它做雙方統計；四份本機對局紀錄（cst-ws-frames-10/11/13/14）以搶匪移動記錄交叉確認了 45 筆偷牌，其中 18 筆為 type-16。
3. 壟斷（86）多人局受害方拆分不可得。
4. Rush turn-time 算不出（type-141 無欄位）。

## 抓包與逆向工具

```js
__cstWS.save()      // 存整局 frames（回報 bug/做 fixture 的原料）
__cstWS.logTypes()  // 整局 log type 去重統計（發現新 type 先跑這個）
__cstWS.robber()    // robber 欄位樣本
```

新 type 逆向流程：logTypes 抓樣本 → 對照前後 playerStates 差異推語義 → 在本表補一行（含證據局的 dump 檔名）→ 才寫 handler。

## Provenance and maintenance

來源：memory `colonist_ws_protocol.md`（2026-06-19~21 實測）→ 2026-07-02 考古交叉驗證 → 本檔為操作版重組。重驗：`grep -n "type47\|type-47\|cardsToBroadcast" colonist-stats-tracker/board.js | head -3`（消費點還在）；發現本表沒有的 type → 按逆向流程補行，並在 commit message 註明證據 dump。

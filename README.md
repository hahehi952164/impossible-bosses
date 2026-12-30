# Impossible Bosses v2 — 四大女王

暗黑奇幻風格的即時戰鬥遊戲。登入或以訪客身分進入後，可在遊戲大廳選擇職業、開始新手教學、挑戰單人關卡，或建立／加入最多五人的聯機房間。

遊戲：<https://hahehi952164.github.io/impossible-bosses/>

## 開始遊玩

1. 用瀏覽器開啟 `index.html`；本機試玩不需伺服器。v1 原檔位於上層 `../index.html`，未修改。
2. 使用 Email 登入／註冊，或選擇訪客試玩。訪客可玩單機內容；線上聯機需要已登入的 Supabase 帳號。
3. 在遊戲大廳選擇職業。大廳提供職業技能與戰鬥定位、四大女王圖鑑、通關進度及個人最佳通關時間。
4. 首次遊玩可先選「新手實戰教學」；也可進入「單人試煉」挑戰 Boss，或選「五人聯機討伐」建立房間／輸入房號加入。

## 新手實戰教學

教學使用大廳目前選定的職業，帶領玩家與「教學木樁教官」練習基本操作：

1. 使用滑鼠右鍵移動至場地中的綠色光圈。
2. 使用滑鼠左鍵鎖定教官，按 `Q` 施放職業技能。
3. 在黃色可打斷讀條結束前按 `E`；錯過時教官會重新施法。
4. 在紅色不可打斷讀條結束前按 `Space`，使用五秒無敵抵擋大招。失敗不會扣除生命，教官會重播此步驟。

教學期間可按右上角「離開教學（返回大廳）」隨時退出；完成後會顯示完成訊息，並在兩秒後自動返回大廳。

## 遊戲操作與模式

- **移動：**滑鼠右鍵。
- **選取目標：**滑鼠左鍵。
- **施放技能：**`Q`、`W`、`E`、`R`、`Space`。各職業技能與冷卻／資源消耗可在大廳查看。
- **3D 戰場與範圍提示：**戰鬥以 Three.js CDN 繪製俯視 3D 競技場及骨架關節角色，原有 Canvas 仍負責 HUD、血條、特效與輸入。右上角或大廳的「🎯 攻擊/施法範圍」按鈕可切換腳下普攻射程與技能距離提示；設定保存在本機瀏覽器。需要網路載入 Three.js CDN；載入失敗時保留原 2D 戰鬥畫面。
- **單人試煉：**擊敗 Boss 解鎖下一關；勾選「自由挑戰」可選擇所有關卡。牧師單人戰鬥會召喚 AI 隊友。
- **五人聯機討伐：**建立房間後分享五位英數字房號，或輸入房號加入。房間最多五人；玩家可選擇職業並切換準備狀態，房主選擇 Boss 後開始戰鬥。聯機功能使用 Supabase Realtime，必須登入 Supabase 帳號。
- **進度與最佳時間：**登入玩家的 Boss 解鎖進度同步至 Supabase `profiles.progress`；最佳通關時間依玩家帳號儲存在本機瀏覽器。訪客進度使用 localStorage `ib2_progress`。

## 四大女王

Boss 頭上會顯示生命、怒氣（0–100）與施法讀條。怒氣會隨時間及受擊增加，滿怒時施放大招。**黃色讀條可打斷**（五個職業皆有對 Boss 的打斷技能）；**紅色讀條無法打斷**，應走位躲避或使用 `Space` 無敵。

1. **火焰女王：**末日流星雨、熾熱烙印（留下永久火圈）。
2. **冰雪女王：**絕對零度（躲到冰柱後）、寒冰刺骨（累積五層會冰凍，可用牧師 `E` 驅散）。
3. **女吸血鬼：**血色盛宴（蝙蝠群，必須打斷）、鮮血寶珠（踩破）。
4. **龍女：**滅世龍息（半場攻擊）、龍威擊飛與小龍人（左鍵選取並優先擊殺）。

## 專案檔案

- `index.html`、`style.css`、`auth.css`：遊戲、登入與大廳介面。
- `game.js`、`battle3d.js`：戰鬥模擬、Boss AI、職業技能、彈道效果及新手教學；Three.js 戰場渲染與 3D 角色動畫。
- `artAssets.js`、`soundEffects.js`：女王與職業 Canvas 立繪、程式合成音效及音效開關。Boss PNG 白底會在瀏覽器端去背；卡面會優先讀取已提交的 JPEG，亦支援同名 PNG。
- `gameLobby.js`、`multiplayer.js`：大廳互動、聯機房間與戰鬥同步。
- `supabaseClient.js`、`cloudProgress.js`：登入、雲端通關進度及 Supabase 客戶端。

Boss 血量依職業預估 DPS 調整，可在 `game.js` 的 `CLASS_DPS` 與 `BOSSES[].dur` 查看。

## 開發測試掛鉤

`__startGame(cls, bossIndex)`、`__useSkill(i)`、`__G()`、`__speed(n)`。

## Supabase 設定

1. 在 `supabaseClient.js` 頂端將 `SUPABASE_URL` 與 `SUPABASE_ANON_KEY` 替換為 Supabase 專案的 Project URL 和 anon/public key。**不要放入 `service_role` 或 secret key**。兩個值仍為預設佔位符時，會自動切換到本機模擬帳號與 localStorage；這只適合本機測試，不提供安全的密碼儲存。
2. 在 Supabase SQL Editor 建立 `profiles` 表與只允許使用者讀寫自身資料的 RLS 政策：

```sql
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  progress integer not null default 0 check (progress >= 0 and progress <= 4),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can read their own profile"
on public.profiles for select to authenticated
using ((select auth.uid()) = id);

create policy "Users can insert their own profile"
on public.profiles for insert to authenticated
with check ((select auth.uid()) = id);

create policy "Users can update their own profile"
on public.profiles for update to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);
```

3. 若啟用了 Email confirmation，註冊後先完成信箱驗證，再回到遊戲登入。Supabase Auth 的 Email/Password provider 需保持啟用。

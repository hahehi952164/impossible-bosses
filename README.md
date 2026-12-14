# Impossible Bosses v2 — 四大女王
直接用瀏覽器開啟 `index.html`（不需伺服器）。v1 原檔在上層 `../index.html`，未修改。
https://hahehi952164.github.io/impossible-bosses/

- 流程：進入時可用 Email 登入／註冊，或訪客試玩 → 選職業 → 選關（4 個 Boss，擊敗解鎖下一關；登入時進度同步至 Supabase `profiles.progress`，未設定 Supabase 時使用本機模擬登入；訪客進度存在 localStorage `ib2_progress`；勾選「自由挑戰」可直接選任何關）→ 勝/敗後可「重試／下一個 Boss／返回選關」。
- Boss 頭上：血條、怒氣條（0–100，隨時間與受擊上升，滿怒放大招）、施法條。**黃色＝可打斷**（戰士E、德魯伊E、火法E、冰法E、牧師E 對 Boss），**紅色＝無法打斷**，走位或空白鍵。
- 1 火焰女王：末日流星雨、熾熱烙印（永久火圈）。2 冰雪女王：絕對零度（躲冰柱後）、寒冰刺骨（5 層冰凍，牧師E驅散）。3 女吸血鬼：血色盛宴（蝙蝠群，必須打斷）、鮮血寶珠（踩破）。4 龍女：滅世龍息（半場）、龍威擊飛＋小龍人（左鍵選取擊殺）。
- 檔案：`index.html`、`style.css`、`auth.css`、`supabaseClient.js`、`cloudProgress.js`、`game.js`。Boss 血量依職業估計 DPS 調整（`game.js` 的 `CLASS_DPS` 與 `BOSSES[].dur`）。
- 測試掛鉤：`__startGame(cls, bossIndex)`、`__useSkill(i)`、`__G()`、`__speed(n)`。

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

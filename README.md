# Impossible Bosses v2 — 四大女王
直接用瀏覽器開啟 `index.html`（不需伺服器）。v1 原檔在上層 `../index.html`，未修改。

- 流程：選職業 → 選關（4 個 Boss，擊敗解鎖下一關，進度存在 localStorage `ib2_progress`；勾選「自由挑戰」可直接選任何關）→ 勝/敗後可「重試／下一個 Boss／返回選關」。
- Boss 頭上：血條、怒氣條（0–100，隨時間與受擊上升，滿怒放大招）、施法條。**黃色＝可打斷**（戰士E、德魯伊E、火法E、冰法E、牧師E 對 Boss），**紅色＝無法打斷**，走位或空白鍵。
- 1 火焰女王：末日流星雨、熾熱烙印（永久火圈）。2 冰雪女王：絕對零度（躲冰柱後）、寒冰刺骨（5 層冰凍，牧師E驅散）。3 女吸血鬼：血色盛宴（蝙蝠群，必須打斷）、鮮血寶珠（踩破）。4 龍女：滅世龍息（半場）、龍威擊飛＋小龍人（左鍵選取擊殺）。
- 檔案：`index.html`、`style.css`、`game.js`。Boss 血量依職業估計 DPS 調整（`game.js` 的 `CLASS_DPS` 與 `BOSSES[].dur`）。
- 測試掛鉤：`__startGame(cls, bossIndex)`、`__useSkill(i)`、`__G()`、`__speed(n)`。

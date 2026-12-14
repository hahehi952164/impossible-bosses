// Supabase 設定：請到 Supabase 專案的 Project Settings → API 複製 Project URL 與 anon/public key。
// 這兩項是可公開使用的 anon key（絕不可放 service_role/secret key）；未設定時會自動使用本機模擬登入。
const SUPABASE_URL = 'https://dxymrwcdjhjlunauzxzo.supabase.co'; // 範例：https://你的專案代碼.supabase.co
const SUPABASE_ANON_KEY = 'sb_publishable_BEgclFFOM2FIbC8K_TgSFg_TBqFim6I'; // Supabase Dashboard 提供的 anon/public key

(function () {
  'use strict';
  const PLACEHOLDER_URL = 'YOUR_SUPABASE_URL';
  const PLACEHOLDER_KEY = 'YOUR_SUPABASE_ANON_KEY';
  const configured = SUPABASE_URL !== PLACEHOLDER_URL && SUPABASE_ANON_KEY !== PLACEHOLDER_KEY &&
    /^https:\/\//.test(SUPABASE_URL) && SUPABASE_ANON_KEY.length > 20;
  const client = configured && window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
  // Realtime channels are shared with multiplayer.js; guests/local mock accounts still cannot join online rooms.
  window.sbClient = client;
  const ACCOUNT_KEY = 'ib2_mock_accounts';
  const SESSION_KEY = 'ib2_mock_session';
  let user = null;
  let progress = 0;
  let listeners = [];
  let mode = configured && client ? 'supabase' : 'local';

  function safeGet(key, fallback) {
    try { const value = localStorage.getItem(key); return value === null ? fallback : value; }
    catch (_) { return fallback; }
  }
  function safeSet(key, value) { try { localStorage.setItem(key, value); } catch (_) {} }
  function localProgressKey() { return 'ib2_progress_' + (user ? user.id : 'guest'); }
  function notify() { listeners.forEach(function (fn) { try { fn(api); } catch (e) { console.error(e); } }); }
  function setStatus(message, error) {
    const el = document.getElementById('authError');
    if (el) { el.textContent = message || ''; el.classList.toggle('is-error', !!error); }
  }
  function showGate() {
    const gate = document.getElementById('authScreen');
    const menu = document.getElementById('menu');
    if (gate) gate.classList.remove('hidden');
    if (menu) menu.classList.add('hidden');
    ['levels', 'end', 'modeScreen', 'multiplayerScreen'].forEach(function (id) { const el = document.getElementById(id); if (el) el.classList.add('hidden'); });
    const badge = document.getElementById('accountBadge'); if (badge) badge.classList.add('hidden');
  }
  function enterGame() {
    const gate = document.getElementById('authScreen');
    const menu = document.getElementById('menu');
    if (gate) gate.classList.add('hidden');
    if (menu) menu.classList.remove('hidden');
    const badge = document.getElementById('accountBadge');
    const email = document.getElementById('accountEmail');
    const logout = document.getElementById('logoutButton');
    if (badge) badge.classList.remove('hidden');
    if (email) email.textContent = user && user.email ? user.email : '訪客試玩';
    if (logout) logout.textContent = user ? '登出' : '離開訪客';
    notify();
  }
  function localAccounts() {
    try { return JSON.parse(safeGet(ACCOUNT_KEY, '{}')) || {}; }
    catch (_) { return {}; }
  }
  function localSignUp(email, password) {
    const accounts = localAccounts();
    const key = email.toLowerCase();
    if (accounts[key]) throw new Error('這個 Email 已經註冊，請直接登入。');
    accounts[key] = { password: password, id: 'local-' + encodeURIComponent(key) };
    safeSet(ACCOUNT_KEY, JSON.stringify(accounts));
    return localSignIn(email, password);
  }
  function localSignIn(email, password) {
    const account = localAccounts()[email.toLowerCase()];
    if (!account || account.password !== password) throw new Error('Email 或密碼不正確。');
    user = { id: account.id, email: email.toLowerCase() };
    safeSet(SESSION_KEY, JSON.stringify(user));
    progress = Math.max(0, Number(safeGet('ib2_progress_' + user.id, '0')) || 0);
    return user;
  }
  async function loadProgress() {
    if (!user) { progress = Math.max(0, Number(safeGet('ib2_progress', '0')) || 0); return progress; }
    if (mode === 'local') {
      progress = Math.max(0, Number(safeGet(localProgressKey(), '0')) || 0);
      return progress;
    }
    const { data, error } = await client.from('profiles').select('progress').eq('id', user.id).maybeSingle();
    if (error) throw error;
    if (!data) {
      const { data: created, error: createError } = await client.from('profiles')
        .upsert({ id: user.id, progress: 0 }, { onConflict: 'id' }).select('progress').single();
      if (createError) throw createError;
      progress = Number(created.progress) || 0;
    } else progress = Math.max(0, Number(data.progress) || 0);
    return progress;
  }
  async function saveProgress(value) {
    const next = Math.max(progress, Number(value) || 0);
    progress = next;
    if (!user) { safeSet('ib2_progress', String(next)); return next; }
    if (mode === 'local') { safeSet(localProgressKey(), String(next)); return next; }
    const { error } = await client.from('profiles').upsert({ id: user.id, progress: next }, { onConflict: 'id' });
    if (error) throw error;
    return next;
  }
  function onAuthenticated() {
    const badge = document.getElementById('accountBadge');
    const email = document.getElementById('accountEmail');
    const logout = document.getElementById('logoutButton');
    if (badge) badge.classList.remove('hidden');
    if (email) email.textContent = user && user.email ? user.email : '訪客試玩';
    if (logout) logout.textContent = user ? '登出' : '離開訪客';
    enterGame();
  }
  async function finishLogin() {
    try { await loadProgress(); }
    catch (error) {
      console.error('讀取雲端進度失敗：', error);
      setStatus('登入成功，但無法讀取 profiles 進度。請確認資料表與 RLS 政策已設定；仍可先試玩。', true);
      progress = 0;
    }
    setStatus('');
    onAuthenticated();
  }
  const api = {
    mode: mode,
    get client() { return client; },
    get user() { return user; },
    get progress() { return progress; },
    get authenticated() { return !!user; },
    getProgress: function () { return progress; },
    onChange: function (fn) { listeners.push(fn); },
    signUp: async function (email, password) {
      if (mode === 'local') return localSignUp(email, password);
      const { data, error } = await client.auth.signUp({ email: email, password: password });
      if (error) throw error;
      if (data.session) { user = data.session.user; return user; }
      return null;
    },
    signIn: async function (email, password) {
      if (mode === 'local') return localSignIn(email, password);
      const { data, error } = await client.auth.signInWithPassword({ email: email, password: password });
      if (error) throw error;
      user = data.user;
      return user;
    },
    signOut: async function () {
      if (mode === 'supabase') { const { error } = await client.auth.signOut(); if (error) throw error; }
      user = null; progress = 0;
      try { localStorage.removeItem(SESSION_KEY); } catch (_) {}
    },
    continueAsGuest: function () {
      user = null;
      progress = Math.max(0, Number(safeGet('ib2_progress', '0')) || 0);
      enterGame();
    },
    loadProgress: loadProgress,
    saveProgress: saveProgress,
    finishLogin: finishLogin,
    showGate: showGate
  };
  window.IBAuth = api;

  let registering = false;
  function setMode(next) {
    registering = next;
    const submit = document.getElementById('authSubmit');
    const modeButton = document.getElementById('authMode');
    const password = document.getElementById('authPassword');
    const note = document.getElementById('authModeNote');
    if (submit) submit.textContent = registering ? '建立帳號' : '登入';
    if (modeButton) modeButton.textContent = registering ? '已經有帳號？返回登入' : '還沒有帳號？註冊';
    if (password) password.autocomplete = registering ? 'new-password' : 'current-password';
    if (note) note.textContent = mode === 'local'
      ? '尚未設定 Supabase：目前為本機模擬模式，帳號與進度只存在此瀏覽器。'
      : '帳號與通關進度將透過 Supabase 同步。';
    setStatus('');
  }
  document.addEventListener('DOMContentLoaded', function () {
    setMode(false);
    document.getElementById('authMode').addEventListener('click', function () { setMode(!registering); });
    document.getElementById('guestButton').addEventListener('click', function () { setStatus(''); api.continueAsGuest(); });
    document.getElementById('authForm').addEventListener('submit', async function (event) {
      event.preventDefault();
      const email = document.getElementById('authEmail').value.trim();
      const password = document.getElementById('authPassword').value;
      if (!email || password.length < 6) { setStatus('請輸入有效 Email，密碼至少 6 個字元。', true); return; }
      const button = document.getElementById('authSubmit'); button.disabled = true;
      try {
        if (registering) {
          const signedInUser = await api.signUp(email, password);
          if (!signedInUser) { setStatus('註冊成功！請先到信箱完成驗證，再使用登入。', false); return; }
        } else await api.signIn(email, password);
        await finishLogin();
      } catch (error) { setStatus(error.message || '操作失敗，請稍後再試。', true); }
      finally { button.disabled = false; }
    });
    document.getElementById('logoutButton').addEventListener('click', async function () {
      try { await api.signOut(); showGate(); setStatus(''); }
      catch (error) { setStatus(error.message || '登出失敗。', true); }
    });
  });

  if (mode === 'supabase') {
    client.auth.getSession().then(async function ({ data, error }) {
      if (error) console.error(error);
      if (data && data.session) { user = data.session.user; await finishLogin(); }
      else showGate();
    }).catch(function (error) { console.error(error); showGate(); });
    client.auth.onAuthStateChange(function (event, session) {
      if (event === 'SIGNED_IN' && session && session.user) {
        user = session.user;
        if (document.getElementById('authScreen') && !document.getElementById('authScreen').classList.contains('hidden')) finishLogin();
      } else if (event === 'SIGNED_OUT') { user = null; progress = 0; showGate(); }
    });
  } else {
    const saved = safeGet(SESSION_KEY, '');
    if (saved) {
      try { user = JSON.parse(saved); } catch (_) { user = null; }
    }
    if (user) finishLogin(); else showGate();
  }
})();

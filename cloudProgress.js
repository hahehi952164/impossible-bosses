/* Bridge the existing single-file game progression to the auth/cloud client. */
(function () {
  'use strict';
  const auth = window.IBAuth;
  if (!auth) return;

  window.getProg = function () {
    return auth.authenticated ? auth.getProgress() : Math.max(0, Number(localStorage.getItem('ib2_progress') || 0));
  };
  window.setProg = function (value) {
    const current = window.getProg();
    const next = Math.max(current, Number(value) || 0);
    if (!auth.authenticated) {
      try { localStorage.setItem('ib2_progress', String(next)); } catch (_) {}
      return;
    }
    auth.saveProgress(next).then(function () {
      if (typeof window.buildLevels === 'function' && document.getElementById('levels') && !document.getElementById('levels').classList.contains('hidden')) window.buildLevels();
    }).catch(function (error) {
      console.error('雲端進度同步失敗：', error);
      const message = document.getElementById('authError');
      if (message) { message.textContent = '雲端進度同步失敗，請確認 profiles 的 RLS 政策。'; message.classList.add('is-error'); }
    });
  };
  auth.onChange(function () {
    if (typeof window.buildLevels === 'function' && document.getElementById('levels') && !document.getElementById('levels').classList.contains('hidden')) window.buildLevels();
  });
})();

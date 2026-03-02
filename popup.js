'use strict';

(async () => {
  // 現在のタブを取得
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  // サイト名を表示
  try {
    const url = new URL(tab.url);
    document.getElementById('site').textContent = url.hostname;
  } catch {
    // chrome:// など URL が無効な場合は空欄
  }

  // 現在のモードを読み込んで UI に反映
  const { mode = 'off' } = await chrome.storage.sync.get('mode');
  setActive(mode);

  // モード切替
  document.querySelectorAll('.option').forEach((el) => {
    el.addEventListener('click', async () => {
      const next = el.dataset.mode;
      await chrome.storage.sync.set({ mode: next });
      setActive(next);

      // content.js にモード変更を通知（chrome:// ページ等では失敗する場合がある）
      try {
        await chrome.tabs.sendMessage(tab.id, { type: 'MODE_CHANGED', mode: next });
      } catch {
        // 無視
      }
    });
  });

  function setActive(mode) {
    document.querySelectorAll('.option').forEach((el) => {
      el.classList.toggle('active', el.dataset.mode === mode);
    });
  }
})();

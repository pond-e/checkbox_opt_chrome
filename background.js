'use strict';

// アイコンをプログラムで生成（PNGファイル不要）
function generateIconImageData(mode) {
  const size = 48;
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d');

  // 背景円
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  ctx.fillStyle = mode === 'confirm' ? '#e8a317' : '#8c9ba8';
  ctx.fill();

  // チェックボックス枠
  const pad = 10;
  const s = size - pad * 2;
  ctx.strokeStyle = 'white';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeRect(pad, pad, s, s);

  // モード別シンボル
  ctx.fillStyle = 'white';
  ctx.font = 'bold 22px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(mode === 'confirm' ? '?' : '✓', size / 2, size / 2 + 1);

  return ctx.getImageData(0, 0, size, size);
}

async function updateBadgeAndIcon(mode) {
  const badgeMap = {
    off: { text: '', color: '#8c9ba8' },
    confirm: { text: '確', color: '#e8a317' },
  };
  const badge = badgeMap[mode] ?? badgeMap.off;

  await Promise.all([
    chrome.action.setBadgeText({ text: badge.text }),
    chrome.action.setBadgeBackgroundColor({ color: badge.color }),
    chrome.action.setIcon({ imageData: generateIconImageData(mode) }),
  ]);
}

async function init() {
  const { mode = 'off' } = await chrome.storage.sync.get('mode');
  await updateBadgeAndIcon(mode);
}

chrome.runtime.onInstalled.addListener(init);
chrome.runtime.onStartup.addListener(init);

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && changes.mode) {
    updateBadgeAndIcon(changes.mode.newValue);
  }
});

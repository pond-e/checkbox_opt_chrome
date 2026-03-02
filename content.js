(function () {
  'use strict';

  let currentMode = 'off';
  let activeUI = null;

  // 初期モードを storage から読み込む
  chrome.storage.sync.get('mode', ({ mode = 'off' }) => {
    currentMode = mode;
  });

  // popup からのモード変更を受け取る
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'MODE_CHANGED') {
      currentMode = msg.mode;
      if (currentMode !== 'confirm' && activeUI) {
        activeUI.dismiss();
      }
    }
  });

  // キャプチャフェーズでクリックを横取りする
  document.addEventListener('click', onDocumentClick, true);

  function onDocumentClick(e) {
    if (currentMode !== 'confirm') return;

    const checkbox = resolveCheckbox(e.target);
    if (!checkbox) return;

    // ページ側のクリック処理を止める
    e.preventDefault();
    e.stopImmediatePropagation();

    // 既に確認UIが出ていたら無視
    if (activeUI) return;

    activeUI = createConfirmUI(checkbox);
  }

  // クリックされた要素からチェックボックスを解決する
  function resolveCheckbox(el) {
    // チェックボックス本体
    if (el.matches?.('input[type="checkbox"]')) return el;

    // ラベル → for 属性
    const label = el.closest('label');
    if (label) {
      if (label.htmlFor) {
        const target = document.getElementById(label.htmlFor);
        if (target?.matches('input[type="checkbox"]')) return target;
      }
      // ラベル内包チェックボックス
      const inner = label.querySelector('input[type="checkbox"]');
      if (inner) return inner;
    }

    return null;
  }

  // 確認UIを生成・表示し、操作ハンドラを登録する
  function createConfirmUI(checkbox) {
    const DURATION = 3; // 秒
    let secondsLeft = DURATION;
    let intervalId = null;
    let outsideHandler = null;

    const willCheck = checkbox.checked;
    const actionText = willCheck ? 'チェックを付ける' : 'チェックを外す';

    const ui = document.createElement('div');
    ui.className = 'cbp-ui';
    ui.innerHTML = `
      <p class="cbp-msg">${actionText}</p>
      <div class="cbp-btns">
        <button class="cbp-ok">&#10003;&nbsp;変更する</button>
        <button class="cbp-ng">&#10005;&nbsp;キャンセル</button>
      </div>
      <div class="cbp-bar"><div class="cbp-bar-fill"></div></div>
      <p class="cbp-timer">${DURATION}秒後に自動キャンセル</p>
    `;

    document.body.appendChild(ui);
    positionNear(ui, checkbox);

    // カウントダウンバーを次フレームで開始（initial state を描画させてから）
    requestAnimationFrame(() => {
      const fill = ui.querySelector('.cbp-bar-fill');
      fill.style.transition = `width ${DURATION}s linear`;
      fill.style.width = '0%';
    });

    // チェックボックスをハイライト
    checkbox.classList.add('cbp-target');

    function dismiss() {
      clearInterval(intervalId);
      if (outsideHandler) {
        document.removeEventListener('click', outsideHandler, true);
        outsideHandler = null;
      }
      ui.remove();
      checkbox.classList.remove('cbp-target');
      activeUI = null;
    }

    function applyChange() {
      dismiss();
      applyCheckboxChange(checkbox, willCheck);
    }

    // カウントダウンテキスト更新
    intervalId = setInterval(() => {
      secondsLeft -= 1;
      const timerEl = ui.querySelector('.cbp-timer');
      if (timerEl) timerEl.textContent = `${secondsLeft}秒後に自動キャンセル`;
      if (secondsLeft <= 0) dismiss();
    }, 1000);

    // ボタン
    ui.querySelector('.cbp-ok').addEventListener('click', (e) => {
      e.stopPropagation();
      applyChange();
    });
    ui.querySelector('.cbp-ng').addEventListener('click', (e) => {
      e.stopPropagation();
      dismiss();
    });

    // UI 外クリックでキャンセル（生成直後のクリックイベントを無視するため遅延登録）
    setTimeout(() => {
      outsideHandler = (e) => {
        if (ui.contains(e.target)) return;
        dismiss();
      };
      document.addEventListener('click', outsideHandler, true);
    }, 50);

    return { dismiss };
  }

  // チェックボックスの状態を変更し、フレームワーク用のイベントを発火する
  function applyCheckboxChange(checkbox, newChecked) {
    // React などが native setter を上書きしている場合に対応
    const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked');
    if (descriptor?.set) {
      descriptor.set.call(checkbox, newChecked);
    } else {
      checkbox.checked = newChecked;
    }
    checkbox.dispatchEvent(new Event('change', { bubbles: true }));
    checkbox.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // チェックボックスの近くに UI を配置する（画面端を考慮）
  function positionNear(el, anchor) {
    const rect = anchor.getBoundingClientRect();
    const margin = 8;

    el.style.visibility = 'hidden';
    el.style.top = '0px';
    el.style.left = '0px';

    // サイズ計測
    const elW = el.offsetWidth;
    const elH = el.offsetHeight;
    const viewW = window.innerWidth;
    const viewH = window.innerHeight;

    // 下に表示、はみ出す場合は上
    let top = rect.bottom + margin;
    if (top + elH > viewH - margin) {
      top = rect.top - elH - margin;
    }
    top = Math.max(margin, top);

    let left = rect.left;
    if (left + elW > viewW - margin) {
      left = viewW - elW - margin;
    }
    left = Math.max(margin, left);

    el.style.top = `${top}px`;
    el.style.left = `${left}px`;
    el.style.visibility = 'visible';
  }
})();

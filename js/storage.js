'use strict';

// ─── STORAGE ───────────────────────────────────────────
function saveState() {
  try { localStorage.setItem('mft_v2', JSON.stringify(S)); } catch(e) {}
}

function loadState() {
  try {
    const raw = localStorage.getItem('mft_v2');
    if (raw) S = JSON.parse(raw);
  } catch(e) {}
}

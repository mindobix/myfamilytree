'use strict';

// ─── RELATIONSHIP COMPAT ───────────────────────────────
// Normalise old-format relationship fields on load
function normaliseRelationships() {
  S.relationships = S.relationships.filter(r => r.type !== '_skip');
  S.relationships.forEach(r => {
    // unify spouse field names
    if (r.type === 'spouse') {
      if (!r.p1 && r.person1Id) { r.p1 = r.person1Id; r.p2 = r.person2Id; }
    }
  });
}

// ─── KEYBOARD SHORTCUTS ────────────────────────────────
function initKeyboard() {
  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'Escape') { closeDialog(); dismissRelPopup(); }
    if ((e.key === '+' || e.key === '=') && !e.ctrlKey) zoomIn();
    if (e.key === '-' && !e.ctrlKey) zoomOut();
    if (e.key === 'f' || e.key === 'F') fitScreen();
  });
}

// ─── INIT ──────────────────────────────────────────────
function init() {
  loadState();
  normaliseRelationships();

  initPanZoom();
  initKeyboard();

  document.getElementById('btn-zoom-in') .addEventListener('click', zoomIn);
  document.getElementById('btn-zoom-out').addEventListener('click', zoomOut);
  document.getElementById('btn-fit')     .addEventListener('click', fitScreen);

  // Dismiss rel popup on outside click
  document.addEventListener('click', e => {
    if (!e.target.closest('#rel-popup') && !e.target.classList.contains('add-btn')) {
      dismissRelPopup();
    }
  });

  render();

  if (Object.keys(S.positions).length > 0) {
    setTimeout(fitScreen, 80);
  }
}

document.addEventListener('DOMContentLoaded', init);

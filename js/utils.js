'use strict';

// ─── ID GENERATORS ─────────────────────────────────────
function uid() { return 'p' + (S.counter++); }
function rid() { return 'r' + Date.now() + Math.random().toString(36).slice(2,5); }

// ─── DATE / NAME HELPERS ───────────────────────────────
function calcAge(bday) {
  if (!bday) return null;
  const parts = bday.trim().split('/');
  const year = parseInt(parts.length === 3 ? parts[2] : parts.length === 2 ? parts[1] : parts[0]);
  if (!year || year < 1000 || year > 2100) return null;
  return new Date().getFullYear() - year;
}

function fmtBday(bday) {
  if (!bday) return '';
  const p = bday.trim().split('/');
  if (p.length === 1) return p[0];
  if (p.length === 2) return `${p[0]}/${p[1]}`;
  return `${p[0]}/${p[1]}/${p[2]}`;
}

function personName(p) {
  return [p.firstName, p.lastName].filter(Boolean).join(' ') || 'Unknown';
}

// ─── POSITION HELPERS ──────────────────────────────────
function isOccupied(x, y, skipId) {
  const PAD = 28;
  return Object.entries(S.positions).some(([id, pos]) => {
    if (id === skipId) return false;
    return Math.abs(pos.x - x) < CARD_W + PAD && Math.abs(pos.y - y) < CARD_H + PAD;
  });
}

function findFreePos(preferX, preferY, skipId) {
  let x = preferX, y = preferY;
  let tries = 0;
  while (isOccupied(x, y, skipId) && tries < 24) {
    x += STEP_X; tries++;
  }
  return { x, y };
}

function posForDirection(sourceId, dir) {
  const sp = S.positions[sourceId];
  if (!sp) return findFreePos(INIT_X, INIT_Y, null);
  let x = sp.x, y = sp.y;
  if      (dir === 'top')    y -= STEP_Y;
  else if (dir === 'bottom') y += STEP_Y;
  else if (dir === 'left')   x -= STEP_X;
  else if (dir === 'right')  x += STEP_X;
  // shift along the row/col to avoid overlaps
  if (dir === 'left' || dir === 'right') {
    const axis = dir === 'left' ? -1 : 1;
    let tries = 0;
    while (isOccupied(x, y, null) && tries < 16) { x += axis * STEP_X; tries++; }
  } else {
    let tries = 0;
    while (isOccupied(x, y, null) && tries < 16) { x += STEP_X; tries++; }
  }
  return { x, y };
}

// ─── COORD CONVERSION ──────────────────────────────────
function screenToWorld(clientX, clientY) {
  const rect = document.getElementById('tree-viewport').getBoundingClientRect();
  return {
    x: (clientX - rect.left - vp.x) / vp.scale,
    y: (clientY - rect.top  - vp.y) / vp.scale
  };
}

function cardCenterWorld(id) {
  const p = S.positions[id];
  return { x: p.x + CARD_W / 2, y: p.y + CARD_H / 2 };
}

function getCardAtPoint(clientX, clientY, excludeId) {
  const els = document.elementsFromPoint(clientX, clientY);
  for (const el of els) {
    const card = el.closest ? el.closest('.person-card') : null;
    if (card && card.dataset.id && card.dataset.id !== excludeId) {
      return card.dataset.id;
    }
  }
  return null;
}

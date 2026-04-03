'use strict';

// ─── PAN / ZOOM ────────────────────────────────────────
function applyVp() {
  document.getElementById('tree-world').style.transform =
    `translate(${vp.x}px,${vp.y}px) scale(${vp.scale})`;
}

function updateZoomLabel() {
  document.getElementById('zoom-display').textContent = Math.round(vp.scale * 100) + '%';
}

function zoomAt(cx, cy, factor) {
  const newScale = Math.min(3, Math.max(0.15, vp.scale * factor));
  const worldX = (cx - vp.x) / vp.scale;
  const worldY = (cy - vp.y) / vp.scale;
  vp.scale = newScale;
  vp.x = cx - worldX * newScale;
  vp.y = cy - worldY * newScale;
  applyVp();
  updateZoomLabel();
}

function zoomIn() {
  const vEl = document.getElementById('tree-viewport');
  zoomAt(vEl.clientWidth/2, vEl.clientHeight/2, 1.2);
}

function zoomOut() {
  const vEl = document.getElementById('tree-viewport');
  zoomAt(vEl.clientWidth/2, vEl.clientHeight/2, 1/1.2);
}

function fitScreen() {
  const ids = Object.keys(S.positions);
  if (!ids.length) return;
  const vEl = document.getElementById('tree-viewport');
  const vw = vEl.clientWidth, vh = vEl.clientHeight;
  const PAD = 90;

  const xs = ids.map(id => S.positions[id].x);
  const ys = ids.map(id => S.positions[id].y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const maxX = Math.max(...xs) + CARD_W;
  const maxY = Math.max(...ys) + CARD_H;
  const cw = maxX - minX, ch = maxY - minY;

  vp.scale = Math.min((vw - PAD*2) / cw, (vh - PAD*2) / ch, 1.4);
  vp.scale = Math.max(0.2, vp.scale);
  vp.x = (vw - cw * vp.scale) / 2 - minX * vp.scale;
  vp.y = (vh - ch * vp.scale) / 2 - minY * vp.scale;
  applyVp();
  updateZoomLabel();
}

function initPanZoom() {
  const vEl = document.getElementById('tree-viewport');

  // Initial position — center the world
  vp.x = -(WORLD_W / 2 - vEl.clientWidth  / 2);
  vp.y = -(WORLD_H / 2 - vEl.clientHeight / 2);
  applyVp();

  // ── Mouse pan ──
  vEl.addEventListener('mousedown', e => {
    if (cd.id) return;
    if (e.button !== 0) return;
    if (e.target.closest('.person-card') || e.target.closest('button')) return;
    vp.dragging = true;
    vp.sx = e.clientX; vp.sy = e.clientY;
    vp.spx = vp.x;     vp.spy = vp.y;
    e.preventDefault();
  });

  document.addEventListener('mousemove', e => {
    if (conn.active) { updateConnDrag(e); return; }
    if (cd.id) {
      const dx = (e.clientX - cd.sx) / vp.scale;
      const dy = (e.clientY - cd.sy) / vp.scale;
      const nx = cd.spx + dx, ny = cd.spy + dy;
      S.positions[cd.id] = { x: nx, y: ny };
      const card = document.querySelector(`.person-card[data-id="${cd.id}"]`);
      if (card) { card.style.left = nx + 'px'; card.style.top = ny + 'px'; }
      renderConnections();
      return;
    }
    if (!vp.dragging) return;
    vp.x = vp.spx + (e.clientX - vp.sx);
    vp.y = vp.spy + (e.clientY - vp.sy);
    applyVp();
  });

  document.addEventListener('mouseup', e => {
    if (conn.active) { endConnDrag(e); return; }
    if (cd.id) {
      const card = document.querySelector(`.person-card[data-id="${cd.id}"]`);
      if (card) {
        card.style.zIndex = '';
        card.style.transition = '';
        if (card.querySelector('.card-body'))
          card.querySelector('.card-body').style.transition = '';
      }
      saveState();
      cd.id = null;
    }
    vp.dragging = false;
  });

  // ── Wheel zoom ──
  vEl.addEventListener('wheel', e => {
    e.preventDefault();
    const rect = vEl.getBoundingClientRect();
    zoomAt(e.clientX - rect.left, e.clientY - rect.top, e.deltaY < 0 ? 1.1 : 0.9);
  }, { passive: false });

  // ── Touch pan + pinch ──
  let lastDist = 0, lastMidX = 0, lastMidY = 0, touchPanning = false;
  let tStartX = 0, tStartY = 0;

  vEl.addEventListener('touchstart', e => {
    if (e.touches.length === 1 && !e.target.closest('button')) {
      touchPanning = true;
      tStartX = e.touches[0].clientX; tStartY = e.touches[0].clientY;
      vp.spx = vp.x; vp.spy = vp.y;
    } else if (e.touches.length === 2) {
      touchPanning = false;
      const dx = e.touches[1].clientX - e.touches[0].clientX;
      const dy = e.touches[1].clientY - e.touches[0].clientY;
      lastDist = Math.hypot(dx, dy);
      lastMidX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      lastMidY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
    }
  }, { passive: true });

  vEl.addEventListener('touchmove', e => {
    e.preventDefault();
    if (e.touches.length === 1 && touchPanning) {
      vp.x = vp.spx + (e.touches[0].clientX - tStartX);
      vp.y = vp.spy + (e.touches[0].clientY - tStartY);
      applyVp();
    } else if (e.touches.length === 2) {
      const dx = e.touches[1].clientX - e.touches[0].clientX;
      const dy = e.touches[1].clientY - e.touches[0].clientY;
      const dist = Math.hypot(dx, dy);
      const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      const rect = vEl.getBoundingClientRect();
      zoomAt(midX - rect.left, midY - rect.top, dist / lastDist);
      lastDist = dist;
    }
  }, { passive: false });

  vEl.addEventListener('touchend', () => { touchPanning = false; }, { passive: true });
}

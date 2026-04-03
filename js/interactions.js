'use strict';

// ─── CARD DRAG ─────────────────────────────────────────
function startCardDrag(e) {
  if (e.button !== 0) return;
  if (conn.active) return;
  if (e.target.tagName === 'BUTTON' || e.target.closest('button')) return;
  e.stopPropagation();
  e.preventDefault();

  const card = e.currentTarget;
  cd.id  = card.dataset.id;
  cd.sx  = e.clientX;
  cd.sy  = e.clientY;
  cd.spx = S.positions[cd.id].x;
  cd.spy = S.positions[cd.id].y;
  card.style.zIndex = 50;
  card.style.transition = 'none';
  card.querySelector('.card-body').style.transition = 'none';
}

// ─── CONNECTION DRAG ───────────────────────────────────
function startConnDrag(sourceId, event) {
  event.stopPropagation();
  event.preventDefault();

  conn.active   = true;
  conn.sourceId = sourceId;
  conn.hoverId  = null;

  document.body.classList.add('conn-dragging');

  // Pulsing ring on source card
  const srcCard = document.querySelector(`.person-card[data-id="${sourceId}"]`);
  if (srcCard) {
    const ring = document.createElement('div');
    ring.className = 'conn-source-pulse';
    srcCard.querySelector('.card-body').appendChild(ring);
    conn.pulseEl = ring;
  }

  // Temp SVG line
  const svg  = document.getElementById('svg-layer');
  const wPos = cardCenterWorld(sourceId);
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  line.setAttribute('class', 'conn-temp');
  line.setAttribute('d', `M ${wPos.x} ${wPos.y} L ${wPos.x} ${wPos.y}`);
  svg.appendChild(line);
  conn.tempLine = line;
}

function updateConnDrag(event) {
  if (!conn.active) return;

  const src = cardCenterWorld(conn.sourceId);
  const w   = screenToWorld(event.clientX, event.clientY);
  conn.tempLine.setAttribute('d', `M ${src.x} ${src.y} L ${w.x} ${w.y}`);

  // Detect hovered target card
  const targetId = getCardAtPoint(event.clientX, event.clientY, conn.sourceId);

  if (targetId !== conn.hoverId) {
    // Clear previous target highlights
    if (conn.hoverId) {
      document.querySelector(`.person-card[data-id="${conn.hoverId}"]`)?.classList.remove('conn-target');
      clearZoneHighlight(conn.hoverId);
    }
    conn.hoverId  = targetId;
    conn.hoverDir = null;
    conn.zoneLabel?.remove();
    conn.zoneLabel = null;
    if (targetId) {
      document.querySelector(`.person-card[data-id="${targetId}"]`)?.classList.add('conn-target');
    }
  }

  // Update zone highlight on the current target
  if (conn.hoverId) {
    const zone = getDropZone(event.clientX, event.clientY, conn.hoverId);
    if (zone !== conn.hoverDir) {
      clearZoneHighlight(conn.hoverId);
      conn.hoverDir = zone;
      highlightZone(conn.hoverId, zone);
    }
  }
}

function endConnDrag(event) {
  if (!conn.active) return;

  conn.tempLine?.remove();
  conn.tempLine = null;
  conn.pulseEl?.remove();
  conn.pulseEl = null;
  conn.zoneLabel?.remove();
  conn.zoneLabel = null;
  document.body.classList.remove('conn-dragging');

  if (conn.hoverId) {
    document.querySelector(`.person-card[data-id="${conn.hoverId}"]`)?.classList.remove('conn-target');
    clearZoneHighlight(conn.hoverId);
  }

  const srcId = conn.sourceId;
  const tgtId = conn.hoverId;

  conn.active   = false;
  conn.sourceId = null;
  conn.hoverId  = null;
  conn.hoverDir = null;

  if (srcId && tgtId && srcId !== tgtId) {
    autoConnect(srcId, tgtId, event.clientX, event.clientY);
  }
}

// ─── ZONE DETECTION & AUTO-CONNECT ─────────────────────
function getDropZone(clientX, clientY, targetId) {
  // First: check if directly over a specific + button
  const els = document.elementsFromPoint(clientX, clientY);
  for (const el of els) {
    if (el.classList && el.classList.contains('add-btn')) {
      const dir = el.dataset.dir;
      if (dir === 'top')    return 'parent';
      if (dir === 'bottom') return 'child';
      return 'spouse';
    }
  }
  // Fallback: positional zone within the card body
  const card = document.querySelector(`.person-card[data-id="${targetId}"]`);
  if (!card) return 'spouse';
  const rect = card.querySelector('.card-body').getBoundingClientRect();
  const relY = (clientY - rect.top) / rect.height;
  if (relY < 0.30) return 'parent';
  if (relY > 0.70) return 'child';
  return 'spouse';
}

function clearZoneHighlight(cardId) {
  const card = document.querySelector(`.person-card[data-id="${cardId}"]`);
  if (!card) return;
  card.querySelectorAll('.add-btn').forEach(b => b.classList.remove('conn-zone-highlight'));
  card.querySelector('.conn-zone-label')?.remove();
}

function highlightZone(cardId, zone) {
  const card = document.querySelector(`.person-card[data-id="${cardId}"]`);
  if (!card) return;

  // Highlight matching + button(s)
  card.querySelectorAll('.add-btn').forEach(b => {
    const d = b.dataset.dir;
    const matches = (zone === 'parent' && d === 'top') ||
                    (zone === 'child'  && d === 'bottom') ||
                    (zone === 'spouse' && (d === 'left' || d === 'right'));
    b.classList.toggle('conn-zone-highlight', matches);
  });

  // Small label below the card
  const labels = { parent: '↑ Add as Parent', child: '↓ Add as Child', spouse: '♥ Add as Spouse' };
  const lbl = document.createElement('div');
  lbl.className = 'conn-zone-label';
  lbl.textContent = labels[zone] || '';
  card.appendChild(lbl);
  conn.zoneLabel = lbl;
}

function autoConnect(srcId, tgtId, clientX, clientY) {
  const zone = getDropZone(clientX, clientY, tgtId);

  if (zone === 'parent') {
    // source becomes parent of target
    const exists = S.relationships.some(r =>
      r.type === 'parent-child' && r.parentId === srcId && r.childId === tgtId);
    if (!exists) S.relationships.push({ id: rid(), type: 'parent-child', parentId: srcId, childId: tgtId });

  } else if (zone === 'child') {
    // source becomes child of target (target is parent)
    const exists = S.relationships.some(r =>
      r.type === 'parent-child' && r.parentId === tgtId && r.childId === srcId);
    if (!exists) S.relationships.push({ id: rid(), type: 'parent-child', parentId: tgtId, childId: srcId });

  } else {
    // spouse
    const exists = S.relationships.some(r =>
      r.type === 'spouse' &&
      ((r.p1 === srcId && r.p2 === tgtId) || (r.p1 === tgtId && r.p2 === srcId)));
    if (!exists) S.relationships.push({ id: rid(), type: 'spouse', p1: srcId, p2: tgtId });
  }

  saveState();
  render();
}

// ─── ADD BUTTON & RELATIONSHIP POPUP ──────────────────
function handleAddBtn(sourceId, dir, event) {
  event.stopPropagation();
  // For left/right: show relationship type picker
  if (dir === 'left' || dir === 'right') {
    showRelPopup(sourceId, dir, event);
  } else {
    openAddDialog(sourceId, dir);
  }
}

let relPopupDismiss = null;

function showRelPopup(sourceId, dir, event) {
  const popup = document.getElementById('rel-popup');
  const inner = document.getElementById('rel-popup-inner');

  inner.innerHTML = `
    <button class="rel-opt" onclick="openAddDialogWithRel('${sourceId}','${dir}','spouse')">
      <span class="rel-opt-icon" style="background:#FFF0F5;font-size:16px;">💑</span>
      Add Spouse
    </button>
    <button class="rel-opt" onclick="openAddDialogWithRel('${sourceId}','${dir}','sibling')">
      <span class="rel-opt-icon" style="background:#F0F5FF;font-size:16px;">👫</span>
      Add Sibling
    </button>
  `;

  // Position near the clicked button
  const rect = event.target.getBoundingClientRect();
  let top  = rect.top - 10;
  let left = dir === 'left' ? rect.left - 180 : rect.right + 10;

  // Keep in viewport
  if (left < 8) left = 8;
  if (left + 175 > window.innerWidth) left = window.innerWidth - 183;
  if (top + 100 > window.innerHeight) top = window.innerHeight - 108;

  popup.style.top  = top + 'px';
  popup.style.left = left + 'px';
  popup.classList.remove('hidden');

  clearTimeout(relPopupDismiss);
  relPopupDismiss = setTimeout(() => {
    popup.classList.add('hidden');
  }, 4000);
}

function dismissRelPopup() {
  document.getElementById('rel-popup').classList.add('hidden');
}

function openAddDialogWithRel(sourceId, dir, relType) {
  dismissRelPopup();
  dlg.relType = relType;
  openAddDialog(sourceId, dir);
}

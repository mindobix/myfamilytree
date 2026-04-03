/* ======================================================
   MY FAMILY TREE — APPLICATION LOGIC
   ====================================================== */

'use strict';

// ─── CONSTANTS ─────────────────────────────────────────
const CARD_W  = 240;
const CARD_H  = 128;
const STEP_X  = 252;   // horizontal distance between card origins
const STEP_Y  = 290;   // vertical   distance between card origins
const WORLD_W = 6000;
const WORLD_H = 5000;
const INIT_X  = WORLD_W / 2 - CARD_W / 2;   // ≈ 2919
const INIT_Y  = WORLD_H / 2 - CARD_H / 2;   // ≈ 2405

// ─── STATE ─────────────────────────────────────────────
let S = {
  persons:       {},   // id → PersonObject
  relationships: [],   // RelationshipObject[]
  positions:     {},   // id → {x,y}
  counter:       1
};

// ─── DIALOG STATE ──────────────────────────────────────
let dlg = {
  mode:      null,   // 'add' | 'edit'
  sourceId:  null,
  direction: null,
  editId:    null,
  gender:    'male',
  photo:     null,
  relType:   'spouse'  // for left/right: 'spouse' | 'sibling'
};

// ─── PAN / ZOOM STATE ──────────────────────────────────
let vp = {
  scale: 1,
  x: 0, y: 0,
  dragging: false,
  sx: 0, sy: 0,
  spx: 0, spy: 0
};

// ─── CARD DRAG STATE ───────────────────────────────────
let cd = {
  id: null,
  sx: 0, sy: 0,
  spx: 0, spy: 0
};

// ─── CONNECTION DRAG STATE ─────────────────────────────
let conn = {
  active:    false,
  sourceId:  null,
  hoverId:   null,
  hoverDir:  null,   // 'parent' | 'child' | 'spouse' | null
  tempLine:  null,
  pulseEl:   null,
  zoneLabel: null    // DOM label showing zone name on target card
};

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

// ─── UTILITIES ─────────────────────────────────────────
function uid() { return 'p' + (S.counter++); }
function rid() { return 'r' + Date.now() + Math.random().toString(36).slice(2,5); }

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

// ─── IMAGE RESIZE ──────────────────────────────────────
function resizeDataUrl(file) {
  return new Promise(res => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const MAX = 220;
      let w = img.naturalWidth, h = img.naturalHeight;
      if (w > MAX || h > MAX) {
        if (w >= h) { h = Math.round(h * MAX / w); w = MAX; }
        else        { w = Math.round(w * MAX / h); h = MAX; }
      }
      const cvs = document.createElement('canvas');
      cvs.width = w; cvs.height = h;
      cvs.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      res(cvs.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); res(null); };
    img.src = url;
  });
}

// ─── RENDER ────────────────────────────────────────────
function render() {
  renderConnections();
  renderCards();
  updateEmpty();
}

function updateEmpty() {
  const el = document.getElementById('empty-state');
  el.classList.toggle('hidden', Object.keys(S.persons).length > 0);
}

// ── Connection Lines ────────────────────────────────────
function renderConnections() {
  const svg = document.getElementById('svg-layer');
  svg.innerHTML = '';
  _delBtnPositions = [];

  // 1. Spouse connections
  S.relationships.filter(r => r.type === 'spouse').forEach(r => {
    const pa = S.positions[r.p1], pb = S.positions[r.p2];
    if (!pa || !pb) return;
    drawSpouseLine(svg, pa, pb, r.id);
  });

  // 2. Sibling connections (direct type, no shared parents)
  S.relationships.filter(r => r.type === 'sibling').forEach(r => {
    const pa = S.positions[r.p1], pb = S.positions[r.p2];
    if (!pa || !pb) return;
    drawSiblingLine(svg, pa, pb, r.id);
  });

  // 3. Parent-child — one elbow line per relationship
  S.relationships.filter(r => r.type === 'parent-child').forEach(r => {
    const pp = S.positions[r.parentId], cp = S.positions[r.childId];
    if (!pp || !cp) return;
    drawParentChildLine(svg, pp, cp, r.id);
  });

  renderDelButtons();
}

function cx(pos) { return pos.x + CARD_W / 2; }
function cy(pos) { return pos.y + CARD_H / 2; }
function btm(pos) { return pos.y + CARD_H; }

function mkPath(d, cls) {
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d);
  p.setAttribute('class', cls);
  return p;
}
function mkCircle(x, y, r, cls) {
  const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', r);
  c.setAttribute('class', cls);
  return c;
}
function mkText(x, y, txt, cls) {
  const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  t.setAttribute('x', x); t.setAttribute('y', y);
  t.setAttribute('class', cls);
  t.textContent = txt;
  return t;
}

function mkGroup(relId) {
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('class', 'conn-group');
  g.dataset.relid = relId;
  return g;
}

function mkHitbox(d) {
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d);
  p.setAttribute('class', 'conn-hitbox');
  return p;
}

// HTML delete buttons are rendered by renderDelButtons() after SVG is drawn.
// _delBtnPositions accumulates {worldX, worldY, relId} during SVG rendering.
let _delBtnPositions = [];

function queueDelBtn(worldX, worldY, relIds) {
  // relIds can be a single string or an array
  _delBtnPositions.push({ worldX, worldY, relIds: [].concat(relIds) });
}

function renderDelButtons() {
  const layer = document.getElementById('del-btns-layer');
  layer.innerHTML = '';
  _delBtnPositions.forEach(({ worldX, worldY, relIds }) => {
    const btn = document.createElement('button');
    btn.className = 'del-btn-html';
    btn.title = 'Remove connection';
    btn.innerHTML = '<svg viewBox="0 0 10 10" width="8" height="8" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="2" y1="2" x2="8" y2="8"/><line x1="8" y1="2" x2="2" y2="8"/></svg>';
    btn.style.left = worldX + 'px';
    btn.style.top  = worldY + 'px';
    btn.addEventListener('click', e => { e.stopPropagation(); deleteConn(relIds); });
    layer.appendChild(btn);
  });
}

function deleteConn(relIds) {
  const ids = [].concat(relIds);
  S.relationships = S.relationships.filter(r => !ids.includes(r.id));
  saveState();
  render();
}

function drawSpouseLine(svg, pa, pb, relId) {
  const left  = pa.x <= pb.x ? pa : pb;
  const right = pa.x <= pb.x ? pb : pa;
  const x1 = left.x + CARD_W,  y1 = left.y  + CARD_H / 2;
  const x2 = right.x,           y2 = right.y + CARD_H / 2;
  const midX = (x1 + x2) / 2,  midY = (y1 + y2) / 2;
  const gap = 11;
  const hitD = `M ${x1} ${y1} L ${x2} ${y2}`;

  const grp = mkGroup(relId);
  grp.appendChild(mkHitbox(hitD));

  if (x2 - x1 > gap * 2 + 4) {
    grp.appendChild(mkPath(`M ${x1} ${y1} L ${midX - gap} ${midY}`, 'conn-spouse'));
    grp.appendChild(mkPath(`M ${midX + gap} ${midY} L ${x2} ${y2}`, 'conn-spouse'));
    grp.appendChild(mkText(midX, midY + 5, '♥', 'conn-heart'));
  } else {
    grp.appendChild(mkPath(hitD, 'conn-spouse'));
  }
  grp.appendChild(mkCircle(midX, midY, 3.5, 'conn-dot'));
  svg.appendChild(grp);
  queueDelBtn(midX, midY - 20, relId);
}

function drawSiblingLine(svg, pa, pb, relId) {
  const x1 = cx(pa), y1 = pa.y;
  const x2 = cx(pb), y2 = pb.y;
  const arcY = Math.min(y1, y2) - 32;
  const midX = (x1 + x2) / 2;
  const pathD = `M ${x1} ${y1} C ${x1} ${arcY} ${x2} ${arcY} ${x2} ${y2}`;

  const grp = mkGroup(relId);
  grp.appendChild(mkHitbox(pathD));
  grp.appendChild(mkPath(pathD, 'conn-sibling'));
  grp.appendChild(mkText(midX, arcY - 5, 'sibling', 'conn-sibling-label'));
  svg.appendChild(grp);
  queueDelBtn(midX, arcY - 28, relId);
}

function drawParentChildLine(svg, pp, cp, relId) {
  // From parent card bottom-centre → orthogonal elbow → child card top-centre
  const x1 = cx(pp), y1 = btm(pp);
  const x2 = cx(cp), y2 = cp.y;
  const midY = (y1 + y2) / 2;

  const grp = mkGroup(relId);

  // Visible elbow path
  const pathD = `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`;
  grp.appendChild(mkPath(pathD, 'conn-parent'));
  grp.appendChild(mkCircle(x1, y1, 3, 'conn-dot'));
  grp.appendChild(mkCircle(x2, y2, 3, 'conn-dot'));

  // Wide invisible stroke so the whole path is hoverable
  grp.appendChild(mkHitbox(pathD));

  svg.appendChild(grp);

  // × button sits on the vertical drop segment, halfway between bar and child top
  queueDelBtn(x2, (midY + y2) / 2, relId);
}

// ── Person Cards ────────────────────────────────────────
function renderCards() {
  const layer = document.getElementById('cards-layer');
  layer.innerHTML = '';
  Object.values(S.persons).forEach(person => {
    const pos = S.positions[person.id];
    if (!pos) return;
    layer.appendChild(buildCard(person, pos));
  });
}

function buildCard(person, pos) {
  const div = document.createElement('div');
  div.className = `person-card ${person.gender || 'male'}`;
  div.dataset.id = person.id;
  div.style.left = pos.x + 'px';
  div.style.top  = pos.y + 'px';

  const name = personName(person);
  const age  = calcAge(person.birthday);
  const loc  = [person.city, person.country].filter(Boolean).join(', ');

  let photoHtml;
  if (person.photo) {
    photoHtml = `<img src="${escHtml(person.photo)}" alt="${escHtml(name)}">`;
  } else {
    const icon = person.gender === 'female' ? '👩' : person.gender === 'other' ? '🧑' : '👨';
    photoHtml = `<span class="card-photo-icon">${icon}</span>`;
  }

  let infoHtml = '';
  if (person.birthday) {
    infoHtml += `<div>${escHtml(fmtBday(person.birthday))}${age != null ? ` · Age ${age}` : ''}</div>`;
  }
  if (loc) infoHtml += `<div>${escHtml(loc)}</div>`;

  const pid = escHtml(person.id);

  div.innerHTML = `
    <div class="card-body">
      <div class="card-actions">
        <button class="card-btn" onclick="openEditDialog('${pid}',event)" title="Edit">✎</button>
        <button class="card-btn del-btn" onclick="confirmDelete('${pid}',event)" title="Delete">✕</button>
      </div>
      <div class="card-photo">${photoHtml}</div>
      <div class="card-text">
        <div class="card-name">${escHtml(name)}</div>
        <div class="card-info">${infoHtml}</div>
      </div>
    </div>
    <button class="add-btn add-btn-top"    data-id="${pid}" data-dir="top"    data-tip="Add Parent"  onclick="handleAddBtn('${pid}','top',event)">+</button>
    <button class="add-btn add-btn-bottom" data-id="${pid}" data-dir="bottom" data-tip="Add Child"   onclick="handleAddBtn('${pid}','bottom',event)">+</button>
    <button class="add-btn add-btn-left"   data-id="${pid}" data-dir="left"   data-tip="Add Spouse"  onclick="handleAddBtn('${pid}','left',event)">+</button>
    <button class="add-btn add-btn-right"  data-id="${pid}" data-dir="right"  data-tip="Add Spouse"  onclick="handleAddBtn('${pid}','right',event)">+</button>
    <button class="conn-handle" onmousedown="startConnDrag('${pid}',event)" title="Drag to connect">
      <svg viewBox="0 0 14 14" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <path d="M5.5 8.5a3.2 3.2 0 0 0 4.54 0l1.5-1.5a3.2 3.2 0 0 0-4.54-4.54L6 3.5"/>
        <path d="M8.5 5.5a3.2 3.2 0 0 0-4.54 0L2.46 7a3.2 3.2 0 0 0 4.54 4.54L8 10.5"/>
      </svg>
    </button>
  `;

  div.addEventListener('mousedown', startCardDrag);
  return div;
}

function escHtml(s) {
  if (s == null) return '';
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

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

// ─── ADD BUTTON HANDLER ────────────────────────────────
function handleAddBtn(sourceId, dir, event) {
  event.stopPropagation();
  // For left/right: show relationship type picker
  if (dir === 'left' || dir === 'right') {
    showRelPopup(sourceId, dir, event);
  } else {
    openAddDialog(sourceId, dir);
  }
}

// ─── RELATIONSHIP POPUP ────────────────────────────────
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

// ─── DIALOG ────────────────────────────────────────────
function openAddDialog(sourceId, dir) {
  dlg.mode = 'add';
  dlg.sourceId = sourceId;
  dlg.direction = dir;
  dlg.editId = null;
  dlg.gender = 'male';
  dlg.photo = null;
  if (!dlg.relType) dlg.relType = 'spouse';

  document.getElementById('dialog-title').textContent = 'Add Family Member';

  const ctx = document.getElementById('dialog-context');
  if (sourceId && S.persons[sourceId]) {
    const name = personName(S.persons[sourceId]);
    let label = '';
    if (dir === 'top')    label = `Adding parent of ${name}`;
    if (dir === 'bottom') label = `Adding child of ${name}`;
    if (dir === 'left' || dir === 'right') {
      label = dlg.relType === 'sibling'
        ? `Adding sibling of ${name}`
        : `Adding spouse of ${name}`;
    }
    ctx.textContent = label;
    ctx.classList.remove('hidden');
  } else {
    ctx.classList.add('hidden');
  }

  resetDlgForm();
  document.getElementById('btn-dlg-delete').classList.add('hidden');
  document.getElementById('dialog-overlay').classList.remove('hidden');
}

function openEditDialog(id, event) {
  if (event) event.stopPropagation();
  const p = S.persons[id];
  if (!p) return;

  dlg.mode = 'edit';
  dlg.editId = id;
  dlg.gender = p.gender || 'male';
  dlg.photo  = p.photo || null;

  document.getElementById('dialog-title').textContent = 'Edit Family Member';
  document.getElementById('dialog-context').classList.add('hidden');

  document.getElementById('f-firstname').value = p.firstName || '';
  document.getElementById('f-lastname').value  = p.lastName  || '';
  document.getElementById('f-birthday').value  = p.birthday  || '';
  document.getElementById('f-city').value      = p.city      || '';
  document.getElementById('f-country').value   = p.country   || '';

  setGenderUI(dlg.gender);
  setPhotoUI(dlg.photo);

  document.getElementById('btn-dlg-delete').classList.remove('hidden');
  document.getElementById('dialog-overlay').classList.remove('hidden');
}

function resetDlgForm() {
  ['f-firstname','f-lastname','f-birthday','f-city','f-country'].forEach(id => {
    document.getElementById(id).value = '';
  });
  dlg.gender = 'male';
  dlg.photo  = null;
  setGenderUI('male');
  setPhotoUI(null);
}

function setGenderUI(g) {
  document.querySelectorAll('.gender-opt').forEach(b => {
    b.classList.toggle('active', b.dataset.g === g);
  });
}

function setPhotoUI(src) {
  const img = document.getElementById('photo-preview');
  const ph  = document.getElementById('photo-placeholder');
  const rem = document.getElementById('photo-remove');
  if (src) {
    img.src = src;
    img.classList.remove('hidden');
    ph.classList.add('hidden');
    rem.classList.remove('hidden');
  } else {
    img.classList.add('hidden');
    ph.classList.remove('hidden');
    rem.classList.add('hidden');
  }
}

function closeDialog() {
  document.getElementById('dialog-overlay').classList.add('hidden');
  document.getElementById('photo-input').value = '';
  dlg.relType = 'spouse';
}

function handleOverlayClick(e) {
  if (e.target === document.getElementById('dialog-overlay')) closeDialog();
}

function pickGender(btn, g) {
  dlg.gender = g;
  setGenderUI(g);
}

function triggerPhotoUpload() {
  document.getElementById('photo-input').click();
}

async function handlePhotoChange(event) {
  const file = event.target.files[0];
  if (!file) return;
  const dataUrl = await resizeDataUrl(file);
  if (!dataUrl) return;
  dlg.photo = dataUrl;
  setPhotoUI(dataUrl);
}

function removePhoto() {
  dlg.photo = null;
  setPhotoUI(null);
  document.getElementById('photo-input').value = '';
}

function saveFromDialog() {
  const fn = document.getElementById('f-firstname').value.trim();
  const ln = document.getElementById('f-lastname').value.trim();
  if (!fn && !ln) {
    shakeField('f-firstname');
    return;
  }

  const data = {
    firstName: fn,
    lastName:  ln,
    gender:    dlg.gender,
    birthday:  document.getElementById('f-birthday').value.trim(),
    city:      document.getElementById('f-city').value.trim(),
    country:   document.getElementById('f-country').value.trim(),
    photo:     dlg.photo
  };

  if (dlg.mode === 'add')  addPerson(data);
  if (dlg.mode === 'edit') updatePerson(dlg.editId, data);
  closeDialog();
}

function shakeField(id) {
  const el = document.getElementById(id);
  el.style.borderColor = '#E74C3C';
  el.focus();
  setTimeout(() => { el.style.borderColor = ''; }, 1800);
}

// ─── TREE OPERATIONS ───────────────────────────────────
function addPerson(data) {
  const id = uid();
  S.persons[id] = { id, ...data };

  if (dlg.sourceId) {
    S.positions[id] = posForDirection(dlg.sourceId, dlg.direction);
    const r = { id: rid() };
    const dir = dlg.direction;
    const rt  = dlg.relType;

    if (dir === 'top') {
      r.type = 'parent-child'; r.parentId = id; r.childId = dlg.sourceId;
    } else if (dir === 'bottom') {
      r.type = 'parent-child'; r.parentId = dlg.sourceId; r.childId = id;
    } else if (rt === 'sibling') {
      // sibling: share parents of sourceId, or just place beside
      r.type = 'sibling-ref';  // will be resolved into shared parents if they exist
      addSiblingRelationship(dlg.sourceId, id, r);
      S.relationships.push(r);
      saveState();
      render();
      return;
    } else {
      r.type = 'spouse'; r.p1 = dlg.sourceId; r.p2 = id;
    }
    S.relationships.push(r);
  } else {
    // First or disconnected person
    if (Object.keys(S.positions).length === 0) {
      S.positions[id] = { x: INIT_X, y: INIT_Y };
    } else {
      S.positions[id] = findFreePos(INIT_X, INIT_Y, null);
    }
  }

  saveState();
  render();
}

function addSiblingRelationship(existingId, newId, relObj) {
  // Find parents of existingId
  const parentRels = S.relationships.filter(r =>
    r.type === 'parent-child' && r.childId === existingId
  );
  if (parentRels.length > 0) {
    // Reuse same parents
    parentRels.forEach(pr => {
      S.relationships.push({ id: rid(), type: 'parent-child', parentId: pr.parentId, childId: newId });
    });
    // Position beside existing sibling
    const sp = S.positions[existingId];
    S.positions[newId] = posForDirection(existingId,
      dlg.direction === 'left' ? 'left' : 'right');
    // Remove the placeholder rel
    relObj.type = '_skip';
  } else {
    // No parents found — just place beside
    relObj.type = '_skip';
    S.positions[newId] = posForDirection(existingId, dlg.direction);
  }
}

function updatePerson(id, data) {
  if (!S.persons[id]) return;
  Object.assign(S.persons[id], data);
  saveState();
  render();
}

function confirmDelete(id, event) {
  if (event) event.stopPropagation();
  const p = S.persons[id];
  if (!p) return;
  const name = personName(p);
  if (!confirm(`Remove "${name}" from the tree?\nAll connections to this person will also be removed.`)) return;
  deletePerson(id);
}

function deleteFromDialog() {
  if (!dlg.editId) return;
  const p = S.persons[dlg.editId];
  if (!p) return;
  const name = personName(p);
  if (!confirm(`Remove "${name}" from the tree?\nAll connections will also be removed.`)) return;
  deletePerson(dlg.editId);
  closeDialog();
}

function deletePerson(id) {
  delete S.persons[id];
  delete S.positions[id];
  S.relationships = S.relationships.filter(r =>
    r.p1 !== id && r.p2 !== id &&
    r.person1Id !== id && r.person2Id !== id &&
    r.parentId !== id && r.childId !== id
  );
  saveState();
  render();
}


// ─── BACKUP / RESTORE ──────────────────────────────────
function backup() {
  const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `family-tree-${new Date().toISOString().slice(0,10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function triggerRestore() {
  document.getElementById('restore-input').click();
}

function restore(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result);
      if (!data.persons || !data.positions) {
        alert('Invalid backup file. Please choose a valid family tree backup.');
        return;
      }
      if (!confirm('Replace your current tree with this backup?')) return;
      S = data;
      if (!S.counter) S.counter = Object.keys(S.persons).length + 1;
      saveState();
      render();
      setTimeout(fitScreen, 100);
    } catch(err) {
      alert('Could not read file: ' + err.message);
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}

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

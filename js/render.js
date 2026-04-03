'use strict';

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

// ── SVG Coordinate Helpers ──────────────────────────────
function cx(pos) { return pos.x + CARD_W / 2; }
function cy(pos) { return pos.y + CARD_H / 2; }
function btm(pos) { return pos.y + CARD_H; }

// ── SVG Element Factories ───────────────────────────────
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

// ── Delete Buttons ──────────────────────────────────────
// _delBtnPositions accumulates {worldX, worldY, relIds} during SVG rendering.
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

// ── Connection Line Drawers ─────────────────────────────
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

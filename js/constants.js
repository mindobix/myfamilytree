'use strict';

// ─── LAYOUT CONSTANTS ──────────────────────────────────
const CARD_W  = 240;
const CARD_H  = 128;
const STEP_X  = 252;   // horizontal distance between card origins
const STEP_Y  = 290;   // vertical   distance between card origins
const WORLD_W = 6000;
const WORLD_H = 5000;
const INIT_X  = WORLD_W / 2 - CARD_W / 2;   // ≈ 2919
const INIT_Y  = WORLD_H / 2 - CARD_H / 2;   // ≈ 2405

// ─── APP STATE ─────────────────────────────────────────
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

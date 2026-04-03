'use strict';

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

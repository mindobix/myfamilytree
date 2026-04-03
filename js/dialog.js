'use strict';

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

function closeDialog() {
  document.getElementById('dialog-overlay').classList.add('hidden');
  document.getElementById('photo-input').value = '';
  dlg.relType = 'spouse';
}

function handleOverlayClick(e) {
  if (e.target === document.getElementById('dialog-overlay')) closeDialog();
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

// ─── GENDER & PHOTO UI ─────────────────────────────────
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

// ─── SAVE / VALIDATE ───────────────────────────────────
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

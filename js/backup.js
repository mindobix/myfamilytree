'use strict';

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

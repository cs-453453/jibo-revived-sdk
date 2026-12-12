'use strict';

const byId = id => document.getElementById(id);
const editor = byId('editor');
const frame = byId('preview');
const status = byId('status');
const storageKey = 'jibo-revived-sdk:draft:' + location.pathname.replace(/index\.html$/, '');
const viewport = byId('viewport');
const policy = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; base-uri 'none'; form-action 'none'";
let sample = '';
let savedDraft = null;
try {
  savedDraft = localStorage.getItem(storageKey);
} catch {
  // Storage can be disabled in private browsing or embedded contexts.
}
if (savedDraft !== null) editor.value = savedDraft;

function saveDraft() {
  try {
    localStorage.setItem(storageKey, editor.value);
    return true;
  } catch {
    return false;
  }
}

const simulatorBridge = `<script>
Object.defineProperty(window, 'jiboSimulator', {
  value: Object.freeze({
    speak: text => parent.postMessage({type: 'jibo-sim-speak', text: String(text)}, '*'),
    look: (x, y) => parent.postMessage({type: 'jibo-sim-look', x: Number(x), y: Number(y)}, '*')
  })
});
</script>`;

function preview() {
  const source = editor.value.replace(/^\s*<!doctype\s+html\s*>/i, '');
  frame.srcdoc = '<!doctype html><meta http-equiv="Content-Security-Policy" content="' +
    policy + '"><meta charset="utf-8">' + simulatorBridge + source;
  status.textContent = 'Preview updated';
}

function loadSource(source, message) {
  editor.value = source;
  saveDraft();
  preview();
  status.textContent = message;
}

new ResizeObserver(() => {
  frame.style.transform = 'scale(' + viewport.clientWidth / 1280 + ')';
}).observe(viewport);

editor.addEventListener('input', () => {
  status.textContent = saveDraft() ? 'Draft saved on this device' : 'Draft storage unavailable';
});
byId('run').addEventListener('click', preview);
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    preview();
  }
});
byId('open').addEventListener('click', () => byId('file').click());
byId('file').addEventListener('change', async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    loadSource(await file.text(), 'Opened ' + file.name);
  } catch {
    status.textContent = 'Could not read the selected file';
  } finally {
    event.target.value = '';
  }
});
byId('download').addEventListener('click', () => {
  const link = document.createElement('a');
  const url = URL.createObjectURL(new Blob([editor.value], { type: 'text/html;charset=utf-8' }));
  link.href = url;
  link.download = 'index.html';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  status.textContent = 'Downloaded index.html';
});
byId('reset').disabled = true;
byId('reset').addEventListener('click', () => {
  if (!editor.value || editor.value === sample || confirm('Replace the current draft with the example?')) {
    loadSource(sample, 'Example loaded');
  }
});

async function initialize() {
  try {
    const response = await fetch('./example.html');
    if (!response.ok) throw new Error('Example unavailable');
    sample = await response.text();
    byId('reset').disabled = false;
    if (savedDraft === null && !editor.value) editor.value = sample;
  } catch {
    if (!editor.value) status.textContent = 'Open or enter an HTML file to begin';
  }
  if (editor.value) preview();
}
initialize();

fetch('./release.json').then(response => {
  if (!response.ok) throw new Error('Release metadata unavailable');
  return response.json();
}).then(release => {
  const destination = new URL(release.url);
  if (destination.protocol !== 'https:' || destination.hostname !== 'github.com') return;
  byId('release').href = destination.href;
  byId('version').textContent = 'Desktop release · Pulsar ' + release.pulsar;
}).catch(() => {});

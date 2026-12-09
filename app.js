import { parseMidi, judge, noteName, keyLayout, keyRange, toMusicXML, drill, parseMidiFile, midiToMusicXML } from './core.js';
import { SONGS } from './songs.js';

const $ = (id) => document.getElementById(id);
let scale = 240; // falling-notes lane: pixels per whole note, set from the lane height
const AID_ORDER = [['roll', 'Falling notes'], ['hints', 'Key hints'], ['names', 'Note names']];

const store = {
  get: (k, fallback) => { try { return JSON.parse(localStorage.getItem('piano.' + k)) ?? fallback; } catch { return fallback; } },
  set: (k, v) => localStorage.setItem('piano.' + k, JSON.stringify(v)), // throws when storage is full
};

const osmd = new opensheetmusicdisplay.OpenSheetMusicDisplay($('sheet'), {
  autoResize: true, drawingParameters: 'compact', drawPartNames: false, followCursor: true,
});

let steps = [];       // one entry per cursor position: [{ midi, staff, ts, len }]
let staffCount = 1;
let idx = 0, hits = new Set(), wrong = 0, startTime = 0, songKey = '';
let hand = store.get('hand', 'both');
const aids = store.get('aids', { roll: true, hints: true, names: true });
const keyEls = new Map(), layout = new Map();

// ---- Songs ----
function songList() {
  return [
    ...SONGS.map((s) => ({ key: 'b:' + s.name, name: s.name, group: s.group || 'Songs', data: () => toMusicXML(s.name, s.staves) })),
    { key: 'd:G', name: 'Note drill: treble', group: 'Note drills', data: () => drill('G') },
    { key: 'd:F', name: 'Note drill: bass', group: 'Note drills', data: () => drill('F') },
    ...store.get('songs', []).map((s) => ({ key: 'u:' + s.name, name: s.name, group: 'My songs', data: () => s.data, mine: true })),
  ];
}

function fillSelect(selected) {
  const sel = $('song');
  sel.innerHTML = '';
  const groups = {};
  for (const s of songList()) {
    if (!groups[s.group]) sel.append(groups[s.group] = Object.assign(document.createElement('optgroup'), { label: s.group }));
    groups[s.group].append(new Option(s.name, s.key, false, s.key === selected));
  }
}

async function loadSong(key) {
  const song = songList().find((s) => s.key === key) || songList()[0];
  songKey = song.key;
  store.set('last', songKey);
  $('delete').hidden = !song.mine;
  try {
    await osmd.load(song.data());
    osmd.render();
  } catch (e) {
    return showMsg(`Could not read "${song.name}": ${e.message}`);
  }
  buildSteps();
  buildKeyboard();
  buildRoll();
  applyView();
  restart();
}

// Walk the OSMD cursor once and remember which notes start at each position.
function buildSteps() {
  const c = osmd.cursor;
  c.show();
  c.reset();
  steps = [];
  while (!c.Iterator.EndReached) {
    const ts = c.Iterator.currentTimeStamp.RealValue;
    steps.push(c.NotesUnderCursor()
      .filter((n) => !n.isRest() && !(n.NoteTie && n.NoteTie.StartNote !== n)) // a tied note is still held, no new press
      .map((n) => ({ midi: n.halfTone + 12, staff: n.ParentStaffEntry.ParentStaff.idInMusicSheet, ts, len: n.Length.RealValue })));
    c.next();
  }
  staffCount = osmd.Sheet.Staves.length;
}

// ---- Wait mode ----
const inHand = (n) => hand === 'both' || staffCount < 2 || n.staff === (hand === 'right' ? 0 : 1);
const expectedAt = (i) => new Set(steps[i].filter(inHand).map((n) => n.midi));

function moveCursorTo(i) {
  if (i < idx) { osmd.cursor.reset(); idx = 0; }
  for (; idx < i; idx++) osmd.cursor.next();
}

// Go to the first step at or after i (or before, when dir is -1) that has notes for the chosen hand.
function goTo(i, dir = 1) {
  while (i >= 0 && i < steps.length && !expectedAt(i).size) i += dir;
  if (i < 0) return goTo(0, 1);
  if (i >= steps.length) return finish();
  moveCursorTo(i);
  hits = new Set();
  show();
}

function restart() {
  osmd.cursor.reset();
  idx = 0; wrong = 0; startTime = 0;
  $('done').hidden = true;
  goTo(0);
}

function noteOn(midi) {
  keyEls.get(midi)?.classList.add('down');
  if (!steps.length || !$('done').hidden) return;
  if (!startTime) startTime = Date.now();
  const result = judge(expectedAt(idx), hits, midi);
  if (result === 'wrong') {
    wrong++;
    const el = keyEls.get(midi);
    el?.classList.add('wrong');
    setTimeout(() => el?.classList.remove('wrong'), 350);
    $('stats').textContent = `${wrong} wrong`;
  } else if (result === 'done') {
    goTo(idx + 1);
  }
}

function noteOff(midi) {
  keyEls.get(midi)?.classList.remove('down');
}

function finish() {
  const secs = Math.round((Date.now() - (startTime || Date.now())) / 1000);
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const best = store.get('best', {});
  const key = songKey + ':' + hand;
  const prev = best[key];
  const better = !prev || wrong < prev.wrong || (wrong === prev.wrong && secs < prev.secs);
  if (better) { best[key] = { wrong, secs }; store.set('best', best); }
  $('result').textContent = `${wrong} wrong notes · ${fmt(secs)}`
    + (!prev ? '' : better ? ' · new best' : ` (best: ${prev.wrong} wrong · ${fmt(prev.secs)})`);
  const nextAid = AID_ORDER.find(([k]) => aids[k]);
  $('tip').textContent = wrong > 2 ? 'Play it again until it is clean.'
    : nextAid ? `Clean enough. Next: play it with ${nextAid[1]} off.`
    : 'Clean, reading only the sheet music.';
  $('progress').firstChild.style.width = '100%';
  $('done').hidden = false;
}

// ---- Drawing ----
function buildKeyboard() {
  const midis = steps.flat().map((n) => n.midi);
  const [lo, hi] = keyRange(midis.length ? midis : [60]);
  const kb = $('keys');
  kb.innerHTML = '';
  keyEls.clear();
  layout.clear();
  for (const k of keyLayout(lo, hi)) {
    const el = document.createElement('div');
    el.className = 'key ' + (k.black ? 'black' : 'white');
    el.style.left = k.left + '%';
    el.style.width = k.width + '%';
    // Tapping the screen keys works like the piano, for testing without one.
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); noteOn(k.midi); });
    el.addEventListener('pointerup', () => noteOff(k.midi));
    el.addEventListener('pointerleave', () => noteOff(k.midi));
    kb.append(el);
    keyEls.set(k.midi, el);
    layout.set(k.midi, k);
  }
}

function buildRoll() {
  const lane = $('lane');
  lane.innerHTML = '';
  scale = Math.max($('roll').clientHeight, 120); // about one bar visible
  for (const n of steps.flat()) {
    const k = layout.get(n.midi);
    const bar = document.createElement('div');
    bar.className = 'bar' + (staffCount > 1 && n.staff === 1 ? ' lh' : '') + (k.black ? ' black' : '');
    bar.dataset.staff = n.staff;
    bar.style.cssText = `left:${k.left}%;width:${k.width}%;bottom:${n.ts * scale}px;height:${n.len * scale - 3}px`;
    bar.textContent = noteName(n.midi).replace(/-?\d+$/, '');
    lane.append(bar);
  }
}

function show() {
  const expected = expectedAt(idx);
  const lh = new Set(steps[idx].filter((n) => staffCount > 1 && n.staff === 1).map((n) => n.midi));
  for (const [midi, el] of keyEls) {
    const hint = aids.hints && expected.has(midi);
    el.classList.toggle('hint', hint);
    el.classList.toggle('lh', hint && lh.has(midi));
    el.textContent = hint && aids.names ? noteName(midi).replace(/-?\d+$/, '') : midi % 12 === 0 ? noteName(midi) : '';
  }
  $('lane').style.transform = `translateY(${steps[idx][0].ts * scale}px)`;
  $('progress').firstChild.style.width = (idx / steps.length) * 100 + '%';
  $('stats').textContent = `${wrong} wrong`;
}

function applyView() {
  document.body.classList.toggle('no-roll', !aids.roll);
  document.body.classList.toggle('no-names', !aids.names);
  document.querySelectorAll('[data-hand]').forEach((b) => b.classList.toggle('on', b.dataset.hand === hand));
  document.querySelectorAll('[data-aid]').forEach((c) => { c.checked = aids[c.dataset.aid]; });
  document.querySelectorAll('.bar').forEach((b) => b.classList.toggle('off', !inHand({ staff: +b.dataset.staff })));
}

let msgTimer;
function showMsg(text) {
  $('msg').textContent = text;
  $('msg').hidden = false;
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => { $('msg').hidden = true; }, 7000);
}

// ---- Import ----
function readFile(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    // .mxl is zipped MusicXML; OSMD unzips it from a binary string.
    if (/\.mxl$/i.test(file.name)) r.readAsBinaryString(file); else r.readAsText(file);
  });
}

async function importFiles(files) {
  let last;
  for (const file of files) {
    const name = file.name.replace(/\.[^.]+$/, '');
    const isMidi = /\.midi?$/i.test(file.name);
    if (!isMidi && !/\.(musicxml|xml|mxl)$/i.test(file.name)) {
      showMsg(`${file.name}: the app takes MIDI (.mid) or MusicXML (.musicxml, .xml, .mxl) files.`);
      continue;
    }
    let data;
    try {
      // MIDI is converted to MusicXML once, here, so saved songs all load the same way.
      data = isMidi ? midiToMusicXML(name, parseMidiFile(new Uint8Array(await file.arrayBuffer()))) : await readFile(file);
      await osmd.load(data);
    } catch (e) { showMsg(`Could not read ${file.name}: ${e.message}`); continue; }
    const songs = store.get('songs', []).filter((s) => s.name !== name);
    songs.push({ name, data });
    // shortcut: localStorage holds about 5 MB of songs; move to IndexedDB if the library outgrows it.
    try { store.set('songs', songs); } catch { showMsg('Song storage is full. Delete a song first.'); continue; }
    last = 'u:' + name;
  }
  fillSelect(last || songKey);
  await loadSong(last || songKey);
}

// ---- MIDI keyboard ----
async function connectMidi() {
  if (!navigator.requestMIDIAccess) {
    $('midi').textContent = 'No MIDI in this browser (use Chrome on PC, Web MIDI Browser on iPhone). Tap the keys to test.';
    return;
  }
  try {
    const access = await navigator.requestMIDIAccess();
    const bind = () => {
      const inputs = [...access.inputs.values()];
      for (const input of inputs) {
        input.onmidimessage = (e) => {
          const m = parseMidi(e.data);
          if (m) (m.on ? noteOn : noteOff)(m.note);
        };
      }
      $('midi').textContent = inputs.length ? 'Keyboard: ' + inputs.map((i) => i.name).join(', ') : 'No keyboard found. Plug it in, or tap the keys.';
    };
    access.onstatechange = bind;
    bind();
  } catch {
    $('midi').textContent = 'MIDI was blocked. Allow MIDI for this page and reload.';
  }
}

// Keep the phone screen on while practicing.
const keepAwake = () => navigator.wakeLock?.request('screen').catch(() => {});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });

// ---- Wire up ----
$('song').onchange = (e) => loadSong(e.target.value);
$('import').onclick = () => $('file').click();
$('file').onchange = (e) => { importFiles([...e.target.files]); e.target.value = ''; };
// Tap twice to delete: in-app browsers on iPhone often block confirm() popups.
let deleteArmed;
$('delete').onclick = () => {
  const name = songKey.slice(2);
  if (!deleteArmed) {
    $('delete').textContent = 'Tap again to delete';
    deleteArmed = setTimeout(() => { deleteArmed = null; $('delete').textContent = 'Delete'; }, 3000);
    return;
  }
  clearTimeout(deleteArmed);
  deleteArmed = null;
  $('delete').textContent = 'Delete';
  store.set('songs', store.get('songs', []).filter((s) => s.name !== name));
  fillSelect();
  loadSong($('song').value);
};
// Lane height changes on rotate or when an aid is toggled, so rebuild the falling notes to fit.
const redraw = () => { if (steps.length) { buildRoll(); applyView(); show(); } };
addEventListener('resize', redraw);
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { e.preventDefault(); importFiles([...e.dataTransfer.files]); });
document.querySelectorAll('[data-hand]').forEach((b) => { b.onclick = () => { hand = b.dataset.hand; store.set('hand', hand); applyView(); restart(); }; });
document.querySelectorAll('[data-aid]').forEach((c) => { c.onchange = () => { aids[c.dataset.aid] = c.checked; store.set('aids', aids); applyView(); redraw(); }; });
$('restart').onclick = restart;
$('again').onclick = () => { if (songKey.startsWith('d:')) loadSong(songKey); else restart(); }; // drills get fresh notes
$('prev').onclick = () => { $('done').hidden = true; goTo(idx - 1, -1); };
$('next').onclick = () => goTo(idx + 1);

fillSelect(store.get('last'));
applyView();
keepAwake();
connectMidi();
loadSong($('song').value);

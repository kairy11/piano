// Pure logic, no DOM or OSMD, so core.test.mjs can check it with plain Node.

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const noteName = (midi) => NAMES[midi % 12] + (Math.floor(midi / 12) - 1); // 60 -> C4
export const isBlack = (midi) => [1, 3, 6, 8, 10].includes(midi % 12);

// A MIDI message is 3 bytes: status (command + channel), note number, velocity.
export function parseMidi([status, note, velocity]) {
  const command = status & 0xf0;
  if (command === 0x90 && velocity > 0) return { on: true, note };
  if (command === 0x80 || command === 0x90) return { on: false, note }; // note-on with velocity 0 means off
  return null; // pedal, clock and other messages
}

// Wait mode: a step is done once every expected key was pressed since the step began.
// `hits` only ever holds expected notes, so a held note from the last step can't count twice.
export function judge(expected, hits, note) {
  if (!expected.has(note)) return 'wrong';
  hits.add(note);
  return hits.size === expected.size ? 'done' : 'hit';
}

// Keyboard geometry in percent, so falling notes and keys line up at any screen width.
export function keyLayout(lo, hi) {
  let whites = 0;
  for (let m = lo; m <= hi; m++) if (!isBlack(m)) whites++;
  const w = 100 / whites;
  const keys = [];
  let i = 0;
  for (let m = lo; m <= hi; m++) {
    if (isBlack(m)) keys.push({ midi: m, black: true, left: i * w - w * 0.3, width: w * 0.6 });
    else keys.push({ midi: m, black: false, left: i++ * w, width: w });
  }
  return keys;
}

// Smallest keyboard that fits the song: whole octaves, at least two.
export function keyRange(midis) {
  const lo = Math.floor(Math.min(...midis) / 12) * 12;
  const hi = Math.max(Math.floor(Math.max(...midis) / 12) * 12 + 11, lo + 23);
  return [lo, hi];
}

// ---- Tiny song format -> MusicXML (for built-in songs and drills) ----
// A bar is notes split by spaces, bars split by "|". A note is pitch(es) + length:
//   C4q = quarter C4, F#4h = half F#4, Bb3e = eighth Bb3, C4+E4+G4w = whole chord, rq = quarter rest.
//   Lengths: w h q e s (whole, half, quarter, eighth, 16th). Add "." for dotted: C4h.
const LENGTHS = { w: ['whole', 16], h: ['half', 8], q: ['quarter', 4], e: ['eighth', 2], s: ['16th', 1] };
const CLEFS = { G: '<sign>G</sign><line>2</line>', F: '<sign>F</sign><line>4</line>' };
const BAR = 16; // 4/4 at 4 divisions per quarter

// Shared by the tiny format and MIDI import: first-bar attributes and the document around the measures.
const attributesXml = (fifths, beats, beatType, clefs) => `<attributes><divisions>4</divisions><key><fifths>${fifths}</fifths></key>`
  + `<time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time><staves>${clefs.length}</staves>`
  + clefs.map((c, n) => `<clef number="${n + 1}">${CLEFS[c]}</clef>`).join('') + '</attributes>';
const escapeXml = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const scoreXml = (title, measures) => `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><work><work-title>${escapeXml(title)}</work-title></work>`
  + `<part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${measures.join('')}</part></score-partwise>`;

function noteXml(token, staff) {
  const m = token.match(/^(r|[A-G][#b]?\d(?:\+[A-G][#b]?\d)*)([whqes])(\.?)$/);
  if (!m) throw new Error(`Bad note "${token}"`);
  const [, pitches, len, dot] = m;
  const [type, base] = LENGTHS[len];
  const duration = dot ? base * 1.5 : base;
  const tail = `<duration>${duration}</duration><voice>${staff === 1 ? 1 : 5}</voice><type>${type}</type>${dot ? '<dot/>' : ''}<staff>${staff}</staff>`;
  if (pitches === 'r') return { xml: `<note><rest/>${tail}</note>`, duration };
  const xml = pitches.split('+').map((p, i) => {
    const [, step, acc, octave] = p.match(/([A-G])([#b]?)(\d)/);
    const alter = acc ? `<alter>${acc === '#' ? 1 : -1}</alter>` : '';
    return `<note>${i ? '<chord/>' : ''}<pitch><step>${step}</step>${alter}<octave>${octave}</octave></pitch>${tail}</note>`;
  }).join('');
  return { xml, duration };
}

// staves: [{ clef: 'G' | 'F', music: 'C4q D4q ... | ...' }], first staff = right hand.
export function toMusicXML(title, staves) {
  const bars = staves.map((s) => s.music.split('|').map((b) => b.trim()).filter(Boolean).map((b) => b.split(/\s+/)));
  if (bars.some((b) => b.length !== bars[0].length)) throw new Error(`${title}: every hand needs the same number of bars`);
  const measures = bars[0].map((_, i) => {
    const attrs = i ? '' : attributesXml(0, 4, 4, staves.map((s) => s.clef));
    const body = bars.map((hand, n) => {
      const notes = hand[i].map((t) => noteXml(t, n + 1));
      const total = notes.reduce((sum, x) => sum + x.duration, 0);
      if (total !== BAR) throw new Error(`${title}: bar ${i + 1}, staff ${n + 1} lasts ${total / 4} beats, needs 4`);
      return (n ? `<backup><duration>${BAR}</duration></backup>` : '') + notes.map((x) => x.xml).join('');
    }).join('');
    return `<measure number="${i + 1}">${attrs}${body}</measure>`;
  });
  return scoreXml(title, measures);
}

// Note-reading drill: random white keys as quarter notes, never the same note twice in a row.
const DRILL_NOTES = {
  G: ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F5', 'G5'],
  F: ['E2', 'F2', 'G2', 'A2', 'B2', 'C3', 'D3', 'E3', 'F3', 'G3', 'A3', 'B3', 'C4'],
};
export function drill(clef, bars = 4, rand = Math.random) {
  const pool = DRILL_NOTES[clef];
  const notes = [];
  while (notes.length < bars * 4) {
    const n = pool[Math.floor(rand() * pool.length)];
    if (n !== notes[notes.length - 1]) notes.push(n);
  }
  const music = notes.map((n, i) => n + 'q' + (i % 4 === 3 ? ' |' : '')).join(' ');
  return toMusicXML(`Note drill (${clef === 'G' ? 'treble' : 'bass'})`, [{ clef, music }]);
}

// ---- MIDI files (.mid) -> notes ----
// Reads a Standard MIDI File into notes with start/end in ticks. Drums (channel 10) are skipped.
export function parseMidiFile(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (o) => String.fromCharCode(...bytes.subarray(o, o + 4));
  if (bytes.length < 14 || tag(0) !== 'MThd') throw new Error('not a MIDI file');
  const division = view.getUint16(12);
  if (division & 0x8000) throw new Error('this MIDI file uses SMPTE timing, which is not supported');
  const notes = [];
  let timeSig = null, fifths = null, track = 0;
  for (let pos = 8 + view.getUint32(4); pos + 8 <= bytes.length; pos += 8 + view.getUint32(pos + 4)) {
    const end = Math.min(pos + 8 + view.getUint32(pos + 4), bytes.length);
    if (tag(pos) !== 'MTrk') continue;
    let p = pos + 8, tick = 0, status = 0;
    const open = new Map(); // channel*128+note -> start tick
    const vlq = () => { let v = 0, b; do { b = bytes[p++]; v = v * 128 + (b & 0x7f); } while (b & 0x80 && p < end); return v; };
    const close = (key, at) => { notes.push({ midi: key % 128, start: open.get(key), end: at, track }); open.delete(key); };
    while (p < end) {
      tick += vlq();
      const b = bytes[p];
      if (b === 0xff) { // meta event
        const type = bytes[p + 1]; p += 2;
        const len = vlq();
        if (type === 0x58 && !timeSig) timeSig = [bytes[p], 2 ** bytes[p + 1]];
        if (type === 0x59 && fifths === null) fifths = (bytes[p] << 24) >> 24; // signed: negative = flats
        p += len;
        continue;
      }
      if (b === 0xf0 || b === 0xf7) { p++; p += vlq(); continue; } // sysex
      if (b & 0x80) { status = b; p++; } // otherwise "running status": reuse the last one
      if (!status) throw new Error('broken MIDI track');
      const command = status & 0xf0, channel = status & 0x0f;
      const d1 = bytes[p], d2 = bytes[p + 1];
      p += command === 0xc0 || command === 0xd0 ? 1 : 2;
      if (channel === 9 || (command !== 0x90 && command !== 0x80)) continue;
      const key = channel * 128 + d1;
      if (open.has(key)) close(key, tick); // note-off, or the same note struck again
      if (command === 0x90 && d2 > 0) open.set(key, tick);
    }
    for (const key of [...open.keys()]) close(key, tick);
    track++;
  }
  if (!notes.length) throw new Error('no piano notes found in this MIDI file');
  return { division, notes, timeSig: timeSig || [4, 4], fifths: Math.max(-7, Math.min(7, fifths || 0)) };
}

// Note values in 16ths, longest first: [length, type, dotted].
const VALUES = [[16, 'whole', 0], [12, 'half', 1], [8, 'half', 0], [6, 'quarter', 1], [4, 'quarter', 0], [3, 'eighth', 1], [2, 'eighth', 0], [1, '16th', 0]];
const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

function pitchXml(midi, flats) {
  const name = (flats ? FLATS : SHARPS)[midi % 12];
  const alter = { '#': 1, b: -1 }[name[1]];
  return `<pitch><step>${name[0]}</step>${alter ? `<alter>${alter}</alter>` : ''}<octave>${Math.floor(midi / 12) - 1}</octave></pitch>`;
}

// One hand -> a single line of chords and rests, cut into bars and tied across barlines.
// shortcut: overlapping notes in one hand are cut where the next chord starts (one voice per hand),
// and timing snaps to 16th notes, so triplets and swing come out approximate. Fine for wait mode.
function handBars(notes, staff, barLen, bars, flats) {
  const starts = [...new Set(notes.map((n) => n.start))].sort((a, b) => a - b);
  const segs = [];
  let t = 0;
  starts.forEach((s, i) => {
    const chord = notes.filter((n) => n.start === s);
    const next = starts[i + 1] ?? Infinity;
    const held = Math.max(...chord.map((n) => n.end)) - s;
    // A gap under a quarter note before the next chord is a played release, not a written rest: hold through it.
    const len = next - s - held < 4 ? next - s : Math.min(held, next - s);
    if (s > t) segs.push({ start: t, len: s - t, pitches: [] });
    segs.push({ start: s, len, pitches: [...new Set(chord.map((n) => n.midi))].sort((a, b) => a - b) });
    t = s + len;
  });
  if (t < bars.length * barLen) segs.push({ start: t, len: bars.length * barLen - t, pitches: [] });

  for (const seg of segs) {
    let at = seg.start, left = seg.len;
    while (left > 0) {
      const [len, type, dot] = VALUES.find(([v]) => v <= Math.min(left, barLen - (at % barLen)));
      const tieStop = at > seg.start, tieStart = left > len;
      const tail = `<duration>${len}</duration><voice>${staff === 1 ? 1 : 5}</voice><type>${type}</type>${dot ? '<dot/>' : ''}<staff>${staff}</staff>`;
      bars[Math.floor(at / barLen)][staff - 1] += !seg.pitches.length ? `<note><rest/>${tail}</note>` : seg.pitches.map((m, i) => {
        const ties = (tieStop ? '<tie type="stop"/>' : '') + (tieStart ? '<tie type="start"/>' : '');
        const tied = (tieStop ? '<tied type="stop"/>' : '') + (tieStart ? '<tied type="start"/>' : '');
        return `<note>${i ? '<chord/>' : ''}${pitchXml(m, flats)}${tail.replace('<voice>', ties + '<voice>')}${tied ? `<notations>${tied}</notations>` : ''}</note>`;
      }).join('');
      at += len;
      left -= len;
    }
  }
}

// Two tracks with notes become the two hands (the higher one is the right hand); otherwise split at middle C.
export function midiToMusicXML(title, { division, notes, timeSig, fifths }) {
  const grid = division / 4; // one 16th note in ticks
  const barLen = Math.round((timeSig[0] * 16) / timeSig[1]);
  const tracks = [...new Set(notes.map((n) => n.track))];
  const avg = (t) => { const m = notes.filter((n) => n.track === t).map((n) => n.midi); return m.reduce((a, b) => a + b, 0) / m.length; };
  const rightTrack = tracks.length === 2 ? (avg(tracks[0]) >= avg(tracks[1]) ? tracks[0] : tracks[1]) : null;
  let qs = notes.map((n) => {
    const start = Math.round(n.start / grid);
    return { midi: n.midi, start, end: Math.max(Math.round(n.end / grid), start + 1), right: rightTrack === null ? n.midi >= 60 : n.track === rightTrack };
  });
  // Drop empty bars at the start. A first note one 16th late (a human start) moves onto the beat;
  // larger offsets are real pickups and stay.
  const first = Math.min(...qs.map((n) => n.start));
  const shift = Math.floor(first / barLen) * barLen + (first % 2);
  qs = qs.map((n) => ({ ...n, start: n.start - shift, end: n.end - shift }));
  const bars = Array.from({ length: Math.ceil(Math.max(...qs.map((n) => n.end)) / barLen) }, () => ['', '']);
  handBars(qs.filter((n) => n.right), 1, barLen, bars, fifths < 0);
  handBars(qs.filter((n) => !n.right), 2, barLen, bars, fifths < 0);
  const measures = bars.map(([rh, lh], i) => `<measure number="${i + 1}">${i ? '' : attributesXml(fifths, timeSig[0], timeSig[1], ['G', 'F'])}`
    + `${rh}<backup><duration>${barLen}</duration></backup>${lh}</measure>`);
  return scoreXml(title, measures);
}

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
    const attrs = i ? '' : `<attributes><divisions>4</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time>`
      + `<staves>${staves.length}</staves>${staves.map((s, n) => `<clef number="${n + 1}">${CLEFS[s.clef]}</clef>`).join('')}</attributes>`;
    const body = bars.map((hand, n) => {
      const notes = hand[i].map((t) => noteXml(t, n + 1));
      const total = notes.reduce((sum, x) => sum + x.duration, 0);
      if (total !== BAR) throw new Error(`${title}: bar ${i + 1}, staff ${n + 1} lasts ${total / 4} beats, needs 4`);
      return (n ? `<backup><duration>${BAR}</duration></backup>` : '') + notes.map((x) => x.xml).join('');
    }).join('');
    return `<measure number="${i + 1}">${attrs}${body}</measure>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><work><work-title>${title}</work-title></work>`
    + `<part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${measures.join('')}</part></score-partwise>`;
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

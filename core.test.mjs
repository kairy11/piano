// Run: node core.test.mjs
import assert from 'node:assert/strict';
import { parseMidi, judge, noteName, keyLayout, keyRange, toMusicXML, drill, parseMidiFile, midiToMusicXML } from './core.js';
import { SONGS } from './songs.js';

assert.deepEqual(parseMidi([0x90, 60, 100]), { on: true, note: 60 });
assert.deepEqual(parseMidi([0x93, 60, 0]), { on: false, note: 60 }, 'velocity 0 is note-off, any channel');
assert.deepEqual(parseMidi([0x80, 60, 64]), { on: false, note: 60 });
assert.equal(parseMidi([0xb0, 64, 127]), null, 'sustain pedal ignored');

const expected = new Set([60, 64, 67]), hits = new Set();
assert.equal(judge(expected, hits, 61), 'wrong');
assert.equal(judge(expected, hits, 60), 'hit');
assert.equal(judge(expected, hits, 60), 'hit', 'pressing the same key twice does not finish a chord');
assert.equal(judge(expected, hits, 64), 'hit');
assert.equal(judge(expected, hits, 67), 'done');

assert.equal(noteName(60), 'C4');
assert.equal(noteName(21), 'A0');
assert.deepEqual(keyRange([60, 67]), [60, 83], 'at least two octaves');
assert.deepEqual(keyRange([48, 79]), [48, 83]);
const keys = keyLayout(60, 71);
assert.equal(keys.length, 12);
assert.equal(Math.round(keys.filter((k) => !k.black).at(-1).left + keys.at(-1).width), 100,'white keys fill the width');

assert.match(toMusicXML('T', [{ clef: 'G', music: 'C4+E4h. rq' }]), /<chord\/>.*<dot\/>.*<rest\/>/);
assert.throws(() => toMusicXML('T', [{ clef: 'G', music: 'C4q' }]), /needs 4/);
assert.throws(() => toMusicXML('T', [{ clef: 'G', music: 'X4q' }]), /Bad note/);
let r = 0;
const xml = drill('G', 4, () => [0.1, 0.1, 0.5][r++ % 3]); // repeats must be skipped, not loop forever
assert.equal((xml.match(/<note>/g) || []).length, 16);

for (const s of SONGS) toMusicXML(s.name, s.staves); // built-in songs must be valid

// ---- MIDI file import, on a file built by hand: 480 ticks per quarter ----
const vlq = (n) => { const out = [n & 0x7f]; while ((n >>= 7)) out.unshift((n & 0x7f) | 0x80); return out; };
const chunk = (tag, data) => [...tag].map((c) => c.charCodeAt(0)).concat([24, 16, 8, 0].map((sh) => (data.length >> sh) & 255), data);
const trackOf = (events) => chunk('MTrk', events.flatMap(([dt, ...bytes]) => [...vlq(dt), ...bytes]).concat([0, 0xff, 0x2f, 0]));
const Q = 480;
const right = trackOf([
  [0, 0xff, 0x58, 4, 3, 2, 24, 8],        // 3/4 time
  [0, 0x90, 60, 90], [Q, 0x80, 60, 0],    // C4 quarter
  [0, 0x90, 64, 90], [0, 67, 90],         // E4+G4 chord, second note uses running status
  [Q, 0x90, 64, 0], [0, 67, 0],           // ...ended by velocity-0 note-ons
  [0, 0x90, 62, 80],                      // D4 half note from beat 3: crosses the barline
  [0, 0x99, 36, 100], [10, 0x89, 36, 0],  // drum on channel 10: ignored
  [2 * Q - 10, 0x80, 62, 0],
]);
const left = trackOf([[0, 0x90, 48, 70], [3 * Q, 0x80, 48, 0]]); // C3 for one 3/4 bar
const file = new Uint8Array(chunk('MThd', [0, 1, 0, 2, Q >> 8, Q & 255]).concat(right, left));
const parsed = parseMidiFile(file);
assert.deepEqual(parsed.timeSig, [3, 4]);
assert.deepEqual(parsed.notes.map((n) => n.midi).sort(), [48, 60, 62, 64, 67], 'drum skipped');
const mx = midiToMusicXML('A & B', parsed);
assert.equal((mx.match(/<measure /g) || []).length, 2);
assert.match(mx, /<tie type="start"\/>.*<tie type="stop"\/>/, 'barline-crossing note is tied');
assert.match(mx, /<chord\/><pitch><step>G<\/step><octave>4/, 'chord kept together');
assert.match(mx, /<staff>2<\/staff>/);
assert.match(mx, /A &amp; B/, 'title escaped');
assert.throws(() => parseMidiFile(new Uint8Array([1, 2, 3])), /not a MIDI file/);
console.log('core: all checks passed');

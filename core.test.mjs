// Run: node core.test.mjs
import assert from 'node:assert/strict';
import { parseMidi, judge, noteName, keyLayout, keyRange, toMusicXML, drill } from './core.js';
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
console.log('core: all checks passed');

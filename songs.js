// Built-in practice songs (public-domain melodies), written in the tiny format from core.js.
// Staff 1 is the right hand (treble), staff 2 the left hand (bass). `group` sets the heading in the song menu.
// Only public-domain or original music goes here: this folder is published in a public repo.
export const SONGS = [
  {
    name: 'C position warm-up',
    staves: [
      { clef: 'G', music: 'C4q D4q E4q F4q | G4q F4q E4q D4q | C4w | rw | rw | rw' },
      { clef: 'F', music: 'rw | rw | rw | C3q D3q E3q F3q | G3q F3q E3q D3q | C3w' },
    ],
  },
  {
    name: 'Ode to Joy (Beethoven)',
    staves: [
      { clef: 'G', music: 'E4q E4q F4q G4q | G4q F4q E4q D4q | C4q C4q D4q E4q | E4q. D4e D4h | E4q E4q F4q G4q | G4q F4q E4q D4q | C4q C4q D4q E4q | D4q. C4e C4h' },
      { clef: 'F', music: 'C3w | G2w | C3w | G2w | C3w | G2w | C3w | G2h C3h' },
    ],
  },
  {
    name: 'Twinkle Twinkle Little Star',
    staves: [
      { clef: 'G', music: 'C4q C4q G4q G4q | A4q A4q G4h | F4q F4q E4q E4q | D4q D4q C4h | G4q G4q F4q F4q | E4q E4q D4h | G4q G4q F4q F4q | E4q E4q D4h | C4q C4q G4q G4q | A4q A4q G4h | F4q F4q E4q E4q | D4q D4q C4h' },
      { clef: 'F', music: 'C3w | F3h C3h | F3h C3h | G2h C3h | C3h F3h | C3h G2h | C3h F3h | C3h G2h | C3w | F3h C3h | F3h C3h | G2h C3h' },
    ],
  },
  {
    name: 'When the Saints Go Marching In (simplified)',
    group: 'Jazz',
    staves: [
      { clef: 'G', music: 'rq C4q E4q F4q | G4w | rq C4q E4q F4q | G4w | rq C4q E4q F4q | G4h E4h | C4h E4h | D4w | rq E4q E4q D4q | C4h. C4q | E4h G4q G4q | F4w | rq E4q F4q G4q | E4h C4h | D4w | C4w' },
      { clef: 'F', music: 'rw | C3w | C3w | C3w | C3w | C3w | C3w | G2w | G2w | C3w | C3w | F2w | C3w | C3w | G2w | C3w' },
    ],
  },
  {
    name: 'The Entertainer, opening (Joplin, simplified)',
    group: 'Jazz',
    staves: [
      { clef: 'G', music: 'D4e D#4e E4e C5q E4e C5q | E4e C5h. re | C5e D5e D#5e E5e C5e D5e E5q | B4e D5q. C5h | D4e D#4e E4e C5q E4e C5q | E4e C5h. re | A4e G4e F#4e A4e C5e E5q D5e | C5e A4e D5h. | C5w' },
      { clef: 'F', music: 'C3w | C3w | C3h G2h | G2h C3h | C3w | C3w | D3h F#3h | G2w | C3w' },
    ],
  },
  {
    name: '12-bar blues in C (practice riff)',
    group: 'Jazz',
    staves: [
      { clef: 'G', music: 'C4e Eb4e E4q G4q A4q | C4e Eb4e E4q G4q A4q | C4e Eb4e E4q G4q A4q | C4e Eb4e E4q G4q A4q | F4e Ab4e A4q C5q D5q | F4e Ab4e A4q C5q D5q | C4e Eb4e E4q G4q A4q | C4e Eb4e E4q G4q A4q | G4e Bb4e B4q D5q E5q | F4e Ab4e A4q C5q D5q | C4e Eb4e E4q G4q A4q | G4e Bb4e B4q D5q E5q' },
      { clef: 'F', music: 'C3w | C3w | C3w | C3w | F2w | F2w | C3w | C3w | G2w | F2w | C3w | G2w' },
    ],
  },
];

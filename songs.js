// Built-in practice songs (public-domain melodies), written in the tiny format from core.js.
// Staff 1 is the right hand (treble), staff 2 the left hand (bass).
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
];

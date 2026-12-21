export const NOTES_PER_OCTAVE = [
  { note: 'C', isBlack: false },
  { note: 'C#', isBlack: true },
  { note: 'D', isBlack: false },
  { note: 'D#', isBlack: true },
  { note: 'E', isBlack: false },
  { note: 'F', isBlack: false },
  { note: 'F#', isBlack: true },
  { note: 'G', isBlack: false },
  { note: 'G#', isBlack: true },
  { note: 'A', isBlack: false },
  { note: 'A#', isBlack: true },
  { note: 'B', isBlack: false },
];

export function generateTwoOctaveKeys(baseOctave = 3) {
  const keys = [];

  for (const n of NOTES_PER_OCTAVE) {
    keys.push({
      pitch: `${n.note
}${baseOctave
}`,
      noteName: n.note,
      octave: baseOctave,
      isBlack: n.isBlack,
      indexInOctave: NOTES_PER_OCTAVE.indexOf(n),
    });
  }

  for (const n of NOTES_PER_OCTAVE) {
    keys.push({
      pitch: `${n.note
}${baseOctave + 1
}`,
      noteName: n.note,
      octave: baseOctave + 1,
      isBlack: n.isBlack,
      indexInOctave: NOTES_PER_OCTAVE.indexOf(n),
    });
  }

  keys.push({
    pitch: `C${baseOctave + 2
}`,
    noteName: 'C',
    octave: baseOctave + 2,
    isBlack: false,
    indexInOctave: 0,
  });

  return keys;
}

export const DUAL_ROW_KEYBOARD_MAPPINGS = {

  'z': 0,
  'x': 2,
  'c': 4,
  'v': 5,
  'b': 7,
  'n': 9,
  'm': 11,

  's': 1,
  'd': 3,
  'g': 6,
  'h': 8,
  'j': 10,

  'q': 12,
  'w': 14,
  'e': 16,
  'r': 17,
  't': 19,
  'y': 21,
  'u': 23,
  'i': 24,

  '2': 13,
  '3': 15,
  '5': 18,
  '6': 20,
  '7': 22,
};

export const DAW_ROW_KEYBOARD_MAPPINGS = {
  'a': 0,
  'w': 1,
  's': 2,
  'e': 3,
  'd': 4,
  'f': 5,
  't': 6,
  'g': 7,
  'y': 8,
  'h': 9,
  'u': 10,
  'j': 11,

  'k': 12,
  'o': 13,
  'l': 14,
  'p': 15,
  ';': 16,
  "'": 17,
  ']': 18,
};

export function getKeyShortcutBadge(index, layout = 'dual') {
  const map = layout === 'dual' ? DUAL_ROW_KEYBOARD_MAPPINGS : DAW_ROW_KEYBOARD_MAPPINGS;
  for (const [keyChar, keyIdx] of Object.entries(map)) {
    if (keyIdx === index) {
      return keyChar.toUpperCase();
    }
  }
  return '';
}

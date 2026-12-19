// Definition of a 2-octave piano range (24 semitones + 1 high tonic = 25 keys)
// Standard base octave starts at 3 (C3 to C5)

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

/**
 * Generate 2-octave note list given starting octave (e.g. 3 -> C3 to C5)
 */
export function generateTwoOctaveKeys(baseOctave = 3) {
  const keys = [];
  
  // Octave 1
  for (const n of NOTES_PER_OCTAVE) {
    keys.push({
      pitch: `${n.note}${baseOctave}`,
      noteName: n.note,
      octave: baseOctave,
      isBlack: n.isBlack,
      indexInOctave: NOTES_PER_OCTAVE.indexOf(n),
    });
  }

  // Octave 2
  for (const n of NOTES_PER_OCTAVE) {
    keys.push({
      pitch: `${n.note}${baseOctave + 1}`,
      noteName: n.note,
      octave: baseOctave + 1,
      isBlack: n.isBlack,
      indexInOctave: NOTES_PER_OCTAVE.indexOf(n),
    });
  }

  // High C (tonic top key)
  keys.push({
    pitch: `C${baseOctave + 2}`,
    noteName: 'C',
    octave: baseOctave + 2,
    isBlack: false,
    indexInOctave: 0,
  });

  return keys;
}

/**
 * Keyboard Layout Mode 1: "Dual-Row / Tracker" Layout
 * Row 1 (Lower Octave):
 *   White keys: Z, X, C, V, B, N, M
 *   Black keys: S, D, G, H, J
 * Row 2 (Upper Octave):
 *   White keys: Q, W, E, R, T, Y, U, I (High C)
 *   Black keys: 2, 3, 5, 6, 7
 */
export const DUAL_ROW_KEYBOARD_MAPPINGS = {
  // Octave 1 (White)
  'z': 0,  // C
  'x': 2,  // D
  'c': 4,  // E
  'v': 5,  // F
  'b': 7,  // G
  'n': 9,  // A
  'm': 11, // B
  
  // Octave 1 (Black)
  's': 1,  // C#
  'd': 3,  // D#
  'g': 6,  // F#
  'h': 8,  // G#
  'j': 10, // A#

  // Octave 2 (White)
  'q': 12, // C
  'w': 14, // D
  'e': 16, // E
  'r': 17, // F
  't': 19, // G
  'y': 21, // A
  'u': 23, // B
  'i': 24, // High C

  // Octave 2 (Black)
  '2': 13, // C#
  '3': 15, // D#
  '5': 18, // F#
  '6': 20, // G#
  '7': 22, // A#
};

/**
 * Keyboard Layout Mode 2: "Continuous DAW Home-Row" Layout
 * A, W, S, E, D, F, T, G, Y, H, U, J, K, O, L, P, ;, ' etc.
 */
export const DAW_ROW_KEYBOARD_MAPPINGS = {
  'a': 0,  // C
  'w': 1,  // C#
  's': 2,  // D
  'e': 3,  // D#
  'd': 4,  // E
  'f': 5,  // F
  't': 6,  // F#
  'g': 7,  // G
  'y': 8,  // G#
  'h': 9,  // A
  'u': 10, // A#
  'j': 11, // B

  'k': 12, // C
  'o': 13, // C#
  'l': 14, // D
  'p': 15, // D#
  ';': 16, // E
  "'": 17, // F
  ']': 18, // F#
};

/**
 * Get human badge for given key index based on layout
 */
export function getKeyShortcutBadge(index, layout = 'dual') {
  const map = layout === 'dual' ? DUAL_ROW_KEYBOARD_MAPPINGS : DAW_ROW_KEYBOARD_MAPPINGS;
  for (const [keyChar, keyIdx] of Object.entries(map)) {
    if (keyIdx === index) {
      return keyChar.toUpperCase();
    }
  }
  return '';
}


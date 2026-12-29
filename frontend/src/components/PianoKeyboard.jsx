import React, { useState, useEffect, useRef, useMemo } from 'react';
import PianoKey from './PianoKey';
import {
  generateTwoOctaveKeys,
  getKeyShortcutBadge,
  DUAL_ROW_KEYBOARD_MAPPINGS,
} from '../audio/constants';
import { ChevronLeft, ChevronRight, Music, Radio } from 'lucide-react';

const CODE_TO_KEY = {
  KeyZ: 'z',
  KeyX: 'x',
  KeyC: 'c',
  KeyV: 'v',
  KeyB: 'b',
  KeyN: 'n',
  KeyM: 'm',
  KeyS: 's',
  KeyD: 'd',
  KeyG: 'g',
  KeyH: 'h',
  KeyJ: 'j',
  KeyQ: 'q',
  KeyW: 'w',
  KeyE: 'e',
  KeyR: 'r',
  KeyT: 't',
  KeyY: 'y',
  KeyU: 'u',
  KeyI: 'i',
  Digit2: '2',
  Digit3: '3',
  Digit5: '5',
  Digit6: '6',
  Digit7: '7',
};

export default function PianoKeyboard({
  baseOctave = 3,
  setBaseOctave,
  activeLocalNotes,
  activePeerNotes,
  onNoteDown,
  onNoteUp,
  isCallActive = false,
  consultationMode = false,
  onToggleConsultationMode,
}) {
  const containerRef = useRef(null);
  const [whiteKeyWidth, setWhiteKeyWidth] = useState(48);

  const pressedKeysRef = useRef(new Map());

  const allKeys = useMemo(() => generateTwoOctaveKeys(baseOctave), [baseOctave]);

  const whiteKeys = useMemo(() => allKeys.filter((k) => !k.isBlack), [allKeys]);
  const blackKeys = useMemo(() => allKeys.filter((k) => k.isBlack), [allKeys]);

  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        const firstWhiteKey = containerRef.current.querySelector('[aria-label^="Biały klawisz"]');
        if (firstWhiteKey) {
          setWhiteKeyWidth(firstWhiteKey.getBoundingClientRect().width);
        }
      }
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, [allKeys]);

  const blackKeyOffsets = useMemo(() => {
    const offsets = {};
    const blackWidth = 28;

    const slotMapping = {
      'C#': 1,
      'D#': 2,
      'F#': 4,
      'G#': 5,
      'A#': 6,
    };

    blackKeys.forEach((bk) => {
      const isSecondOctave = bk.octave === baseOctave + 1;
      const baseSlot = slotMapping[bk.noteName];
      const slot = isSecondOctave ? baseSlot + 7 : baseSlot;
      const offset = slot * whiteKeyWidth - blackWidth / 2;
      offsets[bk.pitch] = offset;
    });

    return offsets;
  }, [blackKeys, baseOctave, whiteKeyWidth]);

  useEffect(() => {
    const resolveKeyChar = (e) => {
      const rawKey = (e.key || '').toLowerCase();
      if (DUAL_ROW_KEYBOARD_MAPPINGS[rawKey] !== undefined) {
        return rawKey;
      }
      if (CODE_TO_KEY[e.code]) {
        return CODE_TO_KEY[e.code];
      }
      return rawKey;
    };

    const handleKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const key = resolveKeyChar(e);

      if (key === '[') {
        setBaseOctave((prev) => Math.max(1, prev - 1));
        return;
      }
      if (key === ']') {
        setBaseOctave((prev) => Math.min(6, prev + 1));
        return;
      }

      if (e.repeat || pressedKeysRef.current.has(key)) return;

      const keyIndex = DUAL_ROW_KEYBOARD_MAPPINGS[key];
      if (keyIndex !== undefined && keyIndex < allKeys.length) {
        e.preventDefault();
        const targetPitch = allKeys[keyIndex].pitch;
        pressedKeysRef.current.set(key, targetPitch);
        onNoteDown(targetPitch);
      }
    };

    const handleKeyUp = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      const key = resolveKeyChar(e);

      if (pressedKeysRef.current.has(key)) {
        const playedPitch = pressedKeysRef.current.get(key);
        pressedKeysRef.current.delete(key);
        e.preventDefault();
        onNoteUp(playedPitch);
      }
    };

    const handleBlur = () => {
      pressedKeysRef.current.forEach((pitch) => {
        onNoteUp(pitch);
      });
      pressedKeysRef.current.clear();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [allKeys, onNoteDown, onNoteUp, setBaseOctave]);

  return (
    <div className="w-full flex flex-col items-center select-none">
      <div className="w-fit max-w-full">

        <div className="w-full flex items-center justify-between flex-wrap px-4 py-2 bg-slate-900 border border-b-0 border-slate-800 rounded-t-2xl gap-3 text-xs">

          <div className="flex items-center gap-2">
            <span className="text-slate-400 font-semibold uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <Music className="w-3.5 h-3.5 text-amber-400" /> Oktawa:
            </span>
            <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-0.5 shadow-inner">
              <button
                type="button"
                onClick={() => setBaseOctave((prev) => Math.max(1, prev - 1))}
                disabled={baseOctave <= 1}
                className="p-1 hover:bg-slate-800 disabled:opacity-30 rounded text-slate-300 cursor-pointer transition-colors"
                title="Niższa oktawa (klawisz [)"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-mono font-bold px-2.5 text-amber-400 text-xs">
                C{baseOctave} — C{baseOctave + 2}
              </span>
              <button
                type="button"
                onClick={() => setBaseOctave((prev) => Math.min(6, prev + 1))}
                disabled={baseOctave >= 6}
                className="p-1 hover:bg-slate-800 disabled:opacity-30 rounded text-slate-300 cursor-pointer transition-colors"
                title="Wyższa oktawa (klawisz ])"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {onToggleConsultationMode && (
            <button
              type="button"
              disabled={!isCallActive}
              onClick={(e) => {
                onToggleConsultationMode();
                e.currentTarget.blur();
              }}
              title={
                isCallActive
                  ? consultationMode
                    ? 'Wyłącz Tryb konsultacji'
                    : 'Włącz Tryb konsultacji'
                  : 'Dostępne dopiero podczas aktywnej rozmowy nauczyciela ze studentem'
              }
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-[11px] font-bold transition-all ${
                !isCallActive
                  ? 'bg-slate-950/60 border-slate-800 text-slate-500 opacity-50 cursor-not-allowed'
                  : consultationMode
                  ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300 hover:bg-emerald-500/30 cursor-pointer shadow-sm shadow-emerald-500/20'
                  : 'bg-slate-950 border-amber-500/40 text-amber-400 hover:bg-slate-800 cursor-pointer'
              }`}
            >
              <Radio className={`w-3.5 h-3.5 ${consultationMode && isCallActive ? 'animate-pulse text-emerald-400' : ''}`} />
              <span>Tryb konsultacji</span>
              {consultationMode && isCallActive && (
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
              )}
            </button>
          )}
        </div>

        <div className="w-full piano-wood-casing p-3 sm:p-4 rounded-b-2xl border border-slate-800 shadow-2xl relative overflow-x-auto pb-5">
          <div className="w-max mx-auto">

            <div className="felt-strip w-full h-[9px] rounded-t-sm mb-0 relative shadow-inner">
              <div className="absolute inset-0 bg-gradient-to-r from-red-950 via-transparent to-red-950 opacity-40 pointer-events-none" />
            </div>

            <div
              ref={containerRef}
              className="relative flex bg-slate-950 p-1.5 pt-0 rounded-b-lg shadow-inner"
            >

              {whiteKeys.map((k) => {
                const keyGlobalIndex = allKeys.findIndex((item) => item.pitch === k.pitch);
                const badge = getKeyShortcutBadge(keyGlobalIndex, 'dual');
                return (
                  <PianoKey
                    key={k.pitch}
                    pitch={k.pitch}
                    noteName={k.noteName}
                    octave={k.octave}
                    isBlack={false}
                    shortcutBadge={badge}
                    isPressedLocally={activeLocalNotes.has(k.pitch)}
                    isPressedByPeer={activePeerNotes.has(k.pitch)}
                    onNoteDown={onNoteDown}
                    onNoteUp={onNoteUp}
                  />
                );
              })}

              {blackKeys.map((k) => {
                const keyGlobalIndex = allKeys.findIndex((item) => item.pitch === k.pitch);
                const badge = getKeyShortcutBadge(keyGlobalIndex, 'dual');
                const offset = blackKeyOffsets[k.pitch] || 0;
                return (
                  <PianoKey
                    key={k.pitch}
                    pitch={k.pitch}
                    noteName={k.noteName}
                    octave={k.octave}
                    isBlack={true}
                    blackOffsetLeft={offset + 6}
                    shortcutBadge={badge}
                    isPressedLocally={activeLocalNotes.has(k.pitch)}
                    isPressedByPeer={activePeerNotes.has(k.pitch)}
                    onNoteDown={onNoteDown}
                    onNoteUp={onNoteUp}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import React from 'react';

export default function PianoKey({
  pitch,
  noteName,
  octave,
  isBlack,
  shortcutBadge,
  isPressedLocally,
  isPressedByPeer,
  onNoteDown,
  onNoteUp,
  blackOffsetLeft,
}) {
  const isPressed = isPressedLocally || isPressedByPeer;

  const handlePointerDown = (e) => {
    e.preventDefault();
    onNoteDown(pitch);
  };

  const handlePointerUp = (e) => {
    e.preventDefault();
    onNoteUp(pitch);
  };

  const handlePointerEnter = (e) => {
    // Allows glissando / dragging across keys with mouse down
    if (e.buttons === 1) {
      onNoteDown(pitch);
    }
  };

  const handlePointerLeave = (e) => {
    if (isPressedLocally) {
      onNoteUp(pitch);
    }
  };

  if (isBlack) {
    return (
      <button
        type="button"
        data-pitch={pitch}
        aria-label={`Black key ${pitch}`}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        style={{ left: `${blackOffsetLeft}px` }}
        className={`absolute top-0 w-[26px] sm:w-[28px] h-[125px] sm:h-[136px] z-20 rounded-b-md select-none transition-all duration-75 cursor-pointer flex flex-col justify-end items-center pb-2 ${
          isPressedLocally
            ? 'bg-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.8)] translate-y-[2px]'
            : isPressedByPeer
            ? 'bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.8)] translate-y-[2px]'
            : 'bg-gradient-to-b from-slate-700 via-slate-800 to-slate-950 shadow-[2px_5px_8px_rgba(0,0,0,0.8),inset_0_1px_1px_rgba(255,255,255,0.2)] hover:from-slate-600 hover:to-slate-900'
        }`}
      >
        <span className={`text-[9px] font-bold tracking-tighter ${isPressed ? 'text-black' : 'text-slate-300'}`}>
          {noteName}
        </span>
        {shortcutBadge && (
          <span
            className={`text-[9px] font-mono font-bold mt-0.5 px-1 rounded ${
              isPressed
                ? 'bg-black/30 text-black'
                : 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
            }`}
          >
            {shortcutBadge}
          </span>
        )}
      </button>
    );
  }

  // White Key
  return (
    <button
      type="button"
      data-pitch={pitch}
      aria-label={`White key ${pitch}`}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      className={`relative w-[40px] sm:w-[46px] md:w-[48px] h-[195px] sm:h-[215px] md:h-[225px] rounded-b-md select-none transition-all duration-75 cursor-pointer flex flex-col justify-end items-center pb-3 border-x border-slate-300/80 ${
        isPressedLocally
          ? 'bg-gradient-to-b from-amber-200 via-amber-300 to-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.6)] translate-y-[3px]'
          : isPressedByPeer
          ? 'bg-gradient-to-b from-emerald-200 via-emerald-300 to-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.6)] translate-y-[3px]'
          : 'bg-gradient-to-b from-white via-slate-50 to-slate-200 shadow-[0_6px_8px_rgba(0,0,0,0.35),inset_0_2px_0_#ffffff] hover:from-slate-100 hover:to-slate-300 active:translate-y-[2px]'
      }`}
    >
      <span className={`text-[11px] font-semibold tracking-wide ${isPressed ? 'text-black' : 'text-slate-700'}`}>
        {pitch}
      </span>
      {shortcutBadge && (
        <span
          className={`text-[10px] font-mono font-bold mt-1 px-1.5 py-0.5 rounded shadow-sm ${
            isPressed
              ? 'bg-black/20 text-black'
              : 'bg-slate-800 text-amber-400 border border-slate-700'
          }`}
        >
          {shortcutBadge}
        </span>
      )}
    </button>
  );
}


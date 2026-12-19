import React from 'react';
import { X, Keyboard, Command } from 'lucide-react';

export default function KeyboardShortcutsModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-slate-900 border border-slate-700 w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950">
          <div className="flex items-center gap-2">
            <Keyboard className="w-5 h-5 text-amber-400" />
            <h2 className="text-base font-bold text-white">
              Computer Keyboard Controls & Layout
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 hover:bg-slate-800 text-slate-400 hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4 text-xs">
          
          {/* Dual Row Mode */}
          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
            <div className="font-bold text-amber-400 flex items-center justify-between">
              <span>Dual-Row Tracker Mode (Recommended)</span>
              <span className="text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded">Active Default</span>
            </div>
            <p className="text-slate-400">
              Allows both hands to play comfortably across both octaves without crossing:
            </p>

            <div className="space-y-2 mt-2">
              <div>
                <span className="text-[11px] font-semibold text-slate-300">Lower Octave (Octave 1):</span>
                <div className="flex flex-wrap gap-1 mt-1 font-mono text-[11px]">
                  <span className="px-2 py-1 bg-slate-800 text-amber-400 rounded border border-slate-700">Z (C)</span>
                  <span className="px-2 py-1 bg-slate-900 text-amber-300 rounded border border-slate-700">S (C#)</span>
                  <span className="px-2 py-1 bg-slate-800 text-amber-400 rounded border border-slate-700">X (D)</span>
                  <span className="px-2 py-1 bg-slate-900 text-amber-300 rounded border border-slate-700">D (D#)</span>
                  <span className="px-2 py-1 bg-slate-800 text-amber-400 rounded border border-slate-700">C (E)</span>
                  <span className="px-2 py-1 bg-slate-800 text-amber-400 rounded border border-slate-700">V (F)</span>
                  <span className="px-2 py-1 bg-slate-900 text-amber-300 rounded border border-slate-700">G (F#)</span>
                  <span className="px-2 py-1 bg-slate-800 text-amber-400 rounded border border-slate-700">B (G)</span>
                  <span className="px-2 py-1 bg-slate-900 text-amber-300 rounded border border-slate-700">H (G#)</span>
                  <span className="px-2 py-1 bg-slate-800 text-amber-400 rounded border border-slate-700">N (A)</span>
                  <span className="px-2 py-1 bg-slate-900 text-amber-300 rounded border border-slate-700">J (A#)</span>
                  <span className="px-2 py-1 bg-slate-800 text-amber-400 rounded border border-slate-700">M (B)</span>
                </div>
              </div>

              <div>
                <span className="text-[11px] font-semibold text-slate-300">Upper Octave (Octave 2):</span>
                <div className="flex flex-wrap gap-1 mt-1 font-mono text-[11px]">
                  <span className="px-2 py-1 bg-slate-800 text-cyan-400 rounded border border-slate-700">Q (C)</span>
                  <span className="px-2 py-1 bg-slate-900 text-cyan-300 rounded border border-slate-700">2 (C#)</span>
                  <span className="px-2 py-1 bg-slate-800 text-cyan-400 rounded border border-slate-700">W (D)</span>
                  <span className="px-2 py-1 bg-slate-900 text-cyan-300 rounded border border-slate-700">3 (D#)</span>
                  <span className="px-2 py-1 bg-slate-800 text-cyan-400 rounded border border-slate-700">E (E)</span>
                  <span className="px-2 py-1 bg-slate-800 text-cyan-400 rounded border border-slate-700">R (F)</span>
                  <span className="px-2 py-1 bg-slate-900 text-cyan-300 rounded border border-slate-700">5 (F#)</span>
                  <span className="px-2 py-1 bg-slate-800 text-cyan-400 rounded border border-slate-700">T (G)</span>
                  <span className="px-2 py-1 bg-slate-900 text-cyan-300 rounded border border-slate-700">6 (G#)</span>
                  <span className="px-2 py-1 bg-slate-800 text-cyan-400 rounded border border-slate-700">Y (A)</span>
                  <span className="px-2 py-1 bg-slate-900 text-cyan-300 rounded border border-slate-700">7 (A#)</span>
                  <span className="px-2 py-1 bg-slate-800 text-cyan-400 rounded border border-slate-700">U (B)</span>
                  <span className="px-2 py-1 bg-slate-800 text-amber-300 rounded border border-slate-700">I (High C)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Functional Hotkeys */}
          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
            <span className="font-bold text-slate-300 block">Expressive & Performance Hotkeys:</span>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="flex items-center gap-2">
                <kbd className="px-2 py-1 bg-slate-800 font-mono text-amber-400 rounded border border-slate-700">Space</kbd>
                <span className="text-slate-400">Toggle Sustain Pedal</span>
              </div>
              <div className="flex items-center gap-2">
                <kbd className="px-2 py-1 bg-slate-800 font-mono text-amber-400 rounded border border-slate-700">[</kbd>
                <kbd className="px-2 py-1 bg-slate-800 font-mono text-amber-400 rounded border border-slate-700">]</kbd>
                <span className="text-slate-400">Transpose Octave Down / Up</span>
              </div>
            </div>
          </div>

        </div>

        <div className="px-6 py-3 border-t border-slate-800 bg-slate-950 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg cursor-pointer"
          >
            Got It!
          </button>
        </div>

      </div>
    </div>
  );
}


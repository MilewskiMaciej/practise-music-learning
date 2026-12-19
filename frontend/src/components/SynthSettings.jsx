import React, { useState, useEffect } from 'react';
import { Sliders, Sparkles, VolumeX, Save, Check } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';

export default function SynthSettings({
  currentPreset,
  setCurrentPreset,
  adsr,
  setAdsr,
}) {
  const [presets, setPresets] = useState([
    { name: 'Concert Grand', desc: 'Warm acoustic piano' },
    { name: 'Electric Rhodes', desc: 'Vintage FM electric piano' },
    { name: '80s Analog Poly', desc: 'Warm saw polyphonic synth' },
    { name: 'Celestial Pluck', desc: 'Percussive ambient pluck' },
    { name: 'Deep Organ', desc: 'Rotary jazz drawbar organ' },
  ]);

  const [customName, setCustomName] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Fetch presets from Django backend if available
  useEffect(() => {
    fetch('/api/presets/')
      .then(res => res.ok ? res.json() : [])
      .then(data => {
        if (data && data.length > 0) {
          setPresets(data);
        }
      })
      .catch(() => {});
  }, []);

  const handleSelectPreset = (presetName) => {
    setCurrentPreset(presetName);
    soundEngine.buildSynth(presetName);

    // Update ADSR display to typical preset values
    if (presetName === 'Electric Rhodes') {
      setAdsr({ attack: 0.01, decay: 1.8, sustain: 0.35, release: 1.5 });
    } else if (presetName === '80s Analog Poly') {
      setAdsr({ attack: 0.04, decay: 0.8, sustain: 0.65, release: 1.8 });
    } else if (presetName === 'Celestial Pluck') {
      setAdsr({ attack: 0.001, decay: 0.5, sustain: 0.1, release: 0.7 });
    } else if (presetName === 'Deep Organ') {
      setAdsr({ attack: 0.01, decay: 0.2, sustain: 0.95, release: 0.2 });
    } else {
      setAdsr({ attack: 0.005, decay: 1.4, sustain: 0.25, release: 1.2 });
    }
  };

  const handleAdsrChange = (param, val) => {
    const updated = { ...adsr, [param]: parseFloat(val) };
    setAdsr(updated);
    soundEngine.setADSR(updated);
  };

  const handleSaveCustomPreset = async (e) => {
    e.preventDefault();
    if (!customName.trim()) return;

    const payload = {
      name: customName.trim(),
      description: 'Custom user preset',
      synth_type: 'PolySynth',
      oscillator_type: 'triangle',
      attack: adsr.attack,
      decay: adsr.decay,
      sustain: adsr.sustain,
      release: adsr.release,
    };

    try {
      const res = await fetch('/api/presets/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const saved = await res.json();
        setPresets(prev => [...prev, saved]);
        setCurrentPreset(saved.name);
        setCustomName('');
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2500);
      }
    } catch (err) {}
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-xl">
      <div className="flex items-center justify-between mb-3 border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <h3 className="text-sm font-bold tracking-wide uppercase text-slate-200">
            Synthesizer Engine & ADSR Envelopes
          </h3>
        </div>
      </div>

      {/* Preset Selector Badges */}
      <div className="mb-4">
        <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-2">
          Sound Timbre Presets:
        </label>
        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => handleSelectPreset(p.name)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all border ${
                currentPreset === p.name
                  ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.4)]'
                  : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* ADSR Sliders with Visual Curve */}
      <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 mb-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            ADSR Envelope Generator
          </span>
          <span className="text-[10px] font-mono text-amber-400">
            A:{adsr.attack}s | D:{adsr.decay}s | S:{Math.round(adsr.sustain * 100)}% | R:{adsr.release}s
          </span>
        </div>

        {/* Visual ADSR Envelope SVG */}
        <div className="w-full h-14 bg-slate-900 rounded border border-slate-800 mb-3 overflow-hidden flex items-center justify-center p-1">
          <svg viewBox="0 0 200 50" className="w-full h-full stroke-amber-400 fill-amber-400/10">
            <polyline
              points={`
                0,50 
                ${Math.min(35, adsr.attack * 40)},5 
                ${Math.min(75, 35 + adsr.decay * 25)},${50 - adsr.sustain * 45} 
                140,${50 - adsr.sustain * 45} 
                ${Math.min(200, 140 + adsr.release * 20)},50
              `}
              strokeWidth="2"
            />
          </svg>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          {/* Attack */}
          <div>
            <div className="flex justify-between text-[11px] text-slate-400 mb-1">
              <span>Attack</span>
              <span className="font-mono text-amber-400">{adsr.attack}s</span>
            </div>
            <input
              type="range"
              min="0.001"
              max="1.5"
              step="0.01"
              value={adsr.attack}
              onChange={(e) => handleAdsrChange('attack', e.target.value)}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          {/* Decay */}
          <div>
            <div className="flex justify-between text-[11px] text-slate-400 mb-1">
              <span>Decay</span>
              <span className="font-mono text-cyan-400">{adsr.decay}s</span>
            </div>
            <input
              type="range"
              min="0.1"
              max="3.0"
              step="0.05"
              value={adsr.decay}
              onChange={(e) => handleAdsrChange('decay', e.target.value)}
              className="w-full accent-cyan-500 cursor-pointer"
            />
          </div>

          {/* Sustain */}
          <div>
            <div className="flex justify-between text-[11px] text-slate-400 mb-1">
              <span>Sustain</span>
              <span className="font-mono text-purple-400">{Math.round(adsr.sustain * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.0"
              max="1.0"
              step="0.02"
              value={adsr.sustain}
              onChange={(e) => handleAdsrChange('sustain', e.target.value)}
              className="w-full accent-purple-500 cursor-pointer"
            />
          </div>

          {/* Release */}
          <div>
            <div className="flex justify-between text-[11px] text-slate-400 mb-1">
              <span>Release</span>
              <span className="font-mono text-emerald-400">{adsr.release}s</span>
            </div>
            <input
              type="range"
              min="0.1"
              max="3.5"
              step="0.05"
              value={adsr.release}
              onChange={(e) => handleAdsrChange('release', e.target.value)}
              className="w-full accent-emerald-500 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Save Custom Preset to Django */}
      <form onSubmit={handleSaveCustomPreset} className="flex gap-2 text-xs">
        <input
          type="text"
          placeholder="New Preset Name"
          value={customName}
          onChange={(e) => setCustomName(e.target.value)}
          className="flex-1 bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-400"
        />
        <button
          type="submit"
          className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold px-3 py-1.5 rounded cursor-pointer flex items-center gap-1.5"
        >
          {saveSuccess ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Save className="w-3.5 h-3.5" />}
          <span>Save Preset</span>
        </button>
      </form>
    </div>
  );
}


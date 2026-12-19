import React, { useState } from 'react';
import { X, Copy, Check, Download, Layers, Palette, Maximize, Code } from 'lucide-react';

export default function FigmaInspectorModal({ isOpen, onClose }) {
  const [copiedTokens, setCopiedTokens] = useState(false);
  const [activeTab, setActiveTab] = useState('tokens'); // 'tokens' | 'geometry' | 'svg'

  if (!isOpen) return null;

  const designTokensSample = {
    "$schema": "https://design-tokens.github.io/community-group/format/",
    "piano": {
      "octaves": { "value": 2 },
      "whiteKey": {
        "width": "48px",
        "height": "220px",
        "borderRadius": "0 0 6px 6px",
        "surface": "linear-gradient(180deg, #FFFFFF 0%, #E2E8F0 100%)",
        "activeGlow": "#FEF08A"
      },
      "blackKey": {
        "width": "28px",
        "height": "136px",
        "borderRadius": "0 0 4px 4px",
        "surface": "linear-gradient(180deg, #334155 0%, #0F172A 100%)",
        "activeGlow": "#EAB308"
      },
      "chassis": {
        "woodGradient": "linear-gradient(180deg, #1F1B24 0%, #121016 100%)",
        "feltStrip": "#DC2626"
      },
      "webrtc": {
        "peerGlow": "#10B981"
      }
    }
  };

  const handleCopyTokens = () => {
    navigator.clipboard.writeText(JSON.stringify(designTokensSample, null, 2));
    setCopiedTokens(true);
    setTimeout(() => setCopiedTokens(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-slate-900 border border-slate-700 w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950">
          <div className="flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                Figma Design System & Token Studio
              </h2>
              <p className="text-xs text-slate-400">
                Design specifications, atomic hierarchy, and vector assets for thesis documentation
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-800 bg-slate-900/60 px-6 gap-4 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('tokens')}
            className={`py-3 border-b-2 cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'tokens' ? 'border-amber-400 text-amber-400' : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Palette className="w-4 h-4" /> Design Tokens (JSON)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('geometry')}
            className={`py-3 border-b-2 cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'geometry' ? 'border-amber-400 text-amber-400' : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Maximize className="w-4 h-4" /> 2-Octave Physical Specs
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('svg')}
            className={`py-3 border-b-2 cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'svg' ? 'border-amber-400 text-amber-400' : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Code className="w-4 h-4" /> Figma Vector SVG
          </button>
        </div>

        {/* Body Content */}
        <div className="p-6 overflow-y-auto space-y-4 text-xs">
          {activeTab === 'tokens' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-slate-300 font-semibold">
                  W3C / Tokens Studio for Figma Format:
                </span>
                <button
                  type="button"
                  onClick={handleCopyTokens}
                  className="flex items-center gap-1 bg-amber-500 hover:bg-amber-400 text-black font-bold px-3 py-1.5 rounded cursor-pointer transition-colors shadow"
                >
                  {copiedTokens ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedTokens ? 'Tokens Copied!' : 'Copy Tokens JSON'}</span>
                </button>
              </div>

              <pre className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-amber-300 font-mono text-[11px] overflow-x-auto leading-relaxed">
                {JSON.stringify(designTokensSample, null, 2)}
              </pre>
            </div>
          )}

          {activeTab === 'geometry' && (
            <div className="space-y-3">
              <p className="text-slate-300">
                Classical acoustic grand piano key proportions mapped to modern 8pt responsive design grid:
              </p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                  <div className="font-bold text-amber-400 mb-2 flex items-center gap-2">
                    <span className="w-3 h-3 rounded bg-white inline-block border border-slate-400" />
                    White Key (Ivory Specs)
                  </div>
                  <ul className="space-y-1 text-slate-400 font-mono text-[11px]">
                    <li>• Width: 48px (fluid 40-48px)</li>
                    <li>• Height: 220px (4.5 : 1 ratio)</li>
                    <li>• Radius: 0 0 6px 6px</li>
                    <li>• Default: #FFFFFF to #E2E8F0</li>
                    <li>• Pressed: #FEF08A (Stage light glow)</li>
                    <li>• Peer Pressed: #6EE7B7 (Emerald WebRTC)</li>
                  </ul>
                </div>

                <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                  <div className="font-bold text-amber-400 mb-2 flex items-center gap-2">
                    <span className="w-3 h-3 rounded bg-slate-900 inline-block border border-slate-700" />
                    Black Key (Ebony Specs)
                  </div>
                  <ul className="space-y-1 text-slate-400 font-mono text-[11px]">
                    <li>• Width: 28px (~58% white key width)</li>
                    <li>• Height: 136px (~62% white key height)</li>
                    <li>• Radius: 0 0 4px 4px</li>
                    <li>• Default: #1E293B to #0F172A</li>
                    <li>• Pressed: #EAB308 (Golden amber)</li>
                    <li>• Peer Pressed: #10B981 (Neon emerald)</li>
                  </ul>
                </div>
              </div>

              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-[11px] text-slate-400">
                <strong className="text-slate-200">Acoustic Felt Cushion Rail:</strong> 8px height, gradient `#DC2626` to `#991B1B`. Positioned at key pivot line to mimic mechanical acoustic hammer dampers.
              </div>
            </div>
          )}

          {activeTab === 'svg' && (
            <div className="space-y-3">
              <p className="text-slate-300">
                The 2-octave keyboard is available as a vector component ready to drag directly into Figma:
              </p>
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex flex-col items-center gap-3">
                <div className="w-full h-32 flex items-center justify-center bg-slate-900/60 rounded-lg border border-slate-800 overflow-hidden">
                  <img src="/piano-keyboard.svg" alt="Figma Piano Vector" className="max-h-full object-contain" />
                </div>
                <a
                  href="/piano-keyboard.svg"
                  download="piano-keyboard-figma.svg"
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2 rounded-lg flex items-center gap-2 shadow cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Figma Vector (.SVG)</span>
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-800 bg-slate-950 flex justify-between items-center text-xs text-slate-500">
          <span>Design Tokens Spec: v1.0.0</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
}


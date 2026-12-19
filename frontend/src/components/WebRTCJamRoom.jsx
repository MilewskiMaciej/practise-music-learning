import React, { useState } from 'react';
import { Users, Wifi, Copy, Check, Radio, Bot, Play, Square, MessageSquare } from 'lucide-react';

export default function WebRTCJamRoom({
  peerManager,
  connectionStatus,
  roomCode,
  setRoomCode,
  isDemoPeerActive,
  setIsDemoPeerActive,
  baseOctave,
}) {
  const [inputCode, setInputCode] = useState('');
  const [userName, setUserName] = useState('Pianist');
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [chatLog, setChatLog] = useState([]);
  const [chatInput, setChatInput] = useState('');

  const handleCreateRoom = async () => {
    setErrorMsg('');
    try {
      const code = await peerManager.createRoom(userName);
      setRoomCode(code);
    } catch (e) {
      setErrorMsg('Failed to create room: ' + e.message);
    }
  };

  const handleJoinRoom = async () => {
    if (!inputCode.trim()) return;
    setErrorMsg('');
    try {
      const code = await peerManager.joinRoom(inputCode, userName);
      setRoomCode(code);
    } catch (e) {
      setErrorMsg('Failed to join room: ' + e.message);
    }
  };

  const handleCopyCode = () => {
    if (!roomCode) return;
    navigator.clipboard.writeText(roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleVirtualPeer = () => {
    if (isDemoPeerActive) {
      peerManager.stopDemoPeer();
      setIsDemoPeerActive(false);
    } else {
      peerManager.startDemoPeer(baseOctave);
      setIsDemoPeerActive(true);
      setRoomCode('DEMO-AI-PARTNER');
    }
  };

  const handleDisconnect = () => {
    peerManager.cleanup();
    setRoomCode('');
    setIsDemoPeerActive(false);
  };

  const handleSendChat = (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    peerManager.broadcastMessage(chatInput);
    setChatLog(prev => [...prev, { sender: 'You', text: chatInput }]);
    setChatInput('');
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-xl">
      <div className="flex items-center justify-between mb-3 border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
          <h3 className="text-sm font-bold tracking-wide uppercase text-slate-200">
            WebRTC Collaborative Jam Room
          </h3>
        </div>
        
        {/* Live Status Pill */}
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
              connectionStatus === 'connected'
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                : connectionStatus === 'connecting'
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                : 'bg-slate-800 text-slate-400 border border-slate-700'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                connectionStatus === 'connected'
                  ? 'bg-emerald-400 animate-ping'
                  : connectionStatus === 'connecting'
                  ? 'bg-amber-400 animate-pulse'
                  : 'bg-slate-500'
              }`}
            />
            {connectionStatus.toUpperCase()}
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-3 text-xs bg-red-950/70 border border-red-800 text-red-300 p-2 rounded">
          {errorMsg}
        </div>
      )}

      {/* Main Connection Controls */}
      {connectionStatus === 'disconnected' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          
          {/* Host New Room */}
          <div className="p-3 bg-slate-950/80 rounded-lg border border-slate-800 flex flex-col justify-between gap-2">
            <div>
              <span className="font-bold text-slate-300 block mb-1">Host a Session</span>
              <p className="text-slate-400 text-[11px]">
                Create a real-time room to let other musicians play together on your 2-octave piano.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCreateRoom}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-1.5 px-3 rounded cursor-pointer transition-colors shadow flex items-center justify-center gap-1.5"
            >
              <Users className="w-3.5 h-3.5" /> Create Room Code
            </button>
          </div>

          {/* Join Existing Room */}
          <div className="p-3 bg-slate-950/80 rounded-lg border border-slate-800 flex flex-col justify-between gap-2">
            <div>
              <span className="font-bold text-slate-300 block mb-1">Join Room</span>
              <p className="text-slate-400 text-[11px]">Enter a code shared by your peer:</p>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="JAM-XXXXX"
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                className="flex-1 bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-slate-100 uppercase font-mono font-bold focus:border-amber-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleJoinRoom}
                className="bg-amber-600 hover:bg-amber-500 text-white font-semibold px-3 py-1 rounded cursor-pointer transition-colors shadow"
              >
                Join
              </button>
            </div>
          </div>

        </div>
      ) : (
        /* Connected / In-Room State */
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between bg-slate-950 p-2.5 rounded-lg border border-slate-800 gap-2">
            <div className="flex items-center gap-2">
              <span className="text-slate-400">Active Room:</span>
              <span className="font-mono font-bold text-amber-400 text-sm tracking-wider">
                {roomCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="p-1 hover:bg-slate-800 text-slate-400 hover:text-white rounded cursor-pointer"
                title="Copy Room Code"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>

            <button
              type="button"
              onClick={handleDisconnect}
              className="bg-red-950 hover:bg-red-900 text-red-300 border border-red-800/80 px-2.5 py-1 rounded cursor-pointer font-semibold"
            >
              Leave Room
            </button>
          </div>

          <div className="p-2 bg-emerald-950/20 border border-emerald-900/40 rounded text-emerald-300 text-[11px] flex items-center gap-2">
            <Wifi className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              Real-time WebRTC DataChannel active. Notes played by your peer light up in <strong className="text-emerald-400">emerald green</strong>.
            </span>
          </div>
        </div>
      )}

      {/* Virtual Partner Simulator (Instant Demo for Single User) */}
      <div className="mt-3 pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2 text-slate-400">
          <Bot className="w-4 h-4 text-cyan-400" />
          <span>Solo testing? Experience peer collaboration:</span>
        </div>
        <button
          type="button"
          onClick={toggleVirtualPeer}
          className={`flex items-center gap-1.5 px-3 py-1 rounded font-semibold cursor-pointer border transition-all ${
            isDemoPeerActive
              ? 'bg-cyan-600 text-white border-cyan-400 shadow-[0_0_10px_rgba(6,182,212,0.4)]'
              : 'bg-slate-800 text-cyan-300 border-slate-700 hover:bg-slate-700'
          }`}
        >
          {isDemoPeerActive ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current" />}
          <span>{isDemoPeerActive ? 'Stop Demo Peer' : 'Simulate Jam Partner'}</span>
        </button>
      </div>
    </div>
  );
}


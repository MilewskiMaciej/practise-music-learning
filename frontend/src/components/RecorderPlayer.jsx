import React, { useState, useEffect, useRef } from 'react';
import { 
  Circle, Square, Play, Save, Download, Trash2, 
  Clock, Music, Bell, RefreshCw, CheckCircle2 
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';

export default function RecorderPlayer({
  isRecording,
  setIsRecording,
  recordedEvents,
  setRecordedEvents,
  onPlayNote,
  onReleaseNote,
  currentPreset,
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [recordDuration, setRecordDuration] = useState(0);
  const [title, setTitle] = useState('');
  const [performer, setPerformer] = useState('Pianist');
  const [savedSongs, setSavedSongs] = useState([]);
  const [loadingSongs, setLoadingSongs] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [bpm, setBpm] = useState(120);
  const [metronomeActive, setMetronomeActive] = useState(false);

  const recordTimerRef = useRef(null);
  const playbackTimersRef = useRef([]);

  // Fetch saved recordings from Django backend
  const fetchSavedRecordings = async () => {
    setLoadingSongs(true);
    try {
      const res = await fetch('/api/recordings/');
      if (res.ok) {
        const data = await res.json();
        setSavedSongs(data);
      }
    } catch (e) {
      console.warn('Could not fetch recordings:', e);
    } finally {
      setLoadingSongs(false);
    }
  };

  useEffect(() => {
    fetchSavedRecordings();
  }, []);

  // Timer while recording
  useEffect(() => {
    if (isRecording) {
      const startTime = Date.now();
      recordTimerRef.current = setInterval(() => {
        setRecordDuration((Date.now() - startTime) / 1000);
      }, 100);
    } else {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
    }
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
    };
  }, [isRecording]);

  const toggleRecording = () => {
    if (isRecording) {
      setIsRecording(false);
    } else {
      setRecordedEvents([]);
      setRecordDuration(0);
      setIsRecording(true);
    }
  };

  const toggleMetronome = () => {
    if (metronomeActive) {
      soundEngine.stopMetronome();
      setMetronomeActive(false);
    } else {
      soundEngine.startMetronome(bpm);
      setMetronomeActive(true);
    }
  };

  const handleBpmChange = (newBpm) => {
    setBpm(newBpm);
    if (metronomeActive) {
      soundEngine.startMetronome(newBpm);
    }
  };

  // Playback of recorded note sequence
  const startPlayback = (notesToPlay = recordedEvents) => {
    if (!notesToPlay || notesToPlay.length === 0) return;
    stopPlayback();
    setIsPlaying(true);

    const firstTime = notesToPlay[0].time;
    let maxEndTime = 0;

    notesToPlay.forEach((event) => {
      const delay = (event.time - firstTime) * 1000;
      const duration = (event.duration || 0.4) * 1000;
      const noteEndTime = delay + duration;
      if (noteEndTime > maxEndTime) maxEndTime = noteEndTime;

      // Schedule note down
      const noteOnTimer = setTimeout(() => {
        onPlayNote(event.note, event.velocity || 0.85);
      }, delay);
      playbackTimersRef.current.push(noteOnTimer);

      // Schedule note up
      const noteOffTimer = setTimeout(() => {
        onReleaseNote(event.note);
      }, delay + duration);
      playbackTimersRef.current.push(noteOffTimer);
    });

    // Schedule stop playback
    const finishTimer = setTimeout(() => {
      setIsPlaying(false);
    }, maxEndTime + 200);
    playbackTimersRef.current.push(finishTimer);
  };

  const stopPlayback = () => {
    playbackTimersRef.current.forEach(t => clearTimeout(t));
    playbackTimersRef.current = [];
    setIsPlaying(false);
  };

  // Save recording to PostgreSQL / Django
  const handleSaveRecording = async (e) => {
    e.preventDefault();
    if (!recordedEvents || recordedEvents.length === 0) return;

    const payload = {
      title: title.trim() || 'My Piano Composition',
      performer: performer.trim() || 'Anonymous Pianist',
      preset_name: currentPreset,
      tempo: bpm,
      duration_seconds: recordDuration,
      notes_data: recordedEvents,
    };

    try {
      const res = await fetch('/api/recordings/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setSaveSuccess(true);
        setTitle('');
        fetchSavedRecordings();
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (err) {
      console.error('Failed to save performance:', err);
    }
  };

  const handleDeleteSong = async (id) => {
    try {
      await fetch(`/api/recordings/${id}/`, { method: 'DELETE' });
      setSavedSongs(prev => prev.filter(s => s.id !== id));
    } catch (e) {}
  };

  const downloadJson = (song) => {
    const blob = new Blob([JSON.stringify(song, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${song.title.replace(/\s+/g, '_')}.melody.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-xl">
      <div className="flex items-center justify-between mb-3 border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <Music className="w-4 h-4 text-amber-400" />
          <h3 className="text-sm font-bold tracking-wide uppercase text-slate-200">
            Recorder & Performance Library (PostgreSQL)
          </h3>
        </div>

        {/* Metronome Pill */}
        <div className="flex items-center gap-2 bg-slate-950 px-2 py-1 rounded-md border border-slate-800 text-xs">
          <button
            type="button"
            onClick={toggleMetronome}
            className={`flex items-center gap-1 font-bold px-2 py-0.5 rounded cursor-pointer transition-colors ${
              metronomeActive ? 'bg-amber-500 text-black' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Bell className="w-3 h-3" />
            <span>METRO</span>
          </button>
          <input
            type="number"
            min="50"
            max="240"
            value={bpm}
            onChange={(e) => handleBpmChange(Number(e.target.value))}
            className="w-12 bg-slate-900 text-amber-400 font-mono font-bold text-center rounded border border-slate-700 px-1"
          />
          <span className="text-[10px] text-slate-500">BPM</span>
        </div>
      </div>

      {/* Recording Control Panel */}
      <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleRecording}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md font-bold text-xs cursor-pointer shadow transition-all ${
              isRecording
                ? 'bg-red-600 text-white animate-pulse'
                : 'bg-red-950/60 text-red-300 border border-red-800 hover:bg-red-900'
            }`}
          >
            {isRecording ? <Square className="w-3.5 h-3.5 fill-current" /> : <Circle className="w-3.5 h-3.5 fill-current text-red-500" />}
            <span>{isRecording ? 'Stop Recording' : 'Record'}</span>
          </button>

          <button
            type="button"
            onClick={() => isPlaying ? stopPlayback() : startPlayback()}
            disabled={isRecording || recordedEvents.length === 0}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-bold text-xs cursor-pointer transition-all disabled:opacity-40 ${
              isPlaying
                ? 'bg-amber-500 text-black'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-700'
            }`}
          >
            {isPlaying ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            <span>{isPlaying ? 'Stop' : 'Play Take'}</span>
          </button>
        </div>

        {/* Counter Info */}
        <div className="flex items-center gap-4 text-xs font-mono text-slate-400">
          <div className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-white font-bold">{recordDuration.toFixed(1)}s</span>
          </div>
          <div>
            <span>Notes: </span>
            <strong className="text-amber-400">{recordedEvents.length}</strong>
          </div>
        </div>
      </div>

      {/* Save to PostgreSQL Form */}
      {recordedEvents.length > 0 && !isRecording && (
        <form onSubmit={handleSaveRecording} className="mb-4 p-3 bg-slate-950/60 rounded-lg border border-slate-800 flex flex-wrap gap-2 items-center text-xs">
          <input
            type="text"
            placeholder="Piece Title (e.g. Nocturne in C)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="flex-1 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
          />
          <input
            type="text"
            placeholder="Performer"
            value={performer}
            onChange={(e) => setPerformer(e.target.value)}
            className="w-32 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 rounded cursor-pointer flex items-center gap-1.5 shadow"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save to Database</span>
          </button>
        </form>
      )}

      {saveSuccess && (
        <div className="mb-3 text-xs bg-emerald-950 border border-emerald-800 text-emerald-300 p-2 rounded flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>Performance saved to PostgreSQL database!</span>
        </div>
      )}

      {/* Stored Pieces List */}
      <div>
        <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
          <span className="font-semibold uppercase tracking-wider">Saved Database Performances:</span>
          <button
            type="button"
            onClick={fetchSavedRecordings}
            className="hover:text-amber-400 flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${loadingSongs ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>

        <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1 text-xs">
          {savedSongs.length === 0 ? (
            <p className="text-slate-500 italic py-2 text-center">No saved recordings yet. Record a melody above!</p>
          ) : (
            savedSongs.map((song) => (
              <div
                key={song.id}
                className="flex items-center justify-between p-2 bg-slate-950 rounded border border-slate-800/80 hover:border-slate-700 transition-colors"
              >
                <div>
                  <div className="font-semibold text-slate-200">{song.title}</div>
                  <div className="text-[10px] text-slate-400">
                    By {song.performer} • {song.total_notes} notes • {song.preset_name}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => startPlayback(song.notes_data)}
                    className="p-1.5 bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 rounded cursor-pointer"
                    title="Play Song"
                  >
                    <Play className="w-3 h-3 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadJson(song)}
                    className="p-1.5 bg-slate-800 text-slate-300 hover:bg-slate-700 rounded cursor-pointer"
                    title="Export JSON"
                  >
                    <Download className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSong(song.id)}
                    className="p-1.5 bg-red-950 text-red-400 hover:bg-red-900 rounded cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}


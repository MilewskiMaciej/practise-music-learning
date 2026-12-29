import React, { useState, useEffect, useRef, useCallback } from 'react';
import PianoKeyboard from './components/PianoKeyboard';
import NexusControls from './components/NexusControls';
import HomePage from './components/HomePage';
import AuthPage from './components/AuthPage';
import MaterialsPage from './components/MaterialsPage';
import ContactPage from './components/ContactPage';
import CallWindow from './components/CallWindow';
import SheetMusicStand from './components/SheetMusicStand';

import { soundEngine } from './audio/soundEngine';
import { PeerManager } from './webrtc/peerManager';
import { BASE_PATH, appPath, apiUrl } from './api';

import { Piano, Home, LogIn, User, FileText, ArrowLeft, MessageSquare, Sun, Moon } from 'lucide-react';

const PAGE_TO_PATH = {
  home: '/',
  consultations: '/consultations',
  piano: '/piano',
  materials: '/materials',
  contact: '/contact',
  call: '/call',
  auth: '/auth',
};

const PATH_TO_PAGE = {
  '/': 'home',
  '/consultations': 'consultations',
  '/piano': 'piano',
  '/materials': 'materials',
  '/contact': 'contact',
  '/call': 'call',
  '/auth': 'auth',
};

const PROTECTED_PAGES = new Set(['consultations', 'piano', 'materials', 'contact', 'call']);

function getPageFromPathname(pathname) {
  let clean = pathname || '/';
  if (BASE_PATH && clean.startsWith(BASE_PATH)) {
    clean = clean.slice(BASE_PATH.length) || '/';
  }
  const normalized = clean.replace(/\/+$/, '') || '/';
  return PATH_TO_PAGE[normalized] || 'home';
}

export default function App() {

  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('piano_theme');
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
    try {
      localStorage.setItem('piano_theme', theme);
    } catch {}
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('piano_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const lastInteractionRef = useRef(Date.now());

  useEffect(() => {
    if (!currentUser?.id) {
      return;
    }

    const IDLE_THRESHOLD_MS = 60 * 1000;
    lastInteractionRef.current = Date.now();
    let lastSentActive = null;

    const sendHeartbeat = (isActive, { leaving = false } = {}) => {
      const payload = JSON.stringify({
        user_id: currentUser.id,
        is_active: isActive,
        is_leaving: leaving,
      });
      if (leaving && typeof navigator !== 'undefined' && navigator.sendBeacon) {
        try {
          const blob = new Blob([payload], { type: 'application/json' });
          navigator.sendBeacon(apiUrl('/api/auth/heartbeat/'), blob);
          return;
        } catch {}
      }
      fetch(apiUrl('/api/auth/heartbeat/'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: leaving,
      }).catch(() => {});
    };

    const evaluateAndSync = (forceSend = false) => {
      const isVisible = typeof document === 'undefined' || document.visibilityState === 'visible';
      const isActive = isVisible && Date.now() - lastInteractionRef.current < IDLE_THRESHOLD_MS;
      if (forceSend || lastSentActive !== isActive) {
        lastSentActive = isActive;
        sendHeartbeat(isActive);
      }
    };

    const handleInteraction = () => {
      const wasIdle = Date.now() - lastInteractionRef.current >= IDLE_THRESHOLD_MS;
      lastInteractionRef.current = Date.now();
      if (wasIdle || lastSentActive === false) {
        evaluateAndSync(true);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        lastInteractionRef.current = Date.now();
      }
      evaluateAndSync(true);
    };

    const handlePageHide = () => {
      sendHeartbeat(false, { leaving: true });
    };

    evaluateAndSync(true);

    const heartbeatTimer = setInterval(() => evaluateAndSync(true), 15000);
    const idleCheckTimer = setInterval(() => evaluateAndSync(false), 5000);

    window.addEventListener('mousemove', handleInteraction, { passive: true });
    window.addEventListener('mousedown', handleInteraction, { passive: true });
    window.addEventListener('keydown', handleInteraction, { passive: true });
    window.addEventListener('touchstart', handleInteraction, { passive: true });
    window.addEventListener('scroll', handleInteraction, { passive: true });
    window.addEventListener('focus', handleVisibility);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      clearInterval(heartbeatTimer);
      clearInterval(idleCheckTimer);
      window.removeEventListener('mousemove', handleInteraction);
      window.removeEventListener('mousedown', handleInteraction);
      window.removeEventListener('keydown', handleInteraction);
      window.removeEventListener('touchstart', handleInteraction);
      window.removeEventListener('scroll', handleInteraction);
      window.removeEventListener('focus', handleVisibility);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [currentUser?.id]);

  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window === 'undefined') return 'home';
    const requestedPage = getPageFromPathname(window.location.pathname);
    let hasUser = false;
    try {
      hasUser = Boolean(localStorage.getItem('piano_user'));
    } catch {}
    if (PROTECTED_PAGES.has(requestedPage) && !hasUser) {
      window.history.replaceState({ page: 'auth' }, '', appPath(PAGE_TO_PATH.auth));
      return 'auth';
    }
    return requestedPage;
  });

  const navigateTo = useCallback((page, { replace = false } = {}) => {
    const targetPage = PROTECTED_PAGES.has(page) && !currentUser ? 'auth' : page;
    const targetPath = appPath(PAGE_TO_PATH[targetPage] || '/');
    const prevPage = currentPage;
    setCurrentPage(targetPage);
    if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
      const nextState = { page: targetPage, from: prevPage };
      if (replace) {
        window.history.replaceState(nextState, '', targetPath);
      } else {
        window.history.pushState(nextState, '', targetPath);
      }
    }
  }, [currentUser, currentPage]);

  useEffect(() => {
    if (typeof window !== 'undefined' && !window.history.state?.page) {
      window.history.replaceState(
        { page: currentPage },
        '',
        appPath(PAGE_TO_PATH[currentPage] || '/') + window.location.search
      );
    }

    const handlePopState = (event) => {
      const requestedPage =
        (event.state && event.state.page) || getPageFromPathname(window.location.pathname);
      if (PROTECTED_PAGES.has(requestedPage) && !currentUser) {
        window.history.replaceState({ page: 'auth' }, '', appPath(PAGE_TO_PATH.auth));
        setCurrentPage('auth');
        return;
      }
      setCurrentPage(requestedPage);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [currentUser]);

  const handleBackToHome = useCallback(() => {
    if (typeof window !== 'undefined' && window.history.state?.from === 'home') {
      window.history.back();
    } else {
      navigateTo('home');
    }
  }, [navigateTo]);

  const handleAuthSuccess = (user) => {
    setCurrentUser(user);
    try {
      localStorage.setItem('piano_user', JSON.stringify(user));
    } catch {}
    setCurrentPage('home');
    if (typeof window !== 'undefined') {
      window.history.replaceState({ page: 'home' }, '', appPath(PAGE_TO_PATH.home));
    }
  };

  const handleLogout = () => {
    if (currentUser?.id) {
      fetch(apiUrl('/api/auth/logout/'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: currentUser.id }),
      }).catch(() => {});
    }
    setCurrentUser(null);
    if (PROTECTED_PAGES.has(currentPage)) {
      setCurrentPage('home');
      if (typeof window !== 'undefined') {
        window.history.replaceState({ page: 'home' }, '', appPath(PAGE_TO_PATH.home));
      }
    }
    try {
      localStorage.removeItem('piano_user');
    } catch {}
  };

  const [baseOctave, setBaseOctave] = useState(3);
  const [activeLocalNotes, setActiveLocalNotes] = useState(new Set());
  const [activePeerNotes, setActivePeerNotes] = useState(new Set());
  const [activeCall, setActiveCall] = useState(null);
  const [consultationMode, setConsultationMode] = useState(false);
  const prevPeerNotesRef = useRef(new Set());

  const [volume, setVolume] = useState(0.8);

  const clearPeerNotes = useCallback(() => {
    prevPeerNotesRef.current.forEach((note) => {
      soundEngine.releaseNote(note);
    });
    prevPeerNotesRef.current = new Set();
    setActivePeerNotes(new Set());
  }, []);

  const applyPeerNotes = useCallback((nextNotesList) => {
    const nextSet = new Set(Array.isArray(nextNotesList) ? nextNotesList : []);
    const prevSet = prevPeerNotesRef.current;

    nextSet.forEach((note) => {
      if (!prevSet.has(note)) {
        soundEngine.playNote(note);
      }
    });
    prevSet.forEach((note) => {
      if (!nextSet.has(note)) {
        soundEngine.releaseNote(note);
      }
    });

    prevPeerNotesRef.current = nextSet;
    setActivePeerNotes(nextSet);
  }, []);

  useEffect(() => {
    if (currentPage !== 'piano' || !currentUser?.id) {
      setActiveCall(null);
      setConsultationMode(false);
      clearPeerNotes();
      return;
    }

    let cancelled = false;
    const pollActiveCall = async () => {
      try {
        const res = await fetch(
          apiUrl(`/api/calls/active/?user_id=${currentUser.id}`),
          { cache: 'no-store' }
        );
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (cancelled) return;
        const remoteCall = data.call;
        if (remoteCall && remoteCall.status === 'active') {
          setActiveCall(remoteCall);
        } else {
          setActiveCall(null);
          setConsultationMode(false);
          clearPeerNotes();
        }
      } catch {}
    };

    pollActiveCall();
    const id = setInterval(pollActiveCall, 1500);
    window.addEventListener('focus', pollActiveCall);
    return () => {
      cancelled = true;
      clearInterval(id);
      window.removeEventListener('focus', pollActiveCall);
    };
  }, [currentPage, currentUser?.id, clearPeerNotes]);

  useEffect(() => {
    if (
      currentPage !== 'piano' ||
      !currentUser?.id ||
      !activeCall ||
      activeCall.status !== 'active'
    ) {
      return;
    }

    const myRole = currentUser.role === 'teacher' ? 'teacher' : 'student';
    const notes = Array.from(activeLocalNotes);
    fetch(apiUrl(`/api/calls/${activeCall.call_id}/piano/`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: myRole, notes, base_octave: baseOctave }),
    }).catch(() => {});

    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel('piano_consultation');
        ch.postMessage({ callId: activeCall.call_id, senderRole: myRole, notes, baseOctave });
        ch.close();
      }
    } catch {}
  }, [currentPage, currentUser?.id, currentUser?.role, activeCall, activeLocalNotes, baseOctave]);

  useEffect(() => {
    if (
      currentPage !== 'piano' ||
      !currentUser?.id ||
      !activeCall ||
      activeCall.status !== 'active' ||
      !consultationMode
    ) {
      clearPeerNotes();
      return;
    }

    let cancelled = false;
    let inFlight = false;
    const callId = activeCall.call_id;
    const myRole = currentUser.role === 'teacher' ? 'teacher' : 'student';

    const pollPeerKeys = async () => {
      if (inFlight || cancelled) return;
      inFlight = true;
      try {
        const res = await fetch(apiUrl(`/api/calls/${callId}/piano/?role=${myRole}`), {
          cache: 'no-store',
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (cancelled) return;
        if (data.status !== 'active') {
          clearPeerNotes();
          setConsultationMode(false);
          setActiveCall(null);
          return;
        }
        const incomingNotes = Array.isArray(data.peer_notes) ? data.peer_notes : [];
        applyPeerNotes(incomingNotes);
        if (
          incomingNotes.length > 0 &&
          typeof data.peer_base_octave === 'number' &&
          data.peer_base_octave >= 1 &&
          data.peer_base_octave <= 6
        ) {
          setBaseOctave(data.peer_base_octave);
        }
      } catch {}
      finally {
        inFlight = false;
      }
    };

    pollPeerKeys();
    const id = setInterval(pollPeerKeys, 150);

    let ch = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        ch = new BroadcastChannel('piano_consultation');
        ch.onmessage = (ev) => {
          if (ev.data && ev.data.callId === callId && ev.data.senderRole !== myRole) {
            const incomingNotes = Array.isArray(ev.data.notes) ? ev.data.notes : [];
            applyPeerNotes(incomingNotes);
            if (incomingNotes.length > 0 && typeof ev.data.baseOctave === 'number') {
              setBaseOctave(ev.data.baseOctave);
            }
          }
        };
      }
    } catch {}

    return () => {
      cancelled = true;
      clearInterval(id);
      if (ch) ch.close();
      clearPeerNotes();
    };
  }, [currentPage, currentUser?.id, currentUser?.role, activeCall, consultationMode, applyPeerNotes, clearPeerNotes]);

  const peerManagerRef = useRef(null);

  useEffect(() => {
    const pm = new PeerManager({
      onPeerNoteDown: (note) => {
        soundEngine.playNote(note);
        setActivePeerNotes(prev => new Set(prev).add(note));
      },
      onPeerNoteUp: (note) => {
        soundEngine.releaseNote(note);
        setActivePeerNotes(prev => {
          const next = new Set(prev);
          next.delete(note);
          return next;
        });
      },
    });

    peerManagerRef.current = pm;
    return () => pm.cleanup();
  }, []);

  const handleNoteDown = useCallback((pitch) => {
    soundEngine.playNote(pitch);
    setActiveLocalNotes(prev => new Set(prev).add(pitch));

    if (peerManagerRef.current) {
      peerManagerRef.current.broadcastDown(pitch);
    }
  }, []);

  const handleNoteUp = useCallback((pitch) => {
    soundEngine.releaseNote(pitch);
    setActiveLocalNotes(prev => {
      const next = new Set(prev);
      next.delete(pitch);
      return next;
    });

    if (peerManagerRef.current) {
      peerManagerRef.current.broadcastUp(pitch);
    }
  }, []);

  if (currentPage === 'call' && currentUser) {
    return <CallWindow currentUser={currentUser} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between font-sans selection:bg-amber-500 selection:text-black">

      <header className="border-b border-slate-800 bg-slate-900/95 backdrop-blur-md px-4 sm:px-8 py-3 sticky top-0 z-30 shadow-md">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">

          <div
            onClick={() => navigateTo('home')}
            className="flex items-center gap-3 cursor-pointer select-none"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 flex items-center justify-center shadow-lg shadow-amber-500/25 border border-amber-400/30">
              <Piano className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-white tracking-tight">
                Practice Music Learning
              </h1>
            </div>
          </div>

          <nav className="flex items-center bg-slate-950/80 p-1 rounded-xl border border-slate-800 gap-1">
            <button
              type="button"
              onClick={() => navigateTo('home')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${                currentPage === 'home'
                  ? 'bg-slate-800 text-amber-400 shadow-sm border border-slate-700/60'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
}`}
            >
              <Home className="w-3.5 h-3.5" />
              <span>Strona główna</span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('auth')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${                currentPage === 'auth'
                  ? 'bg-slate-800 text-amber-400 shadow-sm border border-slate-700/60'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
}`}
            >
              {currentUser ? (
                <>
                  <User className="w-3.5 h-3.5" />
                  <span>{currentUser.username}</span>
                </>
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Logowanie</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Przełącz na motyw jasny' : 'Przełącz na motyw ciemny'}
              aria-label={theme === 'dark' ? 'Przełącz na motyw jasny' : 'Przełącz na motyw ciemny'}
              className="flex items-center justify-center p-1.5 rounded-lg text-slate-400 hover:text-amber-400 hover:bg-slate-900 transition-all cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </nav>

          {currentPage === 'piano' && currentUser && (
            <div className="flex items-center gap-3">
              <NexusControls
                volume={volume}
                setVolume={setVolume}
              />
            </div>
          )}

        </div>
      </header>

      {(currentPage === 'home' || (currentPage === 'consultations' && currentUser)) && (
        <HomePage
          currentUser={currentUser}
          showConsultationsView={currentPage === 'consultations'}
          onOpenConsultations={() => navigateTo('consultations')}
          onBackToHome={handleBackToHome}
          onNavigateToAuth={() => navigateTo('auth')}
          onNavigateToPiano={() => navigateTo('piano')}
          onNavigateToMaterials={() => navigateTo('materials')}
          onNavigateToContact={() => navigateTo('contact')}
        />
      )}

      {currentPage === 'contact' && currentUser && (
        <ContactPage
          currentUser={currentUser}
          onBackToHome={handleBackToHome}
        />
      )}

      {currentPage === 'auth' && (
        <AuthPage
          currentUser={currentUser}
          onAuthSuccess={handleAuthSuccess}
          onLogout={handleLogout}
          onBackHome={handleBackToHome}
          onOpenMaterials={() => navigateTo('materials')}
        />
      )}

      {currentPage === 'materials' && currentUser && (
        <MaterialsPage
          currentUser={currentUser}
          onBackToHome={handleBackToHome}
        />
      )}

      {currentPage === 'piano' && currentUser && (
        <main className="flex-1 flex flex-col items-center justify-start px-4 sm:px-8 pt-4 pb-10 max-w-6xl w-full mx-auto space-y-6">

          <div className="w-full max-w-4xl">
            <button
              type="button"
              onClick={handleBackToHome}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-amber-400 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Wróć do sekcji</span>
            </button>
          </div>

          <SheetMusicStand />

          <div className="w-full pt-2">
            <PianoKeyboard
              baseOctave={baseOctave}
              setBaseOctave={setBaseOctave}
              activeLocalNotes={activeLocalNotes}
              activePeerNotes={activePeerNotes}
              onNoteDown={handleNoteDown}
              onNoteUp={handleNoteUp}
              isCallActive={Boolean(activeCall && activeCall.status === 'active')}
              consultationMode={consultationMode}
              onToggleConsultationMode={() => {
                soundEngine.init().catch(() => {});
                setConsultationMode((prev) => !prev);
              }}
            />
          </div>

          <div className="w-full max-w-4xl space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-1">
              Skróty klawiszowe
            </div>
            <div className="w-full bg-slate-900/60 border border-slate-800 rounded-xl p-4 text-xs backdrop-blur-sm">
              <div className="flex flex-wrap items-center justify-between gap-4 text-slate-400">

                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-200">Dolna oktawa:</span>
                  <span className="font-mono text-amber-400 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                    Z X C V B N M
                  </span>
                  <span className="text-[10px] text-slate-500">(Czarne: S D G H J)</span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-200">Górna oktawa:</span>
                  <span className="font-mono text-amber-400 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                    Q W E R T Y U I
                  </span>
                  <span className="text-[10px] text-slate-500">(Czarne: 2 3 5 6 7)</span>
                </div>

                <div className="flex items-center gap-2 text-[11px]">
                  <span className="font-bold text-slate-300">Zmiana oktawy:</span>
                  <kbd className="px-1.5 py-0.5 bg-slate-800 text-amber-400 rounded border border-slate-700 font-mono text-[10px]">
                    [
                  </kbd>
                  <kbd className="px-1.5 py-0.5 bg-slate-800 text-amber-400 rounded border border-slate-700 font-mono text-[10px]">
                    ]
                  </kbd>
                </div>

              </div>
            </div>
          </div>

        </main>
      )}

    </div>
  );
}

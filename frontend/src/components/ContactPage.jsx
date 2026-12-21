import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { apiUrl, appPath } from '../api';
import StatusDot from './StatusDot';
import {
  Mail,
  Send,
  ArrowLeft,
  User,
  BookOpen,
  GraduationCap,
  AlertCircle,
  MessageSquare,
  Phone,
  PhoneOff,
  Video,
  CheckCircle2,
  Lock,
} from 'lucide-react';

export default function ContactPage({ currentUser, onBackToHome }) {
  const isTeacher = currentUser?.role === 'teacher';

  const [teachers, setTeachers] = useState([]);
  const [assignedTeacher, setAssignedTeacher] = useState(null);
  const [assignedStudent, setAssignedStudent] = useState(null);
  const [assignmentLoaded, setAssignmentLoaded] = useState(false);
  const [assigningTeacherId, setAssigningTeacherId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [selectedPeerId, setSelectedPeerId] = useState('');
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [isPeerTyping, setIsPeerTyping] = useState(false);
  const [incomingCall, setIncomingCall] = useState(null);

  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const lastTypingPingRef = useRef(0);
  const selectedPeerRef = useRef(selectedPeerId);

  useEffect(() => {
    selectedPeerRef.current = selectedPeerId;
    setIsPeerTyping(false);
  }, [selectedPeerId]);

  const notifyOtherTabs = useCallback(() => {
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel('piano_messages');
        ch.postMessage({ type: 'updated', ts: Date.now() });
        ch.close();
      }
    } catch {}
  }, []);

  // Poll messages, typing status, and incoming calls
  const fetchData = useCallback(
    async ({ silent = false } = {}) => {
      if (!currentUser) return;
      if (!silent) setLoading(true);
      try {
        const peerId = selectedPeerRef.current;
        const requests = [
          fetch(apiUrl(`/api/messages/?user_id=${currentUser.id}`), { cache: 'no-store' }),
          peerId
            ? fetch(apiUrl(`/api/messages/typing/?user_id=${currentUser.id}&peer_id=${peerId}`), {
                cache: 'no-store',
              })
            : Promise.resolve(null),
          fetch(apiUrl(`/api/calls/active/?user_id=${currentUser.id}`), { cache: 'no-store' }),
          fetch(apiUrl(`/api/teachers/assignment/?user_id=${currentUser.id}`), { cache: 'no-store' }),
        ];
        if (!isTeacher) {
          requests.push(
            fetch(apiUrl(`/api/teachers/?student_id=${currentUser.id}`), { cache: 'no-store' })
          );
        }

        const results = await Promise.all(requests);
        const msgRes = results[0];
        const typingRes = results[1];
        const callRes = results[2];
        const assignRes = results[3];
        const teacherRes = results[4];

        if (msgRes && msgRes.ok) {
          const msgData = await msgRes.json();
          const list = Array.isArray(msgData) ? msgData : [];
          setMessages(list);
          try {
            const receivedSig = list
              .filter((m) => String(m.recipient_id) === String(currentUser.id))
              .map((m) => String(m.id))
              .sort()
              .join('|');
            localStorage.setItem(`piano_messages_seen_${currentUser.id}`, receivedSig);
          } catch {}
        }

        if (typingRes && typingRes.ok) {
          const typingData = await typingRes.json();
          setIsPeerTyping(Boolean(typingData.is_typing));
        } else if (!peerId) {
          setIsPeerTyping(false);
        }

        if (assignRes && assignRes.ok) {
          const assignData = await assignRes.json();
          if (!isTeacher) {
            const t = assignData.assigned_teacher || null;
            setAssignedTeacher(t);
            if (t) {
              setSelectedPeerId(String(t.id));
            }
          } else {
            setAssignedStudent(assignData.assigned_student || null);
          }
          setAssignmentLoaded(true);
        }

        if (teacherRes && teacherRes.ok) {
          const tData = await teacherRes.json();
          const list = Array.isArray(tData) ? tData : [];
          setTeachers(list);
        }

        if (callRes && callRes.ok) {
          const callData = await callRes.json();
          const remoteCall = callData.call;
          if (
            remoteCall &&
            remoteCall.status === 'ringing' &&
            String(remoteCall.callee_id) === String(currentUser.id)
          ) {
            setIncomingCall(remoteCall);
          } else {
            setIncomingCall(null);
          }
        }
      } catch {
        // silent fallback
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [currentUser, isTeacher]
  );

  useEffect(() => {
    fetchData();

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchData({ silent: true });
      }
    }, 1200);

    const handleVisible = () => {
      if (document.visibilityState === 'visible') {
        fetchData({ silent: true });
      }
    };

    window.addEventListener('focus', handleVisible);
    document.addEventListener('visibilitychange', handleVisible);

    let ch = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        ch = new BroadcastChannel('piano_messages');
        ch.onmessage = () => fetchData({ silent: true });
      }
    } catch {}

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', handleVisible);
      document.removeEventListener('visibilitychange', handleVisible);
      if (ch) ch.close();
    };
  }, [fetchData]);

  // Contact list: for student = assigned teacher; for teacher = assigned student + students who sent messages
  const contacts = useMemo(() => {
    if (!currentUser) return [];
    if (!isTeacher) {
      if (!assignedTeacher) return [];
      return [
        {
          id: String(assignedTeacher.id),
          username: assignedTeacher.display_name || assignedTeacher.username,
          rawUsername: assignedTeacher.username,
          email: assignedTeacher.email || '',
          roleLabel: 'Nauczyciel',
          activityStatus: assignedTeacher.activity_status || 'offline',
        },
      ];
    }

    const map = new Map();
    if (assignedStudent) {
      map.set(String(assignedStudent.id), {
        id: String(assignedStudent.id),
        username: assignedStudent.display_name || assignedStudent.username,
        rawUsername: assignedStudent.username,
        email: assignedStudent.email || '',
        roleLabel: 'Przypisany student',
        activityStatus: assignedStudent.activity_status || 'offline',
      });
    }
    messages.forEach((m) => {
      const isMine = String(m.sender_id) === String(currentUser.id);
      const peerId = isMine ? m.recipient_id : m.sender_id;
      const peerName = isMine ? m.recipient_name : m.sender_name;
      const peerStatus = isMine ? m.recipient_status : m.sender_status;
      if (!map.has(String(peerId))) {
        map.set(String(peerId), {
          id: String(peerId),
          username: peerName,
          rawUsername: peerName,
          email: '',
          roleLabel: 'Student',
          activityStatus: peerStatus || 'offline',
        });
      }
    });
    return Array.from(map.values());
  }, [currentUser, isTeacher, assignedTeacher, assignedStudent, messages]);

  const handleAssignTeacher = async (teacher) => {
    if (!currentUser || !teacher || teacher.is_taken_by_other || assigningTeacherId) return;
    setError('');
    setAssigningTeacherId(teacher.id);
    try {
      const res = await fetch(apiUrl('/api/teachers/assign/'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_id: currentUser.id,
          teacher_id: teacher.id,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Nie udało się przypisać nauczyciela.');
        fetchData({ silent: true });
        return;
      }
      if (data.assigned_teacher) {
        setAssignedTeacher(data.assigned_teacher);
        setSelectedPeerId(String(data.assigned_teacher.id));
      }
      notifyOtherTabs();
      fetchData({ silent: true });
    } catch {
      setError('Brak połączenia z serwerem.');
    } finally {
      setAssigningTeacherId(null);
    }
  };

  // Auto-select first contact for teachers when messages arrive
  useEffect(() => {
    if (isTeacher && contacts.length > 0 && !selectedPeerId) {
      setSelectedPeerId(contacts[0].id);
    }
  }, [isTeacher, contacts, selectedPeerId]);

  const selectedContact = useMemo(
    () => contacts.find((c) => c.id === String(selectedPeerId)) || null,
    [contacts, selectedPeerId]
  );

  const activeThread = useMemo(() => {
    if (!selectedPeerId) return [];
    return messages.filter(
      (m) =>
        (String(m.sender_id) === String(currentUser.id) &&
          String(m.recipient_id) === String(selectedPeerId)) ||
        (String(m.sender_id) === String(selectedPeerId) &&
          String(m.recipient_id) === String(currentUser.id))
    );
  }, [messages, currentUser, selectedPeerId]);

  const sendTypingStatus = useCallback(
    (isTyping, targetPeerId = selectedPeerRef.current) => {
      if (!currentUser || !targetPeerId) return;
      fetch(apiUrl('/api/messages/typing/'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender_id: currentUser.id,
          recipient_id: Number(targetPeerId),
          is_typing: isTyping,
        }),
      })
        .then(() => notifyOtherTabs())
        .catch(() => {});
    },
    [currentUser, notifyOtherTabs]
  );

  // Clear typing indicator on unmount or peer change
  useEffect(() => {
    const peerAtMount = selectedPeerId;
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      if (peerAtMount) {
        sendTypingStatus(false, peerAtMount);
      }
    };
  }, [selectedPeerId, sendTypingStatus]);

  const handleDraftChange = (value) => {
    setDraft(value);
    if (!selectedPeerId || !currentUser) return;

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    if (!value.trim()) {
      lastTypingPingRef.current = 0;
      sendTypingStatus(false);
      return;
    }

    const nowMs = Date.now();
    if (nowMs - lastTypingPingRef.current > 1500) {
      lastTypingPingRef.current = nowMs;
      sendTypingStatus(true);
    }

    typingTimeoutRef.current = setTimeout(() => {
      lastTypingPingRef.current = 0;
      sendTypingStatus(false);
    }, 2500);
  };

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeThread.length, selectedPeerId, isPeerTyping]);

  const openCallPopup = (url) => {
    // On mobile screens, navigate in the same tab so mobile browsers don't block popups or freeze camera
    if (window.innerWidth < 768) {
      window.location.href = url;
      return;
    }

    const width = 1100;
    const height = 740;
    const left = Math.max(0, Math.round((window.screen.width - width) / 2));
    const top = Math.max(0, Math.round((window.screen.height - height) / 2));
    const win = window.open(
      url,
      'practice_music_call_window',
      `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=no`
    );
    if (!win) {
      // Fallback if popup blocked
      window.location.href = url;
    } else {
      win.focus();
    }
  };

  const handleStartCall = (type) => {
    if (!selectedContact) return;
    setError('');
    const qs = new URLSearchParams({
      mode: 'outgoing',
      type,
      peerId: selectedContact.id,
      peerName: selectedContact.username,
    });
    openCallPopup(`${appPath('/call')}?${qs.toString()}`);
  };

  const handleAnswerIncomingCall = () => {
    if (!incomingCall) return;
    setError('');
    const qs = new URLSearchParams({
      mode: 'incoming',
      type: incomingCall.call_type || 'audio',
      callId: incomingCall.call_id,
      peerName: incomingCall.caller_name,
    });
    setIncomingCall(null);
    openCallPopup(`${appPath('/call')}?${qs.toString()}`);
  };

  const handleRejectIncomingCall = async () => {
    if (!incomingCall) return;
    const cid = incomingCall.call_id;
    setIncomingCall(null);
    try {
      await fetch(apiUrl(`/api/calls/${cid}/end/`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reject' }),
      });
      notifyOtherTabs();
    } catch {}
  };

  const handleSend = async (e) => {
    e.preventDefault();
    setError('');
    if (!draft.trim() || !selectedPeerId || !currentUser) return;

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    lastTypingPingRef.current = 0;
    sendTypingStatus(false);

    setSending(true);
    try {
      const res = await fetch(apiUrl('/api/messages/'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender_id: currentUser.id,
          recipient_id: Number(selectedPeerId),
          content: draft.trim(),
        }),
      });

      let data = {};
      try {
        data = await res.json();
      } catch {}

      if (!res.ok) {
        setError(data.error || `Błąd wysyłania wiadomości (${res.status}).`);
        setSending(false);
        return;
      }

      if (data.data) {
        setMessages((prev) => [...prev, data.data]);
      }
      setDraft('');
      notifyOtherTabs();
      fetchData({ silent: true });
    } catch {
      setError('Brak połączenia z serwerem.');
    } finally {
      setSending(false);
    }
  };

  if (!currentUser) return null;

  return (
    <main className="flex-1 flex flex-col items-center justify-start p-4 sm:p-8 max-w-6xl w-full mx-auto">
      <div className="w-full max-w-5xl space-y-3">
        {onBackToHome && (
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-amber-400 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Wróć do sekcji</span>
          </button>
        )}

        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl backdrop-blur-md space-y-6">
          {/* Nagłówek */}
          <div className="flex items-center gap-3.5 pb-5 border-b border-slate-800">
            <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <MessageSquare className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                Wiadomości
              </h2>
            </div>
          </div>

          {error && (
            <div className="w-full flex items-center gap-2 bg-red-500/10 border border-red-500/30 text-red-300 text-xs px-3.5 py-2.5 rounded-xl">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          {/* Baner połączenia przychodzącego */}
          {incomingCall && (
            <div className="w-full bg-amber-500/10 border border-amber-500/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center animate-pulse shrink-0">
                  {incomingCall.call_type === 'video' ? (
                    <Video className="w-5 h-5" />
                  ) : (
                    <Phone className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
                    Połączenie przychodzące ({incomingCall.call_type === 'video' ? 'Wideo' : 'Audio'})
                  </div>
                  <div className="text-sm font-bold text-white">
                    {incomingCall.caller_name} dzwoni do Ciebie...
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAnswerIncomingCall}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Odbierz w nowym oknie</span>
                </button>
                <button
                  type="button"
                  onClick={handleRejectIncomingCall}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <PhoneOff className="w-3.5 h-3.5" />
                  <span>Odrzuć</span>
                </button>
              </div>
            </div>
          )}

          {/* Widok wyboru nauczyciela (dla studenta, który jeszcze nie wybrał nauczyciela) */}
          {!isTeacher && !assignedTeacher ? (
            <div className="space-y-4">
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Wybierz swojego nauczyciela
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Wybierz nauczyciela, który ma prowadzić lekcje z tobą.
                  </p>
                </div>
                <span className="text-[11px] font-mono text-slate-400 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800 shrink-0 self-start sm:self-center">
                  Dostępni:{' '}
                  <strong className="text-emerald-400">
                    {teachers.filter((t) => !t.is_taken_by_other).length}
                  </strong>{' '}
                  / {teachers.length}
                </span>
              </div>

              {loading && !assignmentLoaded ? (
                <div className="p-8 text-center text-xs text-slate-400 bg-slate-950/60 border border-slate-800 rounded-xl">
                  Ładowanie listy nauczycieli...
                </div>
              ) : teachers.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 bg-slate-950/60 border border-slate-800 rounded-xl">
                  Brak zarejestrowanych nauczycieli w systemie.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {teachers.map((t) => {
                    const taken = Boolean(t.is_taken_by_other);
                    const isAssigning = assigningTeacherId === t.id;
                    const displayName = t.display_name || t.username;
                    return (
                      <div
                        key={t.id}
                        className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-all ${
                          taken
                            ? 'bg-slate-950/40 border-slate-800/70 opacity-65'
                            : 'bg-slate-950/80 border-slate-800 hover:border-amber-500/50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                                taken
                                  ? 'bg-slate-900 border-slate-800 text-slate-500'
                                  : 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                              }`}
                            >
                              <BookOpen className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-white flex items-center gap-2 min-w-0">
                                <span className="truncate">{displayName}</span>
                                <StatusDot status={t.activity_status} />
                              </div>
                              {displayName !== t.username && (
                                <div className="text-[11px] text-slate-400 truncate">
                                  @{t.username}
                                </div>
                              )}
                              {t.email && (
                                <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                  {t.email}
                                </div>
                              )}
                            </div>
                          </div>

                          {taken ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-red-500/10 text-red-400 border border-red-500/30 shrink-0">
                              <Lock className="w-3 h-3" />
                              <span>Zajęty</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 shrink-0">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Dostępny</span>
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={taken || Boolean(assigningTeacherId)}
                          onClick={() => handleAssignTeacher(t)}
                          className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                            taken
                              ? 'bg-slate-900 text-slate-500 border border-slate-800 cursor-not-allowed'
                              : 'bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 cursor-pointer shadow-md shadow-amber-500/15'
                          }`}
                        >
                          {taken ? (
                            <>
                              <Lock className="w-3.5 h-3.5" />
                              <span>Przypisany do innego studenta</span>
                            </>
                          ) : (
                            <>
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>{isAssigning ? 'Przypisywanie...' : 'Wybierz nauczyciela'}</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
          /* Dwukolumnowy układ dla nauczyciela / pełny czat z przypisanym nauczycielem dla studenta */
          <div className={isTeacher ? 'grid grid-cols-1 md:grid-cols-12 gap-5' : 'w-full'}>
            {/* Lista studentów (tylko dla nauczyciela) */}
            {isTeacher && (
            <div className="md:col-span-4 bg-slate-950/70 border border-slate-800 rounded-xl p-3 space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-2 pt-1">
                Studenci
              </div>

              {loading && contacts.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500">Ładowanie...</div>
              ) : contacts.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500">
                  Brak przypisanego studenta ani wiadomości.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {contacts.map((c) => {
                    const isActive = String(selectedPeerId) === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedPeerId(c.id)}
                        className={`w-full text-left px-3 py-2.5 rounded-xl border transition-all cursor-pointer flex items-center gap-2.5 ${
                          isActive
                            ? 'bg-amber-500/15 border-amber-500/50 text-amber-400'
                            : 'bg-slate-900/70 border-slate-800/80 text-slate-200 hover:border-slate-700 hover:bg-slate-900'
                        }`}
                      >
                        <div className="w-8 h-8 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0">
                          <GraduationCap className="w-4 h-4 text-amber-400" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold flex items-center gap-1.5 min-w-0">
                            <span className="truncate">{c.username}</span>
                            <StatusDot status={c.activityStatus} />
                          </div>
                          {c.email ? (
                            <div className="text-[10px] text-slate-400 truncate">{c.email}</div>
                          ) : (
                            <div className="text-[10px] text-slate-400 truncate">{c.roleLabel}</div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            )}

            {/* Okno czatu */}
            <div className={`${isTeacher ? 'md:col-span-8' : 'w-full'} bg-slate-950/70 border border-slate-800 rounded-xl flex flex-col h-[540px] overflow-hidden`}>
              {selectedContact ? (
                <>
                  {/* Pasek rozmówcy z przyciskami rozmowy audio / wideo w osobnym oknie */}
                  <div className="px-4 py-3 bg-slate-900/80 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <User className="w-4 h-4 text-amber-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white flex items-center gap-2 min-w-0">
                          <span className="truncate">{selectedContact.username}</span>
                          <StatusDot status={selectedContact.activityStatus} />
                        </div>
                        {selectedContact.email && (
                          <a
                            href={`mailto:${selectedContact.email}`}
                            className="inline-flex items-center gap-1 text-[10px] text-slate-400 hover:text-amber-400 transition-colors"
                          >
                            <Mail className="w-3 h-3" />
                            <span>{selectedContact.email}</span>
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartCall('audio')}
                        title="Rozpocznij rozmowę audio w osobnym oknie"
                        className="px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 text-amber-400 border border-slate-800 hover:border-amber-500/50 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Audio</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStartCall('video')}
                        title="Rozpocznij rozmowę wideo w osobnym oknie"
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Video className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Wideo</span>
                      </button>
                    </div>
                  </div>

                  {/* Wiadomości */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {activeThread.length === 0 && !isPeerTyping ? (
                      <div className="h-full flex items-center justify-center text-xs text-slate-500 text-center">
                        Brak wiadomości. Napisz pierwszą wiadomość poniżej.
                      </div>
                    ) : (
                      activeThread.map((m) => {
                        const isMine = String(m.sender_id) === String(currentUser.id);
                        return (
                          <div
                            key={m.id}
                            className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                          >
                            <div
                              className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                                isMine
                                  ? 'bg-amber-500 text-slate-950 font-medium rounded-br-sm'
                                  : 'bg-slate-900 border border-slate-800 text-slate-100 rounded-bl-sm'
                              }`}
                            >
                              <p className="whitespace-pre-wrap break-words">{m.content}</p>
                            </div>
                            <span className="text-[10px] text-slate-500 mt-1 px-1 font-mono">
                              {isMine ? 'Ty' : m.sender_name} •{' '}
                              {new Date(m.created_at).toLocaleTimeString('pl-PL', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        );
                      })
                    )}

                    {/* Dymek pisania wiadomości */}
                    {isPeerTyping && (
                      <div className="flex flex-col items-start">
                        <div className="bg-slate-900 border border-slate-800 rounded-2xl rounded-bl-sm px-4 py-3 inline-flex items-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-full bg-amber-400 animate-bounce"
                            style={{ animationDelay: '0ms' }}
                          />
                          <span
                            className="w-2 h-2 rounded-full bg-amber-400 animate-bounce"
                            style={{ animationDelay: '150ms' }}
                          />
                          <span
                            className="w-2 h-2 rounded-full bg-amber-400 animate-bounce"
                            style={{ animationDelay: '300ms' }}
                          />
                        </div>
                        <span className="text-[10px] text-slate-500 mt-1 px-1 font-mono">
                          {selectedContact.username} pisze...
                        </span>
                      </div>
                    )}

                    <div ref={messagesEndRef} />
                  </div>

                  {/* Pole wpisywania wiadomości */}
                  <form
                    onSubmit={handleSend}
                    className="p-3 bg-slate-900/70 border-t border-slate-800 flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => handleDraftChange(e.target.value)}
                      placeholder="Napisz wiadomość..."
                      className="flex-1 bg-slate-950 border border-slate-800 focus:border-amber-500/70 rounded-xl px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none transition-colors"
                    />
                    <button
                      type="submit"
                      disabled={sending || !draft.trim()}
                      className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Wyślij</span>
                    </button>
                  </form>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-xs text-slate-500 p-6 text-center">
                  {isTeacher
                    ? 'Wybierz studenta z listy po lewej stronie, aby zobaczyć rozmowę.'
                    : 'Wybierz nauczyciela z listy po lewej stronie, aby rozpocząć rozmowę.'}
                </div>
              )}
            </div>
          </div>
          )}
        </div>
      </div>
    </main>
  );
}

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { apiUrl, appPath } from '../api';
import StatusDot from './StatusDot';
import {
  Calendar as CalendarIcon,
  Clock,
  ChevronLeft,
  ChevronRight,
  User,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Trash2,
  LogIn,
  X,
  MessageSquare,
  ArrowLeft,
  Piano,
  FileText,
  Bell,
  Phone,
  PhoneOff,
  Video,
} from 'lucide-react';

const MONTH_NAMES_PL = [
  'Styczeń',
  'Luty',
  'Marzec',
  'Kwiecień',
  'Maj',
  'Czerwiec',
  'Lipiec',
  'Sierpień',
  'Wrzesień',
  'Październik',
  'Listopad',
  'Grudzień',
];

const WEEKDAYS_PL = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'];

const TIME_SLOTS = [
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
];

function toDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y
}-${m
}-${d
}`;
}

function formatReadableDate(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('pl-PL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function HomePage({
  currentUser,
  showConsultationsView = false,
  onOpenConsultations,
  onBackToHome,
  onNavigateToAuth,
  onNavigateToPiano,
  onNavigateToMaterials,
  onNavigateToContact,
}) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const clockId = setInterval(() => {
      setNow(new Date());
    }, 30000);
    return () => clearInterval(clockId);
  }, []);

  const today = useMemo(() => {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, [now]);

  const todayKey = useMemo(() => toDateKey(today), [today]);

  const isSlotInPast = useCallback(
    (dateKey, slot) => {
      if (!dateKey || !slot) return false;
      const [y, m, d] = dateKey.split('-').map(Number);
      const [hh, mm] = slot.split(':').map(Number);
      const slotDt = new Date(y, m - 1, d, hh, mm, 0, 0);
      return slotDt <= now;
    },
    [now]
  );

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [topic, setTopic] = useState('');

  const [teachers, setTeachers] = useState([]);
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [consultations, setConsultations] = useState([]);
  const [hasLoadedConsultations, setHasLoadedConsultations] = useState(false);
  const [hasConsultationChanges, setHasConsultationChanges] = useState(false);
  const [receivedMessages, setReceivedMessages] = useState([]);
  const [hasLoadedMessages, setHasLoadedMessages] = useState(false);
  const [hasNewMessages, setHasNewMessages] = useState(false);
  const [incomingCall, setIncomingCall] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const isStudent = Boolean(currentUser && currentUser.role !== 'teacher');

  const fetchTeachersAndBookings = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const teachersEndpoint =
        currentUser?.id && currentUser.role !== 'teacher'
          ? `/api/teachers/?student_id=${currentUser.id
}`
          : '/api/teachers/';
      const requests = [
        fetch(apiUrl(teachersEndpoint), { cache: 'no-store' }),
        fetch(apiUrl('/api/consultations/'), { cache: 'no-store' }),
      ];
      if (currentUser?.id) {
        requests.push(fetch(apiUrl(`/api/messages/?user_id=${currentUser.id
}`), { cache: 'no-store' }));
        requests.push(fetch(apiUrl(`/api/calls/active/?user_id=${currentUser.id
}`), { cache: 'no-store' }));
      }

      const [teachersRes, bookingsRes, messagesRes, callRes] = await Promise.all(requests);

      if (teachersRes.ok) {
        const teachersData = await teachersRes.json();
        const list = Array.isArray(teachersData) ? teachersData : [];
        setTeachers(list);
        if (currentUser && currentUser.role === 'teacher') {
          setSelectedTeacherId(String(currentUser.id));
        } else {
          const myAssigned = list.find((t) => t.is_assigned_to_me);
          if (myAssigned) {
            setSelectedTeacherId(String(myAssigned.id));
          } else {
            const availableList = list.filter((t) => !t.is_taken_by_other);
            setSelectedTeacherId((prev) => {
              if (prev && availableList.some((t) => String(t.id) === String(prev))) return prev;
              return availableList.length > 0 ? String(availableList[0].id) : '';
            });
          }
        }
      }

      if (bookingsRes.ok) {
        const bookingsData = await bookingsRes.json();
        setConsultations(Array.isArray(bookingsData) ? bookingsData : []);
        setHasLoadedConsultations(true);
      }

      if (messagesRes && messagesRes.ok) {
        const msgData = await messagesRes.json();
        const list = Array.isArray(msgData) ? msgData : [];
        setReceivedMessages(
          list.filter((m) => String(m.recipient_id) === String(currentUser.id))
        );
        setHasLoadedMessages(true);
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

    } finally {
      if (!silent) setLoading(false);
    }
  }, [currentUser]);

  const notifyOtherTabs = useCallback(() => {
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel('piano_consultations');
        ch.postMessage({ type: 'updated', ts: Date.now() });
        ch.close();
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (!currentUser) return;

    fetchTeachersAndBookings();

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchTeachersAndBookings({ silent: true });
      }
    }, 2000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        fetchTeachersAndBookings({ silent: true });
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    let channel = null;
    let msgChannel = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel('piano_consultations');
        channel.onmessage = () => {
          fetchTeachersAndBookings({ silent: true });
        };
        msgChannel = new BroadcastChannel('piano_messages');
        msgChannel.onmessage = () => {
          fetchTeachersAndBookings({ silent: true });
        };
      }
    } catch {}

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      if (channel) channel.close();
      if (msgChannel) msgChannel.close();
    };
  }, [currentUser, fetchTeachersAndBookings]);

  const consultationsSignature = useMemo(() => {
    if (!currentUser) return '';
    return consultations
      .filter(
        (b) =>
          String(b.student_id) === String(currentUser.id) ||
          String(b.teacher_id) === String(currentUser.id)
      )
      .map(
        (b) =>
          `${b.id
}:${b.date
}:${b.time_slot
}:${b.is_cancelled ? '1' : '0'
}:${b.cancel_reason || ''
}`
      )
      .sort()
      .join('|');
  }, [consultations, currentUser]);

  useEffect(() => {
    if (!currentUser || !hasLoadedConsultations) return;
    const storageKey = `piano_consultations_seen_${currentUser.id
}`;
    try {
      const seenSignature = localStorage.getItem(storageKey);
      if (showConsultationsView) {
        localStorage.setItem(storageKey, consultationsSignature);
        setHasConsultationChanges(false);
      } else if (seenSignature === null) {
        localStorage.setItem(storageKey, consultationsSignature);
        setHasConsultationChanges(false);
      } else {
        setHasConsultationChanges(seenSignature !== consultationsSignature);
      }
    } catch {}
  }, [currentUser, hasLoadedConsultations, showConsultationsView, consultationsSignature]);

  const receivedMessagesSignature = useMemo(() => {
    if (!currentUser) return '';
    return receivedMessages
      .map((m) => String(m.id))
      .sort()
      .join('|');
  }, [receivedMessages, currentUser]);

  useEffect(() => {
    if (!currentUser || !hasLoadedMessages) return;
    const storageKey = `piano_messages_seen_${currentUser.id
}`;
    try {
      const seenSignature = localStorage.getItem(storageKey);
      if (seenSignature === null) {
        localStorage.setItem(storageKey, receivedMessagesSignature);
        setHasNewMessages(false);
      } else {
        setHasNewMessages(seenSignature !== receivedMessagesSignature);
      }
    } catch {}
  }, [currentUser, hasLoadedMessages, receivedMessagesSignature]);

  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dt = new Date(viewYear, viewMonth, day);
      cells.push({
        day,
        dateKey: toDateKey(dt),
        isPast: dt < today,
        isToday: toDateKey(dt) === todayKey,
      });
    }
    return cells;
  }, [viewYear, viewMonth, today, todayKey]);

  const bookedDatesSet = useMemo(() => {
    const set = new Set();
    consultations.forEach((b) => {
      if (!b.is_cancelled && (!selectedTeacherId || String(b.teacher_id) === String(selectedTeacherId))) {
        set.add(b.date);
      }
    });
    return set;
  }, [consultations, selectedTeacherId]);

  const bookingsForSelectedDay = useMemo(() => {
    const map = {};
    consultations.forEach((b) => {
      if (!b.is_cancelled && b.date === selectedDate && String(b.teacher_id) === String(selectedTeacherId)) {
        map[b.time_slot] = b;
      }
    });
    return map;
  }, [consultations, selectedDate, selectedTeacherId]);

  const myConsultations = useMemo(() => {
    if (!currentUser) return [];
    return consultations.filter(
      (b) =>
        !b.is_cancelled &&
        b.date >= todayKey &&
        (String(b.student_id) === String(currentUser.id) ||
          String(b.teacher_id) === String(currentUser.id))
    );
  }, [consultations, currentUser, todayKey]);

  const myCancelledConsultations = useMemo(() => {
    if (!currentUser) return [];
    return consultations.filter(
      (b) =>
        b.is_cancelled &&
        b.date >= todayKey &&
        (String(b.student_id) === String(currentUser.id) ||
          String(b.teacher_id) === String(currentUser.id))
    );
  }, [consultations, currentUser, todayKey]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleBook = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!currentUser) {
      setError('Zaloguj się, aby zarezerwować konsultację.');
      return;
    }

    if (!selectedTeacherId) {
      setError('Wybierz nauczyciela do konsultacji.');
      return;
    }

    if (!selectedSlot) {
      setError('Wybierz wolną godzinę konsultacji.');
      return;
    }

    if (selectedDate < todayKey || isSlotInPast(selectedDate, selectedSlot)) {
      setError('Nie można rezerwować terminów ani godzin, które już minęły.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(apiUrl('/api/consultations/'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_id: currentUser.id,
          student_username: currentUser.username,
          teacher_id: Number(selectedTeacherId),
          date: selectedDate,
          time_slot: selectedSlot,
          topic: topic.trim(),
        }),
      });

      let data = {};
      try {
        data = await res.json();
      } catch {}

      if (!res.ok) {
        setError(data.error || `Błąd serwera (${res.status
}) podczas rezerwacji terminu.`);
        setSubmitting(false);
        return;
      }

      if (data.booking) {
        setConsultations((prev) => [...prev, data.booking]);
      }
      setSuccessMsg(data.message || 'Konsultacja została zarezerwowana.');
      setSelectedSlot('');
      setTopic('');
      notifyOtherTabs();
      fetchTeachersAndBookings({ silent: true });
    } catch {
      setError('Brak połączenia z serwerem. Upewnij się, że backend jest uruchomiony.');
    } finally {
      setSubmitting(false);
    }
  };

  const openCancelModal = (booking) => {
    setCancelTarget(booking);
    setCancelReason('');
    setError('');
    setSuccessMsg('');
  };

  const handleToggleCompleted = async (booking) => {
    if (!currentUser || currentUser.role !== 'teacher') return;
    const nextCompleted = !booking.is_completed;
    setError('');
    setConsultations((prev) =>
      prev.map((item) =>
        item.id === booking.id ? { ...item, is_completed: nextCompleted } : item
      )
    );
    try {
      const res = await fetch(apiUrl(`/api/consultations/${booking.id}/`), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: currentUser.id,
          is_completed: nextCompleted,
        }),
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data.booking) {
          setConsultations((prev) =>
            prev.map((item) => (item.id === data.booking.id ? data.booking : item))
          );
        }
        notifyOtherTabs();
      } else {
        setConsultations((prev) =>
          prev.map((item) =>
            item.id === booking.id ? { ...item, is_completed: booking.is_completed } : item
          )
        );
        setError('Nie udało się zaktualizować statusu konsultacji.');
      }
    } catch {
      setConsultations((prev) =>
        prev.map((item) =>
          item.id === booking.id ? { ...item, is_completed: booking.is_completed } : item
        )
      );
      setError('Błąd połączenia z serwerem.');
    }
  };

  const closeCancelModal = () => {
    if (cancelling) return;
    setCancelTarget(null);
    setCancelReason('');
  };

  const handleConfirmCancelBooking = async (e) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setError('');
    setSuccessMsg('');
    setCancelling(true);
    try {
      const res = await fetch(apiUrl(`/api/consultations/${cancelTarget.id
}/`), {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason: cancelReason.trim(),
          cancelled_by: currentUser ? currentUser.username : '',
        }),
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data.booking) {
          setConsultations((prev) =>
            prev.map((item) => (item.id === data.booking.id ? data.booking : item))
          );
        }
        setCancelTarget(null);
        setCancelReason('');
        setSuccessMsg('Rezerwacja została odwołana.');
        notifyOtherTabs();
        fetchTeachersAndBookings({ silent: true });
      } else {
        setError('Nie udało się odwołać rezerwacji.');
      }
    } catch {
      setError('Błąd połączenia z serwerem.');
    } finally {
      setCancelling(false);
    }
  };

  const handleAnswerIncomingCall = () => {
    if (!incomingCall) return;
    const qs = new URLSearchParams({
      mode: 'incoming',
      type: incomingCall.call_type || 'audio',
      callId: incomingCall.call_id,
      peerName: incomingCall.caller_name,
    });
    const url = `${appPath('/call')
}?${qs.toString()
}`;
    setIncomingCall(null);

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
      `width=${width
},height=${height
},left=${left
},top=${top
},resizable=yes,scrollbars=no`
    );
    if (!win) {
      window.location.href = url;
    } else {
      win.focus();
    }
  };

  const handleRejectIncomingCall = async () => {
    if (!incomingCall) return;
    const cid = incomingCall.call_id;
    setIncomingCall(null);
    try {
      await fetch(apiUrl(`/api/calls/${cid
}/end/`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reject' }),
      });
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel('piano_messages');
        ch.postMessage({ type: 'updated', ts: Date.now() });
        ch.close();
      }
    } catch {}
  };

  const isSelectedDatePast = selectedDate < todayKey;

  if (!currentUser) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8 max-w-6xl w-full mx-auto my-auto">
        <div className="w-full max-w-2xl bg-slate-900/90 border border-slate-800 rounded-2xl p-8 sm:p-12 shadow-2xl backdrop-blur-md text-center space-y-6">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-amber-500 to-amber-700 flex items-center justify-center shadow-lg shadow-amber-500/25 border border-amber-400/30">
            <Piano className="w-9 h-9 text-slate-950" />
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
              Witaj w <span className="text-amber-400">Practice Music Learning</span>
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl mx-auto">
              Interaktywna platforma do nauki gry na pianinie. Ćwicz na wirtualnej 2-oktawowej klawiaturze, korzystaj z materiałów dydaktycznych PDF przygotowanych przez nauczycieli oraz rezerwuj indywidualne konsultacje.
            </p>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={onNavigateToAuth}
              className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-lg shadow-amber-500/20 inline-flex items-center gap-2 transition-all transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Zaloguj się lub utwórz konto</span>
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 flex flex-col items-center justify-start p-4 sm:p-8 max-w-6xl w-full mx-auto">
      <div className="w-full max-w-4xl space-y-6">

        {!showConsultationsView && (
          <div className="px-1 pt-1 text-center">
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Witaj, <span className="text-amber-400">{currentUser.first_name || currentUser.username}</span>!
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Co chcesz zrobić?
            </p>
          </div>
        )}

        {incomingCall && (
          <div className="w-full bg-amber-500/10 border border-amber-500/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl backdrop-blur-md">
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
                <span>Odbierz</span>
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

        {!showConsultationsView ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

            <section
              className={`relative bg-slate-900/90 border rounded-2xl p-6 sm:p-8 shadow-2xl backdrop-blur-md flex flex-col items-center justify-between text-center min-h-[220px] gap-6 transition-colors ${                hasConsultationChanges
                  ? 'border-amber-500/60 hover:border-amber-400'
                  : 'border-slate-800 hover:border-amber-500/40'
}`}
            >
              {hasConsultationChanges && (
                <div
                  title="Ktoś zaplanował lub odwołał konsultację"
                  className="absolute top-3.5 right-3.5 inline-flex items-center justify-center w-8 h-8 rounded-full bg-red-500/15 border border-red-500/40 shadow-sm"
                >
                  <Bell className="w-4 h-4 text-red-500" />
                </div>
              )}

              <div className="flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <CalendarIcon className="w-6 h-6" />
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  Rezerwacja konsultacji
                </h2>
              </div>

              <button
                type="button"
                onClick={onOpenConsultations}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              >
                <CalendarIcon className="w-4 h-4" />
                <span>{isStudent ? 'Umów konsultację' : 'Otwórz konsultacje'}</span>
              </button>
            </section>

            <section className="bg-slate-900/90 border border-slate-800 hover:border-amber-500/40 rounded-2xl p-6 sm:p-8 shadow-2xl backdrop-blur-md flex flex-col items-center justify-between text-center min-h-[220px] gap-6 transition-colors">
              <div className="flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <FileText className="w-6 h-6" />
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  Materiały
                </h2>
              </div>

              <button
                type="button"
                onClick={onNavigateToMaterials}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>{isStudent ? 'Przeglądaj materiały' : 'Zarządzaj materiałami'}</span>
              </button>
            </section>

            <section className="bg-slate-900/90 border border-slate-800 hover:border-amber-500/40 rounded-2xl p-6 sm:p-8 shadow-2xl backdrop-blur-md flex flex-col items-center justify-between text-center min-h-[220px] gap-6 transition-colors">
              <div className="flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <Piano className="w-6 h-6" />
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  Wirtualne pianino
                </h2>
              </div>

              <button
                type="button"
                onClick={onNavigateToPiano}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              >
                <Piano className="w-4 h-4" />
                <span>Otwórz pianino</span>
              </button>
            </section>

            <section
              className={`relative bg-slate-900/90 border rounded-2xl p-6 sm:p-8 shadow-2xl backdrop-blur-md flex flex-col items-center justify-between text-center min-h-[220px] gap-6 transition-colors ${                hasNewMessages
                  ? 'border-amber-500/60 hover:border-amber-400'
                  : 'border-slate-800 hover:border-amber-500/40'
}`}
            >
              {hasNewMessages && (
                <div
                  title="Masz nowe wiadomości"
                  className="absolute top-3.5 right-3.5 inline-flex items-center justify-center w-8 h-8 rounded-full bg-red-500/15 border border-red-500/40 shadow-sm"
                >
                  <Bell className="w-4 h-4 text-red-500" />
                </div>
              )}

              <div className="flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <MessageSquare className="w-6 h-6" />
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  {isStudent ? 'Kontakt z nauczycielami' : 'Kontakt ze studentami'}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (currentUser) {
                    try {
                      localStorage.setItem(
                        `piano_messages_seen_${currentUser.id
}`,
                        receivedMessagesSignature
                      );
                    } catch {}
                  }
                  setHasNewMessages(false);
                  if (onNavigateToContact) onNavigateToContact();
                }}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                <span>{isStudent ? 'Napisz wiadomość' : 'Otwórz wiadomości'}</span>
              </button>
            </section>

          </div>
        ) : (
          <div className="space-y-3">
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-amber-400 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Wróć do sekcji</span>
            </button>

            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl backdrop-blur-md space-y-6">

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                <CalendarIcon className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                  Kalendarz konsultacji z nauczycielem
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Wybierz dzień, nauczyciela oraz dostępną godzinę
                </p>
              </div>
            </div>

            {isStudent && (
              <div className="flex flex-col gap-1 min-w-[200px]">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Nauczyciel
                </label>
                {teachers.length > 0 ? (
                  <select
                    value={selectedTeacherId}
                    onChange={(e) => {
                      setSelectedTeacherId(e.target.value);
                      setSelectedSlot('');
                    }}
                    className="bg-slate-950 border border-slate-800 focus:border-amber-500/70 rounded-xl px-3 py-2 text-xs font-semibold text-slate-100 focus:outline-none cursor-pointer"
                  >
                    {teachers.map((t) => {
                      const myAssigned = teachers.find((x) => x.is_assigned_to_me);
                      const isDisabled = myAssigned
                        ? !t.is_assigned_to_me
                        : Boolean(t.is_taken_by_other);
                      return (
                        <option key={t.id} value={t.id} disabled={isDisabled}>
                          {t.display_name || t.username}
                          {t.is_taken_by_other ? ' (Zajęty)' : ''}
                          {t.is_assigned_to_me ? ' (Twój nauczyciel)' : ''}
                        </option>
                      );
                    })}
                  </select>
                ) : (
                  <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-500">
                    {loading ? 'Ładowanie...' : 'Brak zarejestrowanych nauczycieli'}
                  </div>
                )}
              </div>
            )}
          </div>

          {error && (
            <div className="w-full flex items-center gap-2 bg-red-500/10 border border-red-500/30 text-red-300 text-xs px-3.5 py-2.5 rounded-xl">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="w-full flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs px-3.5 py-2.5 rounded-xl">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

            <div className="lg:col-span-7 bg-slate-950/70 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-amber-400 transition-colors cursor-pointer"
                  title="Poprzedni miesiąc"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-sm font-bold text-white tracking-tight">
                  {MONTH_NAMES_PL[viewMonth]} {viewYear}
                </span>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-amber-400 transition-colors cursor-pointer"
                  title="Następny miesiąc"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center">
                {WEEKDAYS_PL.map((d) => (
                  <div
                    key={d}
                    className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 py-1"
                  >
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {calendarDays.map((cell, idx) => {
                  if (!cell) {
                    return <div key={`empty-${idx
}`} className="h-10" />;
                  }
                  const isSelected = cell.dateKey === selectedDate;
                  const hasBooking = bookedDatesSet.has(cell.dateKey);

                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onClick={() => {
                        setSelectedDate(cell.dateKey);
                        setSelectedSlot('');
                        setError('');
                      }}
                      className={`relative h-10 rounded-xl text-xs font-semibold flex flex-col items-center justify-center transition-all cursor-pointer border ${                        isSelected
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold shadow-md shadow-amber-500/20'
                          : cell.isPast
                          ? 'bg-slate-950/40 text-slate-600 border-transparent hover:border-slate-800'
                          : cell.isToday
                          ? 'bg-slate-900 text-amber-400 border-amber-500/40 hover:bg-slate-800'
                          : 'bg-slate-900/70 text-slate-200 border-slate-800/80 hover:border-slate-700 hover:bg-slate-800'
}`}
                    >
                      <span>{cell.day}</span>
                      {hasBooking && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full mt-0.5 ${                            isSelected ? 'bg-slate-950' : 'bg-amber-400'
}`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px] text-slate-500">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
                  <span>Dzień z rezerwacjami</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setViewYear(today.getFullYear());
                    setViewMonth(today.getMonth());
                    setSelectedDate(todayKey);
                    setSelectedSlot('');
                  }}
                  className="text-amber-400 hover:text-amber-300 font-semibold cursor-pointer"
                >
                  Dzisiaj
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 bg-slate-950/70 border border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-4">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Dostępne godziny</span>
                  </span>
                  <h3 className="text-sm font-bold text-white capitalize mt-1">
                    {formatReadableDate(selectedDate)}
                  </h3>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {TIME_SLOTS.map((slot) => {
                    const existing = bookingsForSelectedDay[slot];
                    const isBooked = Boolean(existing);
                    const isPastSlot = isSlotInPast(selectedDate, slot);
                    const isSelected = selectedSlot === slot && !isPastSlot;
                    const disabled = isBooked || isSelectedDatePast || isPastSlot || !selectedTeacherId;

                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={disabled}
                        onClick={() => setSelectedSlot(isSelected ? '' : slot)}
                        title={
                          isBooked
                            ? `Zajęte (${existing.student_name
})`
                            : isPastSlot || isSelectedDatePast
                            ? 'Ta godzina już minęła'
                            : `Wybierz godzinę ${slot
}`
                        }
                        className={`py-2 px-2 rounded-xl text-xs font-mono font-bold border transition-all ${                          isBooked
                            ? 'bg-slate-950 text-slate-600 border-slate-800/60 line-through cursor-not-allowed'
                            : isSelected
                            ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-500/20 cursor-pointer'
                            : isPastSlot || isSelectedDatePast || !selectedTeacherId
                            ? 'bg-slate-900/40 text-slate-600 border-slate-800/60 opacity-60 cursor-not-allowed'
                            : 'bg-slate-900 text-slate-200 border-slate-800 hover:border-amber-500/60 hover:text-amber-400 cursor-pointer'
}`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>

                {!currentUser ? (
                  <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 text-center space-y-3">
                    <p className="text-xs text-slate-400">
                      Zaloguj się, aby móc rezerwować wybrane terminy konsultacji.
                    </p>
                    <button
                      type="button"
                      onClick={onNavigateToAuth}
                      className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Przejdź do logowania</span>
                    </button>
                  </div>
                ) : currentUser.role === 'teacher' ? (
                  <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 text-xs text-slate-400 space-y-1">
                    <div className="font-bold text-amber-400 flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Widok nauczyciela</span>
                    </div>
                    <p>
                      Zarezerwowane przez studentów godziny są przekreślone w kalendarzu. Pełną listę Twoich konsultacji znajdziesz poniżej.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleBook} className="space-y-3 pt-1">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1">
                        Temat konsultacji (opcjonalnie)
                      </label>
                      <input
                        type="text"
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        placeholder="np. Gama C-dur, akordy, rytmika..."
                        className="w-full bg-slate-900 border border-slate-800 focus:border-amber-500/70 rounded-xl px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none transition-colors"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting || !selectedSlot || !selectedTeacherId || isSelectedDatePast}
                      className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 disabled:opacity-40 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
                    >
                      {submitting
                        ? 'Rezerwowanie...'
                        : selectedSlot
                        ? `Zarezerwuj (${selectedSlot
})`
                        : 'Wybierz godzinę'}
                    </button>
                  </form>
                )}
              </div>
            </div>

          </div>

          {currentUser && (
            <div className="pt-4 border-t border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <User className="w-4 h-4 text-amber-400" />
                  <span>
                    {currentUser.role === 'teacher'
                      ? 'Zarezerwowane konsultacje'
                      : 'Twoje nadchodzące konsultacje'}
                  </span>
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  Liczba: {myConsultations.length}
                </span>
              </div>

              {myConsultations.length === 0 ? (
                <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 text-center text-xs text-slate-500">
                  Brak nadchodzących rezerwacji.
                </div>
              ) : (
                <div className="space-y-2">
                  {myConsultations.map((b) => (
                    <div
                      key={b.id}
                      className={`rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border transition-colors ${
                        b.is_completed
                          ? 'bg-emerald-950/20 border-emerald-500/40'
                          : 'bg-slate-950/80 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-400 font-mono text-xs font-bold shrink-0">
                          {b.date} • {b.time_slot}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5 flex-wrap min-w-0">
                            <span className="truncate">
                              {currentUser.role === 'teacher'
                                ? `Student: ${b.student_name
}`
                                : `Nauczyciel: ${b.teacher_name
}`}
                            </span>
                            <StatusDot
                              status={
                                currentUser.role === 'teacher'
                                  ? b.student_status
                                  : b.teacher_status
                              }
                            />
                            {b.is_completed && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Zakończono</span>
                              </span>
                            )}
                          </div>
                          {b.topic && (
                            <p className="text-[11px] text-slate-400 truncate mt-0.5">
                              Temat: {b.topic}
                            </p>
                          )}
                        </div>
                      </div>

                      {!b.is_completed && (
                        <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                          {currentUser.role === 'teacher' && (
                            <button
                              type="button"
                              onClick={() => handleToggleCompleted(b)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Odznacz</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => openCancelModal(b)}
                            className="px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Odwołaj</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {myCancelledConsultations.length > 0 && (
                <div className="pt-3 space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Odwołane konsultacje
                  </div>
                  {myCancelledConsultations.map((b) => (
                    <div
                      key={b.id}
                      className="bg-red-950/15 border border-red-500/25 rounded-xl px-4 py-3 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="px-2 py-0.5 rounded-md bg-red-500/15 border border-red-500/30 text-red-400 font-mono text-[11px] font-bold">
                            {b.date} • {b.time_slot}
                          </span>
                          <span className="text-xs font-semibold text-slate-200">
                            {currentUser.role === 'teacher'
                              ? `Student: ${b.student_name
}`
                              : `Nauczyciel: ${b.teacher_name
}`}
                          </span>
                        </div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-red-400">
                          Odwołano{b.cancelled_by ? ` przez: ${b.cancelled_by
}` : ''}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 flex items-start gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                        <span>
                          <strong className="text-slate-400 font-semibold">Powód: </strong>
                          {b.cancel_reason || 'Nie podano powodu.'}
                        </span>
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

            </div>
          </div>
        )}

      </div>

      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={closeCancelModal}
        >
          <div
            className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white tracking-tight">
                  Odwołanie konsultacji
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {cancelTarget.date} • {cancelTarget.time_slot} (
                  {currentUser?.role === 'teacher'
                    ? `Student: ${cancelTarget.student_name
}`
                    : `Nauczyciel: ${cancelTarget.teacher_name
}`}
                  )
                </p>
              </div>
              <button
                type="button"
                onClick={closeCancelModal}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmCancelBooking} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                  Powód odwołania konsultacji
                </label>
                <textarea
                  rows={3}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Napisz powód odwołania (np. nagła zmiana planów, prośba o inny termin)..."
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500/70 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none transition-colors resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={closeCancelModal}
                  className="px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  disabled={cancelling}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{cancelling ? 'Odwoływanie...' : 'Potwierdź odwołanie'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

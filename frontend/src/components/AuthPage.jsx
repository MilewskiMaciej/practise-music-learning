import React, { useState, useEffect } from 'react';
import { apiUrl } from '../api';
import {
  LogIn,
  UserPlus,
  User,
  Mail,
  Lock,
  ArrowLeft,
  LogOut,
  Trash2,
  CheckCircle2,
  AlertCircle,
  GraduationCap,
  BookOpen,
  Eye,
  EyeOff,
} from 'lucide-react';

export default function AuthPage({ currentUser, onAuthSuccess, onLogout, onBackHome }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [role, setRole] = useState('student'); // 'student' | 'teacher'
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [usernameStatus, setUsernameStatus] = useState(null); // null | 'checking' | 'available' | 'taken' | 'too_short'

  useEffect(() => {
    if (mode !== 'register') {
      setUsernameStatus(null);
      return;
    }
    const trimmed = username.trim();
    if (!trimmed) {
      setUsernameStatus(null);
      return;
    }
    if (trimmed.length < 3) {
      setUsernameStatus('too_short');
      return;
    }

    let cancelled = false;
    setUsernameStatus('checking');
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          apiUrl(`/api/auth/check-username/?username=${encodeURIComponent(trimmed)}`),
          { cache: 'no-store' }
        );
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (cancelled) return;
        setUsernameStatus(data.available ? 'available' : 'taken');
      } catch {
        if (!cancelled) setUsernameStatus(null);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username, mode]);

  const passwordRules = [
    { key: 'length', label: 'Co najmniej 8 znaków', valid: password.length >= 8 },
    { key: 'upper', label: 'Wielka litera (A–Z)', valid: /[A-ZĄĆĘŁŃÓŚŹŻ]/.test(password) },
    { key: 'lower', label: 'Mała litera (a–z)', valid: /[a-ząćęłńóśźż]/.test(password) },
    { key: 'digit', label: 'Cyfra (0–9)', valid: /\d/.test(password) },
    { key: 'special', label: 'Znak specjalny (np. !@#$%^&*)', valid: /[^A-Za-z0-9ĄĆĘŁŃÓŚŹŻąćęłńóśźż\s]/.test(password) },
  ];

  const switchMode = (newMode) => {
    setMode(newMode);
    setError('');
    setSuccessMsg('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const handleDeleteAccount = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!currentUser) return;
    if (!deletePassword) {
      setError('Podaj hasło, aby potwierdzić usunięcie konta.');
      return;
    }
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const response = await fetch(apiUrl('/api/auth/delete/'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: currentUser.id,
          username: currentUser.username,
          password: deletePassword,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Nie udało się usunąć konta.');
        setLoading(false);
        return;
      }

      setConfirmingDelete(false);
      setDeletePassword('');
      onLogout();
      setMode('login');
      setSuccessMsg(data.message || 'Konto zostało trwale usunięte.');
    } catch {
      setError('Brak połączenia z serwerem. Upewnij się, że backend jest uruchomiony.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (mode === 'register') {
      if (!firstName.trim() || !lastName.trim()) {
        setError('Podaj swoje imię i nazwisko.');
        return;
      }
      if (username.trim().length < 3) {
        setError('Nazwa użytkownika musi mieć co najmniej 3 znaki.');
        return;
      }
      if (usernameStatus === 'taken') {
        setError('Ta nazwa użytkownika jest już zajęta. Wybierz inną.');
        return;
      }
      const failedRules = passwordRules.filter((r) => !r.valid);
      if (failedRules.length > 0) {
        setError(`Hasło nie spełnia wymagań: ${failedRules.map((r) => r.label.toLowerCase()).join(', ')}.`);
        return;
      }
      if (password !== confirmPassword) {
        setError('Podane hasła nie są identyczne.');
        return;
      }
    }

    setLoading(true);
    const endpoint = mode === 'login' ? '/api/auth/login/' : '/api/auth/register/';
    const payload =
      mode === 'login'
        ? { username, password }
        : {
            first_name: firstName.trim(),
            last_name: lastName.trim(),
            username,
            email,
            password,
            role,
          };

    try {
      const response = await fetch(apiUrl(endpoint), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Wystąpił błąd podczas autoryzacji.');
        setLoading(false);
        return;
      }

      setSuccessMsg(data.message || (mode === 'login' ? 'Zalogowano pomyślnie.' : 'Konto utworzone pomyślnie.'));
      setPassword('');
      setConfirmPassword('');
      if (onAuthSuccess && data.user) {
        onAuthSuccess(data.user);
      }
    } catch {
      setError('Brak połączenia z serwerem. Upewnij się, że backend jest uruchomiony.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8 max-w-6xl w-full mx-auto my-auto">
      <div className="w-full max-w-md">
        
        {/* Przycisk powrotu na stronę główną */}
        <button
          type="button"
          onClick={onBackHome}
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-amber-400 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Powrót na stronę główną</span>
        </button>

        {/* Karta autoryzacji w stylu pianina */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl backdrop-blur-md">
          {currentUser ? (
            <div className="flex flex-col items-center text-center space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shadow-inner">
                {currentUser.role === 'teacher' ? (
                  <BookOpen className="w-7 h-7" />
                ) : (
                  <GraduationCap className="w-7 h-7" />
                )}
              </div>

              <div className="space-y-1.5 flex flex-col items-center">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                  Zalogowany użytkownik
                </span>
                <h2 className="text-xl font-bold text-white">
                  {[currentUser.first_name, currentUser.last_name].filter(Boolean).join(' ') || currentUser.username}
                </h2>
                {(currentUser.first_name || currentUser.last_name) && (
                  <p className="text-xs font-medium text-slate-400">
                    @{currentUser.username}
                  </p>
                )}
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                  {currentUser.role === 'teacher' ? (
                    <>
                      <BookOpen className="w-3 h-3" />
                      <span>Nauczyciel</span>
                    </>
                  ) : (
                    <>
                      <GraduationCap className="w-3 h-3" />
                      <span>Student</span>
                    </>
                  )}
                </span>
                {currentUser.email && (
                  <p className="text-xs text-slate-400">{currentUser.email}</p>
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
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              <div className="w-full pt-2 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setSuccessMsg('');
                    setError('');
                    setConfirmingDelete(false);
                    setDeletePassword('');
                    onLogout();
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 text-amber-400" />
                  <span>Wyloguj się</span>
                </button>

                {!confirmingDelete ? (
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setSuccessMsg('');
                      setDeletePassword('');
                      setConfirmingDelete(true);
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Usuń konto</span>
                  </button>
                ) : (
                  <form
                    onSubmit={handleDeleteAccount}
                    className="w-full bg-red-950/30 border border-red-500/40 rounded-xl p-3.5 space-y-3 text-left"
                  >
                    <p className="text-xs text-red-200 font-medium text-center">
                      Czy na pewno chcesz trwale usunąć swoje konto? Tej operacji nie można cofnąć.
                    </p>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-red-200/80 mb-1.5">
                        Potwierdź hasłem
                      </label>
                      <div className="relative">
                        <Lock className="w-3.5 h-3.5 text-red-300/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="password"
                          required
                          autoFocus
                          value={deletePassword}
                          onChange={(e) => setDeletePassword(e.target.value)}
                          placeholder="Wpisz swoje hasło"
                          className="w-full bg-slate-950/90 border border-red-500/40 focus:border-red-400 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none transition-colors"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="submit"
                        disabled={loading || !deletePassword}
                        className="py-2 px-3 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-bold text-xs transition-colors cursor-pointer"
                      >
                        {loading ? 'Usuwanie...' : 'Tak, usuń'}
                      </button>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => {
                          setConfirmingDelete(false);
                          setDeletePassword('');
                          setError('');
                        }}
                        className="py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 font-semibold text-xs transition-colors cursor-pointer"
                      >
                        Anuluj
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Przełącznik zakładek: Logowanie / Rejestracja */}
              <div className="grid grid-cols-2 bg-slate-950 p-1 rounded-xl border border-slate-800 mb-6">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    mode === 'login'
                      ? 'bg-slate-800 text-amber-400 shadow-sm border border-slate-700/60'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Logowanie</span>
                </button>

                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    mode === 'register'
                      ? 'bg-slate-800 text-amber-400 shadow-sm border border-slate-700/60'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Rejestracja</span>
                </button>
              </div>

              {/* Nagłówek formularza */}
              <div className="mb-6">
                <h2 className="text-lg font-bold text-white tracking-tight">
                  {mode === 'login' ? 'Zaloguj się na konto' : 'Utwórz nowe konto'}
                </h2>
              </div>

              {/* Komunikaty błędów i sukcesu */}
              {error && (
                <div className="mb-4 flex items-center gap-2 bg-red-500/10 border border-red-500/30 text-red-300 text-xs px-3.5 py-2.5 rounded-xl">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                  <span>{error}</span>
                </div>
              )}

              {successMsg && (
                <div className="mb-4 flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs px-3.5 py-2.5 rounded-xl">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* Formularz */}
              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'register' && (
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                      Rejestruję się jako
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setRole('student')}
                        className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          role === 'student'
                            ? 'bg-amber-500/15 border-amber-500 text-amber-400 shadow-sm'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                        }`}
                      >
                        <GraduationCap className="w-4 h-4" />
                        <span>Student</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setRole('teacher')}
                        className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          role === 'teacher'
                            ? 'bg-amber-500/15 border-amber-500 text-amber-400 shadow-sm'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                        }`}
                      >
                        <BookOpen className="w-4 h-4" />
                        <span>Nauczyciel</span>
                      </button>
                    </div>
                  </div>
                )}

                {mode === 'register' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                        Imię
                      </label>
                      <input
                        type="text"
                        required
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="np. Jan"
                        className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500/70 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                        Nazwisko
                      </label>
                      <input
                        type="text"
                        required
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder="np. Kowalski"
                        className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500/70 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none transition-colors"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                    {mode === 'login' ? 'Nazwa użytkownika lub e-mail' : 'Nazwa użytkownika'}
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={mode === 'login' ? 'np. jan_kowalski' : 'Wybierz nazwę użytkownika'}
                      className={`w-full bg-slate-950 border rounded-xl pl-10 pr-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none transition-colors ${
                        mode === 'register' && usernameStatus === 'taken'
                          ? 'border-red-500/70 focus:border-red-500'
                          : mode === 'register' && usernameStatus === 'available'
                            ? 'border-emerald-500/60 focus:border-emerald-500'
                            : 'border-slate-800 focus:border-amber-500/70'
                      }`}
                    />
                  </div>
                  {mode === 'register' && usernameStatus && (
                    <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
                      {usernameStatus === 'checking' && (
                        <span className="text-slate-400">Sprawdzanie dostępności nazwy...</span>
                      )}
                      {usernameStatus === 'too_short' && (
                        <span className="text-slate-400">Nazwa użytkownika musi mieć co najmniej 3 znaki.</span>
                      )}
                      {usernameStatus === 'available' && (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span className="text-emerald-400">Nazwa użytkownika jest dostępna.</span>
                        </>
                      )}
                      {usernameStatus === 'taken' && (
                        <>
                          <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                          <span className="text-red-400">Ta nazwa użytkownika jest już zajęta.</span>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {mode === 'register' && (
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                      Adres e-mail
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="twoj@email.pl"
                        className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500/70 rounded-xl pl-10 pr-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none transition-colors"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                    Hasło
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500/70 rounded-xl pl-10 pr-10 py-2.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      title={showPassword ? 'Ukryj hasło' : 'Pokaż hasło'}
                      aria-label={showPassword ? 'Ukryj hasło' : 'Pokaż hasło'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-amber-400 transition-colors cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  {mode === 'register' && (
                    <ul className="mt-2.5 space-y-1 bg-slate-950/70 border border-slate-800/80 rounded-xl px-3 py-2.5">
                      {passwordRules.map((rule) => (
                        <li
                          key={rule.key}
                          className={`flex items-center gap-2 text-[11px] transition-colors ${
                            rule.valid ? 'text-emerald-400' : 'text-slate-400'
                          }`}
                        >
                          <CheckCircle2
                            className={`w-3.5 h-3.5 shrink-0 ${
                              rule.valid ? 'text-emerald-400' : 'text-slate-600'
                            }`}
                          />
                          <span>{rule.label}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {mode === 'register' && (
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                      Powtórz hasło
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500/70 rounded-xl pl-10 pr-10 py-2.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        title={showConfirmPassword ? 'Ukryj hasło' : 'Pokaż hasło'}
                        aria-label={showConfirmPassword ? 'Ukryj hasło' : 'Pokaż hasło'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-amber-400 transition-colors cursor-pointer"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || (mode === 'register' && usernameStatus === 'taken')}
                  className="w-full mt-2 py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 disabled:opacity-50 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  {mode === 'login' ? (
                    <>
                      <LogIn className="w-4 h-4" />
                      <span>{loading ? 'Logowanie...' : 'Zaloguj się'}</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      <span>{loading ? 'Tworzenie konta...' : 'Zarejestruj się'}</span>
                    </>
                  )}
                </button>
              </form>
            </>
          )}
        </div>

      </div>
    </main>
  );
}

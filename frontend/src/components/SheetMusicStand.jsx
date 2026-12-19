import React, { useState, useEffect, useCallback } from 'react';
import { apiUrl } from '../api';
import {
  FileText,
  Music,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  RefreshCw,
} from 'lucide-react';

export default function SheetMusicStand() {
  const [sheets, setSheets] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isTall, setIsTall] = useState(false);

  const fetchSheets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/materials/?category=Nuty'), { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const list = (Array.isArray(data) ? data : []).filter(
          (item) => (item.category || '').trim().toLowerCase() === 'nuty'
        );
        setSheets(list);
        setSelectedId((prev) => {
          if (prev && list.some((item) => String(item.id) === String(prev))) {
            return prev;
          }
          return list.length > 0 ? String(list[0].id) : '';
        });
      }
    } catch {
      // silent fallback
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSheets();
  }, [fetchSheets]);

  const selectedSheet = sheets.find((item) => String(item.id) === String(selectedId)) || null;

  return (
    <section className="w-full max-w-4xl bg-slate-900/90 border border-slate-800 rounded-2xl shadow-xl backdrop-blur-md overflow-hidden">
      {/* Pasek wyboru nut */}
      <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
            <Music className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-bold text-white tracking-tight">
              Nuty do ćwiczeń
            </h2>
            <p className="text-[10px] text-slate-400">
              Materiały z kategorii „Nuty”
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
          {sheets.length > 0 ? (
            <select
              value={selectedId}
              onChange={(e) => {
                setSelectedId(e.target.value);
                setIsCollapsed(false);
                // Blur immediately so computer keyboard keeps playing piano keys
                e.target.blur();
              }}
              aria-label="Wybierz nuty z kategorii Nuty"
              className="bg-slate-950 border border-slate-800 focus:border-amber-500/70 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-100 focus:outline-none cursor-pointer max-w-[260px]"
            >
              {sheets.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-[11px] text-slate-500 px-2">
              {loading ? 'Ładowanie nut...' : 'Brak plików w kategorii „Nuty”'}
            </span>
          )}

          <button
            type="button"
            onClick={(e) => {
              fetchSheets();
              e.currentTarget.blur();
            }}
            title="Odśwież listę nut"
            className="p-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-amber-400 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {selectedSheet && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  setIsTall((prev) => !prev);
                  e.currentTarget.blur();
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] font-semibold text-slate-300 hover:text-amber-400 transition-colors cursor-pointer"
              >
                {isTall ? 'Mniejsze okno' : 'Większe okno'}
              </button>

              <a
                href={apiUrl(selectedSheet.view_url)}
                target="_blank"
                rel="noreferrer"
                title="Otwórz nuty w nowej karcie"
                className="p-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-amber-400 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>

              <button
                type="button"
                onClick={(e) => {
                  setIsCollapsed((prev) => !prev);
                  e.currentTarget.blur();
                }}
                title={isCollapsed ? 'Rozwiń podgląd nut' : 'Zwiń podgląd nut'}
                className="p-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-amber-400 transition-colors cursor-pointer"
              >
                {isCollapsed ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronUp className="w-4 h-4" />
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Okno podglądu wybranych nut */}
      {!isCollapsed && (
        <div className="bg-slate-950">
          {selectedSheet ? (
            <iframe
              src={apiUrl(selectedSheet.view_url)}
              title={selectedSheet.title}
              className={`w-full transition-all duration-200 bg-slate-950 ${
                isTall ? 'h-[460px]' : 'h-[300px] sm:h-[340px]'
              }`}
            />
          ) : (
            <div className="py-8 px-4 flex flex-col items-center justify-center text-center gap-2 text-slate-500">
              <FileText className="w-7 h-7 text-slate-600" />
              <p className="text-xs">
                Brak opublikowanych materiałów w kategorii <strong className="text-amber-400">Nuty</strong>.
              </p>
              <p className="text-[11px] text-slate-500">
                Dodaj plik PDF z kategorią „Nuty” w sekcji Materiały, aby wyświetlać go tutaj podczas gry na pianinie.
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

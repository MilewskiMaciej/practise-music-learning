import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { apiUrl } from '../api';
import {
  Upload,
  FileText,
  Download,
  Eye,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  GraduationCap,
  Tag,
  Search,
  ArrowLeft,
  Film,
  Play,
} from 'lucide-react';

const DEFAULT_CATEGORIES = [
  'Nuty',
  'Gamy',
  'Akordy',
  'Teoria',
  'Utwory',
  'Rytmika',
  'Ćwiczenia',
  'Ogólne',
];

export default function MaterialsPage({ currentUser, onBackToHome }) {
  const [materials, setMaterials] = useState([]);
  const [materialsLoading, setMaterialsLoading] = useState(false);
  const [materialTitle, setMaterialTitle] = useState('');
  const [materialCategory, setMaterialCategory] = useState('');
  const [materialDesc, setMaterialDesc] = useState('');
  const [selectedPdf, setSelectedPdf] = useState(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [previewMaterial, setPreviewMaterial] = useState(null);

  const [titleSearch, setTitleSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fetchMaterials = useCallback(async () => {
    setMaterialsLoading(true);
    try {
      const res = await fetch(apiUrl('/api/materials/'));
      if (res.ok) {
        const data = await res.json();
        setMaterials(Array.isArray(data) ? data : []);
      }
    } catch {

    } finally {
      setMaterialsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMaterials();
  }, [fetchMaterials]);

  const existingCategories = useMemo(() => {
    const set = new Set();
    materials.forEach((m) => {
      const cat = (m.category || 'Ogólne').trim();
      if (cat) set.add(cat);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pl'));
  }, [materials]);

  const categorySuggestions = useMemo(() => {
    const set = new Set([...DEFAULT_CATEGORIES, ...existingCategories]);
    return Array.from(set);
  }, [existingCategories]);

  const filteredMaterials = useMemo(() => {
    const query = titleSearch.trim().toLowerCase();
    return materials.filter((item) => {
      const cat = (item.category || 'Ogólne').trim();
      const title = (item.title || '').trim();
      if (selectedCategory !== 'ALL' && cat.toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }
      if (query && !title.toLowerCase().includes(query)) {
        return false;
      }
      return true;
    });
  }, [materials, selectedCategory, titleSearch]);

  const formatFileSize = (bytes) => {
    if (!bytes || bytes <= 0) return 'PDF';
    if (bytes < 1024) return `${bytes
} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)
} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)
} MB`;
  };

  const handleUploadMaterial = async (e) => {
    e.preventDefault();
    if (!currentUser) return;
    setError('');
    setSuccessMsg('');

    if (!selectedPdf) {
      setError('Proszę wybrać plik PDF lub wideo MP4.');
      return;
    }

    const lowerSelectedName = selectedPdf.name.toLowerCase();
    if (!lowerSelectedName.endsWith('.pdf') && !lowerSelectedName.endsWith('.mp4')) {
      setError('Dozwolone są wyłącznie pliki PDF (.pdf) oraz wideo MP4 (.mp4).');
      return;
    }

    setUploadingPdf(true);
    const formData = new FormData();
    formData.append('user_id', currentUser.id);
    formData.append('username', currentUser.username);
    formData.append('title', materialTitle.trim() || selectedPdf.name.replace(/\.(pdf|mp4)$/i, ''));
    formData.append('category', materialCategory.trim() || 'Ogólne');
    formData.append('description', materialDesc.trim());
    formData.append('file', selectedPdf);

    try {
      const res = await fetch(apiUrl('/api/materials/'), {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Nie udało się przesłać pliku.');
        setUploadingPdf(false);
        return;
      }

      setSuccessMsg(data.message || 'Materiał został dodany.');
      setMaterialTitle('');
      setMaterialCategory('');
      setMaterialDesc('');
      setSelectedPdf(null);
      const fileInput = document.getElementById('materials-pdf-input');
      if (fileInput) fileInput.value = '';
      fetchMaterials();
    } catch {
      setError('Brak połączenia z serwerem podczas wysyłania pliku.');
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleDeleteMaterial = async (materialId) => {
    setError('');
    setSuccessMsg('');
    try {
      const res = await fetch(apiUrl(`/api/materials/${materialId
}/`), {
        method: 'DELETE',
      });
      if (res.ok) {
        if (previewMaterial && previewMaterial.id === materialId) {
          setPreviewMaterial(null);
        }
        setSuccessMsg('Materiał PDF został usunięty.');
        fetchMaterials();
      } else {
        setError('Nie udało się usunąć materiału.');
      }
    } catch {
      setError('Błąd połączenia z serwerem.');
    }
  };

  if (!currentUser) {
    return null;
  }

  return (
    <main className="flex-1 flex flex-col items-center justify-start p-4 sm:p-8 max-w-6xl w-full mx-auto">
      <div className="w-full max-w-4xl space-y-3">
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
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                    Materiały dydaktyczne (PDF i wideo MP4)
                  </h2>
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
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {currentUser.role === 'teacher'
                    ? 'Przesyłaj materiały PDF oraz wideo MP4 z podziałem na kategorie oraz zarządzaj plikami.'
                    : 'Wyszukuj, przeglądaj, odtwarzaj i pobieraj materiały PDF oraz wideo MP4 udostępnione przez nauczycieli.'}
                </p>
              </div>
            </div>

            <span className="text-xs font-mono text-slate-400 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800 self-start sm:self-center">
              Pliki: <strong className="text-amber-400">{filteredMaterials.length}</strong>
              {filteredMaterials.length !== materials.length && (
                <span className="text-slate-500"> / {materials.length}</span>
              )}
            </span>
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

          {currentUser.role === 'teacher' && (
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-amber-400 font-bold text-xs uppercase tracking-wider">
                <Upload className="w-4 h-4" />
                <span>Dodaj nowy materiał (PDF / MP4)</span>
              </div>

              <form onSubmit={handleUploadMaterial} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Tytuł materiału
                    </label>
                    <input
                      type="text"
                      value={materialTitle}
                      onChange={(e) => setMaterialTitle(e.target.value)}
                      placeholder="np. Ćwiczenia gamy C-dur"
                      className="w-full bg-slate-900 border border-slate-800 focus:border-amber-500/70 rounded-xl px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Kategoria
                    </label>
                    <div className="relative">
                      <Tag className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        list="material-category-suggestions"
                        value={materialCategory}
                        onChange={(e) => setMaterialCategory(e.target.value)}
                        placeholder="np. Gamy, Akordy, Teoria..."
                        className="w-full bg-slate-900 border border-slate-800 focus:border-amber-500/70 rounded-xl pl-8 pr-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none transition-colors"
                      />
                      <datalist id="material-category-suggestions">
                        {categorySuggestions.map((cat) => (
                          <option key={cat} value={cat} />
                        ))}
                      </datalist>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Opis (opcjonalnie)
                    </label>
                    <input
                      type="text"
                      value={materialDesc}
                      onChange={(e) => setMaterialDesc(e.target.value)}
                      placeholder="Krótki opis dla studentów"
                      className="w-full bg-slate-900 border border-slate-800 focus:border-amber-500/70 rounded-xl px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                  <label className="flex-1 flex items-center gap-2.5 bg-slate-900 hover:bg-slate-800/80 border border-dashed border-slate-700 hover:border-amber-500/60 rounded-xl px-3.5 py-2.5 text-xs text-slate-300 cursor-pointer transition-colors">
                    {selectedPdf && selectedPdf.name.toLowerCase().endsWith('.mp4') ? (
                      <Film className="w-4 h-4 text-amber-400 shrink-0" />
                    ) : (
                      <FileText className="w-4 h-4 text-amber-400 shrink-0" />
                    )}
                    <span className="truncate">
                      {selectedPdf ? selectedPdf.name : 'Wybierz plik PDF lub wideo MP4 (.pdf, .mp4)...'}
                    </span>
                    <input
                      id="materials-pdf-input"
                      type="file"
                      accept=".pdf,.mp4,application/pdf,video/mp4"
                      onChange={(e) => {
                        const f = e.target.files && e.target.files[0] ? e.target.files[0] : null;
                        setSelectedPdf(f);
                      }}
                      className="hidden"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={uploadingPdf}
                    className="py-2.5 px-5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 disabled:opacity-50 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingPdf ? 'Wysyłanie...' : 'Prześlij materiał'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={titleSearch}
                  onChange={(e) => setTitleSearch(e.target.value)}
                  placeholder="Wyszukaj materiały po tytule..."
                  className="w-full bg-slate-900 border border-slate-800 focus:border-amber-500/70 rounded-xl pl-10 pr-9 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none transition-colors"
                />
                {titleSearch && (
                  <button
                    type="button"
                    onClick={() => setTitleSearch('')}
                    title="Wyczyść wyszukiwanie"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {(selectedCategory !== 'ALL' || titleSearch) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('ALL');
                    setTitleSearch('');
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300 transition-colors cursor-pointer shrink-0"
                >
                  Pokaż wszystkie
                </button>
              )}
            </div>

            {existingCategories.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('ALL')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer border ${                    selectedCategory === 'ALL'
                      ? 'bg-amber-500/15 text-amber-400 border-amber-500/40'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
}`}
                >
                  Wszystkie
                </button>
                {existingCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() =>
                      setSelectedCategory(selectedCategory === cat ? 'ALL' : cat)
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer border ${                      selectedCategory === cat
                        ? 'bg-amber-500/15 text-amber-400 border-amber-500/40'
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
}`}
                  >
                    <Tag className="w-3 h-3" />
                    <span>{cat}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            {materialsLoading ? (
              <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-8 text-center text-xs text-slate-400">
                Ładowanie materiałów PDF...
              </div>
            ) : filteredMaterials.length === 0 ? (
              <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-8 text-center text-xs text-slate-500">
                {materials.length === 0
                  ? 'Brak udostępnionych materiałów PDF.'
                  : 'Nie znaleziono materiałów pasujących do wyszukiwania.'}
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredMaterials.map((item) => {
                  const isVideo =
                    item.file_type === 'video' ||
                    (item.filename || '').toLowerCase().endsWith('.mp4');
                  const isOpen = previewMaterial && previewMaterial.id === item.id;
                  return (
                  <div
                    key={item.id}
                    className="bg-slate-950/80 border border-slate-800 hover:border-slate-700 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
                        {isVideo ? <Film className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0 text-left">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-xs sm:text-sm font-bold text-slate-100 truncate">
                            {item.title}
                          </h3>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/25">
                            <Tag className="w-2.5 h-2.5" />
                            <span>{item.category || 'Ogólne'}</span>
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-slate-900 text-slate-300 border border-slate-700">
                            {isVideo ? 'MP4' : 'PDF'}
                          </span>
                        </div>
                        {item.description && (
                          <p className="text-xs text-slate-400 mt-0.5">
                            {item.description}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500 mt-1 font-mono">
                          <span>Nauczyciel: {item.uploaded_by}</span>
                          <span>•</span>
                          <span>{formatFileSize(item.file_size)}</span>
                          <span>•</span>
                          <span>{new Date(item.created_at).toLocaleDateString('pl-PL')}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewMaterial(isOpen ? null : item)
                        }
                        className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-400 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        {isVideo ? <Play className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>
                          {isOpen
                            ? isVideo
                              ? 'Zamknij wideo'
                              : 'Zamknij podgląd'
                            : isVideo
                            ? 'Odtwórz'
                            : 'Przeglądaj'}
                        </span>
                      </button>

                      <a
                        href={apiUrl(item.download_url)}
                        download={item.filename || `${item.title}${isVideo ? '.mp4' : '.pdf'}`}
                        className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Pobierz</span>
                      </a>

                      {currentUser.role === 'teacher' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMaterial(item.id)}
                          title="Usuń materiał"
                          className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </div>

          {previewMaterial && (() => {
            const isPreviewVideo =
              previewMaterial.file_type === 'video' ||
              (previewMaterial.filename || '').toLowerCase().endsWith('.mp4');
            return (
            <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden shadow-inner">
              <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900 border-b border-slate-800">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-400 truncate">
                  {isPreviewVideo ? (
                    <Film className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">Podgląd: {previewMaterial.title}</span>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={apiUrl(previewMaterial.view_url)}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] font-semibold text-slate-300 hover:text-amber-400 underline"
                  >
                    Otwórz w nowej karcie
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreviewMaterial(null)}
                    className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {isPreviewVideo ? (
                <video
                  key={previewMaterial.id}
                  src={apiUrl(previewMaterial.view_url)}
                  controls
                  playsInline
                  className="w-full max-h-[520px] bg-black"
                />
              ) : (
                <iframe
                  src={apiUrl(previewMaterial.view_url)}
                  title={previewMaterial.title}
                  className="w-full h-[520px] bg-slate-900"
                />
              )}
            </div>
            );
          })()}
        </div>

      </div>
    </main>
  );
}

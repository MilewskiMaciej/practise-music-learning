# 🎹 Practice Learning - Piano (Praca Inżynierska)

> **Interaktywna platforma edukacyjna do nauki i ćwiczeń gry na pianinie w przeglądarce.**  
> Zbudowana przy użyciu: **HTML, React.js, Tone.js, NexusUI, Tailwind CSS, WebRTC, Django, PostgreSQL i Figma**.

---

## 🚀 Jak odpalić aplikację

### Sposób 1: Jednym kliknięciem (Windows)
W głównym folderze projektu kliknij dwukrotnie plik:
👉 **`start_app.bat`**

Skrypt automatycznie:
1. Uruchomi backend Django w osobnym oknie terminala.
2. Uruchomi frontend Vite w osobnym oknie terminala.
3. Otworzy przeglądarkę pod adresem: **http://localhost:5173**

---

### Sposób 2: Ręcznie w terminalu (dwa okna PowerShell / CMD)

#### Okno 1 — Backend (Django):
```powershell
cd backend
python manage.py runserver 127.0.0.1:8000
```
*API będzie aktywne pod adresem: `http://127.0.0.1:8000`*

#### Okno 2 — Frontend (React + Vite):
```powershell
cd frontend
npm run dev
```
*Aplikacja będzie dostępna w przeglądarce pod adresem: `http://localhost:5173`*

---

## 🌟 Funkcje i Architektura

1. **Strona Główna (Home Page)**:
   - Spójna z instrumentem, elegancka ciemna kolorystyka (`slate-950` + `amber-400`).
   - Szybki podgląd możliwości, klawiatury i skrótów klawiszowych.
   - Płynna nawigacja między stroną główną a pianinem.

2. **2-Oktawowa Klawiatura Fortepianowa (25 klawiszy: 15 białych, 10 czarnych)**:
   - Akustyczny silnik syntezy Tone.js o niskiej latencji.
   - Płynna transpozycja oktaw za pomocą klawiszy `[` i `]`.

3. **Sterowanie z klawiatury komputera**:
   - **Dolna oktawa**:
     - Białe: `Z`, `X`, `C`, `V`, `B`, `N`, `M`
     - Czarne: `S`, `D`, `G`, `H`, `J`
   - **Górna oktawa**:
     - Białe: `Q`, `W`, `E`, `R`, `T`, `Y`, `U`, `I`
     - Czarne: `2`, `3`, `5`, `6`, `7`

4. **Moduł NexusUI**:
   - Precyzyjny potencjometr głośności Master Volume (`Nexus.Dial`) o zoptymalizowanej, niskiej czułości.
   - Oscyloskop falowy w czasie rzeczywistym.

5. **Backend Django**:
   - REST API i gotowa integracja z bazą danych (SQLite / PostgreSQL).

# 🎹 Practice Music Learning (Praca Inżynierska)

> **Interaktywna platforma edukacyjna do nauki gry na pianinie, wymiany materiałów oraz prowadzenia konsultacji online w przeglądarce.**  
> Zbudowana przy użyciu: **React 19, Vite, Tailwind CSS v4, Tone.js, NexusUI, WebRTC (STUN/TURN), Django, Django REST Framework oraz PostgreSQL / SQLite**.

---

## 🌟 Główne funkcje aplikacji

### 1. Konta użytkowników, role i bezpieczeństwo
- Rejestracja i logowanie dla ról **Student** oraz **Nauczyciel** (imię, nazwisko, unikalna nazwa użytkownika sprawdzana na żywo, adres e-mail, hasło).
- Walidacja siły hasła po stronie frontendu i backendu (min. 8 znaków, wielka i mała litera, cyfra, znak specjalny) oraz podgląd wpisywanego hasła.
- Bezpieczne haszowanie haseł (PBKDF2-SHA256) oraz trwałe usuwanie konta wymagające potwierdzenia hasłem.
- Przełącznik motywu **ciemny / jasny** zapisywany w przeglądarce.

### 2. Panel główny (SPA z History API)
- 4-sekcyjny widok dla zalogowanego studenta i nauczyciela: **Rezerwacja konsultacji**, **Materiały**, **Wirtualne pianino**, **Kontakt / Wiadomości**.
- Pełna obsługa nawigacji przeglądarki (Wstecz / Dalej / odświeżanie podstron).
- Powiadomienia na stronie głównej o zmianach w konsultacjach, nowych wiadomościach oraz połączeniach przychodzących.

### 3. Wirtualne pianino, Nuty do ćwiczeń i Consultation Mode
- **2-oktawowa klawiatura fortepianowa** (25 klawiszy: 15 białych, 10 czarnych) z syntezą dźwięku **Tone.js**.
- **Moduł NexusUI**: regulacja głośności Master Volume (0% = pełna cisza) oraz oscyloskop falowy w czasie rzeczywistym.
- **Okno „Nuty do ćwiczeń”** nad pianinem z wyborem plików PDF z kategorii *Nuty* bez przerywania gry z klawiatury komputera.
- **Consultation Mode**: przycisk przy pianinie odblokowywany podczas aktywnej rozmowy nauczyciela ze studentem — zapewnia dwukierunkowy podgląd (podświetlenie klawiszy na zielono wraz z synchronizacją oktawy) oraz odsłuch dźwięków granych przez drugą osobę.
- **Sterowanie z klawiatury komputera**:
  - Dolna oktawa: białe `Z X C V B N M`, czarne `S D G H J`
  - Górna oktawa: białe `Q W E R T Y U I`, czarne `2 3 5 6 7`
  - Zmiana oktawy: `[` oraz `]`

### 4. Materiały dydaktyczne (PDF i MP4)
- Nauczyciele mogą przesyłać materiały w formacie **PDF** (do 20 MB) oraz **MP4** (do 50 MB) wraz z kategorią i opisem.
- Pliki są zapisywane bezpośrednio w bazie danych (trwałość po restartach serwera).
- Wyszukiwanie po tytule, filtrowanie po tagach kategorii, wbudowany podgląd PDF, odtwarzacz wideo MP4 (ze wsparciem nagłówków `Range` / `206 Partial Content`) oraz pobieranie plików.

### 5. Kalendarz konsultacji
- Rezerwacja konsultacji z aktualizacją w czasie rzeczywistym i blokadą przeszłych dni oraz godzin.
- Odwoływanie konsultacji z możliwością wpisania powodu odwołania.
- Oznaczanie poprawnie odbytych konsultacji przez nauczyciela przyciskiem **Odznacz** (status **Zakończono**).

### 6. Wiadomości i rozmowy Audio / Wideo (WebRTC)
- Model przypisania **1:1 (student ↔ nauczyciel)**: nowy student widzi listę wszystkich nauczycieli ze statusem *Dostępny* / *Zajęty*, a po wyborze dostępnego nauczyciela otwiera się dedykowane okno czatu.
- Czat w czasie rzeczywistym: wskaźnik pisania, status aktywności rozmówcy (zielona / żółta / szara kropka) oraz status wiadomości (*Wysyłanie...* → *Wysłano* → *Przeczytano*).
- Rozmowy **Audio** i **Wideo** (128 kbps Opus) w osobnym oknie przeglądarki na desktopie (i w tej samej karcie na telefonie), z opcją **udostępniania ekranu**, obsługą serwerów **TURN (Metered.ca)** oraz automatycznym rozłączeniem nieodebranego połączenia po 30 sekundach.

---

## 🚀 Jak uruchomić aplikację lokalnie

### Wymagania wstępne
- **Python 3.11+**
- **Node.js 18+** i **npm**

### Pierwsza konfiguracja (jednorazowo)
```powershell
cd backend
pip install -r requirements.txt
python manage.py migrate

cd ..\frontend
npm install
```

### Sposób 1: Jednym kliknięciem (Windows)
W głównym folderze projektu kliknij dwukrotnie plik **`start_app.bat`**.  
Skrypt uruchomi backend Django (`http://127.0.0.1:8000`), frontend Vite (`http://localhost:5173`) i otworzy przeglądarkę.

### Sposób 2: Ręcznie w dwóch oknach terminala

#### Okno 1 — Backend (Django):
```powershell
cd backend
python manage.py runserver 127.0.0.1:8000
```

#### Okno 2 — Frontend (React + Vite):
```powershell
cd frontend
npm run dev
```

---

## ☁️ Wdrożenie produkcyjne (Render)

- **Backend (Render Web Service + PostgreSQL)**:
  - Zmienna środowiskowa `DATABASE_URL` (automatycznie wykrywana w `backend/piano_project/settings.py`).
  - Komenda startowa: `gunicorn piano_project.wsgi:application`.
- **Frontend (Render Static Site)**:
  - Build command: `npm install && npm run build`, Publish directory: `dist`.
  - Reguła SPA w **Redirects/Rewrites**: `/*` → `/index.html` (`Rewrite`).
  - Zmienne środowiskowe:
    - `VITE_API_BASE_URL` — adres backendu (np. `https://twoj-backend.onrender.com`)
    - `VITE_METERED_DOMAIN` — domena TURN z Metered.ca (opcjonalnie, do rozmów P2P za NAT/WiFi uczelnianym)
    - `VITE_METERED_API_KEY` — klucz API TURN z zakładki *TURN Server → Credentials*

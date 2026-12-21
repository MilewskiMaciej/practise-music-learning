# Practice Music Learning

> **Interaktywna platforma edukacyjna do nauki gry na pianinie, wymiany materiałów oraz prowadzenia konsultacji online w przeglądarce.**  
> Zbudowana przy użyciu: **React 19, Vite, Tailwind CSS v4, Tone.js, NexusUI, WebRTC (STUN/TURN), Django, Django REST Framework oraz PostgreSQL / SQLite**.

---

## Główne funkcje aplikacji

### 1. Konta użytkowników, role i bezpieczeństwo
- Rejestracja i logowanie dla ról Student oraz Nauczyciel.
- Walidacja siły hasła po stronie frontendu i backendu (min. 8 znaków, wielka i mała litera, cyfra, znak specjalny) oraz podgląd wpisywanego hasła.
- Bezpieczne haszowanie haseł (PBKDF2-SHA256) oraz trwałe usuwanie konta wymagające potwierdzenia hasłem.
- Przełącznik motywu **ciemny / jasny** zapisywany w przeglądarce.

### 2. Panel główny
- 4-sekcyjny widok dla zalogowanego użytkownika: Rezerwacja konsultacji, Materiały, Wirtualne pianino, Kontakt.
- Powiadomienia na stronie głównej o zmianach w konsultacjach, nowych wiadomościach oraz połączeniach przychodzących.

### 3. Wirtualne pianino, Nuty do ćwiczeń i Consultation Mode
- 2-oktawowa klawiatura fortepianowa (25 klawiszy: 15 białych, 10 czarnych) z syntezą dźwięku Tone.js.
- Moduł NexusUI: regulacja głośności oraz oscyloskop falowy w czasie rzeczywistym.
- Okno nad pianinem z wyborem plików PDF z kategorii Nuty bez przerywania gry z klawiatury komputera.
- Consultation Mode: przycisk przy pianinie odblokowywany podczas aktywnej rozmowy nauczyciela ze studentem — zapewnia dwukierunkowy podgląd (podświetlenie klawiszy na zielono wraz z synchronizacją oktawy) oraz odsłuch dźwięków granych przez drugą osobę.
- Sterowanie z klawiatury komputera:
  - Dolna oktawa: białe `Z X C V B N M`, czarne `S D G H J`
  - Górna oktawa: białe `Q W E R T Y U I`, czarne `2 3 5 6 7`
  - Zmiana oktawy: `[` oraz `]`

### 4. Materiały dydaktyczne
- Nauczyciele mogą przesyłać materiały w formacie PDF (do 20 MB) oraz MP4 (do 50 MB) wraz z kategorią i opisem.
- Pliki są zapisywane bezpośrednio w bazie danych
- Wyszukiwanie po tytule, filtrowanie po tagach kategorii, wbudowany podgląd PDF, odtwarzacz wideo MP4 oraz pobieranie plików.

### 5. Kalendarz konsultacji
- Rezerwacja konsultacji z aktualizacją w czasie rzeczywistym i blokadą przeszłych dni oraz godzin.
- Odwoływanie konsultacji z możliwością wpisania powodu odwołania.
- Zarządzanie konsultacjami - odrzucanie ich lub odznaczanie jako zakończone

### 6. Wiadomości i rozmowy
- Model przypisania 1:1 (student - nauczyciel)
- Rozmowy Audio i Wideo z opcją udostępniania ekranu

---

## Jak uruchomić aplikację lokalnie

### Wymagania wstępne
- Python 3.11+
- Node.js 18+ i npm

### Pierwsza konfiguracja
```powershell
cd backend
pip install -r requirements.txt
python manage.py migrate

cd ..\frontend
npm install
```

### Sposób 1:
W głównym folderze projektu kliknij dwukrotnie plik `start_app.bat`.  
Skrypt uruchomi backend Django, frontend Vite i otworzy przeglądarkę.
(UWAGA: jeżeli po otworzeniu przeglądarki wystąpi błąd, proszę się tym nie przejmować - po chwili powinno samo się odświeżyć i załadować stronę. Jeśli tak się nie stanie, należy odświeżyć stronę manualnie)

### Sposób 2: Ręcznie w dwóch oknach terminala

#### Okno 1 — Backend:
```powershell
cd backend
python manage.py runserver 127.0.0.1:8000
```

#### Okno 2 — Frontend:
```powershell
cd frontend
npm run dev
```

#### Sposób 3: Przez hostowaną stronę
Aplikacja internetowa jest hostowana pod stroną practise-music-learning.onrender.com. Należy po prostu wejść w link lub go wkleić w pasek URL.
---

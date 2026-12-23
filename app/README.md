# Songly — React Native (Expo)

Aplikacja Songly napisana w React Native (Expo SDK 58, Expo Router, TypeScript). Odwzorowuje funkcje
aplikacji Kotlin (`androidApp` + `shared`) i korzysta z tego samego API [Songly-backend](https://github.com/dolek122/Songly-backend).

## Co jest w środku

| Obszar | Ekrany |
| --- | --- |
| Konto | logowanie, rejestracja z potwierdzeniem maila (`songly://verify-email`), reset hasła (`songly://reset-password`), zawieszenie konta z odwołaniem, wybór gatunków na start |
| Główna | feed z doładowywaniem, migawka offline, „Teraz słuchają”, polubienia/udostępnienia, komentarze, zgłoszenia, nowy post ze zdjęciem |
| Muzyka | Spotify (OAuth przez przeglądarkę → `songly://now-playing/spotify`), status wpisany ręcznie, widoczność dla znajomych, „Znajomi teraz” na żywo (SSE) |
| Społeczności | lista / moje, tworzenie, szczegóły z postami i członkami, moderacja (zgłoszenia, bany, odwołania, role, dziennik), ban i odwołanie do administracji |
| Znajomi | wyszukiwanie, zaproszenia, znajomi, zablokowani, dopasowani (matching) |
| Profil | edycja profilu i avatara, ulubione gatunki, zmiana hasła, usuwanie konta, powiadomienia (w aplikacji, push, mail), panel administratora |

## Struktura

```
src/
  api/        klient REST (wszystkie endpointy), modele, tokeny w SecureStore, odświeżanie JWT
  app/        trasy Expo Router: (auth), suspended, onboarding, (app)/(tabs) i ekrany szczegółów
  features/   logika ekranów: posty, komentarze, zgłoszenia, moderacja, push, obecność (SSE)
  lib/        czyste funkcje (linki, daty, obecność) — przetestowane
  session/    stan sesji (bramki: zawieszenie → onboarding → aplikacja), linki z maila, cache feedu
  ui/         motyw i komponenty
contract/openapi.json   kontrakt backendu; testy pilnują zgodności modeli i endpointów
```

## Uruchomienie

Wymagania: Node 22+, Android Studio (emulator) lub Xcode (iOS, macOS).

```
npm install
npm run android      # buduje development build i uruchamia na emulatorze/urządzeniu
npm run ios
npm start            # sam serwer Metro dla już zainstalowanego development builda
```

Aplikacja używa natywnych modułów (SecureStore, powiadomienia), więc potrzebny jest development build
(`expo run:*` albo EAS Build) — Expo Go nie obsłuży pushy.

### Strona internetowa

Ten sam kod działa jako strona: na dużym ekranie z menu po lewej, na małym jak w telefonie.

```
npm run web          # http://localhost:8081 (serwer deweloperski)
npm run build:web    # gotowa strona w dist/
```

Lokalny backend przyjmuje żądania z `http://localhost:8081` (zmienna `WEB_APP_URL`). Różnice względem aplikacji:
tokeny leżą w `localStorage` i są wspólne dla kart (odświeża je jedna karta naraz), pushe są wyłączone,
potwierdzenia to `window.confirm`.

Adres API:

- w trybie deweloperskim: `http://10.0.2.2:8080` (emulator Androida) / `http://localhost:8080` (symulator iOS),
- w buildzie produkcyjnym: backend staging na Render,
- dowolny inny: `EXPO_PUBLIC_API_URL=https://… npm start`.

## Testy i kontrola jakości

```
npm run typecheck
npm run lint
npm test
```

### Testy E2E (Maestro)

Przepływy w `.maestro/` (każdy plik to osobny test, `common/` to wspólne kroki):

| Plik | Co sprawdza |
|---|---|
| `auth.yaml` | złe hasło, walidacja rejestracji, założenie konta do ekranu „Sprawdź skrzynkę” |
| `post.yaml` | nowy post, polubienie, komentarz, usunięcie posta |
| `now_playing.yaml` | ręczny status „teraz gram”, wyczyszczenie, „Znajomi teraz” |
| `profile.yaml` | edycja bio, wylogowanie |
| `communities.yaml` | nowa społeczność, post w niej, lista członków |
| `admin.yaml` | panel administratora (konto admina) |

Wymagania: [Maestro CLI](https://docs.maestro.dev/getting-started/installing-maestro), emulator/symulator
albo telefon z zainstalowanym buildem aplikacji i backend z profilem `local` (konta `user@songly.local`
i `admin@songly.local`, hasło `Songly123!`). Build deweloperski na emulatorze Androida łączy się
z `10.0.2.2:8080`, czyli z backendem na komputerze.

```
npm run e2e:android
npm run e2e:ios
maestro test -e APP_ID=com.songly.android .maestro/post.yaml     # jeden test
```

Inne konta: `-e USER_EMAIL=… -e USER_PASSWORD=… -e ADMIN_EMAIL=… -e ADMIN_PASSWORD=…`.
Elementy są wybierane przez `id:` — komponenty (`Button`, `TextField`, `IconButton`…) ustawiają `testID`
równe etykiecie dostępności, więc nowy przycisk ma od razu identyfikator do testów.

Po zmianie API w backendzie odśwież kontrakt i uruchom testy (wyłapią brakujące pola i endpointy):

```
npm run contract:sync
```

## Push

Android: połóż `google-services.json` z projektu Firebase obok `app.json` (albo podaj ścieżkę w
`GOOGLE_SERVICES_JSON`), a na backendzie ustaw `PUSH_PROVIDER=fcm` i `FCM_CREDENTIALS_JSON`. Backend wysyła
wiadomości data-only; aplikacja pokazuje je przez `expo-notifications` i po dotknięciu otwiera listę powiadomień.

iOS: backend wysyła prosto do APNs, więc Firebase nie jest tu potrzebny. W
[Apple Developer → Keys](https://developer.apple.com/account/resources/authkeys/list) utwórz klucz z usługą
„Apple Push Notifications service (APNs)” i pobierz plik `.p8` (da się go pobrać tylko raz). Na backendzie ustaw:

| Zmienna | Wartość |
|---|---|
| `APNS_PRIVATE_KEY` | cała treść pliku `.p8` |
| `APNS_KEY_ID` | Key ID klucza |
| `APNS_TEAM_ID` | Team ID konta (Membership details) |

Dla `preview`, TestFlight i App Store to wszystko. Build deweloperski (`expo run:ios`) dostaje tokeny
środowiska testowego Apple i wymaga na backendzie `APNS_BASE_URL=https://api.sandbox.push.apple.com`.

## Wydanie strony

`../render.yaml` opisuje darmową stronę statyczną na Render:

1. Render → New → Blueprint → repozytorium `Songly-mobile`. Zapisz adres strony, np. `https://songly-web.onrender.com`.
2. W usłudze `songly-backend` ustaw:

| Zmienna | Wartość |
|---|---|
| `WEB_APP_URL` | adres strony — bez niego przeglądarka zablokuje połączenie z API (CORS) |
| `EMAIL_VERIFICATION_URL` | `<adres strony>/verify-email?token={token}` |
| `PASSWORD_RESET_URL` | `<adres strony>/reset-password?token={token}` |

Linki z maili otwierają wtedy stronę; na telefonie pyta ona, czy przejść do aplikacji. Panelu Spotify nie trzeba
zmieniać — autoryzacja nadal wraca przez backend. Zmieniając adres API, popraw w `render.yaml` także
`connect-src` w nagłówku `Content-Security-Policy`.

## Wydanie aplikacji

Identyfikatory: Android `com.songly.android` (ten sam co aplikacja Kotlin — wydanie RN ją zastąpi), iOS `com.songly.app`.
Każde wydanie wymaga wyższego `version` i `android.versionCode` / `ios.buildNumber` w `app.json`
(aplikacja Kotlin ma `versionCode` 1, więc RN zaczyna od 2).

Aktualizacja zainstaluje się na miejscu aplikacji Kotlin tylko z tym samym kluczem podpisu.

**EAS Build** (`eas.json`: `preview` — APK do testów, `production` — AAB do Google Play):

```
npx eas-cli init                       # raz: łączy projekt z kontem Expo (dopisze projectId)
npx eas-cli credentials -p android     # raz: production → Keystore → wgraj istniejący klucz aplikacji Kotlin
npx eas-cli build -p android --profile production
```

`google-services.json` dla EAS: zmienna środowiskowa EAS typu plik o nazwie `GOOGLE_SERVICES_JSON`
(`app.config.ts` czyta z niej ścieżkę).

**Lokalnie** (`expo prebuild` + Gradle): plugin `plugins/withReleaseSigning.js` podpisuje wydanie kluczem
z tych samych zmiennych co aplikacja Kotlin — `SONGLY_KEYSTORE_FILE`, `SONGLY_KEYSTORE_PASSWORD`,
`SONGLY_KEY_ALIAS`, `SONGLY_KEY_PASSWORD` (zmienne środowiskowe albo `~/.gradle/gradle.properties`).
Bez nich wydanie dostaje klucz debug (Gradle ostrzega), którego Google Play nie przyjmie.

```
npx expo prebuild -p android && cd android && ./gradlew bundleRelease
```

### iOS (bez Maca)

Build iOS robi EAS na swoich maszynach z macOS — wystarczy Windows/Linux i płatne konto
[Apple Developer Program](https://developer.apple.com/programs/). Przy pierwszym buildzie EAS loguje się
na konto Apple i sam tworzy certyfikat dystrybucji, profil i identyfikator `com.songly.app`.

```
npx eas-cli device:create                      # raz na urządzenie: rejestracja iPhone'a do buildów testowych
npx eas-cli build -p ios --profile preview     # build ad hoc, instalacja z linku/QR na zarejestrowanych iPhone'ach
npx eas-cli build -p ios --profile production  # build do App Store Connect
npx eas-cli submit -p ios                      # wysyłka do TestFlight (przy pierwszym razie utworzy aplikację w ASC)
```

Każde wysłanie do TestFlight wymaga wyższego `ios.buildNumber` w `app.json` (przy tej samej `version`).
`ios.config.usesNonExemptEncryption: false` — aplikacja używa tylko HTTPS, więc App Store Connect nie pyta
o eksport szyfrowania przy każdym buildzie. Uprawnienia ograniczone do tego, czego aplikacja używa:
biblioteka zdjęć tak; aparat, mikrofon i Face ID nie (wyłączone w pluginach `expo-image-picker` i `expo-secure-store`).

Pushe na iOS nie potrzebują klucza w EAS, tylko na backendzie (patrz „Push”) — gdy EAS zapyta o klucz push (APNs), można pominąć.


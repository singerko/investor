# Investor App 📈

Mobilná aplikácia na sledovanie investičného portfólia (Krypto & Akcie), postavená na moderných webových technológiách a zabalená pre Android pomocou Capacitor.

> 📘 **Pre vývojárov:** Pozri si [Technický Popis a Rozcestník](popis-projektu.md) pre detailné vysvetlenie štruktúry projektu a použitých nástrojov.

## 🚀 Kľúčové Vlastnosti

*   **Sledovanie Portfólia:** Prehľad o celkovej hodnote, zisku/strate (v EUR aj %) a rozložení aktív.
*   **Správa Aktív (Assets):**
    *   Centralizovaná knižnica kryptomien a akcií.
    *   Podpora pre automatické sťahovanie cien z **CoinGecko** (vrátane podpory pre špecifické ID ako `mantle` pre MNT).
    *   Možnosť manuálneho zadávania cien.
    *   Automatická konverzia mien pri transakciách.
*   **Transakcie:**
    *   Jednoduché pridávanie nákupov a predajov.
    *   Automatický výber aktíva z knižnice (žiadne preklepy).
    *   História transakcií pre každé aktívum.
*   **Inteligentný Predaj (Tax Optimization):**
    *   Pri predaji aplikácia automaticky odpisuje kusy z najvýhodnejších (najdrahších) nákupov ("Min-Price-Out" logika), čo pomáha pri daňovej optimalizácii (znižuje realizovaný zisk).
*   **Aktuálne Ceny:**
    *   Batch sťahovanie cien na pozadí (šetrí API limity).
    *   Automatický fallback na CryptoCompare v prípade výpadku CoinGecko (s výnimkou kritických aktív ako MNT, kde je vynútený správny zdroj).
*   **Dizajn:**
    *   Moderné tmavé rozhranie (Dark Mode).
    *   Responzívny dizajn optimalizovaný pre mobilné zariadenia.
    *   Vlastná ikona a Splash screen.

## � Ukážky

| Prehľad Portfólia | Správa Aktív | Pridanie Transakcie |
| :---: | :---: | :---: |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Assets](docs/screenshots/assets.png) | ![Add Transaction](docs/screenshots/add_transaction.png) |

## �🛠 Technológie

*   **Frontend:** React 19, TypeScript, Vite
*   **UI/UX:** Vlastný CSS dizajn systém, Lucide React (ikony)
*   **Mobile:** Capacitor 8 (Android)
*   **Build System:** Podman (kontajnerizovaný build), Makefile
*   **Data:** LocalStorage (perzistencia), Context API (state management)

## 📦 Inštalácia a Spustenie

Tento projekt využíva `Makefile` a `Podman` pre izolované vývojové prostredie. Nie je potrebné inštalovať Node.js lokálne.

### Prerekvizity
*   Linux (testované)
*   Podman
*   Make
*   Android Studio (pre emuláciu alebo deploy na zariadenie)

### Príkazy

1.  **Inštalácia závislostí:**
    ```bash
    make init   # Prvé spustenie (vytvorí projekt ak neexistuje)
    make install # Inštalácia npm balíčkov
    ```

2.  **Lokálny vývoj (Web):**
    ```bash
    make dev
    # Spustí server na http://localhost:5173
    ```

3.  **Build pre Android:**
    ```bash
    make rebuild-apk
    # 1. Zbuildí React aplikáciu
    # 2. Synchronizuje Capacitor
    # 3. Zbuildí Android APK cez Gradle (v kontajneri)
    # 4. Výsledné APK uloží ako ./Investor.apk
    ```

4.  **Nasadenie na zariadenie:**
    Pripojte Android telefón cez USB (musí mať povolené USB ladenie).
    ```bash
    make deploy
    # Zbuildí, podpíše (vyžaduje android.sign.sh skript) a nainštaluje cez adb
    ```

## 🐛 Debugging a Verzie

*   Aplikácia obsahuje **automatické verzionovanie**.
*   Pri každom builde (`make rebuild-apk` alebo `make deploy`) sa automaticky zvýši *patch* verzia (napr. v0.0.4 -> v0.0.5).
*   Verzia aplikácie je zobrazená priamo na domácej obrazovke v hlavičke.

## 📝 Licencia

Tento projekt je **Open Source** pod licenciou **Apache 2.0**.

> 🤖 **Poznámka:** Tento kód bol vygenerovaný a asistovaný umelou inteligenciou (Google DeepMind).

<details>
<summary><strong>Prompt pre vygenerovanie tejto aplikácie</strong></summary>

```text
Create a mobile-first investment portfolio tracker using React (TypeScript), Vite, and Capacitor for Android deployment.

**Project Requirements:**
1.  **Tech Stack:**
    - **Frontend:** React + TypeScript + Vite
    - **State Management:** React Context API + LocalStorage persistence
    - **Styling:** Custom CSS (Dark Mode, Financial Dashboard optimized)
    - **Build System:** Containerized (Podman/Docker) environment via `Makefile`

2.  **Core Features:**
    - **Dashboard:** Display Total Balance (EUR), 24h Change (%), and Asset Allocation.
    - **Asset Management:**
        - Add/Edit Assets (Symbol, Name).
        - Fetch live prices from CoinGecko API (batch requests to handle rate limits).
        - Allow manual price override.
    - **Transactions:** 
        - Log Buys/Sells with auto-currency conversion (USD -> EUR).
        - Calculate Realized Profit/Loss based on "Min-Price-Out" (Tax Optimization) logic.
    - **Mobile UX:** Touch-friendly inputs, Swipe-to-refresh, Back button handling (Capacitor App Plugin).

3.  **Specific Implementation Details:**
    - Use `Makefile` to script frequent commands: `make dev`, `make build`, `make rebuild-apk`.
    - **Containerization:** Use Podman/Docker to mount the source code into the container for both development (hot-reload) and building artifacts, keeping the host system clean.
    - Handle Android back navigation correctly.
    - Ensure zero external runtime dependencies (self-contained PWA).
```

### Slovenský Preklad Promptu

```text
Vytvor mobile-first aplikáciu na sledovanie investičného portfólia pomocou React (TypeScript), Vite a Capacitor pre Android.

**Požiadavky na Projekt:**
1.  **Technologický Stack:**
    - **Frontend:** React + TypeScript + Vite
    - **Správa Stavu:** React Context API + LocalStorage perzistencia
    - **Štýlovanie:** Vlastné CSS (Tmavý režim, optimalizované pre finančný dashboard)
    - **Build Systém:** Kontajnerizované (Podman/Docker) prostredie spravované cez `Makefile`

2.  **Kľúčové Funkcionality:**
    - **Dashboard:** Zobrazenie celkového zostatku (EUR), 24h zmena (%) a alokácia aktív.
    - **Správa Aktív:**
        - Pridať/Upraviť Aktíva (Symbol, Názov).
        - Sťahovanie aktuálnych cien z CoinGecko API (dávkové požiadavky pre šetrenie limitov).
        - Možnosť manuálnej úpravy ceny.
    - **Transakcie:**
        - Evidencia Nákupov/Predajov s automatickou konverziou mien (USD -> EUR).
        - Výpočet realizovaného zisku/straty na základe logiky "Min-Price-Out" (daňová optimalizácia).
    - **Mobilné UX:** Vstupy prispôsobené dotyku, Swipe-to-refresh, obsluha tlačidla Späť (Capacitor App Plugin).

3.  **Špecifické Implementačné Detaily:**
    - Použi `Makefile` na skriptovanie častých príkazov: `make dev`, `make build`, `make rebuild-apk`.
    - **Kontajnerizácia:** Použi Podman/Docker na namountovanie zdrojového kódu do kontajnera pre vývoj (hot-reload) aj buildovanie, aby ostal hostiteľský systém čistý.
    - Správne ošetri navigáciu tlačidlom Späť na Androide.
    - Zabezpeč nulové externé runtime závislosti (sebestačná PWA).
```
</details>

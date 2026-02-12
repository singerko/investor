# 🗺️ Technická Dokumentácia a Štruktúra Projektu

Tento dokument slúži ako technický sprievodca projektom **Investor**. Poskytuje detailný prehľad o architektúre, konfigurácii a účele jednotlivých súborov. Projekt je postavený na technologickom stacku **React** (TypeScript) a **Capacitor**, pričom kladie dôraz na izoláciu vývojového prostredia.

## 📂 Koreňový Priečinok (Root) - Konfigurácia a Build
Súbory v tomto priečinku definujú životný cyklus aplikácie, závislosti a buildovací proces.

*   [**Makefile**](file:///home/singer-nike/project/core/ai/investor/Makefile)
    *   **Používa ho:** GNU Make
    *   **Technický popis:** Súbor pre nástroj GNU Make, ktorý automatizuje bežné vývojárske úlohy. Slúži ako abstrakčná vrstva nad Docker/Podman príkazmi.
    *   **Účel:** Zjednodušuje spúšťanie príkazov v kontajneri bez nutnosti poznať presnú syntax Dockeru.
    *   **Použitie:**
        *   `make init`: Inicializácia projektu (inštalácia závislostí).
        *   `make dev`: Spustenie lokálneho vývojového servera (localhost:5173).
        *   `make rebuild-apk`: Kompletný build proces (Web -> Capacitor -> Android Gradle -> APK).

*   [**Containerfile**](file:///home/singer-nike/project/core/ai/investor/Containerfile)
    *   **Používa ho:** Podman (alebo Docker)
    *   **Technický popis:** Definícia obrazu (image) pre OCI kontajner (Docker/Podman). Využíva `node:20` ako base image.
    *   **Účel:** **Izolácia vývojového prostredia.** Umožňuje definovať presné verzie nástrojov (Node.js, npm) v uzavretom prostredí.
    *   **Výhoda:** Týmto prístupom oddelíme vývojárske prostredie od operačného systému hostiteľa. Všetky knižnice a závislosti sú inštalované iba vo vnútri kontajnera, čo zaručuje, že po odstránení projektu nezostane v systéme žiadny "odpad" (nepotrebné knižnice, globálne npm balíčky). Zaručuje tiež, že každý vývojár má identické prostredie.

*   [**package.json**](file:///home/singer-nike/project/core/ai/investor/package.json)
    *   **Používa ho:** Node.js (npm)
    *   **Technický popis:** Manifest súbor pre Node.js ekosystém. Definuje metadáta projektu a závislosti.
    *   **Účel:**
        *   `dependencies`: Knižnice nutné pre beh aplikácie (React, Capacitor, Lucide).
        *   `devDependencies`: Nástroje potrebné len pri vývoji (TypeScript, Vite, ESLint).
        *   `scripts`: Definícia príkazov ako `build`, `dev`, `lint`.

*   [**vite.config.ts**](file:///home/singer-nike/project/core/ai/investor/vite.config.ts)
    *   **Používa ho:** Vite Bundler
    *   **Technický popis:** Konfiguračný súbor pre bundler Vite.
    *   **Účel:** Riadi proces transpilácie (TypeScript -> JavaScript), minifikácie kódu a spracovania assets.
    *   **Dôležité:** Obsahuje definíciu `define: { '__APP_VERSION__': ... }`, ktorá počas buildu vstrekuje verziu z `package.json` do premennej dostupnej v aplikácii.

*   [**capacitor.config.ts**](file:///home/singer-nike/project/core/ai/investor/capacitor.config.ts)
    *   **Používa ho:** Capacitor CLI
    *   **Technický popis:** Konfigurácia runtime prostredia Capacitor bridge.
    *   **Účel:** Mapuje webovú aplikáciu na natívny Android balíček (`com.singer.investor`). Nastavuje `webDir` (priečinok `dist`), ktorý sa má zabaliť do aplikácie.

*   [**tsconfig.json**](file:///home/singer-nike/project/core/ai/investor/tsconfig.json)
    *   **Používa ho:** TypeScript Compiler (tsc)
    *   **Technický popis:** Konfigurácia TypeScript kompilátora.
    *   **Účel:** Definuje pravidlá typovej kontroly (Strict Mode) a cieľovú verziu ECMAScriptu. Zabezpečuje statickú analýzu kódu pred spustením.

---

## �️ Vývojárske Nástroje (Tools)
Prehľad príkazov a programov, ktoré budeš pri práci používať.

*   **Príkaz `make` (GNU Make)**
    *   **Používa súbor:** `Makefile`
    *   **Popis:** Hlavný "spúšťač" akcií v projekte.
    *   **Úloha:** Číta inštrukcie zo súboru `Makefile` a vykonáva série príkazov. V našom prípade slúži na to, aby si nemusel/a písať zložité príkazy pre Docker/Podman ručne. Napríklad príkaz `make dev` na pozadí spustí kontajner, namapuje porty a spustí vývojový server.

*   **Príkaz `podman` (alebo Docker)**
    *   **Používa súbor:** `Containerfile`
    *   **Popis:** Nástroj na spúšťanie kontajnerov (virtuálnych prostredí).
    *   **Úloha:** Vytvára izolovaný "počítač v počítači", kde je nainštalovaný Node.js presne tej verzie, ktorú potrebujeme. Vďaka tomu nemusíš nič inštalovať do svojho hlavného systému a projekt bude fungovať rovnako tebe aj kolegovi.

*   **Príkaz `npm` (Node Package Manager)**
    *   **Používa súbor:** `package.json`
    *   **Popis:** Správca balíčkov pre JavaScript.
    *   **Úloha:** Sťahuje a inštaluje knižnice (závislosti) z internetu do priečinka `node_modules`. Tiež spúšťa skripty definované v sekcii `scripts` (napr. `npm run build`), ktoré následne vykonávajú samotnú kompiláciu aplikácie.

*   **Príkaz `vite`**
    *   **Používa súbor:** `vite.config.ts`
    *   **Popis:** Extrémne rýchly nástroj na zostavovanie (bundling) webových aplikácií.
    *   **Úloha:**
        *   **Počas vývoja (`dev`):** Okamžite aktualizuje stránku v prehliadači, keď zmeníš kód (Hot Module Replacement).
        *   **Pri builde (`build`):** Vezme všetok tvoj kód, obrázky a štýly a "zabalí" ich do malých, optimalizovaných súborov v priečinku `dist`, ktoré sú pripravené na výrobu.

*   **Príkaz `capacitor`**
    *   **Používa súbor:** `capacitor.config.ts`
    *   **Popis:** Most medzi webovým svetom (HTML/JS) a natívnym svetom (Android/iOS).
    *   **Úloha:** Vezme hotovú webovú stránku z priečinka `dist` a vloží ju do natívneho Android projektu v priečinku `android`. Umožňuje tiež webovej stránke pristupovať k hardvéru telefónu (kamera, poloha, súborový systém).

---

## �📂 src (Source Code) - Aplikačná Logika
Zdrojový kód je organizovaný podľa funkcionality a zodpovednosti komponentov.

### 📄 Vstupné Body (Entry Points)
*   [**src/main.tsx**](file:///home/singer-nike/project/core/ai/investor/src/main.tsx)
    *   **Popis:** Bootstrapping aplikácie. Zodpovedá za mountovanie React Virtual DOM do DOM stromu prehliadača (`document.getElementById('root')`).
*   [**src/App.tsx**](file:///home/singer-nike/project/core/ai/investor/src/App.tsx)
    *   **Popis:** Root komponent. Implementuje **Client-Side Routing** (vlastná správa stavu navigácie) a Layout (Hlavička, Spodná navigácia).
    *   **Architektúra:** Obaľuje aplikáciu do `AssetProvider` (Context API), čím sprístupňuje globálny stav.

### 📂 src/store (State Management)
*   [**src/store/AssetContext.tsx**](file:///home/singer-nike/project/core/ai/investor/src/store/AssetContext.tsx)
    *   **Vzor:** React Context API + Provider Pattern.
    *   **Účel:** Centralizované úložisko dát (Single Source of Truth) pre aktíva a transakcie.
    *   **Funkcionalita:** 
        *   CRUD operácie nad dátami.
        *   Perzistencia dát pomocou `localStorage` (dáta prežijú reštart aplikácie).

### 📂 src/services (Service Layer)
*   [**src/services/PriceService.ts**](file:///home/singer-nike/project/core/ai/investor/src/services/PriceService.ts)
    *   **Účel:** Abstrkcia komunikácie s externými API (CoinGecko, CryptoCompare).
    *   **Technické detaily:**
        *   Využíva `CapacitorHttp` plugin pre natívne HTTP požiadavky (obchádza CORS obmedzenia prehliadača).
        *   Implementuje "Batching" (zlučovanie požiadaviek) pre optimalizáciu API volaní.
        *   Obsahuje logiku pre fallback (záložný zdroj cien) a caching.

### 📂 src/pages (Views)
Reprezentujú logické obrazovky aplikácie.
*   [**src/pages/Dashboard.tsx**](file:///home/singer-nike/project/core/ai/investor/src/pages/Dashboard.tsx)
    *   **Popis:** Prezentačná vrstva pre celkový prehľad. Agreguje dáta z `usePortfolioStats`.
*   [**src/pages/AssetsManager.tsx**](file:///home/singer-nike/project/core/ai/investor/src/pages/AssetsManager.tsx)
    *   **Popis:** Rozhranie pre správu konfigurácie aktív (Assets CRUD).

### 📂 src/components (UI Components)
Znovupoužiteľné UI prvky.
*   [**src/components/AssetDetail.tsx**](file:///home/singer-nike/project/core/ai/investor/src/components/AssetDetail.tsx)
*   [**src/components/TransactionList.tsx**](file:///home/singer-nike/project/core/ai/investor/src/components/TransactionList.tsx)
*   [**src/components/AddTransactionForm.tsx**](file:///home/singer-nike/project/core/ai/investor/src/components/AddTransactionForm.tsx)
    *   **Popis:** Formuláre a zoznamy s vlastnou logikou validácie vstupov a formátovania dát.

### 📂 src/hooks (Custom Hooks)
*   [**src/hooks/usePortfolioStats.ts**](file:///home/singer-nike/project/core/ai/investor/src/hooks/usePortfolioStats.ts)
    *   **Účel:** Oddelenie výpočtovej logiky od UI (Separation of Concerns).
    *   **Funkcionalita:** Real-time výpočet hodnoty portfólia, váženého priemeru nákupných cien a ROI (Return on Investment). Využíva `useMemo` pre memoizáciu náročných výpočtov.

---

## 📂 Generované Artefakty
Tieto priečinky a súbory sú výstupom build procesu a nemali by byť verzionované v Gite (sú v `.gitignore`).

*   **dist/**: Production-ready statické súbory (HTML/JS/CSS), výsledok príkazu `npm run build`.
*   **android/**: Natívny Android projekt vygenerovaný Capacitorom. Obsahuje Gradle build skripty a natívny Java/Kotlin kód.
*   **node_modules/**: Priečinok obsahujúci stiahnuté binárne a textové závislosti definované v `package.json`.

### �� Android Artefakty (Výstupy Buildu
Tieto súbory vznikajú po spustení príkazu `make rebuild-apk`.

*   **Investor.apk**
    *   **Používa ho:** Android zariadenie / Emulátor (pre testovanie)
    *   **Popis:** Debug verzia aplikácie podpísaná len debug kľúčom.
    *   **Obmedzenie:** Nedá sa nainštalovať ako aktualizácia existujúcej ostrej verzie (kôli inému podpisu) a niektoré služby Google Play môžu odmietnuť fungovanie. Slúži na rýchle testovanie.
*   **Investor.sign.apk**
    *   **Používa ho:** Android zariadenie (finálne nasadenie)
    *   **Popis:** Podpísaná (Signed) a zarovnaná (Zipalign) verzia aplikácie.
    *   **Rozdiel:** Tento súbor je digitálne podpísaný vaším kľúčom (cez skript `android.sign.sh`). Toto je **finálna verzia**, ktorú inštalujete na reálne zariadenia. Iba podpísaná aplikácia sa dá aktualizovať bez straty dát.

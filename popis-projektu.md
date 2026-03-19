# 🗺️ Technická Dokumentácia a Štruktúra Projektu

Tento dokument slúži ako technický sprievodca projektom **Investor**. Poskytuje detailný prehľad o architektúre, konfigurácii a účele jednotlivých súborov. Projekt je postavený na technologickom stacku **React** (TypeScript) a **Capacitor**, pričom kladie dôraz na izoláciu vývojového prostredia.

## 📂 Koreňový Priečinok (Root) - Konfigurácia a Build
Súbory v tomto priečinku definujú životný cyklus aplikácie, závislosti a buildovací proces.

*   [**Makefile**](Makefile)
    *   **Používa ho:** GNU Make
    *   **Technický popis:** Súbor pre nástroj GNU Make, ktorý automatizuje bežné vývojárske úlohy. Slúži ako abstrakčná vrstva nad Docker/Podman príkazmi.
    *   **Účel:** Zjednodušuje spúšťanie príkazov v kontajneri bez nutnosti poznať presnú syntax Dockeru.
    *   **Použitie:**
        *   `make init`: Inicializácia projektu (inštalácia závislostí).
        *   `make dev`: Spustenie lokálneho vývojového servera (localhost:5173).
        *   `make rebuild-apk`: Kompletný build proces (Web -> Capacitor -> Android Gradle -> APK).

*   [**Containerfile**](Containerfile)
    *   **Používa ho:** Podman (alebo Docker)
    *   **Technický popis:** Definícia obrazu (image) pre OCI kontajner (Docker/Podman). Využíva `node:20` ako base image.
    *   **Účel:** **Izolácia vývojového prostredia.** Umožňuje definovať presné verzie nástrojov (Node.js, npm) v uzavretom prostredí.
    *   **Výhoda:** Týmto prístupom oddelíme vývojárske prostredie od operačného systému hostiteľa. Všetky knižnice a závislosti sú inštalované iba vo vnútri kontajnera, čo zaručuje, že po odstránení projektu nezostane v systéme žiadny "odpad" (nepotrebné knižnice, globálne npm balíčky). Zaručuje tiež, že každý vývojár má identické prostredie.

*   [**package.json**](package.json)
    *   **Používa ho:** Node.js (npm)
    *   **Technický popis:** Manifest súbor pre Node.js ekosystém. Definuje metadáta projektu a závislosti.
    *   **Účel:**
        *   `dependencies`: Knižnice nutné pre beh aplikácie (React, Capacitor, Lucide).
        *   `devDependencies`: Nástroje potrebné len pri vývoji (TypeScript, Vite, ESLint, Vitest, jsdom, @testing-library/react).
        *   `scripts`: Definícia príkazov ako `build`, `dev`, `lint`, `test`.

*   [**vite.config.ts**](vite.config.ts)
    *   **Používa ho:** Vite Bundler + Vitest
    *   **Technický popis:** Konfiguračný súbor pre bundler Vite a testovací runner Vitest.
    *   **Účel:** Riadi proces transpilácie (TypeScript -> JavaScript), minifikácie kódu a spracovania assets.
    *   **Dôležité:** Obsahuje definíciu `define: { '__APP_VERSION__': ... }`, ktorá počas buildu vstrekuje verziu z `package.json` do premennej dostupnej v aplikácii. Sekcia `test` konfiguruje Vitest s prostredím `jsdom`.

*   [**capacitor.config.ts**](capacitor.config.ts)
    *   **Používa ho:** Capacitor CLI
    *   **Technický popis:** Konfigurácia runtime prostredia Capacitor bridge.
    *   **Účel:** Mapuje webovú aplikáciu na natívny Android balíček (`com.singer.investor`). Nastavuje `webDir` (priečinok `dist`), ktorý sa má zabaliť do aplikácie.

*   [**tsconfig.json**](tsconfig.json)
    *   **Používa ho:** TypeScript Compiler (tsc)
    *   **Technický popis:** Konfigurácia TypeScript kompilátora.
    *   **Účel:** Definuje pravidlá typovej kontroly (Strict Mode) a cieľovú verziu ECMAScriptu. Zabezpečuje statickú analýzu kódu pred spustením.

---

## 🛠️ Vývojárske Nástroje (Tools)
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

## 📂 src (Source Code) - Aplikačná Logika
Zdrojový kód je organizovaný podľa funkcionality a zodpovednosti komponentov.

### 📄 Vstupné Body (Entry Points)
*   [**src/main.tsx**](src/main.tsx)
    *   **Popis:** Bootstrapping aplikácie. Zodpovedá za mountovanie React Virtual DOM do DOM stromu prehliadača (`document.getElementById('root')`).
*   [**src/App.tsx**](src/App.tsx)
    *   **Popis:** Root komponent. Implementuje **Client-Side Routing** (vlastná správa stavu navigácie) a Layout (Hlavička, Spodná navigácia).
    *   **Architektúra:** Obaľuje aplikáciu do `SettingsProvider` → `AssetProvider` → `CashProvider`. Obsahuje komponent `PortfolioSelector` v hlavičke (prepínanie/správa portfólií) a `PriceSamplingMonitor` (automatické snímanie cien pri otvorení/obnovení aplikácie).

### 📂 src/store (State Management)
*   [**src/store/AssetContext.tsx**](src/store/AssetContext.tsx)
    *   **Vzor:** React Context API + Provider Pattern.
    *   **Účel:** Centralizované úložisko dát (Single Source of Truth) pre portfóliá, aktíva a transakcie.
    *   **Funkcionalita:**
        *   CRUD pre portfóliá (`addPortfolio`, `renamePortfolio`, `deletePortfolio`), aktíva a transakcie.
        *   Interný stav (`allAssets`, `allTransactions`) obsahuje dáta všetkých portfólií — kontext vystavuje len pohľady filtrované podľa `selectedPortfolioId`.
        *   `addSplitTransactions()` — rozdelenie jedného nákupu medzi viaceré portfóliá; automaticky vytvára asset definície v cieľových portfóliách.
        *   `dataLoaded` guard — zabraňuje prepísaniu localStorage pred dokončením inicializácie.
        *   Migrácia: existujúce dáta bez `portfolioId` sa automaticky priradia k portfóliu "Default".
    *   **Dátový model `Portfolio`:** `id`, `name`, `createdAt`.
    *   **Dátový model `AssetDefinition`:**
        *   `portfolioId`: Priradenie k portfóliu.
        *   `type`: Typ aktíva — `CRYPTO` alebo `STOCK`.
        *   `priceSource.provider`: Zdroj ceny — `COINGECKO`, `CRYPTOCOMPARE`, `YAHOO` alebo `MANUAL`.
        *   `priceSource.isin`: ISIN kód (pre akcie s providerom `YAHOO`).
        *   `priceSource.coinGeckoId`: ID pre CoinGecko API (voliteľné, pre krypto).
        *   `priceSource.manualPrice`: Ručne zadaná cena (pre provider `MANUAL`).
*   [**src/store/SettingsContext.tsx**](src/store/SettingsContext.tsx)
    *   **Účel:** Globálne nastavenia — téma, časový test (dni, 0 = vypnutý), `enablePriceHistory`, `mainCurrency`.
*   [**src/store/CashContext.tsx**](src/store/CashContext.tsx)
    *   **Vzor:** React Context API + Provider Pattern.
    *   **Účel:** Centralizovaná správa hotovostných účtov. Každé portfólio môže mať účet pre každú menu. Okrem toho existuje zdieľaný hlavný účet (`portfolioId === MAIN_PORTFOLIO_ID`).
    *   **Dátový model `CashAccount`:** `id`, `portfolioId`, `currency`, `balance`, `eurCostBasis`, `createdAt`.
    *   **`eurCostBasis`:** EUR ekvivalent vložených prostriedkov v čase vkladu — základ pre výpočet menovej (FX) P&L.
    *   **Kľúčové operácie:**
        *   `deposit(portfolioId, currency, amount, eurEquivalent)` — manuálny vklad.
        *   `withdraw(accountId, amount)` — manuálny výber; `eurCostBasis` sa proporcionálne zníži.
        *   `deductForBuy(portfolioId, currency, amount, eurEquivalent)` — odpočet pri nákupe aktíva; prioritne z portfóliového účtu, zvyšok z hlavného.
        *   `addFromSell(portfolioId, currency, amount, eurEquivalent)` — pripísanie výťažku pri predaji.
    *   **`spendFromAccount`:** Interná helper funkcia — proporcionálna redukcia `eurCostBasis` pri každom výdavku (pomer výdavku k zostatku).
    *   **`dataLoaded` guard:** Rovnaký vzor ako v AssetContext — zabraňuje prepísaniu localStorage pred dokončením inicializácie.
    *   **Persistencia:** `localStorage` kľúč `investor_cash_accounts`.

### 📂 src/services (Service Layer)
*   [**src/services/PriceService.ts**](src/services/PriceService.ts)
    *   **Účel:** Abstrakcia komunikácie s externými API (CoinGecko, CryptoCompare, Yahoo Finance).
    *   **Technické detaily:**
        *   Využíva `CapacitorHttp` plugin pre natívne HTTP požiadavky (obchádza CORS obmedzenia prehliadača).
        *   Implementuje "Batching" (zlučovanie požiadaviek) pre optimalizáciu API volaní.
        *   Obsahuje logiku pre fallback (záložný zdroj cien) a caching.
        *   **Yahoo Finance integrácia (akcie):** Dvojkrokový lookup — `searchYahooSymbolByISIN(isin)` preloží ISIN kód na Yahoo ticker symbol, `fetchYahooQuotes(symbols)` stiahne aktuálne ceny. Ceny v inej mene ako EUR sa automaticky prepočítajú cez `getExchangeRate`.
        *   **Odolnosť voči výpadkom:** Zachová poslednú známu cenu pri zlyhaní API.
*   [**src/services/PriceHistoryService.ts**](src/services/PriceHistoryService.ts)
    *   **Účel:** Správa historických snímok cien pre grafy.
    *   **Dátový model `PriceSnapshot`:** `id`, `timestamp`, `prices: Record<assetId, eurPrice>`.
    *   **Ukladanie:** `localStorage` kľúč `investor_price_history`, max 730 snímok (~1 rok, 2x denne).
    *   **Kľúčové metódy:** `needsSample()` — zistí, či existuje snímka po poslednom plánovanom slote (9:00 / 21:00); `captureNow(assets)` — stiahne ceny a uloží snímku; `checkAndSample(assets)` — kombinácia oboch, volaná automaticky.

### 📂 src/pages (Views)
Reprezentujú logické obrazovky aplikácie.
*   [**src/pages/Dashboard.tsx**](src/pages/Dashboard.tsx)
    *   **Popis:** Prezentačná vrstva pre celkový prehľad vybraného portfólia.
    *   **Taby Krypto / Akcie:** Zobrazuje prepínač tabov len ak portfólio obsahuje obidva typy aktív.
    *   **Graf portfólia:** Pri zapnutom snímaní cien zobrazuje SVG graf vývoja hodnoty portfólia s výberom rozsahu (7D / 1M / 3M / 1R / Max).
*   [**src/pages/AssetsManager.tsx**](src/pages/AssetsManager.tsx)
    *   **Popis:** Rozhranie pre správu aktív aktuálneho portfólia (CRUD). Pre akcie zobrazuje ISIN kód.
*   [**src/pages/Settings.tsx**](src/pages/Settings.tsx)
    *   **Popis:** Nastavenia — téma, snímanie cien (toggle, manuálna snímka, štatistiky), hotovostné účty (hlavná mena), časový test (dni, 0 = vypnutý).

### 📂 src/components (UI Components)
Znovupoužiteľné UI prvky.
*   [**src/components/AssetDetail.tsx**](src/components/AssetDetail.tsx)
    *   **Popis:** Detail aktíva so štatistikami a voliteľným grafom ceny. Zobrazuje **"Najdlhšia Pozícia"** (`Xr Yd`) a stav časového testu (0 = vypnutý = nikdy zelená).
*   [**src/components/PriceChart.tsx**](src/components/PriceChart.tsx)
    *   **Popis:** Čistý SVG line chart (bez externých knižníc). Exportuje `PriceChart` a `RangeSelector`. Farba = zelená/červená podľa smeru, gradient výplň pod čiarou.
*   [**src/components/TransactionList.tsx**](src/components/TransactionList.tsx)
    *   **Popis:** Zoznam transakcií filtrovaný podľa aktívneho portfólia. Pre každý BUY zobrazuje dobu držania a stav časového testu.
*   [**src/components/AssetForm.tsx**](src/components/AssetForm.tsx)
    *   **Popis:** Formulár pre pridanie/úpravu aktíva. Pri type **Akcia** automaticky prepne na Yahoo Finance a zobrazí ISIN pole.
*   [**src/components/AddTransactionForm.tsx**](src/components/AddTransactionForm.tsx)
    *   **Popis:** Formulár pre pridanie transakcie. Pri type BUY a viacerých portfóliách zobrazuje **"Rozdeliť medzi portfóliá"** — zadáš počty pre ostatné portfóliá, zostatok ide do aktuálneho; chýbajúce asset definície sa vytvárajú automaticky. Po potvrdení volá `deductForBuy` (nákup) alebo `addFromSell` (predaj) z `CashContext` — pri splite proporcionálne pre každé portfólio.
*   [**src/components/CashSection.tsx**](src/components/CashSection.tsx)
    *   **Popis:** UI komponent pre správu hotovostných účtov. Zobrazuje portfóliové aj hlavné účty. Pre každý účet: zostatok, EUR ekvivalent (pri cudzej mene), FX P&L (rozdiel aktuálneho EUR prepočtu a pôvodného `eurCostBasis`). Obsahuje inline formuláre pre vklad a výber. Automaticky prepočíta EUR ekvivalent cez `PriceService.getExchangeRate` pri zadaní vkladu.

### 📂 src/__tests__ (Testy)
*   [**src/__tests__/setup.ts**](src/__tests__/setup.ts)
    *   **Popis:** Konfigurácia testovacieho prostredia — mock pre `localStorage` a `crypto.randomUUID`, registrácia `@testing-library/jest-dom` matcherov.
*   [**src/__tests__/cashContext.test.tsx**](src/__tests__/cashContext.test.tsx)
    *   **Popis:** Unit testy pre `CashContext` (18 testov). Pokrýva: vklad, výber s proporcionálnou redukciou EUR základu, odpočet pri nákupe (vrátane fallbacku na hlavný účet), pripísanie pri predaji, izolovanosť portfólií, FX P&L základ.
*   [**src/__tests__/cashTransactionIntegration.test.tsx**](src/__tests__/cashTransactionIntegration.test.tsx)
    *   **Popis:** Integračné testy (11 testov). Scenáre: nákup/predaj akcie a krypta v EUR a USD, fallback na hlavný účet, rozdelenie nákupu (split), celý cyklus nákup → predaj.

### 📂 src/hooks (Custom Hooks)
*   [**src/hooks/usePortfolioStats.ts**](src/hooks/usePortfolioStats.ts)
    *   **Účel:** Oddelenie výpočtovej logiky od UI (Separation of Concerns).
    *   **Funkcionalita:** Real-time výpočet hodnoty portfólia, váženého priemeru nákupných cien a ROI. Operuje nad dátami filtrovanými podľa aktívneho portfólia. Využíva `useMemo` pre memoizáciu.
    *   **`AssetStat` rozhranie:** `symbol`, `type`, `amount`, `avgBuyPrice`, `currentPrice`, `currentValue`, `profit`, `profitPercent`, `oldestBuyDate`.
    *   **Zachovanie poslednej ceny:** Cena sa aktualizuje iba ak je `> 0` (odolnosť pri výpadku API).

---

## 📂 Generované Artefakty
Tieto priečinky a súbory sú výstupom build procesu a nemali by byť verzionované v Gite (sú v `.gitignore`).

*   **dist/**: Production-ready statické súbory (HTML/JS/CSS), výsledok príkazu `npm run build`.
*   **android/**: Natívny Android projekt vygenerovaný Capacitorom. Obsahuje Gradle build skripty a natívny Java/Kotlin kód.
*   **node_modules/**: Priečinok obsahujúci stiahnuté binárne a textové závislosti definované v `package.json`.

### 🏗️ Android Artefakty (Výstupy Buildu)
Tieto súbory vznikajú po spustení príkazu `make rebuild-apk`.

*   **Investor.apk**
    *   **Používa ho:** Android zariadenie / Emulátor (pre testovanie)
    *   **Popis:** Debug verzia aplikácie podpísaná len debug kľúčom.
    *   **Obmedzenie:** Nedá sa nainštalovať ako aktualizácia existujúcej ostrej verzie (kôli inému podpisu) a niektoré služby Google Play môžu odmietnuť fungovanie. Slúži na rýchle testovanie.
*   **Investor.sign.apk**
    *   **Používa ho:** Android zariadenie (finálne nasadenie)
    *   **Popis:** Podpísaná (Signed) a zarovnaná (Zipalign) verzia aplikácie.
    *   **Rozdiel:** Tento súbor je digitálne podpísaný vaším kľúčom (cez skript `android.sign.sh`). Toto je **finálna verzia**, ktorú inštalujete na reálne zariadenia. Iba podpísaná aplikácia sa dá aktualizovať bez straty dát.

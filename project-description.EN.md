# 🗺️ Technical Documentation and Project Structure

This document serves as a technical guide for the **Investor** project. It provides a detailed overview of the architecture, configuration, and purpose of individual files. The project is built on the **React** (TypeScript) and **Capacitor** technology stack, emphasizing development environment isolation.

## 📂 Root Directory - Configuration and Build
Files in this directory define the application lifecycle, dependencies, and build process.

*   [**Makefile**](Makefile)
    *   **Used by:** GNU Make
    *   **Technical Description:** File for the GNU Make tool, automating common developer tasks. Serves as an abstraction layer over Docker/Podman commands.
    *   **Purpose:** Simplifies running commands in a container without needing to know exact Docker syntax.
    *   **Usage:**
        *   `make init`: Project initialization (install dependencies).
        *   `make dev`: Start local development server (localhost:5173).
        *   `make rebuild-apk`: Complete build process (Web -> Capacitor -> Android Gradle -> APK).

*   [**Containerfile**](Containerfile)
    *   **Used by:** Podman (or Docker)
    *   **Technical Description:** Definition of the image for OCI container (Docker/Podman). Uses `node:20` as base image.
    *   **Purpose:** **Development Environment Isolation.** Allows defining exact versions of tools (Node.js, npm) in a closed environment.
    *   **Advantage:** This approach separates the development environment from the host operating system. All libraries and dependencies are installed only inside the container, ensuring that removing the project leaves no "garbage" (unnecessary libraries, global npm packages) on the system. It also guarantees that every developer has an identical environment.

*   [**package.json**](package.json)
    *   **Used by:** Node.js (npm)
    *   **Technical Description:** Manifest file for Node.js ecosystem. Defines project metadata and dependencies.
    *   **Purpose:**
        *   `dependencies`: Libraries necessary for application runtime (React, Capacitor, Lucide).
        *   `devDependencies`: Tools needed only during development (TypeScript, Vite, ESLint, Vitest, jsdom, @testing-library/react).
        *   `scripts`: Definition of commands like `build`, `dev`, `lint`, `test`.

*   [**vite.config.ts**](vite.config.ts)
    *   **Used by:** Vite Bundler + Vitest
    *   **Technical Description:** Configuration file for Vite bundler and Vitest test runner.
    *   **Purpose:** Controls the transpilation process (TypeScript -> JavaScript), code minification, and asset processing.
    *   **Important:** Contains the definition `define: { '__APP_VERSION__': ... }`, which injects the version from `package.json` into a variable available in the application during the build. The `test` section configures Vitest with `jsdom` environment.

*   [**capacitor.config.ts**](capacitor.config.ts)
    *   **Used by:** Capacitor CLI
    *   **Technical Description:** Configuration of the Capacitor bridge runtime environment.
    *   **Purpose:** Maps the web application to the native Android package (`com.singer.investor`). Sets `webDir` (`dist` folder) to be packaged into the application.

*   [**tsconfig.json**](tsconfig.json)
    *   **Used by:** TypeScript Compiler (tsc)
    *   **Technical Description:** Configuration of the TypeScript compiler.
    *   **Purpose:** Defines type checking rules (Strict Mode) and target ECMAScript version. Ensures static code analysis before execution.

---

## 🛠️ Development Tools (Tools)
Overview of commands and programs you will use during work.

*   **Command `make` (GNU Make)**
    *   **Uses file:** `Makefile`
    *   **Description:** Main "trigger" for actions in the project.
    *   **Task:** Reads instructions from `Makefile` and executes series of commands. In our case, it serves so you don't have to write complex Docker/Podman commands manually. For example, `make dev` starts the container in the background, maps ports, and starts the development server.

*   **Command `podman` (or Docker)**
    *   **Uses file:** `Containerfile`
    *   **Description:** Tool for running containers (virtual environments).
    *   **Task:** Creates an isolated "computer within a computer" where Node.js of exactly the required version is installed. Thanks to this, you don't need to install anything on your main system, and the project will work identically for you and your colleague.

*   **Command `npm` (Node Package Manager)**
    *   **Uses file:** `package.json`
    *   **Description:** Package manager for JavaScript.
    *   **Task:** Downloads and installs libraries (dependencies) from the internet into the `node_modules` folder. Also runs scripts defined in the `scripts` section (e.g., `npm run build`), which subsequently execute the application compilation itself.

*   **Command `vite`**
    *   **Uses file:** `vite.config.ts`
    *   **Description:** Extremely fast tool for bundling web applications.
    *   **Task:**
        *   **During development (`dev`):** Instantly updates the page in the browser when you change code (Hot Module Replacement).
        *   **During build (`build`):** Takes all your code, images, and styles and "bundles" them into small, optimized files in the `dist` folder, ready for production.

*   **Command `capacitor`**
    *   **Uses file:** `capacitor.config.ts`
    *   **Description:** Bridge between the web world (HTML/JS) and the native world (Android/iOS).
    *   **Task:** Takes the finished web page from the `dist` folder and puts it into the native Android project in the `android` folder. Also allows the web page to access phone hardware (camera, location, file system).

---

## 📂 src (Source Code) - Application Logic
Source code is organized by functionality and component responsibility.

### 📄 Entry Points
*   [**src/main.tsx**](src/main.tsx)
    *   **Description:** Application bootstrapping. Responsible for mounting React Virtual DOM to the browser's DOM tree (`document.getElementById('root')`).
*   [**src/App.tsx**](src/App.tsx)
    *   **Description:** Root component. Implements **Client-Side Routing** (custom navigation state management) and Layout (Header, Bottom Navigation).
    *   **Architecture:** Wraps the application in `SettingsProvider` → `AssetProvider` → `CashProvider`. Contains the `PortfolioSelector` component in the header (switching/managing portfolios) and `PriceSamplingMonitor` (automatic price snapshots on app open/resume).

### 📂 src/store (State Management)
*   [**src/store/AssetContext.tsx**](src/store/AssetContext.tsx)
    *   **Pattern:** React Context API + Provider Pattern.
    *   **Purpose:** Centralized data storage (Single Source of Truth) for portfolios, assets, and transactions.
    *   **Functionality:**
        *   CRUD for portfolios (`addPortfolio`, `renamePortfolio`, `deletePortfolio`), assets, and transactions.
        *   Internal state (`allAssets`, `allTransactions`) holds data across all portfolios — the context exposes views filtered by `selectedPortfolioId`.
        *   `addSplitTransactions()` — splits a single purchase across multiple portfolios; automatically creates missing asset definitions in target portfolios.
        *   `dataLoaded` guard — prevents overwriting localStorage before initialization completes.
        *   Migration: existing data without `portfolioId` is automatically assigned to the "Default" portfolio.
    *   **`Portfolio` data model:** `id`, `name`, `createdAt`.
    *   **`AssetDefinition` data model:**
        *   `portfolioId`: Portfolio assignment.
        *   `type`: Asset type — `CRYPTO` or `STOCK`.
        *   `priceSource.provider`: Price source — `COINGECKO`, `CRYPTOCOMPARE`, `YAHOO`, or `MANUAL`.
        *   `priceSource.isin`: ISIN code (for stocks using the `YAHOO` provider).
        *   `priceSource.coinGeckoId`: CoinGecko API ID (optional, for crypto).
        *   `priceSource.manualPrice`: Manually entered price (for `MANUAL` provider).
*   [**src/store/SettingsContext.tsx**](src/store/SettingsContext.tsx)
    *   **Purpose:** Global application settings — theme, holding period test (days, 0 = disabled), `enablePriceHistory`, `mainCurrency`.
*   [**src/store/CashContext.tsx**](src/store/CashContext.tsx)
    *   **Pattern:** React Context API + Provider Pattern.
    *   **Purpose:** Centralized management of cash accounts. Each portfolio can have an account per currency. A shared main account also exists (`portfolioId === MAIN_PORTFOLIO_ID`).
    *   **`CashAccount` data model:** `id`, `portfolioId`, `currency`, `balance`, `eurCostBasis`, `createdAt`.
    *   **`eurCostBasis`:** EUR equivalent of deposited funds at the time of deposit — basis for FX profit/loss calculation.
    *   **Key operations:**
        *   `deposit(portfolioId, currency, amount, eurEquivalent)` — manual deposit.
        *   `withdraw(accountId, amount)` — manual withdrawal; `eurCostBasis` is reduced proportionally.
        *   `deductForBuy(portfolioId, currency, amount, eurEquivalent)` — deduction on asset purchase; portfolio account first, remainder from main.
        *   `addFromSell(portfolioId, currency, amount, eurEquivalent)` — credit proceeds on asset sale.
    *   **`spendFromAccount`:** Internal helper — proportional `eurCostBasis` reduction on each expenditure (ratio of deduction to balance).
    *   **`dataLoaded` guard:** Same pattern as AssetContext — prevents overwriting localStorage before initialization completes.
    *   **Persistence:** `localStorage` key `investor_cash_accounts`.

### 📂 src/services (Service Layer)
*   [**src/services/PriceService.ts**](src/services/PriceService.ts)
    *   **Purpose:** Abstraction of communication with external APIs (CoinGecko, CryptoCompare, Yahoo Finance).
    *   **Technical Details:**
        *   Uses `CapacitorHttp` plugin for native HTTP requests (bypasses browser CORS restrictions).
        *   Implements "Batching" (merging requests) for API call optimization.
        *   Contains logic for fallback (backup price source) and caching.
        *   **Yahoo Finance integration (stocks):** Two-step lookup — `searchYahooSymbolByISIN(isin)` translates ISIN to ticker, `fetchYahooQuotes(symbols)` fetches prices with EUR conversion.
        *   **Resilience against outages:** Last known price is retained if API fails.
*   [**src/services/PriceHistoryService.ts**](src/services/PriceHistoryService.ts)
    *   **Purpose:** Management of historical price snapshots for charts.
    *   **`PriceSnapshot` data model:** `id`, `timestamp`, `prices: Record<assetId, eurPrice>`.
    *   **Storage:** `localStorage` key `investor_price_history`, max 730 snapshots (~1 year at 2x/day).
    *   **Key methods:** `needsSample()` — checks if a snapshot exists after the last scheduled slot (9:00 / 21:00); `captureNow(assets)` — fetches prices and saves snapshot; `checkAndSample(assets)` — combination of both, called automatically.

### 📂 src/pages (Views)
Represent logical screens of the application.
*   [**src/pages/Dashboard.tsx**](src/pages/Dashboard.tsx)
    *   **Description:** Presentation layer for the selected portfolio overview. Aggregates data from `usePortfolioStats`.
    *   **Crypto / Stocks tabs:** Tab switcher shown only when portfolio contains both asset types.
    *   **Portfolio chart:** When price history is enabled, displays an SVG chart of portfolio value over time with range selector (7D / 1M / 3M / 1Y / Max).
*   [**src/pages/AssetsManager.tsx**](src/pages/AssetsManager.tsx)
    *   **Description:** Interface for managing assets of the current portfolio (CRUD). Displays ISIN code for stocks.
*   [**src/pages/Settings.tsx**](src/pages/Settings.tsx)
    *   **Description:** App settings — theme, price history (toggle, manual snapshot, stats), cash accounts (main currency), holding period test (days, 0 = disabled).

### 📂 src/components (UI Components)
Reusable UI elements.
*   [**src/components/AssetDetail.tsx**](src/components/AssetDetail.tsx)
    *   **Description:** Asset detail with statistics and optional price chart. Shows **"Longest Position"** (`Xy Zd`) and holding period test status (0 = disabled = never highlighted).
*   [**src/components/PriceChart.tsx**](src/components/PriceChart.tsx)
    *   **Description:** Pure SVG line chart (no external dependencies). Exports `PriceChart` and `RangeSelector`. Color = green/red based on trend direction, gradient fill under the line.
*   [**src/components/TransactionList.tsx**](src/components/TransactionList.tsx)
    *   **Description:** Transaction list filtered by the active portfolio. Shows holding period and tax test status for each BUY entry.
*   [**src/components/AssetForm.tsx**](src/components/AssetForm.tsx)
    *   **Description:** Form for adding/editing an asset. Automatically switches to Yahoo Finance and shows ISIN field when **Stock** type is selected.
*   [**src/components/AddTransactionForm.tsx**](src/components/AddTransactionForm.tsx)
    *   **Description:** Form for adding a transaction. For BUY type with multiple portfolios, shows a **"Split across portfolios"** button — enter quantities for other portfolios, remainder goes to the current one; missing asset definitions are created automatically. On submit, calls `deductForBuy` (buy) or `addFromSell` (sell) from `CashContext` — for splits, proportionally for each portfolio.
*   [**src/components/CashSection.tsx**](src/components/CashSection.tsx)
    *   **Description:** UI component for cash account management. Displays portfolio and main accounts. For each account: balance, EUR equivalent (for foreign currencies), FX P&L (difference between current EUR conversion and original `eurCostBasis`). Contains inline forms for deposit and withdrawal. Automatically computes EUR equivalent via `PriceService.getExchangeRate` when entering a deposit.

### 📂 src/__tests__ (Tests)
*   [**src/__tests__/setup.ts**](src/__tests__/setup.ts)
    *   **Description:** Test environment configuration — mock for `localStorage` and `crypto.randomUUID`, registration of `@testing-library/jest-dom` matchers.
*   [**src/__tests__/cashContext.test.tsx**](src/__tests__/cashContext.test.tsx)
    *   **Description:** Unit tests for `CashContext` (18 tests). Covers: deposit, withdrawal with proportional EUR basis reduction, deduction on buy (including main account fallback), credit on sell, portfolio isolation, FX P&L basis tracking.
*   [**src/__tests__/cashTransactionIntegration.test.tsx**](src/__tests__/cashTransactionIntegration.test.tsx)
    *   **Description:** Integration tests (11 tests). Scenarios: stock and crypto buy/sell in EUR and USD, main account fallback, purchase split across portfolios, full buy → sell cycle.

### 📂 src/hooks (Custom Hooks)
*   [**src/hooks/usePortfolioStats.ts**](src/hooks/usePortfolioStats.ts)
    *   **Purpose:** Separation of computational logic from UI (Separation of Concerns).
    *   **Functionality:** Real-time calculation of portfolio value, weighted average buy price, and ROI. Operates on data filtered by the active portfolio. Uses `useMemo` for memoization.
    *   **`AssetStat` interface:** `symbol`, `type`, `amount`, `avgBuyPrice`, `currentPrice`, `currentValue`, `profit`, `profitPercent`, `oldestBuyDate`.
    *   **Last known price retention:** Price is updated only if `> 0` (resilience against API outages).

---

## 📂 Generated Artifacts
These folders and files are output of the build process and should not be versioned in Git (they are in `.gitignore`).

*   **dist/**: Production-ready static files (HTML/JS/CSS), result of `npm run build` command.
*   **android/**: Native Android project generated by Capacitor. Contains Gradle build scripts and native Java/Kotlin code.
*   **node_modules/**: Folder containing downloaded binary and text dependencies defined in `package.json`.

### 🏗️ Android Artifacts (Build Outputs)
These files are created after running the `make rebuild-apk` command.

*   **Investor.apk**
    *   **Used by:** Android Device / Emulator (for testing)
    *   **Description:** Debug version of the application signed only with a debug key.
    *   **Limitation:** Cannot be installed as an update to an existing production version (due to different signature) and some Google Play services may refuse to work. Serves for quick testing.
*   **Investor.sign.apk**
    *   **Used by:** Android Device (final deployment)
    *   **Description:** Signed and Zipalign version of the application.
    *   **Difference:** This file is digitally signed with your key (via `android.sign.sh` script). This is the **final version** you install on real devices. Only signed applications can be updated without data loss.

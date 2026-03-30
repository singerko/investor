# Investor App 📈

Mobile application for tracking investment portfolios (Crypto & Stocks), built on modern web technologies and packaged for Android using Capacitor.

> 📘 **For Developers:** See [Technical Description and Guide](project-description.EN.md) for a detailed explanation of the project structure and tools used.

## 🚀 Key Features

*   **Multiple Portfolios:**
    *   Unlimited number of portfolios (e.g., personal, children, partner).
    *   Switch, rename, and delete portfolios directly from the app header.
    *   Each portfolio has its own assets, transactions, and statistics — all views automatically reflect the selected portfolio.
    *   **Split Purchase:** A single purchase (e.g., 20 shares of PEP) can be distributed across multiple portfolios at once — enter quantities for other portfolios, and the remainder goes automatically to the current one. If the asset doesn't exist in the target portfolio, it is created automatically.
*   **Portfolio Tracking:** Overview of total value, profit/loss (in EUR and %), and asset allocation.
*   **Asset Management:**
    *   Centralized library of cryptocurrencies and stocks (per portfolio).
    *   Support for automatic price fetching from **CoinGecko** (including support for specific IDs like `mantle` for MNT).
    *   Option for manual price entry.
    *   Automatic currency conversion for transactions.
*   **Transactions:**
    *   Simple addition of purchases and sales.
    *   Automatic asset selection from the library (no typos).
    *   Transaction history filtered by portfolio.
*   **Smart Sell (Tax Optimization):**
    *   When selling, the app automatically deducts units from the most advantageous (highest price) purchases ("Min-Price-Out" logic), which helps with tax optimization (lowers realized profit).
*   **Price History & Charts:**
    *   Optional price snapshots every day at **9:00 and 21:00** (enabled in Settings).
    *   Price history chart per asset (7D / 1M / 3M / 1Y / Max).
    *   Portfolio total value chart over time.
    *   Manual "Capture Now" snapshot available in Settings.
*   **Live Prices:**
    *   Batch price fetching in the background (saves API limits).
    *   Automatic fallback to CryptoCompare in case of CoinGecko outage.
*   **Cash Accounts:**
    *   Each portfolio has its own cash accounts (per currency) + a shared main (default) account.
    *   Manual deposit and withdrawal of cash.
    *   When buying an asset, funds are automatically deducted — first from the portfolio account, then from the main account if insufficient.
    *   When selling an asset, proceeds are automatically credited to the portfolio account.
    *   **FX P&L:** For foreign currency accounts (e.g., USD), the app tracks the original EUR equivalent at deposit time (`eurCostBasis`) and shows currency gain/loss at the current rate.
    *   Main currency configurable in Settings (EUR, USD, CZK, GBP, CHF).
*   **Tax Holding Period Test:**
    *   Configurable minimum holding period for stocks and crypto (in days).
    *   Value `0` = test disabled. Positions that pass are highlighted in green.
*   **Design:**
    *   Modern dark interface (Dark Mode) and light theme.
    *   Responsive design optimized for mobile devices.
    *   Custom icon and Splash screen.

## 📱 Screenshots

| Portfolio Overview | Asset Management | Add Transaction |
| :---: | :---: | :---: |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Assets](docs/screenshots/assets.png) | ![Add Transaction](docs/screenshots/add_transaction.png) |

### Portfolio Overview

The home screen displays the total portfolio value (assets + cash), profit on assets and percentage return. The **Portfolio Development** chart captures the historical value over time windows 7D / 1M / 3M / 1Y / Max — data comes from price snapshots saved twice daily (9:00 and 21:00). A snapshot can also be triggered manually by pulling the screen upward (pull-to-refresh). Below the chart is a list of all assets split into Crypto and Stocks.

<img src="docs/screenshots/prehled_portfolia.png" width="280" alt="Portfolio Overview">

### Adding a New Asset

Before the first purchase, the asset must be registered in the tracked assets list. For type **Stock**, simply enter the ISIN — the app automatically looks up the Yahoo Finance ticker, symbol and company name. The price source is set to Yahoo Finance. The Yahoo ticker can also be filled in manually if automatic lookup fails (e.g. Amsterdam exchange: `IWDA.AS`). For cryptocurrencies, the CoinGecko ID is used.

<img src="docs/screenshots/pridanie_aktiva.png" width="280" alt="Adding a New Asset">

### Purchase with Split Across Multiple Portfolios

When entering a purchase, you can split the bought units across multiple portfolios in one step. In the **Split** section, enter the number of units for each portfolio — the remainder is automatically assigned to the active portfolio (shown as *remainder*). The app continuously checks that the sum matches the total quantity. The optional **Deduct from Cash** checkbox determines whether the purchase also affects the cash accounts of the respective portfolios.

<img src="docs/screenshots/nakup_rozdelenie.png" width="280" alt="Purchase Split Across Portfolios">

### Recording a Received Dividend

In the **Add** tab, in addition to buys and sells, you can also record a received dividend. Simply select the asset, enter the total amount and currency. If the asset is held across multiple portfolios, the app automatically distributes the dividend proportionally based on the number of units held — each portfolio receives its exact share credited to its cash account.

<img src="docs/screenshots/dividenda.png" width="280" alt="Recording a Dividend">

### Transaction History

The **History** tab displays a complete list of all purchases and sales across the portfolio — sorted from newest. Each transaction shows the symbol, date, amount in the original currency and conversion to the main currency, remaining position and time held (**In position**).

<img src="docs/screenshots/historia.png" width="280" alt="Transaction History">

### Stock / ETF Detail and Holding Period Test

The detail view of each asset shows the current value, average purchase price, profit/loss and price development chart. The **Transaction History** section displays individual purchases including the **In position** information — i.e. how long that position has been held. This value is compared against the configured minimum holding period (holding period test) — positions that have passed are highlighted in green.

<img src="docs/screenshots/detail_akcie.png" width="280" alt="Stock Detail and Holding Period Test">

### App Configuration

In the **Settings** section you can customise the appearance (dark/light mode), configure automatic historical price snapshots (2× daily at 9:00 and 21:00) and set the main currency for cash accounts including exchange rates for other currencies.

<img src="docs/screenshots/nastavenia.png" width="280" alt="Settings">

### Managing and Switching Portfolios

Portfolios are created and switched directly from the app header. Clicking on the active portfolio name opens a list of all portfolios — here you can select a different portfolio, rename or delete existing ones, or create a new one with the **+ New Portfolio** button.

<img src="docs/screenshots/portfolia.png" width="280" alt="Portfolio Management">

## 🛠️ Technologies

*   **Frontend:** React 19, TypeScript, Vite
*   **UI/UX:** Custom CSS design system, Lucide React (icons)
*   **Mobile:** Capacitor 8 (Android)
*   **Build System:** Podman (containerized build), Makefile
*   **Data:** LocalStorage (persistence), Context API (state management)
*   **Testing:** Vitest + jsdom + @testing-library/react

## 📦 Installation and Running

This project uses `Makefile` and `Podman` for an isolated development environment. It is not necessary to install Node.js locally.

### Prerequisites
*   Linux (tested)
*   Podman
*   Make
*   Android Studio (for emulation or deployment to device)

### Commands

1.  **Install dependencies:**
    ```bash
    make init   # First run (creates project if not exists)
    make install # Install npm packages
    ```

2.  **Local Development (Web):**
    ```bash
    make dev
    # Starts server at http://localhost:5173
    ```

3.  **Run Tests:**
    ```bash
    make test
    # Runs Vitest (unit + integration tests) in container
    ```

4.  **Build for Android:**
    ```bash
    make rebuild-apk
    # 1. Runs tests (build aborts on test failure)
    # 2. Builds React application
    # 3. Syncs Capacitor
    # 4. Builds Android APK via Gradle (in container)
    # 5. Saves resulting APK as ./Investor.apk
    ```

4.  **Deploy to Device:**
    Connect Android phone via USB (must have USB debugging enabled).
    ```bash
    make deploy
    # Builds, signs (requires android.sign.sh script) and installs via adb
    ```

## 🐛 Debugging and Versions

*   The application includes **automatic versioning**.
*   With every build (`make rebuild-apk` or `make deploy`), the *patch* version is automatically incremented (e.g., v0.0.4 -> v0.0.5).
*   The application version is displayed directly on the home screen in the header.

## 📝 License

This project is **Open Source** under the **Apache 2.0** license.

> 🤖 **Note:** This code was generated and assisted by artificial intelligence (Google DeepMind).

<details>
<summary><strong>Prompt for generating this application</strong></summary>

```text
Create a mobile-first investment portfolio tracker using React (TypeScript), Vite, and Capacitor for Android deployment.

**Project Requirements:**
1.  **Tech Stack:**
    - **Frontend:** React + TypeScript + Vite
    - **State Management:** React Context API (AssetContext, CashContext, SettingsContext) + LocalStorage persistence
    - **Styling:** Custom CSS (Dark Mode + Light theme, Financial Dashboard optimized)
    - **Build System:** Containerized (Podman/Docker) environment via `Makefile`
    - **Testing:** Vitest + jsdom + @testing-library/react; tests run automatically before every build

2.  **Core Features:**
    - **Multiple Portfolios:** Unlimited portfolios, switcher in the header, all views filtered by selected portfolio. Split a single purchase across multiple portfolios.
    - **Dashboard:** Total portfolio value (EUR/USD toggle), profit/loss, SVG portfolio value chart (7D/1M/3M/1Y/Max), Pull-to-refresh.
    - **Asset Management:** Crypto (CoinGecko + CryptoCompare fallback) and Stocks/ETFs (Yahoo Finance via ISIN). Manual price option.
    - **Transactions:** Buy/Sell with auto-currency conversion. "Min-Price-Out" logic for tax optimization. Configurable holding period test (days, 0 = disabled).
    - **Cash Accounts:** Per-portfolio + shared main account per currency. Manual deposit/withdrawal. Auto-deduct on buy (portfolio → main fallback), auto-credit on sell. FX P&L tracking via eurCostBasis.
    - **Price History & Charts:** Automatic snapshots at 9:00 and 21:00. SVG line chart per asset and for the full portfolio.
    - **Mobile UX:** Touch-friendly inputs, Swipe-to-refresh, Back button handling (Capacitor App Plugin).

3.  **Specific Implementation Details:**
    - Use `Makefile` to script: `make dev`, `make build`, `make test`, `make rebuild-apk`.
    - **Containerization:** Podman/Docker for isolated development environment.
    - **Testing:** Unit tests for CashContext logic (deposit, withdraw, deductForBuy, addFromSell, FX P&L basis) + integration tests for stock/crypto buy and sell flows. `make build` automatically runs tests before compilation.
    - Handle Android back navigation correctly.
    - Automatic patch version bumping on every `make rebuild-apk`.
```
</details>

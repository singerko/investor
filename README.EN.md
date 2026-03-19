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

# Investor App 📈

Mobile application for tracking investment portfolios (Crypto & Stocks), built on modern web technologies and packaged for Android using Capacitor.

> 📘 **For Developers:** See [Technical Description and Guide](project-description.EN.md) for a detailed explanation of the project structure and tools used.

## 🚀 Key Features

*   **Portfolio Tracking:** Overview of total value, profit/loss (in EUR and %), and asset allocation.
*   **Asset Management:**
    *   Centralized library of cryptocurrencies and stocks.
    *   Support for automatic price fetching from **CoinGecko** (including support for specific IDs like `mantle` for MNT).
    *   Option for manual price entry.
    *   Automatic currency conversion for transactions.
*   **Transactions:**
    *   Simple addition of purchases and sales.
    *   Automatic asset selection from the library (no typos).
    *   Transaction history for each asset.
*   **Smart Sell (Tax Optimization):**
    *   When selling, the app automatically deducts units from the most advantageous (highest price) purchases ("Min-Price-Out" logic), which helps with tax optimization (lowers realized profit).
*   **Live Prices:**
    *   Batch price fetching in the background (saves API limits).
    *   Automatic fallback to CryptoCompare in case of CoinGecko outage (except for critical assets like MNT, where the correct source is enforced).
*   **Design:**
    *   Modern dark interface (Dark Mode).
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

3.  **Build for Android:**
    ```bash
    make rebuild-apk
    # 1. Builds React application
    # 2. Syncs Capacitor
    # 3. Builds Android APK via Gradle (in container)
    # 4. Saves resulting APK as ./Investor.apk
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
</details>

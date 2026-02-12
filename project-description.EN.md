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
        *   `devDependencies`: Tools needed only during development (TypeScript, Vite, ESLint).
        *   `scripts`: Definition of commands like `build`, `dev`, `lint`.

*   [**vite.config.ts**](vite.config.ts)
    *   **Used by:** Vite Bundler
    *   **Technical Description:** Configuration file for Vite bundler.
    *   **Purpose:** Controls the transpilation process (TypeScript -> JavaScript), code minification, and asset processing.
    *   **Important:** Contains the definition `define: { '__APP_VERSION__': ... }`, which injects the version from `package.json` into a variable available in the application during the build.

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
    *   **Architecture:** Wraps the application in `AssetProvider` (Context API), exposing global state.

### 📂 src/store (State Management)
*   [**src/store/AssetContext.tsx**](src/store/AssetContext.tsx)
    *   **Pattern:** React Context API + Provider Pattern.
    *   **Purpose:** Centralized data storage (Single Source of Truth) for assets and transactions.
    *   **Functionality:**
        *   CRUD operations on data.
        *   Data persistence using `localStorage` (data survives app restart).

### 📂 src/services (Service Layer)
*   [**src/services/PriceService.ts**](src/services/PriceService.ts)
    *   **Purpose:** Abstraction of communication with external APIs (CoinGecko, CryptoCompare).
    *   **Technical Details:**
        *   Uses `CapacitorHttp` plugin for native HTTP requests (bypasses browser CORS restrictions).
        *   Implements "Batching" (merging requests) for API call optimization.
        *   Contains logic for fallback (backup price source) and caching.

### 📂 src/pages (Views)
Represent logical screens of the application.
*   [**src/pages/Dashboard.tsx**](src/pages/Dashboard.tsx)
    *   **Description:** Presentation layer for the overall overview. Aggregates data from `usePortfolioStats`.
*   [**src/pages/AssetsManager.tsx**](src/pages/AssetsManager.tsx)
    *   **Description:** Interface for asset configuration management (Assets CRUD).

### 📂 src/components (UI Components)
Reusable UI elements.
*   [**src/components/AssetDetail.tsx**](src/components/AssetDetail.tsx)
*   [**src/components/TransactionList.tsx**](src/components/TransactionList.tsx)
*   [**src/components/AddTransactionForm.tsx**](src/components/AddTransactionForm.tsx)
    *   **Description:** Forms and lists with custom input validation and data formatting logic.

### 📂 src/hooks (Custom Hooks)
*   [**src/hooks/usePortfolioStats.ts**](src/hooks/usePortfolioStats.ts)
    *   **Purpose:** Separation of computational logic from UI (Separation of Concerns).
    *   **Functionality:** Real-time calculation of portfolio value, weighted average buy price, and ROI (Return on Investment). Uses `useMemo` for memoization of expensive calculations.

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

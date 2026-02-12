import React, { useState, useEffect } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { AssetProvider } from './store/AssetContext';
import { Dashboard } from './pages/Dashboard';
import { AddTransactionForm } from './components/AddTransactionForm';
import { TransactionList } from './components/TransactionList';
import { AssetDetail } from './components/AssetDetail';
import { AssetsManager } from './pages/AssetsManager';
import { LayoutDashboard, PlusCircle, History, Database } from 'lucide-react';
import type { AssetStat } from './hooks/usePortfolioStats';

// === Definícia Stavu Navigácie (Routing) ===
// Keďže nepoužívame React Router (pre jednoduchosť v mobilnej appke),
// definujeme si vlastné stavy, v ktorých sa aplikácia môže nachádzať.
type NavigationState =
  | { type: 'main', tab: 'dashboard' | 'add' | 'history' | 'assets' } // Hlavné záložky
  | { type: 'asset-detail', stat: AssetStat, previousTab: 'dashboard' | 'add' | 'history' | 'assets' } // Detail aktíva
  | { type: 'asset-form', mode: 'add' | 'edit', previousTab: 'assets' }; // Formulár pre aktívum

const AppContent: React.FC = () => {
  // Hook useState drží aktuálny stav navigácie.
  // Počiatočný stav je 'dashboard' (Domov).
  const [navState, setNavState] = useState<NavigationState>({ type: 'main', tab: 'dashboard' });

  // === Obsluha Tlačidla Späť (Android Back Button) ===
  // Capacitor nám umožňuje reagovať na hardvérové tlačidlo späť na Androide.
  useEffect(() => {
    const backButtonListener = CapacitorApp.addListener('backButton', () => {
      handleBackButton();
    });

    // Cleanup funkcia: odstránime listener, keď sa komponent odmountuje,
    // aby sme predišli viacnásobným registráciám.
    return () => {
      backButtonListener.then((listener: { remove: () => void }) => listener.remove());
    };
  }, [navState]); // Spustí sa znova, keď sa zmení navState

  const handleBackButton = () => {
    if (navState.type === 'asset-detail') {
      // Z detailu aktíva sa vrátiť na predchádzajúcu záložku
      setNavState({ type: 'main', tab: navState.previousTab });
    } else if (navState.type === 'asset-form') {
      // Z formulára sa vrátiť na zoznam aktív
      setNavState({ type: 'main', tab: 'assets' });
    } else if (navState.type === 'main' && navState.tab !== 'dashboard') {
      // Z inej hlavnej záložky sa vrátiť na Dashboard
      setNavState({ type: 'main', tab: 'dashboard' });
    } else {
      // Ak sme na Dashboarde, ukončiť aplikáciu (štandardné správanie Androidu)
      CapacitorApp.exitApp();
    }
  };

  // Funkcia na prepínanie hlavných záložiek
  const handleTabChange = (tab: 'dashboard' | 'add' | 'history' | 'assets') => {
    setNavState({ type: 'main', tab });
  };

  // Navigácia na detail aktíva (kliknutie na aktívum v zozname)
  const handleAssetSelect = (stat: AssetStat) => {
    const currentTab = navState.type === 'main' ? navState.tab : 'dashboard';
    setNavState({ type: 'asset-detail', stat, previousTab: currentTab });
  };

  // Návrat z detailu aktíva
  const handleAssetDetailBack = () => {
    if (navState.type === 'asset-detail') {
      setNavState({ type: 'main', tab: navState.previousTab });
    }
  };

  // === Renderovanie podľa stavu (View Logic) ===

  // 1. Zobrazenie Detailu Aktíva
  if (navState.type === 'asset-detail') {
    return (
      <div style={{ paddingBottom: 80 }}>
        <AssetDetail stat={navState.stat} onBack={handleAssetDetailBack} />
        <BottomNav
          tab={navState.previousTab}
          setTab={handleTabChange}
        />
      </div>
    );
  }

  // 2. Zobrazenie Hlavných Záložiek
  const currentTab = navState.type === 'main' ? navState.tab : 'dashboard';

  return (
    <div style={{ paddingBottom: 80 }}>
      {/* Hlavička Aplikácie */}
      <header style={{ marginBottom: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1>Investor</h1>
        <div style={{ fontSize: '0.8rem', opacity: 0.7 }}>v{__APP_VERSION__}</div>
      </header>

      <main>
        {/* Podmienené renderovanie obsahu podľa vybranej záložky */}
        {currentTab === 'dashboard' && <Dashboard onAssetSelect={handleAssetSelect} />}
        {currentTab === 'add' && <AddTransactionForm />}
        {currentTab === 'history' && (
          <div className="card">
            <h3>História Transakcií</h3>
            <div style={{ marginTop: 10 }}>
              <TransactionList />
            </div>
          </div>
        )}
        {currentTab === 'assets' && <AssetsManager />}
      </main>

      {/* Spodná Navigácia */}
      <BottomNav tab={currentTab} setTab={handleTabChange} />
    </div>
  );
};

// === Komponent Spodnej Navigácie (BottomNav) ===
const BottomNav: React.FC<{ tab: string, setTab: (t: any) => void }> = ({ tab, setTab }) => (
  <nav style={{
    position: 'fixed',
    bottom: 0,
    left: 0,
    right: 0,
    background: 'rgba(30, 41, 59, 0.9)', // Polopriehľadné pozadie
    backdropFilter: 'blur(10px)',         // Efekt rozmazania pozadia (Glassmorphism)
    WebkitBackdropFilter: 'blur(10px)',   // Pre iOS Safari
    borderTop: '1px solid rgba(255, 255, 255, 0.1)',
    display: 'flex',
    justifyContent: 'space-around',
    padding: '12px 0',
    paddingBottom: 'max(12px, env(safe-area-inset-bottom))', // Rešpektuje spodnú hranu na iPhone (Home Indicator)
    zIndex: 100
  }}>
    <NavButton
      icon={<LayoutDashboard size={22} />}
      label="Domov"
      active={tab === 'dashboard'}
      onClick={() => setTab('dashboard')}
    />
    <NavButton
      icon={<Database size={22} />}
      label="Aktíva"
      active={tab === 'assets'}
      onClick={() => setTab('assets')}
    />
    <NavButton
      icon={<PlusCircle size={22} />}
      label="Pridať"
      active={tab === 'add'}
      onClick={() => setTab('add')}
    />
    <NavButton
      icon={<History size={22} />}
      label="História"
      active={tab === 'history'}
      onClick={() => setTab('history')}
    />
  </nav>
);

// === Komponent Tlačidla v Navigácii ===
const NavButton: React.FC<{ icon: React.ReactNode, label: string, active: boolean, onClick: () => void }> = ({ icon, label, active, onClick }) => {
  const color = active ? '#6366f1' : '#94a3b8'; // Zvýraznenie aktívnej záložky
  return (
    <button onClick={onClick} style={{ background: 'transparent', display: 'flex', flexDirection: 'column', alignItems: 'center', color }}>
      {icon}
      <span style={{ fontSize: '0.7rem', marginTop: 4 }}>{label}</span>
    </button>
  );
};

// === Hlavný Vstupný Bod (App) ===
// Obaľuje celú aplikáciu do AssetProvidera (Context), aby mali všetky komponenty prístup k dátam.
export default function App() {
  return (
    <AssetProvider>
      <AppContent />
    </AssetProvider>
  );
}

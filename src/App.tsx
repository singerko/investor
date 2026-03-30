import React, { useState, useEffect, useRef } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { AssetProvider } from './store/AssetContext';
import { useAssetStore } from './store/AssetContext';
import { SettingsProvider } from './store/SettingsContext';
import { useSettings } from './store/SettingsContext';
import { CashProvider } from './store/CashContext';
import { PriceHistoryService } from './services/PriceHistoryService';
import { Dashboard } from './pages/Dashboard';
import { AddTransactionForm } from './components/AddTransactionForm';
import { TransactionList } from './components/TransactionList';
import { AssetDetail } from './components/AssetDetail';
import { AssetsManager } from './pages/AssetsManager';
import { Settings } from './pages/Settings';
import { About } from './pages/About';
import { SplashScreen } from './components/SplashScreen';
import { LayoutDashboard, PlusCircle, History, Database, Settings as SettingsIcon, Info, ChevronDown, Check, Plus, Pencil, Trash2 } from 'lucide-react';
import type { AssetStat } from './hooks/usePortfolioStats';
import { SingerLandLogo } from './components/SingerLandLogo';

type NavigationState =
  | { type: 'main', tab: 'dashboard' | 'add' | 'history' | 'assets' | 'settings' | 'info' }
  | { type: 'asset-detail', stat: AssetStat, previousTab: 'dashboard' | 'add' | 'history' | 'assets' | 'settings' | 'info' };

// === Selektor Portfólia ===
const PortfolioSelector: React.FC = () => {
  const { portfolios, selectedPortfolioId, setSelectedPortfolioId, addPortfolio, renamePortfolio, deletePortfolio } = useAssetStore();
  const [open, setOpen] = useState(false);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [addingNew, setAddingNew] = useState(false);
  const [newName, setNewName] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  const current = portfolios.find(p => p.id === selectedPortfolioId);

  // Zavrieť dropdown pri kliknutí von
  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
        setRenameId(null);
        setAddingNew(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  const handleSelect = (id: string) => {
    setSelectedPortfolioId(id);
    setOpen(false);
    setRenameId(null);
    setAddingNew(false);
  };

  const handleStartRename = (p: { id: string; name: string }, e: React.MouseEvent) => {
    e.stopPropagation();
    setRenameId(p.id);
    setRenameValue(p.name);
    setAddingNew(false);
  };

  const handleRenameSubmit = (id: string) => {
    const trimmed = renameValue.trim();
    if (trimmed) renamePortfolio(id, trimmed);
    setRenameId(null);
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (portfolios.length <= 1) { alert('Nemožno zmazať posledné portfólio.'); return; }
    if (confirm('Zmazať toto portfólio? Musí byť prázdne (bez aktív).')) {
      deletePortfolio(id);
    }
  };

  const handleAddSubmit = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const id = addPortfolio(trimmed);
    setSelectedPortfolioId(id);
    setNewName('');
    setAddingNew(false);
    setOpen(false);
  };

  return (
    <div ref={dropdownRef} style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen(v => !v)}
        style={{
          display: 'flex', alignItems: 'center', gap: 4,
          background: 'rgba(99,102,241,0.15)',
          border: '1px solid rgba(99,102,241,0.4)',
          borderRadius: '10px', padding: '5px 10px',
          color: 'var(--text-primary)', cursor: 'pointer', fontSize: '0.82rem', fontWeight: 600,
          maxWidth: 160, overflow: 'hidden'
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {current?.name ?? 'Portfólio'}
        </span>
        <ChevronDown size={14} style={{ flexShrink: 0, opacity: 0.7, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
      </button>

      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 6px)', right: 0,
          background: 'var(--surface-color)', border: '1px solid var(--border-color)',
          borderRadius: '12px', padding: '8px', minWidth: 220,
          zIndex: 200, boxShadow: '0 12px 40px rgba(0,0,0,0.7)'
        }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.08em', padding: '2px 6px 6px' }}>
            Portfóliá
          </div>

          {portfolios.map(p => (
            <div key={p.id}>
              {renameId === p.id ? (
                <div style={{ display: 'flex', gap: 6, padding: '4px 6px' }} onClick={e => e.stopPropagation()}>
                  <input
                    autoFocus
                    value={renameValue}
                    onChange={e => setRenameValue(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') handleRenameSubmit(p.id); if (e.key === 'Escape') setRenameId(null); }}
                    style={{ flex: 1, fontSize: '0.85rem', padding: '4px 8px', borderRadius: '6px' }}
                  />
                  <button onClick={() => handleRenameSubmit(p.id)} style={{ background: 'var(--primary-color)', border: 'none', borderRadius: '6px', padding: '4px 8px', cursor: 'pointer', color: '#fff', fontSize: '0.75rem' }}>
                    OK
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => handleSelect(p.id)}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '8px 6px', borderRadius: '8px', cursor: 'pointer',
                    background: p.id === selectedPortfolioId ? 'rgba(99,102,241,0.15)' : 'transparent'
                  }}
                  onMouseEnter={e => { if (p.id !== selectedPortfolioId) (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.04)'; }}
                  onMouseLeave={e => { if (p.id !== selectedPortfolioId) (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, overflow: 'hidden' }}>
                    {p.id === selectedPortfolioId
                      ? <Check size={14} style={{ color: 'var(--primary-color)', flexShrink: 0 }} />
                      : <div style={{ width: 14 }} />
                    }
                    <span style={{ fontSize: '0.88rem', fontWeight: p.id === selectedPortfolioId ? 600 : 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.name}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                    <button
                      onClick={e => handleStartRename(p, e)}
                      style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: '2px 4px', borderRadius: '4px' }}
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      onClick={e => handleDelete(p.id, e)}
                      style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--accent-red)', padding: '2px 4px', borderRadius: '4px', opacity: portfolios.length <= 1 ? 0.3 : 1 }}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}

          <div style={{ borderTop: '1px solid var(--border-color)', marginTop: 4, paddingTop: 4 }}>
            {addingNew ? (
              <div style={{ display: 'flex', gap: 6, padding: '4px 6px' }}>
                <input
                  autoFocus
                  placeholder="Názov portfólia..."
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') handleAddSubmit(); if (e.key === 'Escape') setAddingNew(false); }}
                  style={{ flex: 1, fontSize: '0.85rem', padding: '4px 8px', borderRadius: '6px' }}
                />
                <button onClick={handleAddSubmit} style={{ background: 'var(--primary-color)', border: 'none', borderRadius: '6px', padding: '4px 8px', cursor: 'pointer', color: '#fff', fontSize: '0.75rem' }}>
                  OK
                </button>
              </div>
            ) : (
              <button
                onClick={() => { setAddingNew(true); setRenameId(null); }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  width: '100%', padding: '8px 6px',
                  background: 'transparent', border: 'none', cursor: 'pointer',
                  color: 'var(--primary-color)', fontSize: '0.85rem', fontWeight: 600,
                  borderRadius: '8px'
                }}
              >
                <Plus size={14} />
                Nové portfólio
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const PriceSamplingMonitor: React.FC = () => {
    const { assets } = useAssetStore();
    const { settings } = useSettings();

    useEffect(() => {
        if (!settings.enablePriceHistory || assets.length === 0) return;

        const doCheck = () => PriceHistoryService.checkAndSample(assets);
        doCheck();

        const interval = setInterval(doCheck, 60_000);
        const listener = CapacitorApp.addListener('resume', doCheck);

        return () => {
            clearInterval(interval);
            listener.then((l: { remove: () => void }) => l.remove());
        };
    }, [assets, settings.enablePriceHistory]);

    return null;
};

const AppContent: React.FC = () => {
  const [navState, setNavState] = useState<NavigationState>({ type: 'main', tab: 'dashboard' });

  useEffect(() => {
    const backButtonListener = CapacitorApp.addListener('backButton', () => {
      handleBackButton();
    });
    return () => {
      backButtonListener.then((listener: { remove: () => void }) => listener.remove());
    };
  }, [navState]);

  const handleBackButton = () => {
    if (navState.type === 'asset-detail') {
      setNavState({ type: 'main', tab: navState.previousTab });
    } else if (navState.type === 'main' && navState.tab !== 'dashboard') {
      setNavState({ type: 'main', tab: 'dashboard' });
    } else {
      CapacitorApp.exitApp();
    }
  };

  const handleTabChange = (tab: 'dashboard' | 'add' | 'history' | 'assets' | 'settings' | 'info') => {
    setNavState({ type: 'main', tab });
  };

  const handleAssetSelect = (stat: AssetStat) => {
    const currentTab = navState.type === 'main' ? navState.tab : 'dashboard';
    setNavState({ type: 'asset-detail', stat, previousTab: currentTab });
  };

  const handleAssetDetailBack = () => {
    if (navState.type === 'asset-detail') {
      setNavState({ type: 'main', tab: navState.previousTab });
    }
  };

  if (navState.type === 'asset-detail') {
    return (
      <div style={{ paddingBottom: 80 }}>
        <PriceSamplingMonitor />
        <AssetDetail stat={navState.stat} onBack={handleAssetDetailBack} />
        <BottomNav tab={navState.previousTab} setTab={handleTabChange} />
      </div>
    );
  }

  const currentTab = navState.type === 'main' ? navState.tab : 'dashboard';

  return (
    <div style={{ paddingBottom: 80 }}>
      <PriceSamplingMonitor />
      {/* Hlavička Aplikácie */}
      <header style={{ marginBottom: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <SingerLandLogo subtitle="investor" size="md" />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <PortfolioSelector />
          <div style={{ fontSize: '0.8rem', opacity: 0.7 }}>v{__APP_VERSION__}</div>
        </div>
      </header>

      <main>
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
        {currentTab === 'settings' && <Settings />}
        {currentTab === 'info' && <About />}
      </main>

      <BottomNav tab={currentTab} setTab={handleTabChange} />
    </div>
  );
};

const BottomNav: React.FC<{ tab: string, setTab: (t: any) => void }> = ({ tab, setTab }) => (
  <nav style={{
    position: 'fixed',
    bottom: 0,
    left: 0,
    right: 0,
    background: 'var(--nav-bg)',
    backdropFilter: 'blur(10px)',
    WebkitBackdropFilter: 'blur(10px)',
    borderTop: '1px solid var(--nav-border)',
    display: 'flex',
    justifyContent: 'space-around',
    padding: '10px 0',
    paddingBottom: 'max(10px, env(safe-area-inset-bottom))',
    zIndex: 100
  }}>
    <NavButton icon={<LayoutDashboard size={20} />} label="Domov"   active={tab === 'dashboard'} onClick={() => setTab('dashboard')} />
    <NavButton icon={<Database size={20} />}        label="Aktíva"  active={tab === 'assets'}    onClick={() => setTab('assets')} />
    <NavButton icon={<PlusCircle size={20} />}      label="Pridať"  active={tab === 'add'}       onClick={() => setTab('add')} />
    <NavButton icon={<History size={20} />}         label="História" active={tab === 'history'}  onClick={() => setTab('history')} />
    <NavButton icon={<SettingsIcon size={20} />}    label="Nastav." active={tab === 'settings'}  onClick={() => setTab('settings')} />
    <NavButton icon={<Info size={20} />}            label="Info"    active={tab === 'info'}      onClick={() => setTab('info')} />
  </nav>
);

const NavButton: React.FC<{ icon: React.ReactNode, label: string, active: boolean, onClick: () => void }> = ({ icon, label, active, onClick }) => {
  const color = active ? '#6366f1' : 'var(--text-secondary)';
  return (
    <button onClick={onClick} style={{ background: 'transparent', display: 'flex', flexDirection: 'column', alignItems: 'center', color, border: 'none' }}>
      {icon}
      <span style={{ fontSize: '0.65rem', marginTop: 4 }}>{label}</span>
    </button>
  );
};

export default function App() {
  const [splashDone, setSplashDone] = useState(false);

  return (
    <SettingsProvider>
      <AssetProvider>
        <CashProvider>
          {!splashDone && <SplashScreen onDone={() => setSplashDone(true)} />}
          <AppContent />
        </CashProvider>
      </AssetProvider>
    </SettingsProvider>
  );
}

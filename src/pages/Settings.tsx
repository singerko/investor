import React, { useState } from 'react';
import { useSettings } from '../store/SettingsContext';
import { useAssetStore } from '../store/AssetContext';
import { PriceHistoryService } from '../services/PriceHistoryService';

export const Settings: React.FC = () => {
    const { settings, updateSettings } = useSettings();
    const { assets } = useAssetStore();
    const isDark = settings.theme === 'dark';
    const isPriceHistory = settings.enablePriceHistory;

    const [captureMsg, setCaptureMsg] = useState<string | null>(null);
    const [stockDaysStr, setStockDaysStr] = useState(String(settings.timeTestDaysStock));
    const [cryptoDaysStr, setCryptoDaysStr] = useState(String(settings.timeTestDaysCrypto));

    const handleCaptureNow = async () => {
        try {
            await PriceHistoryService.captureNow(assets);
            setCaptureMsg('Snímka uložená!');
        } catch {
            setCaptureMsg('Chyba pri snímaní cien.');
        }
        setTimeout(() => setCaptureMsg(null), 3000);
    };

    const snapshotCount = PriceHistoryService.getSnapshots().length;
    const nextSample = PriceHistoryService.getNextSampleTime();
    const nextSampleStr = `${String(nextSample.getHours()).padStart(2, '0')}:${String(nextSample.getMinutes()).padStart(2, '0')}`;

    return (
        <div>
            <h2>Nastavenia</h2>

            {/* Karta: Vzhľad */}
            <div className="card" style={{ marginTop: 16 }}>
                <h3 style={{ marginBottom: 16 }}>Vzhľad</h3>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                        <div style={{ fontWeight: 600 }}>Farebná téma</div>
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                            {isDark ? 'Tmavý režim' : 'Svetlý režim'}
                        </div>
                    </div>
                    {/* Toggle prepínač */}
                    <button
                        onClick={() => updateSettings({ theme: isDark ? 'light' : 'dark' })}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            background: isDark ? 'var(--primary-color)' : '#e2e8f0',
                            border: 'none',
                            borderRadius: 24,
                            padding: '8px 16px',
                            color: isDark ? 'white' : '#0f172a',
                            fontWeight: 600,
                            fontSize: '0.9rem',
                            cursor: 'pointer',
                            transition: 'all 0.25s',
                            minWidth: 110,
                            justifyContent: 'center'
                        }}
                    >
                        <span style={{ fontSize: '1.1rem' }}>{isDark ? '🌙' : '☀️'}</span>
                        {isDark ? 'Tmavý' : 'Svetlý'}
                    </button>
                </div>
            </div>

            {/* Karta: Histórica cien (Grafy) */}
            <div className="card">
                <h3 style={{ marginBottom: 16 }}>Histórica cien (Grafy)</h3>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <div>
                        <div style={{ fontWeight: 600 }}>Snímanie cien</div>
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                            {isPriceHistory ? 'Zapnuté' : 'Vypnuté'}
                        </div>
                    </div>
                    <button
                        onClick={() => updateSettings({ enablePriceHistory: !isPriceHistory })}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            background: isPriceHistory ? 'var(--primary-color)' : '#e2e8f0',
                            border: 'none',
                            borderRadius: 24,
                            padding: '8px 16px',
                            color: isPriceHistory ? 'white' : '#0f172a',
                            fontWeight: 600,
                            fontSize: '0.9rem',
                            cursor: 'pointer',
                            transition: 'all 0.25s',
                            minWidth: 110,
                            justifyContent: 'center'
                        }}
                    >
                        {isPriceHistory ? 'Zapnuté' : 'Vypnuté'}
                    </button>
                </div>

                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: 12, lineHeight: 1.5 }}>
                    Automaticky sníma ceny každý deň o 9:00 a 21:00. Funguje keď je aplikácia otvorená alebo obnovená v danom čase.
                </div>

                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 4 }}>
                    Počet snímok: <strong style={{ color: 'var(--text-primary)' }}>{snapshotCount}</strong>
                </div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 14 }}>
                    Ďalšia snímka: <strong style={{ color: 'var(--text-primary)' }}>{nextSampleStr}</strong>
                </div>

                {isPriceHistory && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <button
                            onClick={handleCaptureNow}
                            style={{
                                background: 'var(--primary-color)',
                                color: 'white',
                                border: 'none',
                                borderRadius: 8,
                                padding: '8px 18px',
                                fontSize: '0.9rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                            }}
                        >
                            Snímať teraz
                        </button>
                        {captureMsg && (
                            <span style={{ fontSize: '0.85rem', color: 'var(--accent-green)' }}>{captureMsg}</span>
                        )}
                    </div>
                )}
            </div>

            {/* Karta: Hotovostné účty */}
            <div className="card">
                <h3 style={{ marginBottom: 16 }}>Hotovostné Účty</h3>
                <div className="input-group" style={{ marginBottom: 0 }}>
                    <label>Hlavná mena</label>
                    <select
                        value={settings.mainCurrency}
                        onChange={e => updateSettings({ mainCurrency: e.target.value })}
                    >
                        <option value="EUR">EUR — Euro</option>
                        <option value="USD">USD — Americký dolár</option>
                        <option value="CZK">CZK — Česká koruna</option>
                        <option value="GBP">GBP — Britská libra</option>
                        <option value="CHF">CHF — Švajčiarsky frank</option>
                    </select>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                        Iné meny sa prepočítavajú na túto menu pre zobrazenie zisku/straty.
                    </div>
                </div>
            </div>

            {/* Karta: Časový test */}
            <div className="card">
                <h3 style={{ marginBottom: 8 }}>Časový Test</h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: 0, marginBottom: 16 }}>
                    Minimálna doba držania aktíva (v dňoch) pre splnenie časového testu.
                    Aktíva držané dlhšie ako tento limit budú zvýraznené zelenou farbou.
                </p>

                <div className="input-group">
                    <label>Akcie / Fondy (dni)</label>
                    <input
                        type="number"
                        min={0}
                        max={9999}
                        value={stockDaysStr}
                        onChange={e => setStockDaysStr(e.target.value)}
                        onBlur={() => {
                            const val = parseInt(stockDaysStr);
                            if (!isNaN(val) && val >= 0) {
                                updateSettings({ timeTestDaysStock: val });
                            } else {
                                setStockDaysStr(String(settings.timeTestDaysStock));
                            }
                        }}
                    />
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                        Napr. 365 dní (1 rok). Hodnota 0 = časový test vypnutý.
                    </div>
                </div>

                <div className="input-group" style={{ marginBottom: 0 }}>
                    <label>Kryptomeny (dni)</label>
                    <input
                        type="number"
                        min={0}
                        max={9999}
                        value={cryptoDaysStr}
                        onChange={e => setCryptoDaysStr(e.target.value)}
                        onBlur={() => {
                            const val = parseInt(cryptoDaysStr);
                            if (!isNaN(val) && val >= 0) {
                                updateSettings({ timeTestDaysCrypto: val });
                            } else {
                                setCryptoDaysStr(String(settings.timeTestDaysCrypto));
                            }
                        }}
                    />
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                        Napr. 365 dní (1 rok). Hodnota 0 = časový test vypnutý.
                    </div>
                </div>
            </div>
        </div>
    );
};

import React, { useState, useMemo, useEffect } from 'react';
import { useSettings } from '../store/SettingsContext';
import { useAssetStore } from '../store/AssetContext';
import { PriceHistoryService } from '../services/PriceHistoryService';
import { PriceService } from '../services/PriceService';
import { DebugLogService, type DebugLogEntry } from '../services/DebugLogService';

// Zoznam všetkých podporovaných mien s popismi
const ALL_CURRENCIES: { code: string; name: string }[] = [
    { code: 'EUR', name: 'Euro' },
    { code: 'USD', name: 'Americký dolár' },
    { code: 'GBP', name: 'Britská libra' },
    { code: 'CHF', name: 'Švajčiarsky frank' },
    { code: 'CZK', name: 'Česká koruna' },
    { code: 'PLN', name: 'Poľský zlotý' },
    { code: 'HUF', name: 'Maďarský forint' },
    { code: 'RON', name: 'Rumunský lei' },
    { code: 'AUD', name: 'Austrálsky dolár' },
    { code: 'CAD', name: 'Kanadský dolár' },
    { code: 'NZD', name: 'Novozélandský dolár' },
    { code: 'SGD', name: 'Singapurský dolár' },
    { code: 'HKD', name: 'Hongkonský dolár' },
    { code: 'JPY', name: 'Japonský jen' },
    { code: 'CNY', name: 'Čínsky jüan' },
    { code: 'KRW', name: 'Juhokórejský won' },
    { code: 'NOK', name: 'Nórska koruna' },
    { code: 'SEK', name: 'Švédska koruna' },
    { code: 'DKK', name: 'Dánska koruna' },
    { code: 'TRY', name: 'Turecká líra' },
    { code: 'BRL', name: 'Brazílsky real' },
    { code: 'MXN', name: 'Mexické peso' },
    { code: 'ZAR', name: 'Juhoafrický rand' },
    { code: 'INR', name: 'Indická rupia' },
];

const CurrencyManager: React.FC<{
    active: string[];
    mainCurrency: string;
    onChange: (list: string[]) => void;
}> = ({ active, mainCurrency, onChange }) => {
    const [pickerOpen, setPickerOpen] = useState(false);
    const [rates, setRates] = useState<Record<string, number>>({});

    // Načítaj kurzy pre všetky aktívne meny voči hlavnej mene
    useEffect(() => {
        const fetchRates = async () => {
            const nonMain = active.filter(code => code !== mainCurrency);
            const result: Record<string, number> = { [mainCurrency]: 1 };
            try {
                const fetched = await PriceService.getExchangeRates(mainCurrency, nonMain);
                for (const code of nonMain) {
                    result[code] = fetched[code] ?? 0;
                }
            } catch {
                for (const code of nonMain) {
                    result[code] = 0;
                }
            }
            setRates(result);
        };
        fetchRates();
    }, [active, mainCurrency]);

    const fmtRate = (code: string) => {
        const r = rates[code];
        if (r === undefined || r === 0) return null;
        if (code === mainCurrency) return null;
        // Zobraz: 1 CODE = X MAIN (napr. 1 USD = 0.92 EUR)
        return `1 ${code} = ${r.toFixed(4)} ${mainCurrency}`;
    };

    const available = useMemo(
        () => ALL_CURRENCIES.filter(c => !active.includes(c.code)),
        [active]
    );

    const remove = (code: string) => {
        if (active.length <= 1) return; // aspoň jedna mena musí ostať
        onChange(active.filter(c => c !== code));
    };

    const add = (code: string) => {
        onChange([...active, code]);
        setPickerOpen(false);
    };

    return (
        <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 8, color: 'var(--text-secondary)' }}>
                Dostupné meny pre hotovostné účty
            </label>

            {/* Zoznam aktívnych mien */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
                {active.map(code => {
                    const info = ALL_CURRENCIES.find(c => c.code === code);
                    const rateStr = fmtRate(code);
                    return (
                        <div key={code} style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            width: '100%', background: 'rgba(255,255,255,0.03)',
                            border: '1px solid var(--border-color)',
                            borderRadius: 8, padding: '8px 12px', fontSize: '0.85rem'
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
                                <span style={{ fontWeight: 700, minWidth: 36 }}>{code}</span>
                                {info && <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{info.name}</span>}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                {rateStr && (
                                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                                        {rateStr}
                                    </span>
                                )}
                                <button
                                    onClick={() => remove(code)}
                                    disabled={active.length <= 1}
                                    style={{
                                        background: 'transparent', border: 'none', cursor: active.length <= 1 ? 'default' : 'pointer',
                                        color: 'var(--accent-red)', padding: '2px 4px', fontSize: '1rem', lineHeight: 1,
                                        opacity: active.length <= 1 ? 0.3 : 1, borderRadius: 4
                                    }}
                                >
                                    ×
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Pridať menu */}
            {available.length > 0 && (
                pickerOpen ? (
                    <div style={{
                        background: 'var(--input-bg)', border: '1px solid var(--border-color)',
                        borderRadius: 10, overflow: 'hidden'
                    }}>
                        <div style={{ maxHeight: 220, overflowY: 'auto' }}>
                            {available.map(c => (
                                <button
                                    key={c.code}
                                    onClick={() => add(c.code)}
                                    style={{
                                        display: 'flex', alignItems: 'center', gap: 10,
                                        width: '100%', padding: '10px 14px', background: 'transparent',
                                        border: 'none', borderBottom: '1px solid var(--border-color)',
                                        cursor: 'pointer', textAlign: 'left'
                                    }}
                                    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.04)')}
                                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                                >
                                    <span style={{ fontWeight: 700, fontSize: '0.9rem', minWidth: 40, color: 'var(--text-primary)' }}>{c.code}</span>
                                    <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{c.name}</span>
                                </button>
                            ))}
                        </div>
                        <button
                            onClick={() => setPickerOpen(false)}
                            style={{
                                width: '100%', padding: '9px', background: 'transparent',
                                border: 'none', cursor: 'pointer', fontSize: '0.82rem',
                                color: 'var(--text-secondary)'
                            }}
                        >
                            Zrušiť
                        </button>
                    </div>
                ) : (
                    <button
                        onClick={() => setPickerOpen(true)}
                        style={{
                            display: 'flex', alignItems: 'center', gap: 6,
                            background: 'transparent', border: '1px dashed var(--border-color)',
                            borderRadius: 8, padding: '7px 14px', cursor: 'pointer',
                            fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500
                        }}
                    >
                        + Pridať menu
                    </button>
                )
            )}
        </div>
    );
};

export const Settings: React.FC = () => {
    const { settings, updateSettings } = useSettings();
    const { assets } = useAssetStore();
    const isDark = settings.theme === 'dark';
    const isPriceHistory = settings.enablePriceHistory;

    const [captureMsg, setCaptureMsg] = useState<string | null>(null);
    const [stockDaysStr, setStockDaysStr] = useState(String(settings.timeTestDaysStock));
    const [cryptoDaysStr, setCryptoDaysStr] = useState(String(settings.timeTestDaysCrypto));
    const [debugLogs, setDebugLogs] = useState<DebugLogEntry[]>(() => DebugLogService.getEntries());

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
    const refreshDebugLogs = () => setDebugLogs(DebugLogService.getEntries());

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

                {/* Hlavná mena */}
                <div className="input-group">
                    <label>Hlavná mena</label>
                    <select
                        value={settings.mainCurrency}
                        onChange={e => updateSettings({ mainCurrency: e.target.value })}
                    >
                        {ALL_CURRENCIES.map(c => (
                            <option key={c.code} value={c.code}>{c.code} — {c.name}</option>
                        ))}
                    </select>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                        Iné meny sa prepočítavajú na túto menu pre zobrazenie zisku/straty.
                    </div>
                </div>

                {/* Aktívne meny */}
                <CurrencyManager
                    active={settings.cashCurrencies}
                    mainCurrency={settings.mainCurrency}
                    onChange={list => updateSettings({ cashCurrencies: list })}
                />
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

            <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <h3 style={{ margin: 0 }}>Debug okno</h3>
                    <div style={{ display: 'flex', gap: 8 }}>
                        <button
                            onClick={refreshDebugLogs}
                            style={{
                                background: 'transparent',
                                border: '1px solid var(--border-color)',
                                color: 'var(--text-secondary)',
                                padding: '6px 10px',
                                borderRadius: 8,
                                cursor: 'pointer',
                                fontSize: '0.8rem'
                            }}
                        >
                            Obnoviť
                        </button>
                        <button
                            onClick={() => {
                                DebugLogService.clear();
                                refreshDebugLogs();
                            }}
                            style={{
                                background: 'transparent',
                                border: '1px solid var(--accent-red)',
                                color: 'var(--accent-red)',
                                padding: '6px 10px',
                                borderRadius: 8,
                                cursor: 'pointer',
                                fontSize: '0.8rem'
                            }}
                        >
                            Vymazať
                        </button>
                    </div>
                </div>

                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: 12 }}>
                    Posledných 100 logov. Primárne sem zapisujeme chyby a warningy, pre ktoré sa nepodarilo aktualizovať cenu assetu.
                </div>

                {debugLogs.length === 0 ? (
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                        Žiadne debug logy.
                    </div>
                ) : (
                    <div style={{
                        maxHeight: 320,
                        overflowY: 'auto',
                        border: '1px solid var(--border-color)',
                        borderRadius: 10,
                        background: 'rgba(255,255,255,0.02)'
                    }}>
                        {[...debugLogs].reverse().map(log => (
                            <div key={log.id} style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginBottom: 4 }}>
                                    <span style={{
                                        fontSize: '0.75rem',
                                        fontWeight: 700,
                                        color: log.level === 'error' ? 'var(--accent-red)' : '#f59e0b',
                                        textTransform: 'uppercase'
                                    }}>
                                        {log.level} · {log.source}
                                    </span>
                                    <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                                        {new Date(log.timestamp).toLocaleString('sk-SK')}
                                    </span>
                                </div>
                                <div style={{ fontSize: '0.84rem', color: 'var(--text-primary)', marginBottom: log.context ? 4 : 0 }}>
                                    {log.message}
                                </div>
                                {log.context && (
                                    <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                                        {log.context}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

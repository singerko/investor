import React, { useState, useRef } from 'react';
import { usePortfolioStats, type AssetStat } from '../hooks/usePortfolioStats';
import { PriceService } from '../services/PriceService';
import { useSettings } from '../store/SettingsContext';
import { useAssetStore } from '../store/AssetContext';
import { MAIN_PORTFOLIO_ID, useCash } from '../store/CashContext';
import { PriceHistoryService, getTimeRangeCutoff } from '../services/PriceHistoryService';
import { PriceChart, RangeSelector, type TimeRange } from '../components/PriceChart';
import { CashSection } from '../components/CashSection';
import { AlertTriangle } from 'lucide-react';

// === Pomocné formátovacie funkcie ===
// Tieto funkcie zabezpečujú, že čísla sa zobrazia v peknom formáte (s menou, percentami, desatinnými miestami).
// Intl.NumberFormat je vstavaný v prehliadači a rešpektuje lokálne nastavenia (napr. čiarku namiesto bodky).
const formatEUR = (val: number) => new Intl.NumberFormat('sk-SK', { style: 'currency', currency: 'EUR' }).format(val);
const formatUSD = (val: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);
const formatPercent = (val: number) => val.toFixed(2) + '%';

// === Komponent Riadku Aktíva (AssetRow) ===
// Oddelený malý komponent pre každý riadok v zozname. Robí kód hlavného Dashboardu čistejším.
const AssetRow: React.FC<{ stat: AssetStat, onClick: () => void }> = ({ stat, onClick }) => {
    const isProfit = stat.profit >= 0;
    // Podmienené štýlovanie: Zelená pre zisk, červená pre stratu
    const colorClass = isProfit ? 'text-green' : 'text-red';
    const showPriceWarning = stat.priceStatus !== 'fresh';
    const warningTitle = stat.priceStatus === 'estimated'
        ? 'Používam odhad podľa priemernej nákupnej ceny.'
        : 'Používam poslednú známu cenu.';

    return (
        <div onClick={onClick} style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '12px 0',
            borderBottom: '1px solid rgba(255,255,255,0.05)',
            cursor: 'pointer'
        }}>
            {/* Ľavá časť: Symbol a množstvo */}
            <div>
                <div style={{ fontWeight: 600 }}>{stat.symbol}</div>
                <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
                    {stat.amount} units @ {formatEUR(stat.avgBuyPrice)}
                </div>
            </div>

            {/* Pravá časť: Hodnota a zisk */}
            <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 600 }}>
                    {formatEUR(stat.currentValue)}
                </div>
                <div className={colorClass} style={{ fontSize: '0.85rem' }}>
                    {isProfit ? '+' : ''}{formatEUR(stat.profit)} ({isProfit ? '+' : ''}{formatPercent(stat.profitPercent)})
                </div>
                <div style={{ fontSize: '0.75rem', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
                    <span>Cena: {formatEUR(stat.currentPrice)}</span>
                    {showPriceWarning && (
                        <span title={warningTitle} style={{ display: 'inline-flex', alignItems: 'center', color: '#f59e0b' }}>
                            <AlertTriangle size={12} />
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
};

// === Hlavný Komponent: Dashboard ===
export const Dashboard: React.FC<{ onAssetSelect: (stat: AssetStat) => void }> = ({ onAssetSelect }) => {
    // Použijeme náš custom hook na získanie vypočítaných štatistík
    const { totalValue, totalProfit, totalProfitPercent, assets: assetStats, loading, refresh } = usePortfolioStats();
    const isProfit = totalProfit >= 0;
    const { settings } = useSettings();
    const { transactions, selectedPortfolioId, assets: assetDefinitions } = useAssetStore();
    const { cashAccounts } = useCash();
    const [chartRange, setChartRange] = useState<TimeRange>('1m');

    // === Tab pre Aktíva (Krypto / Akcie) ===
    const [assetTab, setAssetTab] = useState<'CRYPTO' | 'STOCK'>('CRYPTO');
    const cryptoAssets = assetStats.filter(a => a.type === 'CRYPTO');
    const stockAssets = assetStats.filter(a => a.type === 'STOCK');
    const hasCrypto = cryptoAssets.length > 0;
    const hasStocks = stockAssets.length > 0;
    const hasBothTypes = hasCrypto && hasStocks;
    // Ak existuje len jeden typ, zobrazíme ho bez prepínača tabov
    const activeTabAssets = hasBothTypes
        ? (assetTab === 'CRYPTO' ? cryptoAssets : stockAssets)
        : assetStats;

    // === Prepínanie Meny (EUR/USD) ===
    const [displayCurrency, setDisplayCurrency] = useState<'EUR' | 'USD'>('EUR');
    const [eurToUsd, setEurToUsd] = useState(1.05); // Default kurz (aktualizuje sa po načítaní)
    const [cashToEurRates, setCashToEurRates] = useState<Record<string, number>>({ EUR: 1 });

    // Načítanie aktuálneho kurzu EUR/USD pri štarte
    React.useEffect(() => {
        PriceService.getExchangeRate('EUR', 'USD').then(rate => {
            setEurToUsd(rate);
        });
    }, []);

    React.useEffect(() => {
        const relevantAccounts = cashAccounts.filter(account =>
            account.portfolioId === selectedPortfolioId || account.portfolioId === MAIN_PORTFOLIO_ID
        );
        const currencies = [...new Set(relevantAccounts.map(account => account.currency).filter(currency => currency !== 'EUR'))];

        if (currencies.length === 0) {
            setCashToEurRates({ EUR: 1 });
            return;
        }

        PriceService.getExchangeRates('EUR', currencies).then(results => {
            const nextRates: Record<string, number> = { EUR: 1 };
            for (const currency of currencies) {
                nextRates[currency] = results[currency] ?? 0;
            }
            setCashToEurRates(nextRates);
        });
    }, [cashAccounts, selectedPortfolioId]);

    // === Logika: Pull-to-Refresh (Potiahni pre obnovenie) ===
    // Umožňuje používateľovi potiahnuť obrazovku dole na mobilnom zariadení pre manuálne obnovenie cien.
    const [pullDistance, setPullDistance] = useState(0); // O koľko pixelov potiahol
    const [isPulling, setIsPulling] = useState(false);   // Či práve ťahá
    const startY = useRef(0); // Začiatočná pozícia dotyku
    const containerRef = useRef<HTMLDivElement>(null); // Odkaz na DOM element (div)

    const handleTouchStart = (e: React.TouchEvent) => {
        // Iba ak je scrollovanie úplne hore
        if (containerRef.current && containerRef.current.scrollTop === 0) {
            startY.current = e.touches[0].clientY;
            setIsPulling(true);
        }
    };

    const handleTouchMove = (e: React.TouchEvent) => {
        if (!isPulling) return;

        const currentY = e.touches[0].clientY;
        const distance = currentY - startY.current;

        // Iba ak ťahá smerom dole
        if (distance > 0) {
            // Obmedzíme maximálnu vzdialenosť na 100px (pre vizuálny efekt)
            setPullDistance(Math.min(distance, 100));
        }
    };

    const handleTouchEnd = async () => {
        // Ak potiahol viac ako 60px, spustíme obnovenie (refresh)
        if (pullDistance > 60) {
            await refresh();
        }
        setIsPulling(false);
        setPullDistance(0); // Reset animácie
    };

    // Prepočet hodnôt na základe vybranej meny
    const cashValueEur = cashAccounts
        .filter(account => account.portfolioId === selectedPortfolioId || account.portfolioId === MAIN_PORTFOLIO_ID)
        .reduce((sum, account) => sum + account.balance * (cashToEurRates[account.currency] ?? 0), 0);
    const grandTotalEur = totalValue + cashValueEur;
    const displayAssetValue = displayCurrency === 'USD' ? totalValue * eurToUsd : totalValue;
    const displayCashValue = displayCurrency === 'USD' ? cashValueEur * eurToUsd : cashValueEur;
    const displayValue = displayCurrency === 'USD' ? grandTotalEur * eurToUsd : grandTotalEur;
    const displayProfit = displayCurrency === 'USD' ? totalProfit * eurToUsd : totalProfit;
    const formatCurrency = displayCurrency === 'USD' ? formatUSD : formatEUR;

    return (
        <div
            ref={containerRef}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            style={{
                position: 'relative',
                overflowY: 'auto',
                WebkitOverflowScrolling: 'touch' // Plynulé scrollovanie na iOS
            }}
        >
            {/* Indikátor obnovenia (zobrazí sa pri potiahnutí) */}
            {pullDistance > 0 && (
                <div style={{
                    position: 'absolute',
                    top: -40,
                    left: '50%',
                    transform: `translateX(-50%) translateY(${pullDistance}px)`,
                    fontSize: '0.9rem',
                    color: '#94a3b8',
                    transition: pullDistance > 60 ? 'none' : 'transform 0.2s',
                    zIndex: 10
                }}>
                    {pullDistance > 60 ? '↓ Uvoľnite pre synchronizáciu' : '↓ Potiahnite pre obnovenie'}
                </div>
            )}

            {/* Indikátor synchronizácie (zobrazí sa počas načítavania cien) */}
            {loading && (
                <div style={{
                    position: 'fixed',
                    top: 'env(safe-area-inset-top, 0)', // Rešpektuje výrezy na displeji (notch)
                    left: 0,
                    right: 0,
                    background: 'rgba(99, 102, 241, 0.9)',
                    color: 'white',
                    padding: '8px',
                    textAlign: 'center',
                    fontSize: '0.85rem',
                    zIndex: 1000,
                    fontWeight: 500
                }}>
                    Synchronizujem ceny...
                </div>
            )}

            <h2>Prehľad Portfólia</h2>

            {/* Karta so súhrnom (Hlavná karta) */}
            <div className="card glass-card" style={{ marginTop: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <div style={{ color: '#94a3b8', fontSize: '0.9rem' }}>Celková Hodnota</div>

                    {/* Prepínač meny EUR / USD */}
                    <div style={{ display: 'flex', gap: '4px', background: 'rgba(15, 23, 42, 0.5)', borderRadius: '8px', padding: '4px' }}>
                        <button
                            onClick={() => setDisplayCurrency('EUR')}
                            style={{
                                background: displayCurrency === 'EUR' ? 'var(--primary-color)' : 'transparent',
                                color: displayCurrency === 'EUR' ? 'white' : '#94a3b8',
                                border: 'none',
                                padding: '6px 12px',
                                borderRadius: '6px',
                                fontSize: '0.8rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                                transition: 'all 0.2s'
                            }}
                        >
                            EUR
                        </button>
                        <button
                            onClick={() => setDisplayCurrency('USD')}
                            style={{
                                background: displayCurrency === 'USD' ? 'var(--primary-color)' : 'transparent',
                                color: displayCurrency === 'USD' ? 'white' : '#94a3b8',
                                border: 'none',
                                padding: '6px 12px',
                                borderRadius: '6px',
                                fontSize: '0.8rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                                transition: 'all 0.2s'
                            }}
                        >
                            USD
                        </button>
                    </div>
                </div>

                <div className="stat-value" style={{ fontSize: '2.5rem', marginTop: 4 }}>
                    {formatCurrency(displayValue)}
                </div>

                <div style={{
                    marginTop: 16,
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                    gap: 12,
                    padding: '12px 0',
                    borderTop: '1px solid rgba(255,255,255,0.06)',
                    borderBottom: '1px solid rgba(255,255,255,0.06)'
                }}>
                    <div>
                        <div style={{ color: '#94a3b8', fontSize: '0.78rem' }}>Aktíva</div>
                        <div style={{ fontWeight: 700, fontSize: '1rem', marginTop: 4 }}>
                            {formatCurrency(displayAssetValue)}
                        </div>
                    </div>
                    <div>
                        <div style={{ color: '#94a3b8', fontSize: '0.78rem' }}>Hotovosť</div>
                        <div style={{ fontWeight: 700, fontSize: '1rem', marginTop: 4 }}>
                            {formatCurrency(displayCashValue)}
                        </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                        <div style={{ color: '#94a3b8', fontSize: '0.78rem' }}>Spolu</div>
                        <div style={{ fontWeight: 700, fontSize: '1rem', marginTop: 4 }}>
                            {formatCurrency(displayValue)}
                        </div>
                    </div>
                </div>

                <div style={{ marginTop: 16, display: 'flex', justifyContent: 'space-between' }}>
                    <div>
                        <div style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Zisk na Aktívach</div>
                        <div className={isProfit ? 'text-green' : 'text-red'} style={{ fontWeight: 600, fontSize: '1.1rem' }}>
                            {isProfit ? '+' : ''}{formatCurrency(displayProfit)}
                        </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                        <div style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Návratnosť Aktív</div>
                        <div className={isProfit ? 'text-green' : 'text-red'} style={{ fontWeight: 600, fontSize: '1.1rem' }}>
                            {isProfit ? '+' : ''}{formatPercent(totalProfitPercent)}
                        </div>
                    </div>
                </div>
            </div>

            {/* Graf Vývoja Portfólia */}
            {(() => {
                if (!settings.enablePriceHistory) return null;
                const cutoff = getTimeRangeCutoff(chartRange);
                const snapshots = PriceHistoryService.getSnapshots().filter(
                    s => new Date(s.timestamp) >= cutoff
                );

                // Held assets: BUY transactions with remainingAmount > 0
                const heldAssets = transactions.filter(t => t.type === 'BUY' && (t.remainingAmount || 0) > 0);

                const chartData = snapshots
                    .map(snap => {
                        const portfolioValue = heldAssets.reduce((sum, t) => {
                            const asset = assetDefinitions.find(a => a.id === t.assetId);
                            if (!asset) return sum;
                            const price = PriceHistoryService.getSnapshotPrice(snap, asset);
                            if (price == null) return sum;
                            return sum + (t.remainingAmount || 0) * price;
                        }, 0);
                        return { x: new Date(snap.timestamp).getTime(), y: portfolioValue };
                    })
                    // Vynechaj snímky s nulovou hodnotou (napr. API zlyhalo pri štarte)
                    .filter(d => d.y > 0);

                // Pridaj aktuálnu živú hodnotu ako posledný bod — premostí medzeru pred nasledujúcou snímkou
                if (totalValue > 0) {
                    const now = Date.now();
                    const lastX = chartData.length > 0 ? chartData[chartData.length - 1].x : 0;
                    if (now - lastX > 60_000) {
                        chartData.push({ x: now, y: totalValue });
                    }
                }

                if (chartData.length === 0) return null;

                return (
                    <div className="card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                            <h3 style={{ margin: 0 }}>Vývoj Portfólia</h3>
                            <RangeSelector value={chartRange} onChange={setChartRange} />
                        </div>
                        <PriceChart data={chartData} />
                    </div>
                );
            })()}

            {/* Zoznam Aktív s tabmi Krypto / Akcie */}
            {assetStats.length > 0 && (
                <div className="card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                        <h3 style={{ margin: 0 }}>Vaše Aktíva</h3>
                        {/* Taby sa zobrazia len ak existujú obidva typy */}
                        {hasBothTypes && (
                            <div style={{ display: 'flex', gap: '4px', background: 'rgba(15, 23, 42, 0.5)', borderRadius: '8px', padding: '3px' }}>
                                <button
                                    onClick={() => setAssetTab('CRYPTO')}
                                    style={{
                                        background: assetTab === 'CRYPTO' ? 'var(--primary-color)' : 'transparent',
                                        color: assetTab === 'CRYPTO' ? 'white' : '#94a3b8',
                                        border: 'none',
                                        padding: '5px 12px',
                                        borderRadius: '6px',
                                        fontSize: '0.8rem',
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                        transition: 'all 0.2s'
                                    }}
                                >
                                    🪙 Krypto
                                </button>
                                <button
                                    onClick={() => setAssetTab('STOCK')}
                                    style={{
                                        background: assetTab === 'STOCK' ? 'var(--primary-color)' : 'transparent',
                                        color: assetTab === 'STOCK' ? 'white' : '#94a3b8',
                                        border: 'none',
                                        padding: '5px 12px',
                                        borderRadius: '6px',
                                        fontSize: '0.8rem',
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                        transition: 'all 0.2s'
                                    }}
                                >
                                    📈 Akcie
                                </button>
                            </div>
                        )}
                    </div>
                    <div>
                        {activeTabAssets.map(stat => (
                            <AssetRow key={stat.symbol} stat={stat} onClick={() => onAssetSelect(stat)} />
                        ))}
                    </div>
                </div>
            )}

            {assetStats.length === 0 && (
                <div style={{ textAlign: 'center', padding: 40, opacity: 0.6 }}>
                    Žiadne aktíva. Pridajte novú transakciu pre začiatok.
                </div>
            )}

            {/* Hotovostné účty */}
            <CashSection />


        </div>
    );
};

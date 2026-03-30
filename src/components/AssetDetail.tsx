import React, { useState } from 'react';
import type { AssetStat } from '../hooks/usePortfolioStats';
import { TransactionList } from './TransactionList';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { useSettings } from '../store/SettingsContext';
import { useAssetStore } from '../store/AssetContext';
import { PriceHistoryService, getTimeRangeCutoff } from '../services/PriceHistoryService';
import { PriceChart, RangeSelector, type TimeRange } from './PriceChart';

// === Formátovacie Funkcie ===
const formatEUR = (val: number) => new Intl.NumberFormat('sk-SK', { style: 'currency', currency: 'EUR' }).format(val);
const formatPercent = (val: number) => val.toFixed(2) + '%';

// Výpočet doby v pozícii od dátumu nákupu do dnes (roky:dni)
const formatHoldingPeriod = (dateStr: string): string => {
    const buyDate = new Date(dateStr);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - buyDate.getTime()) / (1000 * 60 * 60 * 24));
    const years = Math.floor(diffDays / 365);
    const days = diffDays % 365;
    return `${years}r ${days}d`;
};

// === Props Interface ===
// Komponent očakáva:
// - stat: objekt so štatistikami aktíva (cena, zisk...)
// - onBack: funkciu, ktorá sa zavolá pri kliknutí na tlačidlo "Späť"
interface Props {
    stat: AssetStat;
    onBack: () => void;
}

export const AssetDetail: React.FC<Props> = ({ stat, onBack }) => {
    const isProfit = stat.profit >= 0;
    const showPriceWarning = stat.priceStatus !== 'fresh';
    const warningText = stat.priceStatus === 'estimated'
        ? 'Používam odhad podľa priemernej nákupnej ceny.'
        : 'Používam poslednú známu cenu.';
    const { settings } = useSettings();
    const { getAssetBySymbol } = useAssetStore();
    const assetDef = getAssetBySymbol(stat.symbol);
    const [chartRange, setChartRange] = useState<TimeRange>('1m');

    // Výpočet či je časový test splnený (pre najstaršiu aktívnu pozíciu)
    const timeTestThreshold = stat.type === 'STOCK'
        ? settings.timeTestDaysStock
        : settings.timeTestDaysCrypto;
    const daysHeld = stat.oldestBuyDate
        ? Math.floor((Date.now() - new Date(stat.oldestBuyDate).getTime()) / (1000 * 60 * 60 * 24))
        : 0;
    const isTimeTestPassed = timeTestThreshold > 0 && daysHeld >= timeTestThreshold;

    return (
        <div>
            {/* Hlavička s tlačidlom Späť */}
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: 20 }}>
                <button onClick={onBack} style={{ background: 'transparent', color: 'white', marginRight: 10 }}>
                    <ArrowLeft />
                </button>
                <h2>{stat.symbol} Detail</h2>
            </div>

            {/* Karta so Štatistikami (Stats Card) */}
            <div className="card glass-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                    <div>
                        <div style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Aktuálna Hodnota</div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatEUR(stat.currentValue)}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                        <div style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Držané Množstvo</div>
                        <div style={{ fontSize: '1.2rem', fontWeight: 600 }}>{stat.amount}</div>
                    </div>
                </div>

                {/* Grid (Mriežka) pre detailné štatistiky */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                        <div style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Priemerná Nákupná Cena</div>
                        <div>{formatEUR(stat.avgBuyPrice)}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                        <div style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Aktuálna Cena</div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
                            <span>{formatEUR(stat.currentPrice)}</span>
                            {showPriceWarning && (
                                <span title={warningText} style={{ display: 'inline-flex', alignItems: 'center', color: '#f59e0b' }}>
                                    <AlertTriangle size={14} />
                                </span>
                            )}
                        </div>
                        {showPriceWarning && (
                            <div style={{ fontSize: '0.72rem', color: '#f59e0b', marginTop: 2 }}>
                                {stat.priceStatus === 'estimated' ? 'Odhadovaná cena' : 'Posledná známa cena'}
                            </div>
                        )}
                    </div>
                    <div>
                        <div style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Zisk/Strata</div>
                        <div className={isProfit ? 'text-green' : 'text-red'}>
                            {isProfit ? '+' : ''}{formatEUR(stat.profit)}
                        </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                        <div style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Návratnosť</div>
                        <div className={isProfit ? 'text-green' : 'text-red'}>
                            {isProfit ? '+' : ''}{formatPercent(stat.profitPercent)}
                        </div>
                    </div>
                    <div>
                        <div style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Najdlhšia Pozícia</div>
                        <div style={{
                            fontSize: '0.95rem',
                            fontWeight: 600,
                            color: isTimeTestPassed ? 'var(--accent-green)' : undefined
                        }}>
                            {stat.oldestBuyDate ? formatHoldingPeriod(stat.oldestBuyDate) : '—'}
                            {isTimeTestPassed && ' ✓'}
                        </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                        <div style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Od Dátumu</div>
                        <div style={{
                            fontSize: '0.85rem',
                            color: isTimeTestPassed ? 'var(--accent-green)' : undefined
                        }}>
                            {stat.oldestBuyDate
                                ? new Date(stat.oldestBuyDate).toLocaleDateString('sk-SK')
                                : '—'}
                        </div>
                    </div>
                </div>
            </div>

            {/* Graf Vývoja Ceny */}
            {settings.enablePriceHistory && assetDef && (() => {
                const cutoff = getTimeRangeCutoff(chartRange);
                const snapshots = PriceHistoryService.getSnapshots().filter(
                    s => new Date(s.timestamp) >= cutoff && PriceHistoryService.getSnapshotPrice(s, assetDef) != null
                );
                if (snapshots.length === 0) return null;
                const chartData = snapshots.map(s => ({
                    x: new Date(s.timestamp).getTime(),
                    y: PriceHistoryService.getSnapshotPrice(s, assetDef) || 0,
                }));
                return (
                    <div className="card" style={{ marginBottom: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                            <h3 style={{ margin: 0 }}>Vývoj Ceny</h3>
                            <RangeSelector value={chartRange} onChange={setChartRange} />
                        </div>
                        <PriceChart data={chartData} />
                    </div>
                );
            })()}

            {/* ISIN / Ticker info pre akcie */}
            {stat.type === 'STOCK' && assetDef && (assetDef.priceSource.isin || assetDef.priceSource.yahooSymbol) && (
                <div className="card" style={{ padding: '12px 20px', marginBottom: 16 }}>
                    <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
                        {assetDef.priceSource.isin && (
                            <div>
                                <div style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>ISIN</div>
                                <div style={{ fontWeight: 600, fontSize: '0.95rem', fontFamily: 'monospace' }}>
                                    {assetDef.priceSource.isin}
                                </div>
                            </div>
                        )}
                        {assetDef.priceSource.yahooSymbol && (
                            <div>
                                <div style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>Yahoo Ticker</div>
                                <div style={{ fontWeight: 600, fontSize: '0.95rem', fontFamily: 'monospace' }}>
                                    {assetDef.priceSource.yahooSymbol}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            <h3>História Transakcií</h3>
            <div style={{ marginTop: 10 }}>
                {/* Znovupoužitie komponentu TransactionList s filtrom pre konkrétne aktívum */}
                <TransactionList assetFilter={stat.symbol} />
            </div>
        </div>
    );
};

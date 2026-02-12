import React from 'react';
import type { AssetStat } from '../hooks/usePortfolioStats';
import { TransactionList } from './TransactionList';
import { ArrowLeft } from 'lucide-react';

// === Formátovacie Funkcie ===
// Tieto funkcie sú rovnaké ako v Dashboarde. V reálnej aplikácii by sme ich mohli
// presunúť do samostatného súboru (napr. utils/format.ts), aby sme ich nemuseli kopírovať.
const formatEUR = (val: number) => new Intl.NumberFormat('sk-SK', { style: 'currency', currency: 'EUR' }).format(val);
const formatPercent = (val: number) => val.toFixed(2) + '%';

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
                        <div>{formatEUR(stat.currentPrice)}</div>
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
                </div>
            </div>

            <h3>História Transakcií</h3>
            <div style={{ marginTop: 10 }}>
                {/* Znovupoužitie komponentu TransactionList s filtrom pre konkrétne aktívum */}
                <TransactionList assetFilter={stat.symbol} />
            </div>
        </div>
    );
};

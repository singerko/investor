import React, { useMemo } from 'react';
import { useAssetStore, type Transaction } from '../store/AssetContext';

// === Pomocné funkcie pre formátovanie ===

// Formátovanie meny (napr. 1 234,56 €)
const formatCurrency = (val: number, currency: string) => {
    return new Intl.NumberFormat('sk-SK', { style: 'currency', currency: currency }).format(val);
};

// Formátovanie dátumu (napr. 31. 1. 2024)
const formatDate = (iso: string) => {
    return new Date(iso).toLocaleDateString('sk-SK');
};

// === Komponent Riadku Transakcie (TransactionRow) ===
const TransactionRow: React.FC<{ t: Transaction }> = ({ t }) => {
    const isBuy = t.type === 'BUY';
    const colorClass = isBuy ? 'text-green' : 'text-red';
    const amountSign = isBuy ? '+' : '-';

    // Výpočet celkovej pôvodnej hodnoty transakcie
    // (množstvo * cena za jednotku v čase nákupu)
    const totalOrig = t.amount * t.originalPricePerUnit;

    return (
        <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '12px 0',
            borderBottom: '1px solid rgba(255,255,255,0.05)'
        }}>
            {/* Ľavá časť: Symbol a Dátum */}
            <div>
                <div style={{ fontWeight: 600 }}>{t.assetSymbol}</div>
                <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>{formatDate(t.date)}</div>
            </div>

            {/* Pravá časť: Hodnota a Detaily */}
            <div style={{ textAlign: 'right' }}>
                <div className={colorClass} style={{ fontWeight: 600 }}>
                    {amountSign}{t.amount} {t.assetSymbol}
                </div>
                <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
                    {formatCurrency(totalOrig, t.originalCurrency)}
                    {/* Ak bola transakcia v inej mene ako EUR, zobrazíme aj prepočet na EUR */}
                    {t.originalCurrency !== 'EUR' && (
                        <span style={{ marginLeft: 6 }}>
                            ({formatCurrency(t.amount * t.eurPricePerUnit, 'EUR')})
                        </span>
                    )}
                </div>
                {/* Zobrazenie zostávajúceho množstva (pre čiastočné predaje) */}
                {t.type === 'BUY' && (
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        Zostáva: {t.remainingAmount?.toFixed(4)}
                    </div>
                )}
            </div>
        </div>
    );
};

interface Props {
    limit?: number;        // Voliteľný limit počtu zobrazených transakcií
    assetFilter?: string;  // Voliteľný filter pre konkrétne aktívum
}

export const TransactionList: React.FC<Props> = ({ limit, assetFilter }) => {
    const { transactions } = useAssetStore();

    // === Filtrovanie a Triedenie ===
    // useMemo zabezpečí, že tento výpočet sa spustí len keď sa zmenia vstupy.
    // 1. Vytvoríme kópiu poľa ([...transactions]), aby sme neupravovali pôvodné dáta.
    // 2. Zoradíme od najnovších po najstaršie.
    // 3. Aplikujeme filtre a limit.
    const filtered = useMemo(() => {
        let list = [...transactions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        if (assetFilter) {
            list = list.filter(t => t.assetSymbol === assetFilter);
        }

        if (limit) {
            list = list.slice(0, limit);
        }

        return list;
    }, [transactions, assetFilter, limit]);

    if (filtered.length === 0) {
        return <div style={{ padding: 20, textAlign: 'center', opacity: 0.5 }}>Žiadne transakcie</div>;
    }

    return (
        <div className="card">
            <h3>Nedávna Aktivita</h3>
            <div style={{ marginTop: 10 }}>
                {filtered.map(t => (
                    <TransactionRow key={t.id} t={t} />
                ))}
            </div>
        </div>
    );
};

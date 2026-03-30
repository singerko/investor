import React, { useMemo, useState } from 'react';
import { useAssetStore, type Transaction } from '../store/AssetContext';
import { useSettings } from '../store/SettingsContext';
import { PriceService } from '../services/PriceService';
import { getSelectableCurrencies } from '../utils/currencyOptions';

// === Pomocné funkcie pre formátovanie ===

const formatCurrency = (val: number, currency: string) => {
    return new Intl.NumberFormat('sk-SK', { style: 'currency', currency: currency }).format(val);
};

const formatDate = (iso: string) => {
    return new Date(iso).toLocaleDateString('sk-SK');
};

const formatHoldingPeriod = (dateStr: string): string => {
    const buyDate = new Date(dateStr);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - buyDate.getTime()) / (1000 * 60 * 60 * 24));
    const years = Math.floor(diffDays / 365);
    const days = diffDays % 365;
    return `${years}r ${days}d`;
};

// === Inline formulár pre úpravu transakcie ===
const EditTransactionForm: React.FC<{
    t: Transaction;
    onSave: () => void;
    onCancel: () => void;
}> = ({ t, onSave, onCancel }) => {
    const { updateTransaction } = useAssetStore();
    const { settings } = useSettings();
    const [amount, setAmount] = useState(String(t.amount));
    const [totalPrice, setTotalPrice] = useState(String(t.originalPricePerUnit * t.amount));
    const [currency, setCurrency] = useState(t.originalCurrency);
    const [date, setDate] = useState(t.date.split('T')[0]);
    const [loading, setLoading] = useState(false);
    const selectableCurrencies = getSelectableCurrencies(settings.cashCurrencies, t.originalCurrency);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const amt = parseFloat(amount);
            const total = parseFloat(totalPrice);
            const pricePerUnit = total / amt;

            let rate = t.exchangeRateToEUR;
            if (currency !== t.originalCurrency || currency !== 'EUR') {
                rate = currency === 'EUR' ? 1 : await PriceService.getExchangeRate(currency, 'EUR');
            }

            updateTransaction(t.id, {
                amount: amt,
                originalPricePerUnit: pricePerUnit,
                originalCurrency: currency,
                exchangeRateToEUR: rate,
                eurPricePerUnit: pricePerUnit * rate,
                date: new Date(date).toISOString(),
            });
            onSave();
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSave} style={{ padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
            <div style={{ fontWeight: 600, marginBottom: 10, color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                Upraviť: {t.assetSymbol} ({t.type === 'BUY' ? 'Nákup' : t.type === 'DIVIDEND' ? 'Dividenda' : 'Predaj'})
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div className="input-group" style={{ margin: 0 }}>
                    <label style={{ fontSize: '0.75rem' }}>Množstvo</label>
                    <input type="number" step="any" value={amount} onChange={e => setAmount(e.target.value)} required />
                </div>
                <div className="input-group" style={{ margin: 0 }}>
                    <label style={{ fontSize: '0.75rem' }}>Celková cena ({currency})</label>
                    <input type="number" step="any" value={totalPrice} onChange={e => setTotalPrice(e.target.value)} required />
                </div>
                <div className="input-group" style={{ margin: 0 }}>
                    <label style={{ fontSize: '0.75rem' }}>Mena</label>
                    <select value={currency} onChange={e => setCurrency(e.target.value)}>
                        {selectableCurrencies.map(code => (
                            <option key={code} value={code}>{code}</option>
                        ))}
                    </select>
                </div>
                <div className="input-group" style={{ margin: 0 }}>
                    <label style={{ fontSize: '0.75rem' }}>Dátum</label>
                    <input type="date" value={date} onChange={e => setDate(e.target.value)} required />
                </div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button type="submit" className="btn-primary" disabled={loading}
                    style={{ padding: '8px 16px', fontSize: '0.85rem' }}>
                    {loading ? 'Ukladám...' : 'Uložiť'}
                </button>
                <button type="button" onClick={onCancel}
                    style={{
                        background: 'transparent', border: '1px solid var(--border-color)',
                        color: 'var(--text-secondary)', padding: '8px 16px',
                        borderRadius: '12px', fontSize: '0.85rem', cursor: 'pointer'
                    }}>
                    Zrušiť
                </button>
            </div>
        </form>
    );
};

// === Komponent Riadku Transakcie ===
const TransactionRow: React.FC<{
    t: Transaction;
    isTimeTestPassed: boolean;
    onEdit: () => void;
    onDelete: () => void;
}> = ({ t, isTimeTestPassed, onEdit, onDelete }) => {
    const isDividend = t.type === 'DIVIDEND';
    const isBuy = t.type === 'BUY';
    const colorClass = isBuy ? 'text-green' : isDividend ? undefined : 'text-red';
    const amountSign = isBuy ? '+' : isDividend ? '' : '-';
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
                {/* Tlačidlá akcií */}
                <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                    {!isDividend && (
                        <button onClick={onEdit} style={{
                            background: 'transparent', border: '1px solid var(--border-color)',
                            color: 'var(--text-secondary)', padding: '2px 8px',
                            borderRadius: '6px', fontSize: '0.72rem', cursor: 'pointer'
                        }}>Upraviť</button>
                    )}
                    <button onClick={onDelete} style={{
                        background: 'transparent', border: '1px solid var(--accent-red)',
                        color: 'var(--accent-red)', padding: '2px 8px',
                        borderRadius: '6px', fontSize: '0.72rem', cursor: 'pointer'
                    }}>Zmazať</button>
                </div>
            </div>

            {/* Pravá časť: Hodnota a Detaily */}
            <div style={{ textAlign: 'right' }}>
                {isDividend ? (
                    <>
                        <div style={{ fontWeight: 600, color: 'var(--primary-color)' }}>
                            ÷ Dividenda
                        </div>
                        <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
                            {formatCurrency(totalOrig, t.originalCurrency)}
                            {t.originalCurrency !== 'EUR' && (
                                <span style={{ marginLeft: 6 }}>
                                    ({formatCurrency(totalOrig * t.exchangeRateToEUR, 'EUR')})
                                </span>
                            )}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                            {t.amount.toFixed(4)} ks × {formatCurrency(t.originalPricePerUnit, t.originalCurrency)}
                        </div>
                    </>
                ) : (
                    <>
                        <div className={colorClass} style={{ fontWeight: 600 }}>
                            {amountSign}{t.amount} {t.assetSymbol}
                        </div>
                        <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
                            {formatCurrency(totalOrig, t.originalCurrency)}
                            {t.originalCurrency !== 'EUR' && (
                                <span style={{ marginLeft: 6 }}>
                                    ({formatCurrency(t.amount * t.eurPricePerUnit, 'EUR')})
                                </span>
                            )}
                        </div>
                        {t.type === 'BUY' && (
                            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                Zostáva: {t.remainingAmount?.toFixed(4)}
                            </div>
                        )}
                        {t.type === 'BUY' && (
                            <div style={{
                                fontSize: '0.75rem',
                                marginTop: 2,
                                color: isTimeTestPassed ? 'var(--accent-green)' : '#64748b',
                                fontWeight: isTimeTestPassed ? 600 : undefined
                            }}>
                                V pozícii: {formatHoldingPeriod(t.date)}{isTimeTestPassed ? ' ✓' : ''}
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

interface Props {
    limit?: number;
    assetFilter?: string;
}

export const TransactionList: React.FC<Props> = ({ limit, assetFilter }) => {
    const { transactions, deleteTransaction, getAssetById } = useAssetStore();
    const { settings } = useSettings();
    const [editingId, setEditingId] = useState<string | null>(null);

    const filtered = useMemo(() => {
        let list = [...transactions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        if (assetFilter) list = list.filter(t => t.assetSymbol === assetFilter);
        if (limit) list = list.slice(0, limit);
        return list;
    }, [transactions, assetFilter, limit]);

    const handleDelete = (id: string) => {
        if (confirm('Zmazať transakciu?')) deleteTransaction(id);
    };

    if (filtered.length === 0) {
        return <div style={{ padding: 20, textAlign: 'center', opacity: 0.5 }}>Žiadne transakcie</div>;
    }

    return (
        <div className="card">
            <h3>Nedávna Aktivita</h3>
            <div style={{ marginTop: 10 }}>
                {filtered.map(t => {
                    let isTimeTestPassed = false;
                    if (t.type === 'BUY') {
                        const asset = getAssetById(t.assetId);
                        const threshold = asset?.type === 'STOCK'
                            ? settings.timeTestDaysStock
                            : settings.timeTestDaysCrypto;
                        if (threshold > 0) {
                            const daysHeld = Math.floor(
                                (Date.now() - new Date(t.date).getTime()) / (1000 * 60 * 60 * 24)
                            );
                            isTimeTestPassed = daysHeld >= threshold;
                        }
                    }

                    if (editingId === t.id) {
                        return (
                            <EditTransactionForm
                                key={t.id}
                                t={t}
                                onSave={() => setEditingId(null)}
                                onCancel={() => setEditingId(null)}
                            />
                        );
                    }

                    return (
                        <TransactionRow
                            key={t.id}
                            t={t}
                            isTimeTestPassed={isTimeTestPassed}
                            onEdit={() => setEditingId(t.id)}
                            onDelete={() => handleDelete(t.id)}
                        />
                    );
                })}
            </div>
        </div>
    );
};

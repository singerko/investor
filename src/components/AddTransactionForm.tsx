import React, { useState, useMemo } from 'react';
import { useAssetStore, type AssetDefinition } from '../store/AssetContext';
import { useCash } from '../store/CashContext';
import { PriceService } from '../services/PriceService';
import { Search, X, Scissors } from 'lucide-react';

// === Asset Picker ===
const AssetPicker: React.FC<{
    assets: AssetDefinition[];
    onSelect: (asset: AssetDefinition) => void;
}> = ({ assets, onSelect }) => {
    const [search, setSearch] = useState('');

    const filtered = useMemo(() => {
        const q = search.toLowerCase();
        return assets.filter(a =>
            a.symbol.toLowerCase().includes(q) || a.name.toLowerCase().includes(q)
        );
    }, [assets, search]);

    const cryptos = filtered.filter(a => a.type === 'CRYPTO');
    const stocks  = filtered.filter(a => a.type === 'STOCK');

    const renderGroup = (label: string, icon: string, list: AssetDefinition[]) => {
        if (list.length === 0) return null;
        return (
            <div style={{ marginBottom: 8 }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.08em', padding: '6px 0 4px' }}>
                    {icon} {label}
                </div>
                {list.map(asset => (
                    <button
                        key={asset.id}
                        type="button"
                        onClick={() => onSelect(asset)}
                        style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            width: '100%', padding: '10px 12px', marginBottom: 4,
                            background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border-color)',
                            borderRadius: '10px', cursor: 'pointer', textAlign: 'left'
                        }}
                    >
                        <div>
                            <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                                {asset.symbol}
                            </span>
                            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginLeft: 8 }}>
                                {asset.name}
                            </span>
                        </div>
                    </button>
                ))}
            </div>
        );
    };

    return (
        <div>
            <div style={{ position: 'relative', marginBottom: 10 }}>
                <Search size={15} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                <input
                    type="text"
                    placeholder="Hľadaj symbol alebo názov..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    autoFocus
                    style={{ paddingLeft: 32 }}
                />
            </div>

            <div style={{ maxHeight: 280, overflowY: 'auto' }}>
                {renderGroup('Krypto', '🪙', cryptos)}
                {renderGroup('Akcie & ETF', '📈', stocks)}
                {filtered.length === 0 && (
                    <div style={{ textAlign: 'center', padding: 20, opacity: 0.5, fontSize: '0.85rem' }}>
                        Žiadne aktívum nenájdené
                    </div>
                )}
            </div>
        </div>
    );
};

// === Hlavný Formulár ===
export const AddTransactionForm: React.FC = () => {
    const { addTransaction, addSplitTransactions, assets, portfolios, selectedPortfolioId } = useAssetStore();
    const { deductForBuy, addFromSell } = useCash();

    const [type, setType] = useState<'BUY' | 'SELL'>('BUY');
    const [selectedAsset, setSelectedAsset] = useState<AssetDefinition | null>(null);
    const [pickerOpen, setPickerOpen] = useState(false);
    const [amount, setAmount] = useState('');
    const [totalPrice, setTotalPrice] = useState('');
    const [currency, setCurrency] = useState('EUR');
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [loading, setLoading] = useState(false);

    // === Stav pre rozdelenie nákupu ===
    const [splitMode, setSplitMode] = useState(false);
    // portfolioId -> amount string pre každé iné portfólio
    const [splitOther, setSplitOther] = useState<Record<string, string>>({});

    // Vypočítané hodnoty pre split
    const totalAmt = parseFloat(amount) || 0;
    const otherAllocated = useMemo(() =>
        Object.values(splitOther).reduce((sum, v) => sum + (parseFloat(v) || 0), 0),
        [splitOther]
    );
    const currentPortfolioAmt = totalAmt - otherAllocated;
    const splitOverflow = otherAllocated > totalAmt;

    const canSplit = type === 'BUY' && portfolios.length > 1 && !!selectedAsset;
    const otherPortfolios = portfolios.filter(p => p.id !== selectedPortfolioId);
    const currentPortfolio = portfolios.find(p => p.id === selectedPortfolioId);

    const handleSelectAsset = (asset: AssetDefinition) => {
        setSelectedAsset(asset);
        setPickerOpen(false);
        setSplitMode(false);
        setSplitOther({});
        if (asset.type === 'STOCK') setCurrency('EUR');
        else setCurrency('USD');
    };

    const handleToggleSplit = () => {
        setSplitMode(v => !v);
        setSplitOther({});
    };

    const handleSplitChange = (portfolioId: string, value: string) => {
        setSplitOther(prev => ({ ...prev, [portfolioId]: value }));
    };

    const formatAmt = (n: number) =>
        n % 1 === 0 ? String(n) : n.toFixed(8).replace(/\.?0+$/, '');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedAsset) { alert('Prosím vyberte aktívum'); return; }
        if (splitMode && splitOverflow) { alert('Súčet rozdelených kusov presahuje celkové množstvo.'); return; }

        setLoading(true);
        try {
            const amt = parseFloat(amount);
            const total = parseFloat(totalPrice);
            const pricePerUnit = total / amt;

            let rate = 1;
            if (currency !== 'EUR') {
                rate = await PriceService.getExchangeRate(currency, 'EUR');
            }

            const totalEur = total * rate;

            if (splitMode) {
                // Zostavíme splits: ostatné portfóliá + zostatok do aktuálneho
                const splits: Array<{ portfolioId: string; amount: number }> = [];

                for (const p of otherPortfolios) {
                    const v = parseFloat(splitOther[p.id] || '0');
                    if (v > 0) splits.push({ portfolioId: p.id, amount: v });
                }
                if (currentPortfolioAmt > 0) {
                    splits.push({ portfolioId: selectedPortfolioId, amount: currentPortfolioAmt });
                }
                if (splits.length === 0) {
                    alert('Zadajte aspoň jedno nenulové množstvo.');
                    return;
                }

                addSplitTransactions(
                    {
                        assetSymbol: selectedAsset.symbol,
                        originalCurrency: currency,
                        originalPricePerUnit: pricePerUnit,
                        exchangeRateToEUR: rate,
                        date: new Date(date).toISOString(),
                    },
                    selectedAsset,
                    splits
                );

                // Odčítaj hotovosť z každého portfólia proporcionálne
                for (const split of splits) {
                    const fraction = split.amount / amt;
                    deductForBuy(split.portfolioId, currency, total * fraction, totalEur * fraction);
                }
            } else {
                addTransaction({
                    type,
                    assetId: selectedAsset.id,
                    assetSymbol: selectedAsset.symbol,
                    amount: amt,
                    originalCurrency: currency,
                    originalPricePerUnit: pricePerUnit,
                    exchangeRateToEUR: rate,
                    date: new Date(date).toISOString(),
                });

                // Hotovostné operácie
                if (type === 'BUY') {
                    deductForBuy(selectedPortfolioId, currency, total, totalEur);
                } else {
                    addFromSell(selectedPortfolioId, currency, total, totalEur);
                }
            }

            setSelectedAsset(null);
            setAmount('');
            setTotalPrice('');
            setPickerOpen(false);
            setSplitMode(false);
            setSplitOther({});
            alert('Transakcia úspešne pridaná!');
        } catch (error) {
            console.error(error);
            alert('Nepodarilo sa pridať transakciu');
        } finally {
            setLoading(false);
        }
    };

    const isBuy = type === 'BUY';

    return (
        <div className="card">
            <h3>Pridať Transakciu</h3>
            <form onSubmit={handleSubmit}>

                {/* BUY / SELL toggle */}
                <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
                    {(['BUY', 'SELL'] as const).map(t => (
                        <button
                            key={t}
                            type="button"
                            onClick={() => { setType(t); setSplitMode(false); setSplitOther({}); }}
                            style={{
                                flex: 1, padding: '12px 0', borderRadius: '12px', fontWeight: 700,
                                fontSize: '1rem', cursor: 'pointer', border: 'none',
                                background: type === t
                                    ? (t === 'BUY' ? 'var(--accent-green)' : 'var(--accent-red)')
                                    : 'rgba(255,255,255,0.06)',
                                color: type === t ? '#fff' : 'var(--text-secondary)',
                                opacity: type === t ? 1 : 0.6
                            }}
                        >
                            {t === 'BUY' ? '↑ Nákup' : '↓ Predaj'}
                        </button>
                    ))}
                </div>

                {/* Výber Aktíva */}
                <div className="input-group">
                    <label>Aktívum *</label>

                    {selectedAsset && !pickerOpen ? (
                        <div style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            padding: '12px 14px', background: 'rgba(99,102,241,0.15)',
                            border: '1px solid rgba(99,102,241,0.5)', borderRadius: '12px'
                        }}>
                            <div>
                                <span style={{ fontWeight: 700, fontSize: '1.05rem' }}>{selectedAsset.symbol}</span>
                                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginLeft: 8 }}>{selectedAsset.name}</span>
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginLeft: 8, opacity: 0.7 }}>
                                    {selectedAsset.type === 'CRYPTO' ? '🪙' : '📈'}
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={() => { setSelectedAsset(null); setPickerOpen(true); setSplitMode(false); setSplitOther({}); }}
                                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: 4 }}
                            >
                                <X size={16} />
                            </button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setPickerOpen(v => !v)}
                            style={{
                                width: '100%', padding: '12px 14px', textAlign: 'left',
                                background: 'var(--input-bg)', border: '1px solid var(--border-color)',
                                borderRadius: '12px', color: 'var(--text-secondary)', cursor: 'pointer',
                                fontSize: '0.95rem'
                            }}
                        >
                            {pickerOpen ? 'Zavrieť výber...' : '-- Vybrať aktívum --'}
                        </button>
                    )}

                    {assets.length === 0 && (
                        <div style={{ fontSize: '0.75rem', color: '#ef4444', marginTop: 4 }}>
                            Nie sú definované žiadne aktíva. Prejdite na záložku "Aktíva" pre pridanie.
                        </div>
                    )}

                    {pickerOpen && (
                        <div style={{ marginTop: 8 }}>
                            <AssetPicker assets={assets} onSelect={handleSelectAsset} />
                        </div>
                    )}
                </div>

                {/* Ostatné polia */}
                {selectedAsset && (
                    <>
                        <div className="input-group">
                            <label>Množstvo (Units)</label>
                            <input
                                type="number" step="any"
                                value={amount} onChange={e => setAmount(e.target.value)}
                                placeholder="napr. 20"
                                required
                            />
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 }}>
                            <div className="input-group" style={{ marginBottom: 0 }}>
                                <label>Celková Cena</label>
                                <input
                                    type="number" step="any"
                                    value={totalPrice} onChange={e => setTotalPrice(e.target.value)}
                                    placeholder="napr. 200"
                                    required
                                />
                            </div>
                            <div className="input-group" style={{ marginBottom: 0 }}>
                                <label>Mena</label>
                                <select value={currency} onChange={e => setCurrency(e.target.value)}>
                                    <option value="EUR">EUR</option>
                                    <option value="USD">USD</option>
                                    <option value="CZK">CZK</option>
                                    <option value="GBP">GBP</option>
                                </select>
                            </div>
                        </div>

                        <div className="input-group">
                            <label>Dátum</label>
                            <input
                                type="date"
                                value={date} onChange={e => setDate(e.target.value)}
                                required
                            />
                        </div>

                        {/* === Rozdelenie nákupu medzi portfóliá === */}
                        {canSplit && (
                            <div style={{ marginBottom: 16 }}>
                                <button
                                    type="button"
                                    onClick={handleToggleSplit}
                                    style={{
                                        display: 'flex', alignItems: 'center', gap: 6,
                                        background: splitMode ? 'rgba(99,102,241,0.15)' : 'transparent',
                                        border: `1px solid ${splitMode ? 'rgba(99,102,241,0.5)' : 'var(--border-color)'}`,
                                        color: splitMode ? 'var(--primary-color)' : 'var(--text-secondary)',
                                        borderRadius: '10px', padding: '8px 14px',
                                        fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer',
                                        width: '100%', justifyContent: 'center'
                                    }}
                                >
                                    <Scissors size={14} />
                                    {splitMode ? 'Zrušiť rozdelenie' : 'Rozdeliť medzi portfóliá'}
                                </button>

                                {splitMode && totalAmt > 0 && (
                                    <div style={{
                                        marginTop: 10,
                                        background: 'rgba(255,255,255,0.03)',
                                        border: '1px solid var(--border-color)',
                                        borderRadius: '12px',
                                        padding: '12px 14px'
                                    }}>
                                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>
                                            Rozdelenie {totalAmt} {selectedAsset.symbol}
                                        </div>

                                        {/* Ostatné portfóliá — editovateľné */}
                                        {otherPortfolios.map(p => (
                                            <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                                                <div style={{ flex: 1, fontSize: '0.88rem', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    {p.name}
                                                </div>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    max={amount}
                                                    placeholder="0"
                                                    value={splitOther[p.id] || ''}
                                                    onChange={e => handleSplitChange(p.id, e.target.value)}
                                                    style={{ width: 90, textAlign: 'right', padding: '6px 10px', borderRadius: '8px' }}
                                                />
                                            </div>
                                        ))}

                                        {/* Oddelovač */}
                                        <div style={{ borderTop: '1px solid var(--border-color)', margin: '8px 0' }} />

                                        {/* Aktuálne portfólio — zostatok */}
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                            <div style={{ flex: 1 }}>
                                                <span style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                                                    {currentPortfolio?.name}
                                                </span>
                                                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginLeft: 6 }}>
                                                    (zostatok)
                                                </span>
                                            </div>
                                            <span style={{
                                                fontWeight: 700, fontSize: '0.95rem', minWidth: 90, textAlign: 'right',
                                                color: splitOverflow ? 'var(--accent-red)' : 'var(--accent-green)'
                                            }}>
                                                {splitOverflow ? '— príliš veľa' : formatAmt(currentPortfolioAmt)}
                                            </span>
                                        </div>

                                        {/* Súhrn */}
                                        <div style={{
                                            marginTop: 10, fontSize: '0.78rem', textAlign: 'right',
                                            color: splitOverflow ? 'var(--accent-red)' : 'var(--text-secondary)'
                                        }}>
                                            {splitOverflow
                                                ? `Prekročenie o ${formatAmt(otherAllocated - totalAmt)} ks`
                                                : `Rozdelené: ${formatAmt(otherAllocated + currentPortfolioAmt)} / ${formatAmt(totalAmt)} ks`
                                            }
                                        </div>
                                    </div>
                                )}

                                {splitMode && !totalAmt && (
                                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 8, textAlign: 'center' }}>
                                        Najprv zadajte celkové množstvo.
                                    </div>
                                )}
                            </div>
                        )}

                        <button type="submit" className="btn-primary" disabled={loading || (splitMode && splitOverflow)}
                            style={{
                                background: isBuy ? 'var(--accent-green)' : 'var(--accent-red)',
                                marginTop: 4
                            }}>
                            {loading ? 'Spracovávam...' : (isBuy ? '↑ Pridať Nákup' : '↓ Pridať Predaj')}
                        </button>
                    </>
                )}
            </form>
        </div>
    );
};

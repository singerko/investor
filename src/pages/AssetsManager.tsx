import React, { useState } from 'react';
import { useAssetStore, type AssetDefinition } from '../store/AssetContext';
import { AssetForm } from '../components/AssetForm';

export const AssetsManager: React.FC = () => {
    // Získame funkcie na prácu s aktívami z nášho globálneho store
    const { assets, addAsset, updateAsset, deleteAsset } = useAssetStore();

    // === Lokálny Stav (State) ===
    // 'showForm': určuje, či sa má zobraziť formulár na pridanie/úpravu aktíva.
    // 'editingAsset': ak upravujeme existujúce aktívum, tu bude uložené. Ak pridávame nové, bude null.
    // 'filter': aktuálny filter pre zoznam aktív (Všetky / Krypto / Akcie).
    const [showForm, setShowForm] = useState(false);
    const [editingAsset, setEditingAsset] = useState<AssetDefinition | null>(null);
    const [filter, setFilter] = useState<'ALL' | 'CRYPTO' | 'STOCK'>('ALL');

    // === Filtrovanie Aktív ===
    // Vytvoríme nový zoznam 'filteredAssets', ktorý obsahuje len aktíva zodpovedajúce filtru.
    // Pôvodný zoznam 'assets' zostáva nezmenený.
    const filteredAssets = filter === 'ALL'
        ? assets
        : assets.filter(a => a.type === filter);

    // === Obsluha Udalostí (Event Handlers) ===

    // Pridanie nového aktíva
    const handleAddAsset = (assetData: any) => {
        addAsset(assetData);
        setShowForm(false); // Skryť formulár po pridaní
    };

    // Úprava existujúceho aktíva
    const handleEditAsset = (assetData: any) => {
        if (editingAsset) {
            updateAsset(editingAsset.id, assetData);
            setEditingAsset(null); // Vyčistiť stav editácie
        }
    };

    // Vymazanie aktíva
    const handleDelete = (id: string) => {
        // Vždy sa opýtame používateľa na potvrdenie pred deštruktívnou akciou
        if (confirm('Ste si istý, že chcete vymazať toto aktívum?')) {
            deleteAsset(id);
        }
    };

    // === Podmienené Renderovanie (Conditional Rendering) ===
    // Ak je 'showForm' true, zobrazíme formulár pre nové aktívum.
    // Ak je 'editingAsset' nastavené, zobrazíme formulár predvyplnený dátami aktíva.
    // Inak zobrazíme zoznam aktív.

    if (showForm) {
        return <AssetForm onSubmit={handleAddAsset} onCancel={() => setShowForm(false)} />;
    }

    if (editingAsset) {
        return (
            <AssetForm
                initialData={editingAsset}
                onSubmit={handleEditAsset}
                onCancel={() => setEditingAsset(null)}
            />
        );
    }

    return (
        <div>
            {/* Hlavička a Tlačidlo Pridať */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <h2>Správa Aktív</h2>
                <button
                    onClick={() => setShowForm(true)}
                    className="btn-primary"
                    style={{ width: 'auto', padding: '10px 20px' }}
                >
                    + Pridať Aktívum
                </button>
            </div>

            {/* Prepínač Filtrov */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: 16 }}>
                {(['ALL', 'CRYPTO', 'STOCK'] as const).map(f => (
                    <button
                        key={f}
                        onClick={() => setFilter(f)}
                        style={{
                            background: filter === f ? 'var(--primary-color)' : 'transparent',
                            border: '1px solid var(--border-color)',
                            color: filter === f ? 'white' : 'var(--text-secondary)',
                            padding: '8px 16px',
                            borderRadius: '8px',
                            fontSize: '0.85rem',
                            fontWeight: 600,
                            cursor: 'pointer'
                        }}
                    >
                        {f === 'ALL' ? 'Všetky' : f === 'CRYPTO' ? 'Krypto' : 'Akcie'}
                    </button>
                ))}
            </div>

            {/* Zoznam Aktív */}
            {filteredAssets.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 40, opacity: 0.6 }}>
                    Žiadne aktíva. Kliknite na "Pridať Aktívum" pre vytvorenie nového.
                </div>
            ) : (
                <div className="card">
                    {filteredAssets.map(asset => (
                        <div
                            key={asset.id}
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                padding: '12px 0',
                                borderBottom: '1px solid rgba(255,255,255,0.05)'
                            }}
                        >
                            {/* Informácie o Aktíve */}
                            <div style={{ flex: 1 }}>
                                <div style={{ fontWeight: 600, fontSize: '1.1rem' }}>
                                    {asset.symbol}
                                </div>
                                <div style={{ fontSize: '0.85rem', color: '#94a3b8', marginTop: 2 }}>
                                    {asset.name}
                                </div>
                                <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 4 }}>
                                    {asset.type === 'CRYPTO' ? '🪙 Krypto' : '📈 Akcia'} • {' '}
                                    {asset.priceSource.provider === 'COINGECKO' && 'CoinGecko'}
                                    {asset.priceSource.provider === 'CRYPTOCOMPARE' && 'CryptoCompare'}
                                    {asset.priceSource.provider === 'MANUAL' && 'Manuálne'}
                                    {asset.priceSource.provider === 'YAHOO' && 'Yahoo Finance'}
                                    {asset.priceSource.coinGeckoId && ` (${asset.priceSource.coinGeckoId})`}
                                    {asset.priceSource.yahooSymbol && ` • ${asset.priceSource.yahooSymbol}`}
                                    {asset.priceSource.isin && ` • ISIN: ${asset.priceSource.isin}`}
                                </div>
                            </div>

                            {/* Akčné Tlačidlá (Edit/Delete) */}
                            <div style={{ display: 'flex', gap: '8px' }}>
                                <button
                                    onClick={() => setEditingAsset(asset)}
                                    style={{
                                        background: 'transparent',
                                        border: '1px solid var(--border-color)',
                                        color: 'var(--text-secondary)',
                                        padding: '6px 12px',
                                        borderRadius: '6px',
                                        fontSize: '0.8rem',
                                        cursor: 'pointer'
                                    }}
                                >
                                    Upraviť
                                </button>
                                <button
                                    onClick={() => handleDelete(asset.id)}
                                    style={{
                                        background: 'transparent',
                                        border: '1px solid var(--accent-red)',
                                        color: 'var(--accent-red)',
                                        padding: '6px 12px',
                                        borderRadius: '6px',
                                        fontSize: '0.8rem',
                                        cursor: 'pointer'
                                    }}
                                >
                                    Vymazať
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

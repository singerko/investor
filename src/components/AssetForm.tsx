import React, { useState } from 'react';
import type { AssetType, PriceProvider } from '../store/AssetContext';

// === Props Interface ===
// Definuje, aké dáta musí rodičovský komponent poslať tomuto formuláru.
// 'initialData' je voliteľné (označené otáznikom), používa sa len pri editácii.
interface AssetFormProps {
    onSubmit: (asset: {
        symbol: string;
        name: string;
        type: AssetType;
        priceSource: {
            provider: PriceProvider;
            coinGeckoId?: string;
            manualPrice?: number;
        };
    }) => void;
    onCancel: () => void;
    initialData?: {
        symbol: string;
        name: string;
        type: AssetType;
        priceSource: {
            provider: PriceProvider;
            coinGeckoId?: string;
            manualPrice?: number;
        };
    };
}

export const AssetForm: React.FC<AssetFormProps> = ({ onSubmit, onCancel, initialData }) => {
    // === Lokálny Stav (State) ===
    // Inicializujeme stav hodnotami z 'initialData' (ak existujú), inak prázdnymi reťazcami/default hodnotami.
    // Toto je kľúčové pre "Controlled Components" pattern v Reacte.
    const [symbol, setSymbol] = useState(initialData?.symbol || '');
    const [name, setName] = useState(initialData?.name || '');
    const [type, setType] = useState<AssetType>(initialData?.type || 'CRYPTO');
    const [provider, setProvider] = useState<PriceProvider>(initialData?.priceSource.provider || 'COINGECKO');
    const [coinGeckoId, setCoinGeckoId] = useState(initialData?.priceSource.coinGeckoId || '');
    const [manualPrice, setManualPrice] = useState(initialData?.priceSource.manualPrice?.toString() || '');

    // === Odoslanie Formulára ===
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        // Vytvoríme objekt s dátami a pošleme ho rodičovi cez 'onSubmit' callback.
        onSubmit({
            symbol: symbol.toUpperCase(), // Symboly držíme veľkými písmenami (BTC, ETH)
            name,
            type,
            priceSource: {
                provider,
                // CoinGecko ID posielame len ak je provider CoinGecko
                coinGeckoId: provider === 'COINGECKO' && coinGeckoId ? coinGeckoId : undefined,
                // Manuálnu cenu posielame len ak je provider Manual
                manualPrice: provider === 'MANUAL' && manualPrice ? parseFloat(manualPrice) : undefined
            }
        });
    };

    return (
        <div className="card">
            <h3>{initialData ? 'Upraviť Aktívum' : 'Pridať Nové Aktívum'}</h3>
            <form onSubmit={handleSubmit}>
                {/* Symbol */}
                <div className="input-group">
                    <label>Symbol *</label>
                    <input
                        type="text"
                        value={symbol}
                        onChange={e => setSymbol(e.target.value)}
                        placeholder="BTC, MNT, AAPL"
                        required
                        disabled={!!initialData} // Symbol sa pri editácii nedá meniť (je to kľúč)
                    />
                </div>

                {/* Názov */}
                <div className="input-group">
                    <label>Názov *</label>
                    <input
                        type="text"
                        value={name}
                        onChange={e => setName(e.target.value)}
                        placeholder="Bitcoin, Mantle, Apple Inc."
                        required
                    />
                </div>

                {/* Typ Aktíva */}
                <div className="input-group">
                    <label>Typ *</label>
                    <select value={type} onChange={e => setType(e.target.value as AssetType)}>
                        <option value="CRYPTO">Kryptomena (Cryptocurrency)</option>
                        <option value="STOCK">Akcia (Stock)</option>
                    </select>
                </div>

                {/* Zdroj Ceny */}
                <div className="input-group">
                    <label>Zdroj Ceny *</label>
                    <select value={provider} onChange={e => setProvider(e.target.value as PriceProvider)}>
                        <option value="COINGECKO">CoinGecko (Zadarmo API)</option>
                        <option value="CRYPTOCOMPARE">CryptoCompare (Fallback)</option>
                        <option value="MANUAL">Manuálne Zadaná Cena</option>
                    </select>
                </div>

                {/* Podmienené polia podľa zdroja ceny */}
                {provider === 'COINGECKO' && (
                    <div className="input-group">
                        <label>CoinGecko ID (Voliteľné)</label>
                        <input
                            type="text"
                            value={coinGeckoId}
                            onChange={e => setCoinGeckoId(e.target.value)}
                            placeholder="napr. mantle, bitcoin"
                        />
                        <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 4 }}>
                            Nechajte prázdne pre automatické priradenie. ID nájdete na{' '}
                            <a
                                href="https://www.coingecko.com"
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{ color: '#6366f1' }}
                            >
                                CoinGecko.com
                            </a>
                        </div>
                    </div>
                )}

                {provider === 'MANUAL' && (
                    <div className="input-group">
                        <label>Manuálna Cena (EUR)</label>
                        <input
                            type="number"
                            step="any"
                            value={manualPrice}
                            onChange={e => setManualPrice(e.target.value)}
                            placeholder="0.00"
                        />
                        <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 4 }}>
                            Budete musieť cenu aktualizovať ručne pri každej zmene.
                        </div>
                    </div>
                )}

                <div style={{ display: 'flex', gap: '8px', marginTop: 16 }}>
                    <button type="submit" className="btn-primary">
                        {initialData ? 'Uložiť Zmeny' : 'Pridať Aktívum'}
                    </button>
                    <button
                        type="button"
                        onClick={onCancel}
                        style={{
                            background: 'transparent',
                            border: '1px solid var(--border-color)',
                            color: 'var(--text-secondary)',
                            padding: '12px 24px',
                            borderRadius: '12px',
                            fontWeight: 600,
                            cursor: 'pointer'
                        }}
                    >
                        Zrušiť
                    </button>
                </div>
            </form>
        </div>
    );
};

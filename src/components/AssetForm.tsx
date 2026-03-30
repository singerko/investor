import React, { useEffect, useRef, useState } from 'react';
import type { AssetType, PriceProvider } from '../store/AssetContext';
import { PriceService } from '../services/PriceService';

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
            isin?: string;
            yahooSymbol?: string;
        };
    }) => void | Promise<void>;
    onCancel: () => void;
    initialData?: {
        symbol: string;
        name: string;
        type: AssetType;
        priceSource: {
            provider: PriceProvider;
            coinGeckoId?: string;
            manualPrice?: number;
            isin?: string;
            yahooSymbol?: string;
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
    const [provider, setProvider] = useState<PriceProvider>(() => {
        const p = initialData?.priceSource.provider || 'COINGECKO';
        const t = initialData?.type || 'CRYPTO';
        // Ak je akcia s krypto providerom (stará konfigurácia), prepneme na YAHOO
        if (t === 'STOCK' && (p === 'COINGECKO' || p === 'CRYPTOCOMPARE')) return 'YAHOO';
        return p;
    });
    const [coinGeckoId, setCoinGeckoId] = useState(initialData?.priceSource.coinGeckoId || '');
    const [manualPrice, setManualPrice] = useState(initialData?.priceSource.manualPrice?.toString() || '');
    const [isin, setIsin] = useState(initialData?.priceSource.isin || '');
    const [yahooSymbol, setYahooSymbol] = useState(initialData?.priceSource.yahooSymbol || '');
    const [isLookupLoading, setIsLookupLoading] = useState(false);
    const [lookupMessage, setLookupMessage] = useState<string | null>(null);
    const lastLookupIsinRef = useRef<string>('');

    // Pri zmene typu aktíva automaticky prepneme vhodný provider
    const handleTypeChange = (newType: AssetType) => {
        setType(newType);
        if (newType === 'STOCK' && (provider === 'COINGECKO' || provider === 'CRYPTOCOMPARE')) {
            setProvider('YAHOO');
        } else if (newType === 'CRYPTO' && provider === 'YAHOO') {
            setProvider('COINGECKO');
        }
    };

    // === Odoslanie Formulára ===
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Vytvoríme objekt s dátami a pošleme ho rodičovi cez 'onSubmit' callback.
        await onSubmit({
            symbol: symbol.toUpperCase(),
            name,
            type,
            priceSource: {
                provider,
                coinGeckoId: provider === 'COINGECKO' && coinGeckoId ? coinGeckoId : undefined,
                manualPrice: provider === 'MANUAL' && manualPrice ? parseFloat(manualPrice) : undefined,
                isin: type === 'STOCK' && isin ? isin.toUpperCase() : undefined,
                yahooSymbol: type === 'STOCK' && yahooSymbol ? yahooSymbol.toUpperCase() : undefined
            }
        });
    };

    const maybeAutofillFromIsin = async (rawIsin: string) => {
        const normalizedIsin = rawIsin.trim().toUpperCase();
        if (type !== 'STOCK' || provider !== 'YAHOO' || normalizedIsin.length !== 12) return;
        if (lastLookupIsinRef.current === normalizedIsin) return;
        if (symbol.trim() && name.trim() && yahooSymbol.trim()) return;

        setIsLookupLoading(true);
        setLookupMessage(null);
        try {
            const resolved = await PriceService.lookupStockByISIN(normalizedIsin);
            lastLookupIsinRef.current = normalizedIsin;
            if (!resolved) {
                setLookupMessage('ISIN sa nepodarilo dohľadať.');
                return;
            }

            if (!symbol.trim()) setSymbol(resolved.symbol);
            if (!name.trim()) setName(resolved.name);
            if (!yahooSymbol.trim()) setYahooSymbol(resolved.yahooSymbol);
            setLookupMessage(`Doplnené z ISIN: ${resolved.yahooSymbol}`);
        } catch {
            setLookupMessage('ISIN lookup zlyhal.');
        } finally {
            setIsLookupLoading(false);
        }
    };

    useEffect(() => {
        if (type !== 'STOCK') {
            setLookupMessage(null);
            return;
        }

        const normalizedIsin = isin.trim().toUpperCase();
        if (normalizedIsin.length !== 12) {
            setLookupMessage(null);
            lastLookupIsinRef.current = '';
            return;
        }

        const timer = window.setTimeout(() => {
            maybeAutofillFromIsin(normalizedIsin);
        }, 350);

        return () => window.clearTimeout(timer);
    }, [isin, type, provider]);

    return (
        <div className="card">
            <h3>{initialData ? 'Upraviť Aktívum' : 'Pridať Nové Aktívum'}</h3>
            <form onSubmit={handleSubmit}>
                {/* Typ Aktíva */}
                <div className="input-group">
                    <label>Typ *</label>
                    <select value={type} onChange={e => handleTypeChange(e.target.value as AssetType)}>
                        <option value="CRYPTO">Kryptomena (Cryptocurrency)</option>
                        <option value="STOCK">Akcia (Stock)</option>
                    </select>
                </div>

                {/* ISIN a Yahoo Ticker pre akcie */}
                {type === 'STOCK' && (
                    <>
                        <div className="input-group">
                            <label>ISIN {provider === 'YAHOO' ? '*' : '(Voliteľné)'}</label>
                            <input
                                type="text"
                                value={isin}
                                onChange={e => setIsin(e.target.value.toUpperCase())}
                                onBlur={e => { void maybeAutofillFromIsin(e.target.value); }}
                                placeholder="napr. IE00B1TXK627"
                                required={provider === 'YAHOO'}
                            />
                            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 4 }}>
                                Zadajte ISIN a formulár doplní ticker, symbol aj názov.
                            </div>
                            {(isLookupLoading || lookupMessage) && (
                                <div style={{ fontSize: '0.75rem', color: isLookupLoading ? 'var(--text-secondary)' : '#64748b', marginTop: 4 }}>
                                    {isLookupLoading ? 'Dohľadávam údaje podľa ISIN...' : lookupMessage}
                                </div>
                            )}
                        </div>
                    </>
                )}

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

                {/* Zdroj Ceny */}
                <div className="input-group">
                    <label>Zdroj Ceny *</label>
                    <select value={provider} onChange={e => setProvider(e.target.value as PriceProvider)}>
                        {type === 'STOCK' && <option value="YAHOO">Yahoo Finance (cez ISIN)</option>}
                        {type === 'CRYPTO' && <option value="COINGECKO">CoinGecko (Zadarmo API)</option>}
                        {type === 'CRYPTO' && <option value="CRYPTOCOMPARE">CryptoCompare (Fallback)</option>}
                        <option value="MANUAL">Manuálne Zadaná Cena</option>
                    </select>
                </div>

                {/* Yahoo Ticker pre akcie */}
                {type === 'STOCK' && (
                    <>
                        {provider === 'YAHOO' && (
                            <div className="input-group">
                                <label>Yahoo Finance Ticker (Voliteľné)</label>
                                <input
                                    type="text"
                                    value={yahooSymbol}
                                    onChange={e => setYahooSymbol(e.target.value)}
                                    placeholder="napr. IWDA.AS, AAPL, SAP.DE"
                                />
                                <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 4 }}>
                                    Ak zadáte ISIN, ticker sa dohľadá automaticky. Ticker vyplňte len ak automatické dohľadanie nefunguje (napr. IWDA.AS = iShares MSCI World na Amsterdame).
                                </div>
                            </div>
                        )}
                    </>
                )}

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

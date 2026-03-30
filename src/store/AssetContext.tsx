import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';

// === Dátové typy ===
export type TransactionType = 'BUY' | 'SELL' | 'DIVIDEND';
export type AssetType = 'CRYPTO' | 'STOCK';
export type PriceProvider = 'COINGECKO' | 'CRYPTOCOMPARE' | 'MANUAL' | 'YAHOO';

// === Portfólio ===
export interface Portfolio {
    id: string;
    name: string;
    createdAt: string;
}

// === Definícia Aktíva ===
export interface AssetDefinition {
    id: string;
    portfolioId: string;      // Priradenie k portfóliu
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
    createdAt: string;
}

// === Definícia Transakcie ===
export interface Transaction {
    id: string;
    type: TransactionType;
    assetId: string;
    assetSymbol: string;
    amount: number;
    originalCurrency: string;
    originalPricePerUnit: number;
    exchangeRateToEUR: number;
    eurPricePerUnit: number;
    date: string;
    originalAmount?: number;
    remainingAmount?: number;
}

// === Context Interface ===
interface AssetContextType {
    // Dáta filtrované podľa vybraného portfólia
    transactions: Transaction[];
    assets: AssetDefinition[];

    // Správa portfólií
    portfolios: Portfolio[];
    selectedPortfolioId: string;
    setSelectedPortfolioId: (id: string) => void;
    addPortfolio: (name: string) => string;
    renamePortfolio: (id: string, name: string) => void;
    deletePortfolio: (id: string) => void;

    // CRUD pre transakcie a aktíva
    addTransaction: (t: Omit<Transaction, 'id' | 'eurPricePerUnit' | 'remainingAmount'>) => void;
    // Rozdelenie nákupu medzi viaceré portfóliá (automaticky vytvorí asset ak neexistuje)
    addSplitTransactions: (
        base: { assetSymbol: string; originalCurrency: string; originalPricePerUnit: number; exchangeRateToEUR: number; date: string },
        sourceAsset: AssetDefinition,
        splits: Array<{ portfolioId: string; amount: number }>
    ) => void;
    updateTransaction: (id: string, updates: {
        amount: number;
        originalPricePerUnit: number;
        originalCurrency: string;
        exchangeRateToEUR: number;
        eurPricePerUnit: number;
        date: string;
    }) => void;
    deleteTransaction: (id: string) => void;
    addAsset: (asset: Omit<AssetDefinition, 'id' | 'createdAt' | 'portfolioId'>) => void;
    updateAsset: (id: string, updates: Partial<AssetDefinition>) => void;
    deleteAsset: (id: string) => void;
    // Tieto funkcie pracujú naprieč všetkými portfóliami (pre interné použitie)
    getAssetById: (id: string) => AssetDefinition | undefined;
    getAssetBySymbol: (symbol: string) => AssetDefinition | undefined;
    // Vráti počet držaných kusov daného aktíva rozdelený podľa portfólia (pre dividendy)
    getHoldingsByAsset: (assetSymbol: string) => Record<string, number>;
    // Uloží DIVIDEND transakcie pre každé portfólio podľa rozdelenia
    addDividendTransactions: (
        assetSymbol: string,
        holdings: Record<string, number>,
        dividendPerShare: number,
        currency: string,
        eurRate: number,
        date: string
    ) => void;
}

const AssetContext = createContext<AssetContextType | undefined>(undefined);

export const AssetProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    // Interný stav — obsahuje VŠETKY dáta naprieč portfóliami
    const [allTransactions, setAllTransactions] = useState<Transaction[]>([]);
    const [allAssets, setAllAssets] = useState<AssetDefinition[]>([]);
    const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
    const [selectedPortfolioId, setSelectedPortfolioId] = useState<string>('');
    const [migrated, setMigrated] = useState(false);
    // Guard: zabraňuje prepísaniu localStorage pred dokončením načítavania
    const [dataLoaded, setDataLoaded] = useState(false);

    // === Načítanie dát pri štarte ===
    useEffect(() => {
        const storedTx = localStorage.getItem('investor_transactions');
        const storedAssets = localStorage.getItem('investor_assets');
        const storedPortfolios = localStorage.getItem('investor_portfolios');
        const storedSelectedPortfolio = localStorage.getItem('investor_selected_portfolio');

        // Načítame alebo vytvoríme portfóliá
        let loadedPortfolios: Portfolio[] = [];
        if (storedPortfolios) {
            try { loadedPortfolios = JSON.parse(storedPortfolios); } catch {}
        }

        // Ak neexistujú žiadne portfóliá, vytvoríme "Default"
        if (loadedPortfolios.length === 0) {
            const defaultPortfolio: Portfolio = {
                id: crypto.randomUUID(),
                name: 'Default',
                createdAt: new Date().toISOString()
            };
            loadedPortfolios = [defaultPortfolio];
        }

        const defaultPortfolioId = loadedPortfolios[0].id;

        // Načítame aktíva a migrujeme tie bez portfolioId
        let loadedAssets: AssetDefinition[] = [];
        if (storedAssets) {
            try {
                const parsed = JSON.parse(storedAssets);
                loadedAssets = parsed.map((a: any) => ({
                    ...a,
                    portfolioId: a.portfolioId || defaultPortfolioId
                }));
                setMigrated(true);
            } catch (e) {
                console.error("Chyba pri parsovaní assets", e);
            }
        }

        // Načítame transakcie
        let loadedTx: Transaction[] = [];
        if (storedTx) {
            try { loadedTx = JSON.parse(storedTx); } catch (e) {
                console.error("Chyba pri parsovaní transakcií", e);
            }
        }

        setPortfolios(loadedPortfolios);
        setAllAssets(loadedAssets);
        setAllTransactions(loadedTx);

        // Obnovíme vybrané portfólio (alebo použijeme prvé)
        const savedSelected = storedSelectedPortfolio;
        const validSelected = savedSelected && loadedPortfolios.some(p => p.id === savedSelected)
            ? savedSelected
            : defaultPortfolioId;
        setSelectedPortfolioId(validSelected);
        setDataLoaded(true);
    }, []);

    // === Migrácia Dát (stará verzia bez assets tabuľky) ===
    useEffect(() => {
        if (migrated || allTransactions.length === 0 || portfolios.length === 0) return;

        console.log('[AssetContext] Spúšťam migráciu dát...');
        const defaultPortfolioId = portfolios[0].id;
        const uniqueSymbols = new Set<string>();
        const assetMap = new Map<string, { symbol: string; customCoinId?: string }>();

        allTransactions.forEach(tx => {
            if (!uniqueSymbols.has(tx.assetSymbol)) {
                uniqueSymbols.add(tx.assetSymbol);
                assetMap.set(tx.assetSymbol, {
                    symbol: tx.assetSymbol,
                    customCoinId: (tx as any).customCoinId
                });
            }
        });

        const newAssets: AssetDefinition[] = Array.from(assetMap.values()).map(({ symbol, customCoinId }) => ({
            id: crypto.randomUUID(),
            portfolioId: defaultPortfolioId,
            symbol,
            name: symbol,
            type: 'CRYPTO' as AssetType,
            priceSource: {
                provider: 'COINGECKO' as PriceProvider,
                coinGeckoId: customCoinId
            },
            createdAt: new Date().toISOString()
        }));

        const updatedTransactions = allTransactions.map(tx => {
            const asset = newAssets.find(a => a.symbol === tx.assetSymbol);
            return { ...tx, assetId: asset?.id || '' };
        });

        setAllAssets(newAssets);
        setAllTransactions(updatedTransactions);
        setMigrated(true);
        console.log(`[AssetContext] Migrácia dokončená. Vytvorených ${newAssets.length} aktív.`);
    }, [allTransactions, migrated, portfolios]);

    // === Ukladanie dát (len po dokončení načítavania) ===
    useEffect(() => {
        if (!dataLoaded) return;
        localStorage.setItem('investor_transactions', JSON.stringify(allTransactions));
    }, [allTransactions, dataLoaded]);

    useEffect(() => {
        if (!dataLoaded) return;
        localStorage.setItem('investor_assets', JSON.stringify(allAssets));

        // Automatická oprava pre MNT (Mantle)
        const mntAsset = allAssets.find(a => a.symbol === 'MNT');
        if (mntAsset && (mntAsset.priceSource.provider !== 'COINGECKO' || mntAsset.priceSource.coinGeckoId !== 'mantle')) {
            console.log('[AssetContext] Automatická oprava MNT aktíva na CoinGecko/mantle');
            updateAsset(mntAsset.id, { priceSource: { provider: 'COINGECKO', coinGeckoId: 'mantle' } });
        }
    }, [allAssets, dataLoaded]);

    useEffect(() => {
        if (!dataLoaded) return;
        localStorage.setItem('investor_portfolios', JSON.stringify(portfolios));
    }, [portfolios, dataLoaded]);

    useEffect(() => {
        if (selectedPortfolioId) {
            localStorage.setItem('investor_selected_portfolio', selectedPortfolioId);
        }
    }, [selectedPortfolioId]);

    // === Filtrované pohľady podľa vybraného portfólia ===
    const portfolioAssetIds = useMemo(() => {
        return new Set(allAssets.filter(a => a.portfolioId === selectedPortfolioId).map(a => a.id));
    }, [allAssets, selectedPortfolioId]);

    const assets = useMemo(() => {
        return allAssets.filter(a => a.portfolioId === selectedPortfolioId);
    }, [allAssets, selectedPortfolioId]);

    const transactions = useMemo(() => {
        return allTransactions.filter(tx => portfolioAssetIds.has(tx.assetId));
    }, [allTransactions, portfolioAssetIds]);

    // === Správa Portfólií ===
    const addPortfolio = (name: string): string => {
        const id = crypto.randomUUID();
        const newPortfolio: Portfolio = { id, name, createdAt: new Date().toISOString() };
        setPortfolios(prev => [...prev, newPortfolio]);
        return id;
    };

    const renamePortfolio = (id: string, name: string) => {
        setPortfolios(prev => prev.map(p => p.id === id ? { ...p, name } : p));
    };

    const deletePortfolio = (id: string) => {
        const hasAssets = allAssets.some(a => a.portfolioId === id);
        if (hasAssets) {
            alert('Nie je možné zmazať portfólio, ktoré obsahuje aktíva.');
            return;
        }
        setPortfolios(prev => {
            const remaining = prev.filter(p => p.id !== id);
            if (selectedPortfolioId === id && remaining.length > 0) {
                setSelectedPortfolioId(remaining[0].id);
            }
            return remaining;
        });
    };

    // === Pridanie Transakcie ===
    const addTransaction = (t: Omit<Transaction, 'id' | 'eurPricePerUnit' | 'remainingAmount'>) => {
        const eurPrice = t.originalPricePerUnit * t.exchangeRateToEUR;

        const newTx: Transaction = {
            ...t,
            id: crypto.randomUUID(),
            eurPricePerUnit: eurPrice,
            amount: t.amount,
            originalAmount: t.amount,
            remainingAmount: t.type === 'BUY' ? t.amount : 0,
        };

        let updatedTransactions = [...allTransactions];

        if (t.type === 'SELL') {
            const buyCandidates = updatedTransactions
                .filter(tx => tx.type === 'BUY' && tx.assetId === t.assetId && (tx.remainingAmount || 0) > 0)
                .sort((a, b) => a.eurPricePerUnit - b.eurPricePerUnit);

            let amountToSell = t.amount;

            for (const buyTx of buyCandidates) {
                if (amountToSell <= 0) break;
                const available = buyTx.remainingAmount || 0;
                const deduct = Math.min(available, amountToSell);
                const index = updatedTransactions.findIndex(x => x.id === buyTx.id);
                if (index !== -1) {
                    updatedTransactions[index] = { ...updatedTransactions[index], remainingAmount: available - deduct };
                }
                amountToSell -= deduct;
            }

            if (amountToSell > 0) {
                console.warn(`Nedostatok držaného množstva na predaj. Chýba: ${amountToSell}`);
            }
        }

        updatedTransactions.push(newTx);
        setAllTransactions(updatedTransactions);
    };

    const updateTransaction = (id: string, updates: {
        amount: number;
        originalPricePerUnit: number;
        originalCurrency: string;
        exchangeRateToEUR: number;
        eurPricePerUnit: number;
        date: string;
    }) => {
        setAllTransactions(prev => prev.map(t => {
            if (t.id !== id) return t;
            const sold = (t.originalAmount ?? t.amount) - (t.remainingAmount ?? t.amount);
            const newRemaining = Math.max(0, updates.amount - sold);
            return {
                ...t,
                ...updates,
                originalAmount: updates.amount,
                remainingAmount: t.type === 'BUY' ? newRemaining : 0,
            };
        }));
    };

    const deleteTransaction = (id: string) => {
        setAllTransactions(prev => prev.filter(t => t.id !== id));
    };

    const addAsset = (asset: Omit<AssetDefinition, 'id' | 'createdAt' | 'portfolioId'>) => {
        const newAsset: AssetDefinition = {
            ...asset,
            id: crypto.randomUUID(),
            portfolioId: selectedPortfolioId,
            createdAt: new Date().toISOString()
        };
        setAllAssets(prev => [...prev, newAsset]);
    };

    const updateAsset = (id: string, updates: Partial<AssetDefinition>) => {
        setAllAssets(prev => prev.map(a => a.id === id ? { ...a, ...updates } : a));
    };

    const deleteAsset = (id: string) => {
        const isUsed = allTransactions.some(t => t.assetId === id);
        if (isUsed) {
            alert('Nie je možné zmazať aktívum, ktoré má priradené transakcie.');
            return;
        }
        setAllAssets(prev => prev.filter(a => a.id !== id));
    };

    // === Rozdelenie nákupu medzi portfóliá ===
    // Pre každý split: nájde existujúci asset rovnakého symbolu v cieľovom portfóliu
    // alebo ho automaticky vytvorí (skopíruje priceSource zo zdrojového assetu).
    // Všetky state updates sú batched — volá setAllAssets a setAllTransactions raz.
    const addSplitTransactions = (
        base: { assetSymbol: string; originalCurrency: string; originalPricePerUnit: number; exchangeRateToEUR: number; date: string },
        sourceAsset: AssetDefinition,
        splits: Array<{ portfolioId: string; amount: number }>
    ) => {
        const eurPrice = base.originalPricePerUnit * base.exchangeRateToEUR;
        const activeSplits = splits.filter(s => s.amount > 0);

        // Krok 1: zistiť/vytvoriť assety v cieľových portfóliách (nad kópiou poľa)
        let updatedAssets = [...allAssets];
        const assetIdByPortfolio: Record<string, string> = {};

        for (const split of activeSplits) {
            const existing = updatedAssets.find(
                a => a.portfolioId === split.portfolioId &&
                     a.symbol.toUpperCase() === sourceAsset.symbol.toUpperCase()
            );
            if (existing) {
                assetIdByPortfolio[split.portfolioId] = existing.id;
            } else {
                const id = crypto.randomUUID();
                updatedAssets.push({
                    ...sourceAsset,
                    id,
                    portfolioId: split.portfolioId,
                    createdAt: new Date().toISOString()
                });
                assetIdByPortfolio[split.portfolioId] = id;
            }
        }

        // Krok 2: vytvoriť transakcie
        const newTxs: Transaction[] = activeSplits.map(split => ({
            id: crypto.randomUUID(),
            type: 'BUY' as const,
            assetId: assetIdByPortfolio[split.portfolioId],
            assetSymbol: base.assetSymbol,
            amount: split.amount,
            originalCurrency: base.originalCurrency,
            originalPricePerUnit: base.originalPricePerUnit,
            exchangeRateToEUR: base.exchangeRateToEUR,
            eurPricePerUnit: eurPrice,
            date: base.date,
            originalAmount: split.amount,
            remainingAmount: split.amount,
        }));

        // Krok 3: batch update — oba setState voláme v jednom event handleri
        setAllAssets(updatedAssets);
        setAllTransactions(prev => [...prev, ...newTxs]);
    };

    // Fungujú naprieč všetkými portfóliami (pre lookups)
    const getAssetById = (id: string) => allAssets.find(a => a.id === id);

    const getAssetBySymbol = (symbol: string) =>
        assets.find(a => a.symbol.toUpperCase() === symbol.toUpperCase());

    // Vráti, koľko kusov symbolu drží každé portfólio (podľa BUY.remainingAmount)
    const getHoldingsByAsset = (assetSymbol: string): Record<string, number> => {
        const result: Record<string, number> = {};
        for (const tx of allTransactions) {
            if (tx.assetSymbol !== assetSymbol || tx.type !== 'BUY') continue;
            const remaining = tx.remainingAmount ?? tx.amount;
            if (remaining <= 0) continue;
            const asset = allAssets.find(a => a.id === tx.assetId);
            if (!asset) continue;
            result[asset.portfolioId] = (result[asset.portfolioId] || 0) + remaining;
        }
        return result;
    };

    // Uloží DIVIDEND transakcie pre všetky portfóliá (jedno za portfólio)
    const addDividendTransactions = (
        assetSymbol: string,
        holdings: Record<string, number>,
        dividendPerShare: number,
        currency: string,
        eurRate: number,
        date: string
    ) => {
        const newTxs: Transaction[] = [];
        for (const [portfolioId, held] of Object.entries(holdings)) {
            if (held <= 0) continue;
            const asset = allAssets.find(a => a.portfolioId === portfolioId && a.symbol === assetSymbol);
            if (!asset) continue;
            newTxs.push({
                id: crypto.randomUUID(),
                type: 'DIVIDEND',
                assetId: asset.id,
                assetSymbol,
                amount: held,
                originalCurrency: currency,
                originalPricePerUnit: dividendPerShare,
                exchangeRateToEUR: eurRate,
                eurPricePerUnit: dividendPerShare * eurRate,
                date,
                originalAmount: held,
                remainingAmount: 0,
            });
        }
        setAllTransactions(prev => [...prev, ...newTxs]);
    };

    return (
        <AssetContext.Provider value={{
            transactions,
            assets,
            portfolios,
            selectedPortfolioId,
            setSelectedPortfolioId,
            addPortfolio,
            renamePortfolio,
            deletePortfolio,
            addTransaction,
            addSplitTransactions,
            updateTransaction,
            deleteTransaction,
            addAsset,
            updateAsset,
            deleteAsset,
            getAssetById,
            getAssetBySymbol,
            getHoldingsByAsset,
            addDividendTransactions
        }}>
            {children}
        </AssetContext.Provider>
    );
};

export const useAssetStore = () => {
    const context = useContext(AssetContext);
    if (!context) throw new Error("useAssetStore sa musí používať vo vnútri AssetProvider");
    return context;
};

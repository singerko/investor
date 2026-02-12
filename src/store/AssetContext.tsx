import React, { createContext, useContext, useState, useEffect } from 'react';

// === Dátové typy ===
// Definujeme základné typy pre transakcie, aktíva a zdroje cien.
// Použitie TypeScriptu nám pomáha vyhnúť sa chybám pri práci s týmito hodnotami.
export type TransactionType = 'BUY' | 'SELL';
export type AssetType = 'CRYPTO' | 'STOCK';
export type PriceProvider = 'COINGECKO' | 'CRYPTOCOMPARE' | 'MANUAL';

// === Definícia Aktíva ===
// Táto štruktúra popisuje jedno aktívum (napr. Bitcoin).
// Oddeľujeme definíciu aktíva od samotných transakcií, aby sme mohli meniť nastavenia
// (napr. zdroj ceny) na jednom mieste.
export interface AssetDefinition {
    id: string;               // Unikátny identifikátor (UUID)
    symbol: string;           // Skratka, napr. "BTC", "MNT"
    name: string;             // Celý názov, napr. "Bitcoin", "Mantle"
    type: AssetType;          // Typ aktíva (Krypto alebo Akcia)
    priceSource: {
        provider: PriceProvider; // Odkiaľ sťahovať cenu
        coinGeckoId?: string;    // ID pre CoinGecko API (napr. "bitcoin")
        manualPrice?: number;    // Cena zadaná ručne (ak provider je MANUAL)
    };
    createdAt: string;        // Dátum vytvorenia
}

// === Definícia Transakcie ===
// Záznam o nákupe alebo predaji.
export interface Transaction {
    id: string;
    type: TransactionType;    // Nákup alebo Predaj
    assetId: string;          // Odkaz na definíciu aktíva (Foreign Key)
    assetSymbol: string;      // Symbol uložený aj tu pre jednoduchší prístup (denormalizácia)
    amount: number;           // Počet kusov
    originalCurrency: string; // Pôvodná mena nákupu (napr. USD)
    originalPricePerUnit: number; // Cena za kus v pôvodnej mene
    exchangeRateToEUR: number;    // Kurz v čase transakcie (pre prepočet na EUR)
    eurPricePerUnit: number;      // Cena za kus v EUR (vypočítaná)
    date: string;                 // Dátum transakcie

    // === Logika pre predaj (FIFO/Min-Price) ===
    // Tieto polia sú voliteľné a používajú sa na sledovanie, 
    // koľko z tejto nákupnej transakcie už bolo "predaných".
    originalAmount?: number;      // Pôvodné množstvo pri nákupe
    remainingAmount?: number;     // Koľko ešte vlastníme (znižuje sa pri predaji)
}

// === Context Interface ===
// Toto definuje, čo všetko bude dostupné pre komponenty, ktoré použijú tento Context.
// Sú to dáta (transakcie, assets) a funkcie na manipuláciu s nimi.
interface AssetContextType {
    transactions: Transaction[];
    assets: AssetDefinition[];
    addTransaction: (t: Omit<Transaction, 'id' | 'eurPricePerUnit' | 'remainingAmount'>) => void;
    deleteTransaction: (id: string) => void;
    addAsset: (asset: Omit<AssetDefinition, 'id' | 'createdAt'>) => void;
    updateAsset: (id: string, updates: Partial<AssetDefinition>) => void;
    deleteAsset: (id: string) => void;
    getAssetById: (id: string) => AssetDefinition | undefined;
    getAssetBySymbol: (symbol: string) => AssetDefinition | undefined;
}

// Vytvorenie React Contextu
const AssetContext = createContext<AssetContextType | undefined>(undefined);

// === Provider Komponent ===
// Tento komponent "obalí" celú aplikáciu a poskytne stav (state) všetkým podradeným komponentom.
export const AssetProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    // React State pre uloženie zoznamu transakcií a aktív
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [assets, setAssets] = useState<AssetDefinition[]>([]);
    const [migrated, setMigrated] = useState(false); // Príznak, či prebehla migrácia dát

    // === Načítanie dát (Persistence) ===
    // useEffect s prázdnym poľom [] sa spustí len raz pri štarte aplikácie.
    // Načítame dáta z LocalStorage (pamäť prehliadača/telefónu).
    useEffect(() => {
        const storedTx = localStorage.getItem('investor_transactions');
        const storedAssets = localStorage.getItem('investor_assets');

        if (storedAssets) {
            try {
                // JSON.parse mení textový reťazec späť na JavaScript objekty
                setAssets(JSON.parse(storedAssets));
                setMigrated(true); // Ak už máme assets, migrácia nie je nutná (alebo už prebehla)
            } catch (e) {
                console.error("Chyba pri parsovaní assets", e);
            }
        }

        if (storedTx) {
            try {
                setTransactions(JSON.parse(storedTx));
            } catch (e) {
                console.error("Chyba pri parsovaní transakcií", e);
            }
        }
    }, []);

    // === Migrácia Dát ===
    // Táto časť kódu zabezpečuje spätnú kompatibilitu. Ak používateľ mal starú verziu aplikácie,
    // ktorá nemala tabuľku 'assets', automaticky ju vytvoríme na základe jeho transakcií.
    useEffect(() => {
        if (migrated || transactions.length === 0) return;

        console.log('[AssetContext] Spúšťam migráciu dát...');
        const uniqueSymbols = new Set<string>();
        const assetMap = new Map<string, { symbol: string; customCoinId?: string }>();

        // Zozbierame všetky unikátne symboly z existujúcich transakcií
        transactions.forEach(tx => {
            if (!uniqueSymbols.has(tx.assetSymbol)) {
                uniqueSymbols.add(tx.assetSymbol);
                assetMap.set(tx.assetSymbol, {
                    symbol: tx.assetSymbol,
                    customCoinId: (tx as any).customCoinId // Staré pole, ak existovalo
                });
            }
        });

        // Vytvoríme nové definície aktív
        const newAssets: AssetDefinition[] = Array.from(assetMap.values()).map(({ symbol, customCoinId }) => ({
            id: crypto.randomUUID(), // Generujeme nové náhodné ID
            symbol: symbol,
            name: symbol, // Zatiaľ použijeme symbol ako názov
            type: 'CRYPTO' as AssetType, // Defaultne predpokladáme krypto
            priceSource: {
                provider: 'COINGECKO' as PriceProvider,
                coinGeckoId: customCoinId // Zachováme staré ID ak existovalo
            },
            createdAt: new Date().toISOString()
        }));

        // Aktualizujeme transakcie, aby odkazovali na nové ID aktív (assetId)
        const updatedTransactions = transactions.map(tx => {
            const asset = newAssets.find(a => a.symbol === tx.assetSymbol);
            return {
                ...tx,
                assetId: asset?.id || ''
            };
        });

        setAssets(newAssets);
        setTransactions(updatedTransactions);
        setMigrated(true);
        console.log(`[AssetContext] Migrácia dokončená. Vytvorených ${newAssets.length} aktív.`);
    }, [transactions, migrated]);

    // === Ukladanie dát ===
    // Kedykoľvek sa zmení stav 'transactions', uložíme ho do LocalStorage.
    useEffect(() => {
        localStorage.setItem('investor_transactions', JSON.stringify(transactions));
    }, [transactions]);

    // Kedykoľvek sa zmení stav 'assets', uložíme ho a skontrolujeme integritu.
    useEffect(() => {
        localStorage.setItem('investor_assets', JSON.stringify(assets));

        // Automatická oprava pre MNT (Mantle)
        // Toto zabezpečuje, že token MNT má vždy správne nastavený zdroj ceny,
        // pretože existuje iný token s rovnakým symbolom ale inou cenou.
        const mntAsset = assets.find(a => a.symbol === 'MNT');
        if (mntAsset && (mntAsset.priceSource.provider !== 'COINGECKO' || mntAsset.priceSource.coinGeckoId !== 'mantle')) {
            console.log('[AssetContext] Automatická oprava MNT aktíva na CoinGecko/mantle');
            updateAsset(mntAsset.id, {
                priceSource: {
                    provider: 'COINGECKO',
                    coinGeckoId: 'mantle'
                }
            });
        }
    }, [assets]);

    // === Pridanie Transakcie ===
    // Funkcia na vytvorenie novej transakcie. Dopočíta potrebné hodnoty.
    const addTransaction = (t: Omit<Transaction, 'id' | 'eurPricePerUnit' | 'remainingAmount'>) => {
        const eurPrice = t.originalPricePerUnit * t.exchangeRateToEUR;

        const newTx: Transaction = {
            ...t,
            id: crypto.randomUUID(),
            eurPricePerUnit: eurPrice,
            amount: t.amount,
            originalAmount: t.amount,
            // Ak je to nákup, celé množstvo "zostáva". Ak predaj, je to 0.
            remainingAmount: t.type === 'BUY' ? t.amount : 0,
        };

        let updatedTransactions = [...transactions];

        // === Logika Predaja (Tax Optimization) ===
        // Ak predávame, musíme odpočítať predané množstvo z našich nákupov.
        // Používame stratégiu "Min-Price-Out" (alebo Tax Loss Harvesting):
        // Predávame najprv tie nákupy, ktoré boli najlacnejšie (alebo najdrahšie, podľa stratégie).
        // Tu je implementované: zoradiť od najlacnejšieho nákupu (aby sme maximalizovali zisk? alebo naopak?)
        // V kóde: sort((a, b) => a.eurPricePerUnit - b.eurPricePerUnit) 
        // = Predáva od NAJLACNEJŠIEHO nákupu. (Maximalizuje realizovaný zisk -> vyššia daň).
        // TODO pre študenta: Zamysli sa, ako zmeniť toto triedenie pre minimalizáciu dane.
        if (t.type === 'SELL') {
            const buyCandidates = updatedTransactions
                .filter(tx => tx.type === 'BUY' && tx.assetId === t.assetId && (tx.remainingAmount || 0) > 0)
                .sort((a, b) => a.eurPricePerUnit - b.eurPricePerUnit);

            let amountToSell = t.amount;

            for (const buyTx of buyCandidates) {
                if (amountToSell <= 0) break;

                const available = buyTx.remainingAmount || 0;
                const deduct = Math.min(available, amountToSell); // Koľko môžeme zobrať z tohto nákupu

                // Aktualizujeme pôvodnú nákupnú transakciu
                const index = updatedTransactions.findIndex(x => x.id === buyTx.id);
                if (index !== -1) {
                    updatedTransactions[index] = {
                        ...updatedTransactions[index],
                        remainingAmount: available - deduct
                    };
                }

                amountToSell -= deduct;
            }

            if (amountToSell > 0) {
                console.warn(`Nedostatok držaného množstva na predaj. Chýba: ${amountToSell}`);
            }
        }

        updatedTransactions.push(newTx);
        setTransactions(updatedTransactions);
    };

    const deleteTransaction = (id: string) => {
        setTransactions(prev => prev.filter(t => t.id !== id));
    };

    const addAsset = (asset: Omit<AssetDefinition, 'id' | 'createdAt'>) => {
        const newAsset: AssetDefinition = {
            ...asset,
            id: crypto.randomUUID(),
            createdAt: new Date().toISOString()
        };
        setAssets(prev => [...prev, newAsset]);
    };

    const updateAsset = (id: string, updates: Partial<AssetDefinition>) => {
        setAssets(prev => prev.map(a => a.id === id ? { ...a, ...updates } : a));
    };

    const deleteAsset = (id: string) => {
        // Kontrola: Nemôžeme zmazať aktívum, ak naň existujú transakcie
        // To by porušilo referenčnú integritu dát.
        const isUsed = transactions.some(t => t.assetId === id);
        if (isUsed) {
            alert('Nie je možné zmazať aktívum, ktoré má priradené transakcie.');
            return;
        }
        setAssets(prev => prev.filter(a => a.id !== id));
    };

    const getAssetById = (id: string) => {
        return assets.find(a => a.id === id);
    };

    const getAssetBySymbol = (symbol: string) => {
        return assets.find(a => a.symbol.toUpperCase() === symbol.toUpperCase());
    };

    // Provider sprístupní hodnoty všetkým potomkom
    return (
        <AssetContext.Provider value={{
            transactions,
            assets,
            addTransaction,
            deleteTransaction,
            addAsset,
            updateAsset,
            deleteAsset,
            getAssetById,
            getAssetBySymbol
        }}>
            {children}
        </AssetContext.Provider>
    );
};

// === Custom Hook ===
// Zjednodušuje použitie tohto kontextu v komponentoch.
// Namiesto `useContext(AssetContext)` stačí napísať `useAssetStore()`.
export const useAssetStore = () => {
    const context = useContext(AssetContext);
    if (!context) throw new Error("useAssetStore sa musí používať vo vnútri AssetProvider");
    return context;
};

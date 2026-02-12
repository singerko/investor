import { CapacitorHttp } from '@capacitor/core';

// === Mapovanie ID Mincí ===
// Toto je zoznam bežných kryptomien a ich ID na CoinGecko.
// CoinGecko API vyžaduje špecifické ID (napr. "bitcoin" pre BTC), nestačí len symbol.
// Tento zoznam nám pomáha automaticky nájsť správne ID pre zadaný symbol.
const COIN_ID_MAP: Record<string, string> = {
    'BTC': 'bitcoin',
    'ETH': 'ethereum',
    'SOL': 'solana',
    'XRP': 'ripple',
    'ADA': 'cardano',
    'DOT': 'polkadot',
    'MATIC': 'matic-network',
    'LINK': 'chainlink',
    'UNI': 'uniswap',
    'AVAX': 'avalanche-2',
    'ATOM': 'cosmos',
    'LTC': 'litecoin',
    'BCH': 'bitcoin-cash',
    'ALGO': 'algorand',
    'VET': 'vechain',
    'ICP': 'internet-computer',
    'FIL': 'filecoin',
    'APT': 'aptos',
    'ARB': 'arbitrum',
    'OP': 'optimism',
    'NEAR': 'near',
    'STX': 'blockstack',
    'INJ': 'injective-protocol',
    'SUI': 'sui',
    'TIA': 'celestia',
    'PENDLE': 'pendle',
    'ENA': 'ethena',
    'RUNE': 'thorchain',
    'FTM': 'fantom',
    'AAVE': 'aave',
    'MKR': 'maker',
    'SNX': 'synthetix-network-token',
    'GRT': 'the-graph',
    'SAND': 'the-sandbox',
    'MANA': 'decentraland',
    'AXS': 'axie-infinity',
    'THETA': 'theta-token',
    'XTZ': 'tezos',
    'EOS': 'eos',
    'HBAR': 'hedera-hashgraph',
    'QNT': 'quant-network',
    'EGLD': 'elrond-erd-2',
    'FLOW': 'flow',
    'IMX': 'immutable-x',
    'KAVA': 'kava',
    'ROSE': 'oasis-network',
    'ONE': 'harmony',
    'ZIL': 'zilliqa',
    'CELO': 'celo',
    'MINA': 'mina-protocol',
    'MNT': 'mantle'
};

// Interface pre AssetDefinition (zopakovaný tu, aby bol PriceService nezávislý/self-contained)
export interface AssetDefinition {
    id: string;
    symbol: string;
    name: string;
    type: 'CRYPTO' | 'STOCK';
    priceSource: {
        provider: 'COINGECKO' | 'CRYPTOCOMPARE' | 'MANUAL';
        coinGeckoId?: string;
        manualPrice?: number;
    };
}

export const PriceService = {
    // === Hromadné sťahovanie cien (Batch Fetching) ===
    // Aby sme nepreťažovali API (Rate Limiting) a aplikácia bola rýchla,
    // sťahujeme ceny pre viacero mincí naraz v jednom požiadavke.
    async getMultiplePricesInEUR(assets: AssetDefinition[]): Promise<Record<string, number>> {
        const results: Record<string, number> = {};
        const coinGeckoQueue: AssetDefinition[] = [];
        const cryptoCompareQueue: AssetDefinition[] = [];

        // 1. Rozdelenie aktív podľa zdroja
        for (const asset of assets) {
            // Manuálne ceny (nepotrebujú API)
            if (asset.priceSource.provider === 'MANUAL' && asset.priceSource.manualPrice) {
                results[asset.id] = asset.priceSource.manualPrice;
                continue;
            }

            // CoinGecko: Používame len ak je explicitne nastavené.
            // CoinGecko má prísnejšie limity na free API, preto ho šetríme.
            if (asset.priceSource.provider === 'COINGECKO') {
                coinGeckoQueue.push(asset);
            } else {
                cryptoCompareQueue.push(asset);
            }
        }

        // 2. Spracovanie CoinGecko Fronty (Batch)
        if (coinGeckoQueue.length > 0) {
            // Mapujeme ID mince -> zoznam aktív (pretože môžeme mať viac aktív s rovnakým coinId)
            const idToAssetMap = new Map<string, AssetDefinition[]>();
            const coinIds: string[] = [];

            for (const asset of coinGeckoQueue) {
                // Získame ID buď z nastavení aktíva alebo z našej mapy
                const coinId = asset.priceSource.coinGeckoId || COIN_ID_MAP[asset.symbol.toUpperCase()];
                if (coinId) {
                    if (!idToAssetMap.has(coinId)) {
                        idToAssetMap.set(coinId, []);
                        coinIds.push(coinId);
                    }
                    idToAssetMap.get(coinId)?.push(asset);
                } else {
                    // Ak nevieme nájsť ID, skúsime ako zálohu CryptoCompare
                    cryptoCompareQueue.push(asset);
                }
            }

            if (coinIds.length > 0) {
                console.log(`[PriceService] Hromadné sťahovanie z CoinGecko pre ${coinIds.length} mincí: ${coinIds.join(', ')}`);
                try {
                    const url = `https://api.coingecko.com/api/v3/simple/price?ids=${coinIds.join(',')}&vs_currencies=eur`;

                    // Používame CapacitorHttp namiesto fetch().
                    // CapacitorHttp obchádza CORS (Cross-Origin Resource Sharing) obmedzenia prehliadača,
                    // pretože požiadavka ide cez natívny kód Androidu/iOS, nie cez WebView.
                    const response = await CapacitorHttp.get({
                        url,
                        headers: { 'Accept': 'application/json' }
                    });

                    if (response.status === 200) {
                        const data = response.data;
                        for (const coinId of coinIds) {
                            const price = data[coinId]?.eur;
                            if (price !== undefined) {
                                // Priradíme cenu všetkým aktívam s týmto ID
                                const assetsForId = idToAssetMap.get(coinId) || [];
                                for (const asset of assetsForId) {
                                    results[asset.id] = price;
                                }
                            } else {
                                // Cena pre ID nebola nájdená v odpovedi
                                console.warn(`[PriceService] Cena nenájdená pre ${coinId} v hromadnej odpovedi`);

                                const assetsForId = idToAssetMap.get(coinId) || [];
                                for (const asset of assetsForId) {
                                    // Ak má aktívum explicitne nastavené ID, NEPOUŽIJEME fallback.
                                    // To zabraňuje chybám, kedy by sme stiahli cenu inej mince s rovnakým symbolom.
                                    if (asset.priceSource.coinGeckoId) {
                                        console.warn(`[PriceService] ${asset.symbol} zlyhal na CoinGecko (explicitné ID: ${asset.priceSource.coinGeckoId}), preskakujem CryptoCompare fallback`);
                                        // Tu by sme mohli uložiť chybu pre zobrazenie užívateľovi
                                        storeApiError('CoinGecko', coinId, `Cena nenájdená pre ${asset.symbol}`);
                                    } else {
                                        cryptoCompareQueue.push(asset);
                                    }
                                }
                            }
                        }
                    } else {
                        const errorMsg = `CoinGecko Batch Chyba ${response.status}: ${JSON.stringify(response.data)}`;
                        console.error(`[PriceService] ${errorMsg}`);
                        storeApiError('CoinGecko', 'BATCH', errorMsg);

                        // Fallback pre relevantné aktíva na CryptoCompare
                        for (const asset of coinGeckoQueue) {
                            if (!results[asset.id]) {
                                if (asset.priceSource.coinGeckoId) {
                                    console.warn(`[PriceService] ${asset.symbol} zlyhal (explicitné ID), preskakujem fallback`);
                                } else {
                                    cryptoCompareQueue.push(asset);
                                }
                            }
                        }
                    }
                } catch (e) {
                    const errorMsg = `CoinGecko Batch Výnimka: ${e}`;
                    console.error(`[PriceService] ${errorMsg}`);
                    storeApiError('CoinGecko', 'BATCH', errorMsg);

                    // Fallback pri výnimke
                    for (const asset of coinGeckoQueue) {
                        if (!results[asset.id]) {
                            if (asset.priceSource.coinGeckoId) {
                                // Skip
                            } else {
                                cryptoCompareQueue.push(asset);
                            }
                        }
                    }
                }
            }
        }

        // 3. Spracovanie CryptoCompare Fronty (Batch)
        // CryptoCompare je často spoľahlivejší a rýchlejší pre základné symboly (BTC, ETH...)
        // a nemá tak prísne limity.
        if (cryptoCompareQueue.length > 0) {
            // Filtrujeme aktíva, ktoré už (možno) majú cenu z predchádzajúceho kroku
            const validAssets = cryptoCompareQueue.filter(a => !results[a.id]);

            if (validAssets.length > 0) {
                const symbols = Array.from(new Set(validAssets.map(a => a.symbol.toUpperCase())));
                console.log(`[PriceService] Hromadné sťahovanie z CryptoCompare pre ${symbols.length} symbolov: ${symbols.join(', ')}`);

                try {
                    // CryptoCompare API endpoint pre viacero symbolov naraz
                    const url = `https://min-api.cryptocompare.com/data/pricemulti?fsyms=${symbols.join(',')}&tsyms=EUR`;
                    const response = await CapacitorHttp.get({
                        url,
                        headers: { 'Accept': 'application/json' }
                    });

                    if (response.status === 200) {
                        const data = response.data;
                        if (data.Response === 'Error') {
                            console.warn(`[PriceService] CryptoCompare Batch Chyba: ${data.Message}`);
                        } else {
                            for (const asset of validAssets) {
                                const sym = asset.symbol.toUpperCase();
                                if (data[sym]?.EUR !== undefined) {
                                    results[asset.id] = data[sym].EUR;
                                }
                            }
                        }
                    }
                } catch (e) {
                    console.error(`[PriceService] CryptoCompare Batch Výnimka:`, e);
                }
            }
        }

        return results;
    },

    // Hlavná metóda pre získanie ceny jedného aktíva
    async getPriceInEUR(asset: AssetDefinition): Promise<number> {
        // Manuálna cena
        if (asset.priceSource.provider === 'MANUAL' && asset.priceSource.manualPrice) {
            console.log(`[PriceService] Používam manuálnu cenu: €${asset.priceSource.manualPrice}`);
            return asset.priceSource.manualPrice;
        }

        // CoinGecko logika
        if (asset.priceSource.provider === 'COINGECKO') {
            const coinId = asset.priceSource.coinGeckoId || COIN_ID_MAP[asset.symbol.toUpperCase()];
            if (coinId) {
                // Skúsime CoinGecko s opakovaním (retry mechanizmus)
                for (let attempt = 1; attempt <= 3; attempt++) {
                    console.log(`[PriceService] CoinGecko pokus ${attempt}/3 pre ${asset.symbol}`);
                    const price = await this.getCoinGeckoPrice(coinId, 'eur');
                    if (price > 0) {
                        console.log(`[PriceService] ${asset.symbol} z CoinGecko (${coinId}): €${price}`);
                        return price;
                    }
                    // Čakáme 500ms pred ďalším pokusom
                    if (attempt < 3) {
                        await new Promise(resolve => setTimeout(resolve, 500));
                    }
                }

                if (asset.priceSource.coinGeckoId) {
                    console.error(`[PriceService] CoinGecko zlyhal pre ${asset.symbol} s ID ${asset.priceSource.coinGeckoId}, nepoužívam fallback`);
                    return 0;
                }
            }
        }

        // CryptoCompare (fallback alebo primárny zdroj)
        console.log(`[PriceService] Skúšam CryptoCompare pre ${asset.symbol}...`);
        return await this.getCryptoComparePrice(asset.symbol, 'EUR');
    },

    // Spätná kompatibilita - používané počas migrácie
    async getCryptoPriceInEUR(symbol: string, customCoinId?: string): Promise<number> {
        console.log(`[PriceService] Volaná legacy metóda pre ${symbol}`);

        const coinId = customCoinId || COIN_ID_MAP[symbol.toUpperCase()];

        if (coinId) {
            const price = await this.getCoinGeckoPrice(coinId, 'eur');
            if (price > 0) return price;
        }

        return await this.getCryptoComparePrice(symbol, 'EUR');
    },

    // === CoinGecko Simple Price API ===
    async getCoinGeckoPrice(coinId: string, currency: string = 'eur'): Promise<number> {
        try {
            const url = `https://api.coingecko.com/api/v3/simple/price?ids=${coinId}&vs_currencies=${currency}`;
            console.log(`[PriceService] Volám CoinGecko API: ${url}`);

            const response = await CapacitorHttp.get({
                url,
                headers: { 'Accept': 'application/json' }
            });

            console.log(`[PriceService] CoinGecko status odpovede: ${response.status}`);

            if (response.status !== 200) {
                const errorMsg = `CoinGecko API chyba ${response.status}: ${JSON.stringify(response.data)}`;
                console.warn(`[PriceService] ${errorMsg}`);
                storeApiError('CoinGecko', coinId, errorMsg);
                return 0;
            }

            const data = response.data;
            const price = data[coinId]?.[currency] || 0;
            return price;
        } catch (e) {
            const errorMsg = `CoinGecko fetch výnimka: ${e}`;
            console.error(`[PriceService] ${errorMsg}`);
            storeApiError('CoinGecko', coinId, errorMsg);
            return 0;
        }
    },

    // === CryptoCompare API (Fallback) ===
    async getCryptoComparePrice(symbol: string, targetCurrency: string = 'EUR'): Promise<number> {
        try {
            // Tu používame štandardný fetch, pretože min-api má zvyčajne povolené CORS
            const response = await fetch(
                `https://min-api.cryptocompare.com/data/price?fsym=${symbol.toUpperCase()}&tsyms=${targetCurrency}`,
                {
                    headers: { 'Accept': 'application/json' },
                    mode: 'cors'
                }
            );

            if (!response.ok) {
                console.error(`[PriceService] CryptoCompare API chyba: ${response.status}`);
                return 0;
            }

            const data = await response.json();

            if (data.Response === 'Error') {
                console.warn(`[PriceService] CryptoCompare chyba: ${data.Message}`);
                return 0;
            }

            const price = data[targetCurrency] || 0;
            console.log(`[PriceService] ${symbol} z CryptoCompare: ${targetCurrency}${price}`);
            return price;
        } catch (e) {
            console.error(`[PriceService] CryptoCompare zlyhal pre ${symbol}:`, e);
            return 0;
        }
    },

    // === Výmenný kurz (Exchange Rate API) ===
    // Používa sa pri pridávaní transakcie v inej mene (napr. USD) na prepočet do EUR.
    async getExchangeRate(fromCurrency: string, toCurrency: string = 'EUR'): Promise<number> {
        if (fromCurrency === toCurrency) return 1;

        try {
            console.log(`[PriceService] Sťahujem kurz ${fromCurrency} -> ${toCurrency}...`);
            const response = await fetch(
                `https://api.frankfurter.app/latest?from=${fromCurrency}&to=${toCurrency}`,
                { mode: 'cors' }
            );

            if (!response.ok) {
                console.error(`[PriceService] Frankfurter API chyba: ${response.status}`);
                return 1;
            }

            const data = await response.json();
            const rate = data.rates[toCurrency] || 1;
            console.log(`[PriceService] Kurz ${fromCurrency}/${toCurrency}: ${rate}`);
            return rate;
        } catch (e) {
            console.error(`[PriceService] Nepodarilo sa stiahnuť kurz:`, e);
            return 1;
        }
    }
};

// Pomocná funkcia na ukladanie chýb pre debugovanie (ak by existoval DebugPanel)
function storeApiError(api: string, coinId: string, error: string) {
    if (!(window as any).__apiErrors) (window as any).__apiErrors = [];
    (window as any).__apiErrors.push({
        timestamp: new Date().toISOString(),
        api,
        coinId,
        error
    });
}

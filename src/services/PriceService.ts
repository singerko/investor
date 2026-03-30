import { CapacitorHttp } from '@capacitor/core';
import { DebugLogService } from './DebugLogService';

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
        provider: 'COINGECKO' | 'CRYPTOCOMPARE' | 'MANUAL' | 'YAHOO';
        coinGeckoId?: string;
        manualPrice?: number;
        isin?: string;
        yahooSymbol?: string;
    };
}

// Cache pre ISIN -> Yahoo Finance ticker symbol (aby sme neopakovali API volania)
const isinToYahooSymbolCache: Map<string, string> = new Map();
const isinToYahooQuoteCache: Map<string, { yahooSymbol: string; displaySymbol: string; name: string }> = new Map();

// === Yahoo Finance Crumb (vyžadované od 2024) ===
// Yahoo Finance API vyžaduje crumb token + cookies pre autorizáciu.
// Postup: 1) navštíviť finance.yahoo.com (uloží cookies), 2) získať crumb token.
let yahooCrumb: string | null = null;
let yahooCrumbFetchedAt: number = 0;
const CRUMB_TTL_MS = 60 * 60 * 1000; // 1 hodina
let yahooCrumbFailedAt: number = 0;
const CRUMB_FAILURE_TTL_MS = 15 * 60 * 1000; // 15 min cooldown po 401/failed crumb
const FX_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hodín
const recentPriceRequests: string[] = [];
const FX_CACHE_KEY = 'investor_fx_rates_cache_v1';

type FxCacheEntry = {
    timestamp: number;
    rates: Record<string, number>;
};

function trackPriceRequest(url: string) {
    recentPriceRequests.push(url);
    if (recentPriceRequests.length > 20) {
        recentPriceRequests.splice(0, recentPriceRequests.length - 20);
    }
}

function logPriceRequest(source: string, url: string, ok: boolean, detail: string) {
    DebugLogService.add({
        level: ok ? 'info' : 'error',
        source,
        message: `${ok ? 'OK' : 'ERROR'} ${detail}`,
        context: url,
    });
}

async function trackedCapacitorGet(options: Parameters<typeof CapacitorHttp.get>[0]) {
    trackPriceRequest(options.url);
    try {
        const response = await CapacitorHttp.get(options);
        logPriceRequest('HTTP', options.url, response.status >= 200 && response.status < 300, `status=${response.status}`);
        return response;
    } catch (e) {
        logPriceRequest('HTTP', options.url, false, e instanceof Error ? e.message : String(e));
        throw e;
    }
}

async function trackedFetch(input: RequestInfo | URL, init?: RequestInit) {
    const url = String(input);
    trackPriceRequest(url);
    try {
        const response = await fetch(input, init);
        logPriceRequest('HTTP', url, response.ok, `status=${response.status}`);
        return response;
    } catch (e) {
        logPriceRequest('HTTP', url, false, e instanceof Error ? e.message : String(e));
        throw e;
    }
}

function loadFxCache(): Record<string, FxCacheEntry> {
    try {
        const raw = localStorage.getItem(FX_CACHE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
        return {};
    }
}

function saveFxCache(cache: Record<string, FxCacheEntry>) {
    try {
        localStorage.setItem(FX_CACHE_KEY, JSON.stringify(cache));
    } catch (e) {
        console.error('[PriceService] Nepodarilo sa uložiť FX cache:', e);
    }
}

function makeFxCacheKey(baseCurrency: string, targetCurrencies: string[]): string {
    return `${baseCurrency}->${[...targetCurrencies].sort().join(',')}`;
}

async function ensureYahooCrumb(): Promise<string | null> {
    const now = Date.now();
    if (yahooCrumb && (now - yahooCrumbFetchedAt) < CRUMB_TTL_MS) {
        return yahooCrumb;
    }
    if (yahooCrumbFailedAt && (now - yahooCrumbFailedAt) < CRUMB_FAILURE_TTL_MS) {
        return null;
    }

    try {
        // Krok 1: Navštíviť Yahoo Finance — tým sa nastaví cookie session
        await trackedCapacitorGet({
            url: 'https://finance.yahoo.com/',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.5'
            }
        });

        // Krok 2: Získať crumb token (vyžaduje cookies z kroku 1)
        for (const server of ['query2', 'query1']) {
            const crumbResponse = await trackedCapacitorGet({
                url: `https://${server}.finance.yahoo.com/v1/test/getcrumb`,
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                    'Accept': 'text/plain,application/json,*/*'
                }
            });

            if (crumbResponse.status === 200 && crumbResponse.data) {
                const crumb = typeof crumbResponse.data === 'string'
                    ? crumbResponse.data.trim()
                    : String(crumbResponse.data);
                if (crumb && crumb !== 'null' && crumb.length > 0) {
                    yahooCrumb = crumb;
                    yahooCrumbFetchedAt = now;
                    yahooCrumbFailedAt = 0;
                    console.log(`[PriceService] Yahoo crumb získaný (${server}): ${crumb}`);
                    return crumb;
                }
            }
        }
    } catch (e) {
        console.error('[PriceService] Nepodarilo sa získať Yahoo crumb:', e);
    }
    yahooCrumbFailedAt = now;
    console.warn('[PriceService] Yahoo crumb nedostupný, pokračujem bez neho');
    return null;
}

// Preferované typy cenných papierov pri vyhľadávaní (v poradí priorit)
const PREFERRED_QUOTE_TYPES = ['ETF', 'EQUITY', 'MUTUALFUND', 'INDEX'];

async function searchYahooQuoteByISIN(isin: string): Promise<{ yahooSymbol: string; displaySymbol: string; name: string } | null> {
    if (isinToYahooQuoteCache.has(isin)) {
        return isinToYahooQuoteCache.get(isin)!;
    }
    if (isinToYahooSymbolCache.has(isin)) {
        const yahooSymbol = isinToYahooSymbolCache.get(isin)!;
        return {
            yahooSymbol,
            displaySymbol: yahooSymbol,
            name: yahooSymbol
        };
    }

    const crumb = await ensureYahooCrumb();
    const crumbParam = crumb ? `&crumb=${encodeURIComponent(crumb)}` : '';

    // Skúsime oba Yahoo Finance servery (query1 aj query2)
    for (const server of ['query1', 'query2']) {
        try {
            const url = `https://${server}.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(isin)}&quotesCount=10&newsCount=0&enableFuzzyQuery=false&lang=en-US&region=US${crumbParam}`;
            const response = await trackedCapacitorGet({
                url,
                headers: {
                    'Accept': 'application/json',
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                }
            });

            if (response.status === 200) {
                const quotes: any[] = response.data?.quotes || [];
                if (quotes.length === 0) continue;

                // Preferujeme ETF/EQUITY pred ostatnými typmi
                const sorted = [...quotes].sort((a, b) => {
                    const ai = PREFERRED_QUOTE_TYPES.indexOf(a.quoteType || '');
                    const bi = PREFERRED_QUOTE_TYPES.indexOf(b.quoteType || '');
                    const aScore = ai === -1 ? 999 : ai;
                    const bScore = bi === -1 ? 999 : bi;
                    return aScore - bScore;
                });

                const best = sorted[0];
                if (best?.symbol) {
                    const resolved = {
                        yahooSymbol: String(best.symbol).toUpperCase(),
                        displaySymbol: String(best.symbol).toUpperCase(),
                        name: String(best.longname || best.shortname || best.symbol).trim()
                    };
                    isinToYahooSymbolCache.set(isin, resolved.yahooSymbol);
                    isinToYahooQuoteCache.set(isin, resolved);
                    console.log(`[PriceService] ISIN ${isin} -> Yahoo (${server}): ${resolved.yahooSymbol} [${best.quoteType}]`);
                    return resolved;
                }
            } else {
                console.warn(`[PriceService] Yahoo ${server} search vráti status ${response.status} pre ISIN ${isin}`);
            }
        } catch (e) {
            console.warn(`[PriceService] Yahoo ${server} ISIN vyhľadávanie zlyhalo pre ${isin}:`, e);
        }
    }

    console.warn(`[PriceService] Yahoo ISIN vyhľadávanie neuspelo pre ${isin} na žiadnom serveri`);
    return null;
}

async function searchYahooSymbolByISIN(isin: string): Promise<string | null> {
    const quote = await searchYahooQuoteByISIN(isin);
    return quote?.yahooSymbol ?? null;
}

// === Boerse Frankfurt fallback ===
// Priama EUR cena podľa ISIN bez potreby Yahoo tickera.
// Skúšame XETR (Xetra) a XFRA (Frankfurt) burzu.
async function tryBoerseFrankfurt(isin: string): Promise<number> {
    for (const mic of ['XETR', 'XFRA']) {
        try {
            const url = `https://api.boerse-frankfurt.de/v1/data/quote_box/single?isin=${isin}&mic=${mic}`;
            const response = await trackedCapacitorGet({
                url,
                headers: {
                    'Accept': 'application/json',
                    'User-Agent': 'Mozilla/5.0',
                    'Origin': 'https://www.boerse-frankfurt.de',
                    'Referer': 'https://www.boerse-frankfurt.de/'
                }
            });

            if (response.status === 200) {
                const d = response.data;
                console.log(`[PriceService] Boerse Frankfurt (${mic}) odpoveď pre ${isin}:`, JSON.stringify(d).substring(0, 300));
                // Skúšame rôzne možné názvy polí
                const lastPrice = d?.lastPrice ?? d?.close ?? d?.price ?? d?.currentPrice
                    ?? d?.data?.lastPrice ?? d?.data?.close ?? d?.data?.price;
                if (lastPrice && lastPrice > 0) {
                    console.log(`[PriceService] Boerse Frankfurt (${mic}) cena pre ${isin}: €${lastPrice}`);
                    return lastPrice;
                }
                console.warn(`[PriceService] Boerse Frankfurt (${mic}) nenašlo cenu v odpovedi pre ${isin}`);
            } else {
                console.warn(`[PriceService] Boerse Frankfurt ${mic} status ${response.status} pre ${isin}`);
            }
        } catch (e) {
            console.warn(`[PriceService] Boerse Frankfurt ${mic} zlyhalo pre ${isin}:`, e);
        }
    }
    return 0;
}

async function fetchYahooQuotes(symbols: string[]): Promise<Record<string, { price: number; currency: string }>> {
    const results: Record<string, { price: number; currency: string }> = {};
    if (symbols.length === 0) return results;

    const crumb = await ensureYahooCrumb();
    const crumbParam = crumb ? `&crumb=${encodeURIComponent(crumb)}` : '';

    for (const server of ['query1', 'query2']) {
        try {
            const url = `https://${server}.finance.yahoo.com/v7/finance/quote?symbols=${symbols.join(',')}&fields=regularMarketPrice,currency${crumbParam}`;
            const response = await trackedCapacitorGet({
                url,
                headers: {
                    'Accept': 'application/json',
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                }
            });

            if (response.status === 200) {
                const quotes = response.data?.quoteResponse?.result as any[];
                if (quotes && quotes.length > 0) {
                    for (const q of quotes) {
                        if (q.regularMarketPrice !== undefined) {
                            results[q.symbol] = { price: q.regularMarketPrice, currency: q.currency || 'USD' };
                        }
                    }
                    console.log(`[PriceService] Yahoo quotes (${server}) úspešné pre: ${Object.keys(results).join(', ')}`);
                    return results;
                }
            } else {
                console.warn(`[PriceService] Yahoo quotes ${server} status ${response.status}`);
            }
        } catch (e) {
            console.warn(`[PriceService] Yahoo batch fetch (${server}) zlyhalo:`, e);
        }
    }

    // Fallback: skúsiť v8 chart API pre každý symbol individuálne, ale paralelne
    const missingSymbols = symbols.filter(symbol => !results[symbol]);
    await Promise.all(missingSymbols.map(async symbol => {
        try {
            const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d`;
            const response = await trackedCapacitorGet({
                url,
                headers: {
                    'Accept': 'application/json',
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                }
            });
            if (response.status === 200) {
                const meta = response.data?.chart?.result?.[0]?.meta;
                if (meta?.regularMarketPrice) {
                    results[symbol] = { price: meta.regularMarketPrice, currency: meta.currency || 'USD' };
                    console.log(`[PriceService] Yahoo v8 chart cena pre ${symbol}: ${meta.regularMarketPrice} ${meta.currency}`);
                }
            }
        } catch (e) {
            console.warn(`[PriceService] Yahoo v8 chart zlyhalo pre ${symbol}:`, e);
        }
    }));

    return results;
}

export const PriceService = {
    async lookupStockByISIN(isin: string): Promise<{ yahooSymbol: string; symbol: string; name: string } | null> {
        const normalizedIsin = isin.trim().toUpperCase();
        if (!normalizedIsin) return null;
        const quote = await searchYahooQuoteByISIN(normalizedIsin);
        if (!quote) return null;
        return {
            yahooSymbol: quote.yahooSymbol,
            symbol: quote.displaySymbol,
            name: quote.name,
        };
    },

    resetRecentRequestTrace(): void {
        recentPriceRequests.length = 0;
    },

    getRecentRequestTrace(): string[] {
        return [...recentPriceRequests];
    },

    // === Hromadné sťahovanie cien (Batch Fetching) ===
    // Aby sme nepreťažovali API (Rate Limiting) a aplikácia bola rýchla,
    // sťahujeme ceny pre viacero mincí naraz v jednom požiadavke.
    async getMultiplePricesInEUR(assets: AssetDefinition[]): Promise<Record<string, number>> {
        const results: Record<string, number> = {};
        const coinGeckoQueue: AssetDefinition[] = [];
        const cryptoCompareQueue: AssetDefinition[] = [];
        const yahooQueue: AssetDefinition[] = [];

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
            } else if (asset.priceSource.provider === 'YAHOO') {
                yahooQueue.push(asset);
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
                    const response = await trackedCapacitorGet({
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
                    const response = await trackedCapacitorGet({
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

        // 4. Spracovanie Yahoo Finance fronty (Akcie cez ISIN)
        if (yahooQueue.length > 0) {
            const assetsWithoutPrice = yahooQueue.filter(a => !results[a.id]);

            // Krok 1: Získať Yahoo ticker symbol (priamo zadaný alebo cez ISIN vyhľadávanie)
            const assetToYahooSymbol = new Map<string, string>(); // assetId -> yahooSymbol
            const resolvedSymbols = await Promise.all(assetsWithoutPrice.map(async asset => {
                if (asset.priceSource.yahooSymbol) {
                    return [asset.id, asset.priceSource.yahooSymbol.toUpperCase()] as const;
                }

                const isin = asset.priceSource.isin;
                if (isin) {
                    const yahooSym = await searchYahooSymbolByISIN(isin);
                    if (yahooSym) {
                        return [asset.id, yahooSym] as const;
                    }
                    console.warn(`[PriceService] Yahoo ISIN lookup neúspešný pre ${isin}, použije sa Boerse Frankfurt fallback`);
                    return [asset.id, null] as const;
                }

                // Fallback na samotný symbol aktíva.
                return [asset.id, asset.symbol.toUpperCase()] as const;
            }));

            for (const [assetId, yahooSymbol] of resolvedSymbols) {
                if (yahooSymbol) {
                    assetToYahooSymbol.set(assetId, yahooSymbol);
                }
            }

            // Krok 2: Hromadné stiahnutie cien z Yahoo Finance
            const uniqueSymbols = Array.from(new Set(assetToYahooSymbol.values()));
            if (uniqueSymbols.length > 0) {
                console.log(`[PriceService] Yahoo Finance: sťahujem ceny pre ${uniqueSymbols.join(', ')}`);
                const yahooQuotes = await fetchYahooQuotes(uniqueSymbols);

                // Krok 3: Konverzia na EUR a uloženie výsledkov
                const eurRateCache: Record<string, number> = {};
                for (const [assetId, yahooSym] of assetToYahooSymbol) {
                    const quote = yahooQuotes[yahooSym];
                    if (quote) {
                        let priceInEur = quote.price;
                        if (quote.currency !== 'EUR') {
                            if (!eurRateCache[quote.currency]) {
                                eurRateCache[quote.currency] = await PriceService.getExchangeRate(quote.currency, 'EUR');
                            }
                            priceInEur = quote.price * eurRateCache[quote.currency];
                        }
                        results[assetId] = priceInEur;
                        console.log(`[PriceService] Yahoo cena pre ${yahooSym}: ${quote.price} ${quote.currency} = €${priceInEur.toFixed(4)}`);
                    }
                }
            }

            // Krok 4: Boerse Frankfurt fallback pre aktíva, ktoré stále nemajú cenu
            // (Yahoo ISIN lookup aj priamy ticker zlyhali)
            const stillMissing = assetsWithoutPrice.filter(a => !results[a.id] && a.priceSource.isin);
            if (stillMissing.length > 0) {
                console.log(`[PriceService] Boerse Frankfurt fallback pre ${stillMissing.length} aktív bez ceny...`);
                for (const asset of stillMissing) {
                    const bfPrice = await tryBoerseFrankfurt(asset.priceSource.isin!);
                    if (bfPrice > 0) {
                        results[asset.id] = bfPrice;
                        console.log(`[PriceService] Boerse Frankfurt cena pre ${asset.symbol} (${asset.priceSource.isin}): €${bfPrice}`);
                    } else {
                        console.error(`[PriceService] Všetky zdroje ceny zlyhali pre ${asset.symbol} (ISIN: ${asset.priceSource.isin})`);
                        storeApiError('YAHOO+BF', asset.priceSource.isin!, `Žiadny zdroj ceny nefungoval pre ${asset.symbol}`);
                    }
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

        // Yahoo Finance (pre akcie — priamy ticker alebo ISIN lookup)
        if (asset.priceSource.provider === 'YAHOO') {
            const yahooSym = asset.priceSource.yahooSymbol?.toUpperCase()
                ?? (asset.priceSource.isin ? await searchYahooSymbolByISIN(asset.priceSource.isin) : asset.symbol.toUpperCase());

            if (yahooSym) {
                const quotes = await fetchYahooQuotes([yahooSym]);
                const quote = quotes[yahooSym];
                if (quote) {
                    let priceInEur = quote.price;
                    if (quote.currency !== 'EUR') {
                        const rate = await this.getExchangeRate(quote.currency, 'EUR');
                        priceInEur = quote.price * rate;
                    }
                    return priceInEur;
                }
            }

            // Fallback: Boerse Frankfurt (priama EUR cena podľa ISIN)
            if (asset.priceSource.isin) {
                console.warn(`[PriceService] Yahoo zlyhalo pre ${asset.symbol}, skúšam Boerse Frankfurt...`);
                const bfPrice = await tryBoerseFrankfurt(asset.priceSource.isin);
                if (bfPrice > 0) return bfPrice;
            }

            return 0;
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

            const response = await trackedCapacitorGet({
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
            const response = await trackedFetch(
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

    async getExchangeRates(baseCurrency: string, targetCurrencies: string[]): Promise<Record<string, number>> {
        const normalizedBase = baseCurrency.toUpperCase();
        const normalizedTargets = Array.from(new Set(
            targetCurrencies
                .map(currency => currency.toUpperCase())
                .filter(currency => currency && currency !== normalizedBase)
        ));

        if (normalizedTargets.length === 0) return {};

        const cacheKey = makeFxCacheKey(normalizedBase, normalizedTargets);
        const cache = loadFxCache();
        const cachedEntry = cache[cacheKey];
        if (cachedEntry && (Date.now() - cachedEntry.timestamp) < FX_CACHE_TTL_MS) {
            console.log(`[PriceService] Používam FX cache pre ${cacheKey}`);
            return cachedEntry.rates;
        }

        try {
            const allNeeded = Array.from(new Set([normalizedBase, ...normalizedTargets].filter(currency => currency !== 'EUR')));
            const url = `https://api.frankfurter.dev/v1/latest?base=EUR&symbols=${allNeeded.join(',')}`;
            console.log(`[PriceService] Sťahujem batch kurzy cez Frankfurter: ${url}`);
            const response = await trackedFetch(url, { mode: 'cors' });

            if (!response.ok) {
                console.error(`[PriceService] Frankfurter API chyba: ${response.status}`);
                return Object.fromEntries(normalizedTargets.map(currency => [currency, 1]));
            }

            const data = await response.json();
            const eurBaseRates: Record<string, number> = { EUR: 1, ...(data.rates || {}) };
            const basePerEur = eurBaseRates[normalizedBase] || (normalizedBase === 'EUR' ? 1 : 0);
            if (!basePerEur) {
                return Object.fromEntries(normalizedTargets.map(currency => [currency, 1]));
            }

            const computedRates = Object.fromEntries(normalizedTargets.map(currency => {
                const targetPerEur = eurBaseRates[currency] || (currency === 'EUR' ? 1 : 0);
                const rate = targetPerEur / basePerEur;
                return [currency, rate || 1];
            }));
            cache[cacheKey] = {
                timestamp: Date.now(),
                rates: computedRates
            };
            saveFxCache(cache);
            return computedRates;
        } catch (e) {
            console.error(`[PriceService] Nepodarilo sa stiahnuť batch kurzy:`, e);
            return Object.fromEntries(normalizedTargets.map(currency => [currency, 1]));
        }
    },

    // === Výmenný kurz (Exchange Rate API) ===
    // Používa sa pri pridávaní transakcie v inej mene (napr. USD) na prepočet do EUR.
    async getExchangeRate(fromCurrency: string, toCurrency: string = 'EUR'): Promise<number> {
        if (fromCurrency === toCurrency) return 1;
        const rates = await this.getExchangeRates(fromCurrency, [toCurrency]);
        const rate = rates[toCurrency.toUpperCase()] || 1;
        console.log(`[PriceService] Kurz ${fromCurrency}/${toCurrency}: ${rate}`);
        return rate;
    }
};

// Pomocná funkcia na ukladanie chýb pre debugovanie (ak by existoval DebugPanel)
function storeApiError(api: string, coinId: string, error: string) {
    const recentUrls = PriceService.getRecentRequestTrace().join(' | ');
    DebugLogService.add({
        level: 'error',
        source: api,
        message: error,
        context: recentUrls ? `${coinId}\nurls=${recentUrls}` : coinId,
    });
    if (!(window as any).__apiErrors) (window as any).__apiErrors = [];
    (window as any).__apiErrors.push({
        timestamp: new Date().toISOString(),
        api,
        coinId,
        error
    });
}

import type { AssetDefinition } from '../services/PriceService';

const STORAGE_KEY = 'investor_last_known_prices';

export type LastKnownPriceMap = Record<string, number>;

export const getAssetPriceStorageKeys = (asset: AssetDefinition): string[] => {
    const keys = [`asset:${asset.id}`];

    if (asset.priceSource.provider === 'COINGECKO') {
        keys.push(`logical:coingecko:${asset.priceSource.coinGeckoId || asset.symbol.toUpperCase()}`);
    } else if (asset.priceSource.provider === 'YAHOO') {
        keys.push(`logical:yahoo:${asset.priceSource.yahooSymbol?.toUpperCase() || asset.priceSource.isin || asset.symbol.toUpperCase()}`);
    } else if (asset.priceSource.provider === 'CRYPTOCOMPARE') {
        keys.push(`logical:cryptocompare:${asset.symbol.toUpperCase()}`);
    } else {
        keys.push(`logical:manual:${asset.symbol.toUpperCase()}`);
    }

    return keys;
};

export const loadLastKnownPrices = (): LastKnownPriceMap => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const validEntries: Array<[string, number]> = Object.entries(parsed).flatMap(([key, value]) =>
            typeof value === 'number' && value > 0 ? [[key, value]] : []
        );
        return Object.fromEntries(validEntries) as LastKnownPriceMap;
    } catch {
        return {};
    }
};

export const mergeLastKnownPrices = (
    previous: LastKnownPriceMap,
    assets: AssetDefinition[],
    incoming: Record<string, number>
): LastKnownPriceMap => {
    const merged = { ...previous };
    for (const asset of assets) {
        const price = incoming[asset.id];
        if (price > 0) {
            for (const key of getAssetPriceStorageKeys(asset)) {
                merged[key] = price;
            }
        }
    }
    return merged;
};

export const getLastKnownPrice = (prices: LastKnownPriceMap, asset: AssetDefinition): number => {
    for (const key of getAssetPriceStorageKeys(asset)) {
        const price = prices[key];
        if (price && price > 0) {
            return price;
        }
    }
    return 0;
};

export const saveLastKnownPrices = (prices: LastKnownPriceMap): void => {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(prices));
    } catch (e) {
        console.error('[lastKnownPrices] Failed to save prices:', e);
    }
};

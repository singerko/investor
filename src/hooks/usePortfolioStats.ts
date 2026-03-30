import { useRef, useState, useMemo } from 'react';
import type { AssetDefinition as StoreAssetDefinition } from '../store/AssetContext';
import { useAssetStore } from '../store/AssetContext';
import { PriceService, type AssetDefinition } from '../services/PriceService';
import { DebugLogService } from '../services/DebugLogService';
import { PriceHistoryService } from '../services/PriceHistoryService';
import { getLastKnownPrice, loadLastKnownPrices, mergeLastKnownPrices, saveLastKnownPrices } from '../utils/lastKnownPrices';
import { markPriceSyncSuccessfulNow, wasPriceSyncSuccessfulToday } from '../utils/priceSyncMeta';

export interface AssetStat {
    symbol: string;
    type: 'CRYPTO' | 'STOCK';
    amount: number;
    avgBuyPrice: number; // EUR
    currentPrice: number; // EUR
    currentValue: number; // EUR
    priceStatus: 'fresh' | 'stale' | 'estimated';
    profit: number; // EUR
    profitPercent: number; // %
    oldestBuyDate: string | null; // ISO dátum najstaršieho aktívneho nákupu
}

const PRICE_SYNC_TIMEOUT_MS = 5000;

const withTimeout = async <T,>(promise: Promise<T>, timeoutMs: number, errorMessage: string): Promise<T> => {
    let timeoutId: number | undefined;
    try {
        return await Promise.race([
            promise,
            new Promise<T>((_, reject) => {
                timeoutId = window.setTimeout(() => reject(new Error(errorMessage)), timeoutMs);
            })
        ]);
    } finally {
        if (timeoutId !== undefined) {
            window.clearTimeout(timeoutId);
        }
    }
};

export const usePortfolioStats = () => {
    const { transactions, getAssetById } = useAssetStore();
    const [prices, setPrices] = useState<Record<string, number>>(() => loadLastKnownPrices());
    const [loading, setLoading] = useState(false);
    const refreshInFlightRef = useRef<Promise<void> | null>(null);

    // 1. Identify all held assets
    const heldAssets = useMemo(() => {
        const assetIds = new Set<string>();
        transactions.forEach(t => {
            if (t.type === 'BUY' && (t.remainingAmount || 0) > 0) {
                assetIds.add(t.assetId);
            }
        });
        return Array.from(assetIds);
    }, [transactions]);

    // 2. Fetch Prices function (exposed for manual refresh)
    const fetchPrices = async (showLoading = true) => {
        if (refreshInFlightRef.current) {
            return refreshInFlightRef.current;
        }

        const run = async () => {
        if (heldAssets.length === 0) {
            setLoading(false);
            return;
        }

        if (showLoading) {
            setLoading(true);
        }
        console.log('[usePortfolioStats] Fetching prices for assets:', heldAssets);
        PriceService.resetRecentRequestTrace();

        try {
            // Convert assetIds to AssetDefinition objects
            const assetsToFetch: AssetDefinition[] = [];
            for (const assetId of heldAssets) {
                const asset = getAssetById(assetId);
                if (asset) {
                    assetsToFetch.push(asset);
                } else {
                    console.warn(`[usePortfolioStats] Asset not found for ID: ${assetId}`);
                }
            }

            if (assetsToFetch.length > 0) {
                console.log(`[usePortfolioStats] Batch fetching prices for ${assetsToFetch.length} assets`);
                const newPrices = await withTimeout(
                    PriceService.getMultiplePricesInEUR(assetsToFetch),
                    PRICE_SYNC_TIMEOUT_MS,
                    `Price sync timeout after ${PRICE_SYNC_TIMEOUT_MS}ms`
                );
                console.log('[usePortfolioStats] All prices fetched:', newPrices);
                for (const asset of assetsToFetch) {
                    if ((newPrices[asset.id] ?? 0) <= 0) {
                        DebugLogService.add({
                            level: 'warn',
                            source: 'PriceSync',
                            message: `Nepodarilo sa získať novú cenu pre ${asset.symbol}. Používam poslednú známu cenu.`,
                            context: `provider=${asset.priceSource.provider}${asset.priceSource.isin ? `, isin=${asset.priceSource.isin}` : ''}${asset.priceSource.yahooSymbol ? `, yahoo=${asset.priceSource.yahooSymbol}` : ''}`,
                        });
                    }
                }
                setPrices(prev => {
                    // Ak nová cena chýba alebo je 0, ponecháme poslednú známu úspešnú cenu.
                    const merged = mergeLastKnownPrices(prev, assetsToFetch, newPrices);
                    saveLastKnownPrices(merged);
                    return merged;
                });

                if (Object.values(newPrices).some(price => price > 0)) {
                    markPriceSyncSuccessfulNow();
                }

                // Store in window for debug panel
                (window as any).__debugPrices = newPrices;
            }
        } catch (e) {
            console.error('[usePortfolioStats] Error fetching prices:', e);
            DebugLogService.add({
                level: 'error',
                source: 'PriceSync',
                message: e instanceof Error
                    ? `Synchronizácia cien zlyhala: ${e.message}`
                    : 'Synchronizácia cien zlyhala z neznámeho dôvodu.',
                context: [
                    `assets=${assetsToFetchSummary(heldAssets, getAssetById)}`,
                    `urls=${PriceService.getRecentRequestTrace().join(' | ') || 'none'}`
                ].join('\n'),
            });
        } finally {
            if (showLoading) {
                setLoading(false);
            }
            refreshInFlightRef.current = null;
        }
        };

        const promise = run();
        refreshInFlightRef.current = promise;
        return promise;
    };

    // 3. Calculate Stats
    const stats = useMemo(() => {
        let totalValue = 0;
        let totalCost = 0;
        const assetStats: AssetStat[] = [];
        const snapshots = PriceHistoryService.getSnapshots();
        const syncedToday = wasPriceSyncSuccessfulToday();

        const getBestAvailablePrice = (asset: StoreAssetDefinition, fallbackPrice: number): { price: number; status: AssetStat['priceStatus'] } => {
            const cached = getLastKnownPrice(prices, asset);
            if (cached > 0) {
                return { price: cached, status: syncedToday ? 'fresh' : 'stale' };
            }

            for (let i = snapshots.length - 1; i >= 0; i--) {
                const snapshotPrice = PriceHistoryService.getSnapshotPrice(snapshots[i], asset);
                if (snapshotPrice && snapshotPrice > 0) {
                    return { price: snapshotPrice, status: 'stale' };
                }
            }

            return { price: fallbackPrice, status: 'estimated' };
        };

        for (const assetId of heldAssets) {
            const asset = getAssetById(assetId);
            if (!asset) continue;

            const relevantBuys = transactions.filter(
                t => t.type === 'BUY' && t.assetId === assetId && (t.remainingAmount || 0) > 0
            );

            const totalAmount = relevantBuys.reduce((sum, t) => sum + (t.remainingAmount || 0), 0);
            if (totalAmount === 0) continue;

            // Weighted Avg Buy Price (EUR)
            const totalCostForAsset = relevantBuys.reduce(
                (sum, t) => sum + ((t.remainingAmount || 0) * t.eurPricePerUnit),
                0
            );
            const avgBuyPrice = totalCostForAsset / totalAmount;

            const { price: currentPrice, status: priceStatus } = getBestAvailablePrice(asset, avgBuyPrice);
            const currentValue = totalAmount * currentPrice;

            const profit = currentValue - totalCostForAsset;
            const profitPercent = totalCostForAsset > 0 ? (profit / totalCostForAsset) * 100 : 0;

            // Najstarší aktívny nákup (pre výpočet doby v pozícii / časový test)
            const oldestBuyDate = relevantBuys.length > 0
                ? relevantBuys.reduce((oldest, t) =>
                    new Date(t.date) < new Date(oldest) ? t.date : oldest,
                    relevantBuys[0].date
                )
                : null;

            assetStats.push({
                symbol: asset.symbol,
                type: asset.type,
                amount: totalAmount,
                avgBuyPrice,
                currentPrice,
                currentValue,
                priceStatus,
                profit,
                profitPercent,
                oldestBuyDate
            });

            totalValue += currentValue;
            totalCost += totalCostForAsset;
        }

        return {
            totalValue,
            totalCost,
            totalProfit: totalValue - totalCost,
            totalProfitPercent: totalCost > 0 ? ((totalValue - totalCost) / totalCost) * 100 : 0,
            assets: assetStats
        };
    }, [transactions, heldAssets, prices, getAssetById]);

    return { ...stats, loading, refresh: () => fetchPrices(true) };
};

function assetsToFetchSummary(
    assetIds: string[],
    getAssetById: (id: string) => StoreAssetDefinition | undefined
): string {
    return assetIds.map(assetId => {
        const asset = getAssetById(assetId);
        if (!asset) return 'unknown-asset';
        return `${asset.symbol}${asset.priceSource.isin ? ` [ISIN:${asset.priceSource.isin}]` : ''}${asset.priceSource.yahooSymbol ? ` [Yahoo:${asset.priceSource.yahooSymbol}]` : ''}`;
    }).join(', ');
}

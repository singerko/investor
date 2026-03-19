import { useState, useEffect, useMemo } from 'react';
import { useAssetStore } from '../store/AssetContext';
import { PriceService, type AssetDefinition } from '../services/PriceService';

export interface AssetStat {
    symbol: string;
    type: 'CRYPTO' | 'STOCK';
    amount: number;
    avgBuyPrice: number; // EUR
    currentPrice: number; // EUR
    currentValue: number; // EUR
    profit: number; // EUR
    profitPercent: number; // %
    oldestBuyDate: string | null; // ISO dátum najstaršieho aktívneho nákupu
}

export const usePortfolioStats = () => {
    const { transactions, getAssetById } = useAssetStore();
    const [prices, setPrices] = useState<Record<string, number>>({});
    const [loading, setLoading] = useState(false);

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
    const fetchPrices = async () => {
        if (heldAssets.length === 0) {
            setLoading(false);
            return;
        }

        setLoading(true);
        console.log('[usePortfolioStats] Fetching prices for assets:', heldAssets);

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
                const newPrices = await PriceService.getMultiplePricesInEUR(assetsToFetch);
                console.log('[usePortfolioStats] All prices fetched:', newPrices);
                // Zachovanie poslednej známej ceny: ak nová cena je 0 alebo chýba,
                // ponecháme starú cenu (napr. pri nedostupnom webe)
                setPrices(prev => {
                    const merged = { ...prev };
                    for (const [assetId, price] of Object.entries(newPrices)) {
                        if (price > 0) {
                            merged[assetId] = price;
                        }
                        // Ak price === 0, ponecháme prev[assetId] (poslednú známu cenu)
                    }
                    return merged;
                });

                // Store in window for debug panel
                (window as any).__debugPrices = newPrices;
            }
        } catch (e) {
            console.error('[usePortfolioStats] Error fetching prices:', e);
        } finally {
            setLoading(false);
        }
    };

    // 3. Auto-fetch on mount and every 30 minutes
    useEffect(() => {
        if (heldAssets.length === 0) return;

        fetchPrices();
        // Poll every 30 minutes (1800000ms)
        const interval = setInterval(fetchPrices, 1800000);
        return () => clearInterval(interval);
    }, [heldAssets]);

    // 4. Calculate Stats
    const stats = useMemo(() => {
        let totalValue = 0;
        let totalCost = 0;
        const assetStats: AssetStat[] = [];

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

            const currentPrice = prices[assetId] || 0;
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

    return { ...stats, loading, refresh: fetchPrices };
};

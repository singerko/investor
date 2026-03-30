import { PriceService } from './PriceService';
import type { AssetDefinition } from '../store/AssetContext';
import { getAssetPriceStorageKeys } from '../utils/lastKnownPrices';

export interface PriceSnapshot {
    id: string;
    timestamp: string; // ISO datetime
    prices: Record<string, number>; // assetId/logicalKey -> EUR price
}

export type TimeRange = '7d' | '1m' | '3m' | '1y' | 'all';

const STORAGE_KEY = 'investor_price_history';
const SAMPLE_HOURS = [9, 21];
const MAX_SNAPSHOTS = 730; // ~1 year of 2x/day

export function getTimeRangeCutoff(range: TimeRange): Date {
    const now = new Date();
    switch (range) {
        case '7d': return new Date(now.getTime() - 7 * 86400000);
        case '1m': return new Date(now.getTime() - 30 * 86400000);
        case '3m': return new Date(now.getTime() - 90 * 86400000);
        case '1y': return new Date(now.getTime() - 365 * 86400000);
        case 'all': return new Date(0);
    }
}

export const PriceHistoryService = {
    getSnapshots(): PriceSnapshot[] {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) return JSON.parse(stored) as PriceSnapshot[];
        } catch {}
        return [];
    },

    addSnapshot(snapshot: PriceSnapshot): void {
        const snapshots = this.getSnapshots();
        snapshots.push(snapshot);
        // Keep only the most recent MAX_SNAPSHOTS
        if (snapshots.length > MAX_SNAPSHOTS) {
            snapshots.splice(0, snapshots.length - MAX_SNAPSHOTS);
        }
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshots));
        } catch (e) {
            console.error('[PriceHistoryService] Failed to save snapshots:', e);
        }
    },

    // Returns true if the most recent scheduled slot (9:00 or 21:00) has no snapshot yet
    needsSample(): boolean {
        const now = new Date();
        const currentHour = now.getHours();
        const currentMinute = now.getMinutes();

        // Find the most recently passed SAMPLE_HOURS slot
        let slotHour: number;
        // Sort slots descending
        const sortedSlots = [...SAMPLE_HOURS].sort((a, b) => b - a);
        const passedSlot = sortedSlots.find(h => {
            if (h < currentHour) return true;
            if (h === currentHour && currentMinute >= 0) return true;
            return false;
        });

        if (passedSlot !== undefined) {
            slotHour = passedSlot;
        } else {
            // All slots are in the future today — use the last slot from yesterday
            slotHour = sortedSlots[0];
            // Adjust date to yesterday
            const yesterday = new Date(now);
            yesterday.setDate(yesterday.getDate() - 1);
            yesterday.setHours(slotHour, 0, 0, 0);

            const snapshots = this.getSnapshots();
            return !snapshots.some(s => new Date(s.timestamp) >= yesterday);
        }

        // The slot time today
        const slotTime = new Date(now);
        slotTime.setHours(slotHour, 0, 0, 0);

        const snapshots = this.getSnapshots();
        return !snapshots.some(s => new Date(s.timestamp) >= slotTime);
    },

    getNextSampleTime(): Date {
        const now = new Date();
        const currentHour = now.getHours();

        // Find next upcoming slot today
        const nextSlot = SAMPLE_HOURS.find(h => h > currentHour);
        const result = new Date(now);
        if (nextSlot !== undefined) {
            result.setHours(nextSlot, 0, 0, 0);
        } else {
            // All slots passed today — first slot tomorrow
            result.setDate(result.getDate() + 1);
            result.setHours(SAMPLE_HOURS[0], 0, 0, 0);
        }
        return result;
    },

    getSnapshotPrice(snapshot: PriceSnapshot, asset: AssetDefinition): number | null {
        for (const key of getAssetPriceStorageKeys(asset)) {
            const price = snapshot.prices[key];
            if (typeof price === 'number' && price > 0) {
                return price;
            }
        }
        return null;
    },

    async captureNow(assets: AssetDefinition[]): Promise<PriceSnapshot> {
        const rawPrices = await PriceService.getMultiplePricesInEUR(assets);
        const prices: Record<string, number> = {};
        for (const asset of assets) {
            const price = rawPrices[asset.id];
            if (!(price > 0)) continue;
            for (const key of getAssetPriceStorageKeys(asset)) {
                prices[key] = price;
            }
        }
        const snapshot: PriceSnapshot = {
            id: `snap_${Date.now()}`,
            timestamp: new Date().toISOString(),
            prices,
        };
        this.addSnapshot(snapshot);
        return snapshot;
    },

    async checkAndSample(assets: AssetDefinition[]): Promise<boolean> {
        if (!this.needsSample() || assets.length === 0) return false;
        await this.captureNow(assets);
        return true;
    },
};

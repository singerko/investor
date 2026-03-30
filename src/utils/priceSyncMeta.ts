const STORAGE_KEY = 'investor_price_sync_meta';

interface PriceSyncMeta {
    lastSuccessfulSyncAt?: string;
}

const getTodayKey = (): string => new Date().toISOString().slice(0, 10);

export const loadPriceSyncMeta = (): PriceSyncMeta => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return {};
        return JSON.parse(raw) as PriceSyncMeta;
    } catch {
        return {};
    }
};

export const wasPriceSyncSuccessfulToday = (): boolean => {
    const meta = loadPriceSyncMeta();
    return meta.lastSuccessfulSyncAt?.slice(0, 10) === getTodayKey();
};

export const markPriceSyncSuccessfulNow = (): void => {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            lastSuccessfulSyncAt: new Date().toISOString(),
        } satisfies PriceSyncMeta));
    } catch (e) {
        console.error('[priceSyncMeta] Failed to store sync metadata:', e);
    }
};

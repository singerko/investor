import type { AssetDefinition } from '../store/AssetContext';

export const getSelectableCurrencies = (available: string[], current?: string): string[] => {
    const merged = [...available];
    if (current && !merged.includes(current)) {
        merged.push(current);
    }
    return merged;
};

export const getPreferredTransactionCurrency = (
    assetType: AssetDefinition['type'],
    available: string[]
): string => {
    const preferredOrder = assetType === 'STOCK'
        ? ['EUR', 'USD']
        : ['USD', 'EUR'];

    return preferredOrder.find(currency => available.includes(currency))
        ?? available[0]
        ?? 'EUR';
};

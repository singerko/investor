import { beforeEach, describe, expect, test } from 'vitest';
import { getLastKnownPrice, loadLastKnownPrices, mergeLastKnownPrices, saveLastKnownPrices } from '../utils/lastKnownPrices';

describe('lastKnownPrices', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    test('ulozi a nacita len platne kladne ceny', () => {
        saveLastKnownPrices({ btc: 100, eth: 0, xrp: -5 });
        expect(loadLastKnownPrices()).toEqual({ btc: 100 });
    });

    test('pri merge ponecha poslednu znamu cenu ak nova chyba alebo je nulova', () => {
        const merged = mergeLastKnownPrices(
            { btc: 100, eth: 200 },
            [
                { id: 'btc', symbol: 'BTC', name: 'Bitcoin', type: 'CRYPTO', priceSource: { provider: 'CRYPTOCOMPARE' } },
                { id: 'eth', symbol: 'ETH', name: 'Ethereum', type: 'CRYPTO', priceSource: { provider: 'CRYPTOCOMPARE' } },
            ],
            { btc: 110, eth: 0 }
        );

        expect(merged).toMatchObject({
            btc: 100,
            eth: 200,
            'asset:btc': 110,
            'logical:cryptocompare:BTC': 110,
        });
        expect(merged['asset:eth']).toBeUndefined();
        expect(merged['logical:cryptocompare:ETH']).toBeUndefined();
    });

    test('vrati poslednu znamu cenu aj pre rovnaku akciu v inom profile', () => {
        const prices = mergeLastKnownPrices(
            {},
            [
                { id: 'asset-p1', symbol: 'AAPL', name: 'Apple', type: 'STOCK', priceSource: { provider: 'YAHOO', yahooSymbol: 'AAPL', isin: 'US0378331005' } },
            ],
            { 'asset-p1': 123.45 }
        );

        expect(getLastKnownPrice(prices, {
            id: 'asset-p2',
            symbol: 'AAPL',
            name: 'Apple',
            type: 'STOCK',
            priceSource: { provider: 'YAHOO', yahooSymbol: 'AAPL', isin: 'US0378331005' }
        })).toBe(123.45);
    });
});

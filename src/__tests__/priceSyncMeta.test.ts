import { beforeEach, describe, expect, test, vi } from 'vitest';
import { markPriceSyncSuccessfulNow, wasPriceSyncSuccessfulToday } from '../utils/priceSyncMeta';

describe('priceSyncMeta', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.useFakeTimers();
    });

    test('vrati false ak dnes este neprebehol uspesny sync', () => {
        vi.setSystemTime(new Date('2026-03-24T10:00:00.000Z'));
        expect(wasPriceSyncSuccessfulToday()).toBe(false);
    });

    test('vrati true po ulozeni uspesneho syncu v ten isty den', () => {
        vi.setSystemTime(new Date('2026-03-24T10:00:00.000Z'));
        markPriceSyncSuccessfulNow();
        expect(wasPriceSyncSuccessfulToday()).toBe(true);
    });

    test('vrati false v dalsi den', () => {
        vi.setSystemTime(new Date('2026-03-24T10:00:00.000Z'));
        markPriceSyncSuccessfulNow();
        vi.setSystemTime(new Date('2026-03-25T10:00:00.000Z'));
        expect(wasPriceSyncSuccessfulToday()).toBe(false);
    });
});

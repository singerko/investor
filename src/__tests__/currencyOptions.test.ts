import { describe, expect, test } from 'vitest';
import { getPreferredTransactionCurrency, getSelectableCurrencies } from '../utils/currencyOptions';

describe('currencyOptions', () => {
    test('vráti všetky meny z nastavení pre formuláre transakcií', () => {
        expect(getSelectableCurrencies(['EUR', 'USD', 'AUD'])).toEqual(['EUR', 'USD', 'AUD']);
    });

    test('ponechá aktuálnu menu pri editácii aj keď už nie je medzi aktívnymi', () => {
        expect(getSelectableCurrencies(['EUR', 'AUD'], 'USD')).toEqual(['EUR', 'AUD', 'USD']);
    });

    test('preferuje EUR pre akcie, ak je k dispozícii', () => {
        expect(getPreferredTransactionCurrency('STOCK', ['AUD', 'EUR', 'USD'])).toBe('EUR');
    });

    test('preferuje USD pre krypto, ak je k dispozícii', () => {
        expect(getPreferredTransactionCurrency('CRYPTO', ['AUD', 'USD', 'EUR'])).toBe('USD');
    });

    test('použije prvú dostupnú menu keď preferovaná chýba', () => {
        expect(getPreferredTransactionCurrency('STOCK', ['AUD', 'CAD'])).toBe('AUD');
    });
});

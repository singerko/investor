/**
 * Integračné testy: overenie správnej spolupráce hotovostných účtov
 * s nákupom/predajom akcií a kryptomien.
 *
 * Tieto testy simulujú scenáre, kde:
 * - Nákup akcie/krypta odpočíta prostriedky z hotovostného účtu
 * - Predaj akcie/krypta pripíše prostriedky na hotovostný účet
 * - Fallback na hlavný účet funguje správne
 */
import React from 'react';
import { renderHook, act } from '@testing-library/react';
import { describe, test, expect } from 'vitest';
import { CashProvider, useCash, MAIN_PORTFOLIO_ID } from '../store/CashContext';

const P1 = 'portfolio-akcii';
const P2 = 'portfolio-krypto';

const wrapper = ({ children }: { children: React.ReactNode }) => (
    <CashProvider>{children}</CashProvider>
);

describe('Scenár: Nákup akcie (EUR)', () => {
    test('nákup akcie za EUR odpočíta z portfóliového EUR účtu', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        // Príprava: vložíme 2000 EUR na portfóliový účet
        act(() => { result.current.deposit(P1, 'EUR', 2000, 2000); });

        // Simulácia nákupu 10 ks PEP @ 100 EUR = 1000 EUR
        act(() => { result.current.deductForBuy(P1, 'EUR', 1000, 1000); });

        const acc = result.current.getAccount(P1, 'EUR')!;
        expect(acc.balance).toBe(1000);
        expect(acc.eurCostBasis).toBe(1000);
    });

    test('nákup akcie za USD odpočíta z portfóliového USD účtu s EUR základom', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        // 3000 USD, EUR ekvivalent = 2760 EUR (kurz 0.92)
        act(() => { result.current.deposit(P1, 'USD', 3000, 2760); });

        // Nákup za 1000 USD (EUR ekvivalent = 920)
        act(() => { result.current.deductForBuy(P1, 'USD', 1000, 920); });

        const acc = result.current.getAccount(P1, 'USD')!;
        expect(acc.balance).toBe(2000);
        expect(acc.eurCostBasis).toBeCloseTo(1840); // 2760 * (2000/3000)
    });
});

describe('Scenár: Predaj akcie (EUR)', () => {
    test('predaj akcie za EUR pripíše na portfóliový EUR účet', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        // Simulácia predaja: výťažok 1200 EUR
        act(() => { result.current.addFromSell(P1, 'EUR', 1200, 1200); });

        const acc = result.current.getAccount(P1, 'EUR')!;
        expect(acc.balance).toBe(1200);
        expect(acc.eurCostBasis).toBe(1200);
    });

    test('predaj a následný nákup: zisk z predaja pokryje ďalší nákup', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        // Predaj PEP → 1000 EUR výťažok
        act(() => { result.current.addFromSell(P1, 'EUR', 1000, 1000); });
        // Nákup AMZN → 800 EUR náklad
        act(() => { result.current.deductForBuy(P1, 'EUR', 800, 800); });

        const acc = result.current.getAccount(P1, 'EUR')!;
        expect(acc.balance).toBeCloseTo(200);
        expect(acc.eurCostBasis).toBeCloseTo(200);
    });
});

describe('Scenár: Nákup kryptomeny (USD)', () => {
    test('nákup BTC za USD odpočíta z krypto-portfóliového USD účtu', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        act(() => { result.current.deposit(P2, 'USD', 5000, 4600); }); // 5000 USD, základ 4600 EUR

        // Nákup 0.1 BTC @ 30000 USD = 3000 USD (EUR ≈ 2760)
        act(() => { result.current.deductForBuy(P2, 'USD', 3000, 2760); });

        const acc = result.current.getAccount(P2, 'USD')!;
        expect(acc.balance).toBe(2000);
        expect(acc.eurCostBasis).toBeCloseTo(1840); // 4600 * (2000/5000)
    });
});

describe('Scenár: Predaj kryptomeny (USD)', () => {
    test('predaj krypta za USD pripíše výťažok na portfóliový účet', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        act(() => { result.current.addFromSell(P2, 'USD', 3500, 3220); });

        const acc = result.current.getAccount(P2, 'USD')!;
        expect(acc.balance).toBe(3500);
        expect(acc.eurCostBasis).toBe(3220);
    });
});

describe('Scenár: Fallback na hlavný účet', () => {
    test('nákup akcie keď portfólio nemá dostatok — doplní z hlavného', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        // Portfólio má 300 EUR, hlavný má 5000 EUR
        act(() => {
            result.current.deposit(P1, 'EUR', 300, 300);
            result.current.deposit(MAIN_PORTFOLIO_ID, 'EUR', 5000, 5000);
        });

        // Nákup akcie za 800 EUR — portfólio pokryje 300, hlavný dopočíta 500
        act(() => { result.current.deductForBuy(P1, 'EUR', 800, 800); });

        const portfolioAcc = result.current.getAccount(P1, 'EUR')!;
        const mainAcc = result.current.getAccount(MAIN_PORTFOLIO_ID, 'EUR')!;

        expect(portfolioAcc.balance).toBe(0);    // vyčerpaný
        expect(mainAcc.balance).toBe(4500);       // 5000 - 500
    });

    test('nákup krypta keď portfólio nemá žiadny USD účet — celý odpočet z hlavného', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        act(() => { result.current.deposit(MAIN_PORTFOLIO_ID, 'USD', 10000, 9200); });

        // Portfólio P2 nemá USD účet → hlavný pokryje všetko
        act(() => { result.current.deductForBuy(P2, 'USD', 2000, 1840); });

        const mainAcc = result.current.getAccount(MAIN_PORTFOLIO_ID, 'USD')!;
        expect(mainAcc.balance).toBe(8000);
    });
});

describe('Scenár: Rozdelenie nákupu medzi portfóliá (split)', () => {
    test('proporcionálny odpočet z každého portfólia podľa split', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        act(() => {
            result.current.deposit(P1, 'EUR', 2000, 2000);
            result.current.deposit(P2, 'EUR', 2000, 2000);
        });

        // Celkový nákup 20 ks PEP @ 100 EUR = 2000 EUR
        // Split: P1 dostane 15 ks (75%), P2 dostane 5 ks (25%)
        const totalCost = 2000;
        const totalAmt = 20;
        const splits = [
            { portfolioId: P1, amount: 15 },
            { portfolioId: P2, amount: 5 },
        ];

        act(() => {
            for (const split of splits) {
                const fraction = split.amount / totalAmt;
                result.current.deductForBuy(
                    split.portfolioId,
                    'EUR',
                    totalCost * fraction,
                    totalCost * fraction
                );
            }
        });

        const p1acc = result.current.getAccount(P1, 'EUR')!;
        const p2acc = result.current.getAccount(P2, 'EUR')!;

        expect(p1acc.balance).toBeCloseTo(500);   // 2000 - 1500
        expect(p2acc.balance).toBeCloseTo(1500);  // 2000 - 500
    });
});

describe('Scenár: Celkový cyklus nákup → predaj', () => {
    test('nákup akcie a následný predaj so ziskom správne pohybuje prostriedkami', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        // Vložíme 3000 EUR
        act(() => { result.current.deposit(P1, 'EUR', 3000, 3000); });

        // Nákup 10 ks @ 100 EUR = 1000 EUR
        act(() => { result.current.deductForBuy(P1, 'EUR', 1000, 1000); });
        expect(result.current.getAccount(P1, 'EUR')?.balance).toBe(2000);

        // Predaj 10 ks @ 130 EUR = 1300 EUR (zisk 300 EUR)
        act(() => { result.current.addFromSell(P1, 'EUR', 1300, 1300); });
        expect(result.current.getAccount(P1, 'EUR')?.balance).toBe(3300);
        expect(result.current.getAccount(P1, 'EUR')?.eurCostBasis).toBe(3300);
    });

    test('nákup krypta a predaj so stratou správne pohybuje prostriedkami', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        // 5000 USD dostupných
        act(() => { result.current.deposit(P2, 'USD', 5000, 4600); });

        // Nákup ETH za 2000 USD (eur ekvivalent 1840)
        act(() => { result.current.deductForBuy(P2, 'USD', 2000, 1840); });
        expect(result.current.getAccount(P2, 'USD')?.balance).toBe(3000);

        // Predaj ETH za 1500 USD (strata 500 USD; eur ekvivalent 1380)
        act(() => { result.current.addFromSell(P2, 'USD', 1500, 1380); });
        const acc = result.current.getAccount(P2, 'USD')!;
        expect(acc.balance).toBe(4500); // 3000 + 1500
    });
});

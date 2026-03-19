import React from 'react';
import { renderHook, act } from '@testing-library/react';
import { describe, test, expect } from 'vitest';
import { CashProvider, useCash, MAIN_PORTFOLIO_ID } from '../store/CashContext';

const P1 = 'portfolio-1';
const P2 = 'portfolio-2';

const wrapper = ({ children }: { children: React.ReactNode }) => (
    <CashProvider>{children}</CashProvider>
);

describe('CashContext — deposit (vklad)', () => {
    test('vytvorí nový EUR účet s korektným zostatkom', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        act(() => { result.current.deposit(P1, 'EUR', 1000, 1000); });

        const acc = result.current.getAccount(P1, 'EUR');
        expect(acc?.balance).toBe(1000);
        expect(acc?.eurCostBasis).toBe(1000);
        expect(acc?.currency).toBe('EUR');
        expect(acc?.portfolioId).toBe(P1);
    });

    test('akumuluje opakované vklady', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        act(() => { result.current.deposit(P1, 'EUR', 500, 500); });
        act(() => { result.current.deposit(P1, 'EUR', 300, 300); });

        const acc = result.current.getAccount(P1, 'EUR');
        expect(acc?.balance).toBe(800);
        expect(acc?.eurCostBasis).toBe(800);
    });

    test('vytvorí USD účet so správnym EUR ekvivalentom (základ pre FX P&L)', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        // Vložíme 1000 USD, EUR ekvivalent = 900 EUR
        act(() => { result.current.deposit(P1, 'USD', 1000, 900); });

        const acc = result.current.getAccount(P1, 'USD');
        expect(acc?.balance).toBe(1000);
        expect(acc?.eurCostBasis).toBe(900);
    });

    test('vklad na hlavný účet (MAIN_PORTFOLIO_ID)', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        act(() => { result.current.deposit(MAIN_PORTFOLIO_ID, 'EUR', 5000, 5000); });

        const mainAccounts = result.current.getMainAccounts();
        expect(mainAccounts).toHaveLength(1);
        expect(mainAccounts[0].balance).toBe(5000);
    });
});

describe('CashContext — withdraw (výber)', () => {
    test('zníži zostatok a proporcionálne zníži eurCostBasis', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        // Vložíme 1000 USD (EUR základ = 900)
        act(() => { result.current.deposit(P1, 'USD', 1000, 900); });

        const acc = result.current.getAccount(P1, 'USD')!;
        // Vyberieme 500 USD = 50% účtu
        act(() => { result.current.withdraw(acc.id, 500); });

        const updated = result.current.getAccount(P1, 'USD')!;
        expect(updated.balance).toBe(500);
        expect(updated.eurCostBasis).toBeCloseTo(450); // 900 * 0.5
    });

    test('zostatok neklesne pod nulu pri výbere väčšej sumy ako zostatok', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        act(() => { result.current.deposit(P1, 'EUR', 100, 100); });
        const acc = result.current.getAccount(P1, 'EUR')!;
        act(() => { result.current.withdraw(acc.id, 200); });

        const updated = result.current.getAccount(P1, 'EUR')!;
        expect(updated.balance).toBe(0);
        expect(updated.eurCostBasis).toBe(0);
    });
});

describe('CashContext — deductForBuy (odpočet pri nákupe)', () => {
    test('odpočíta z portfóliového účtu keď má dostatok prostriedkov', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        act(() => {
            result.current.deposit(P1, 'EUR', 2000, 2000);
            result.current.deposit(MAIN_PORTFOLIO_ID, 'EUR', 5000, 5000);
        });

        act(() => { result.current.deductForBuy(P1, 'EUR', 500, 500); });

        const portfolioAcc = result.current.getAccount(P1, 'EUR')!;
        const mainAcc = result.current.getAccount(MAIN_PORTFOLIO_ID, 'EUR')!;

        expect(portfolioAcc.balance).toBe(1500); // 2000 - 500
        expect(mainAcc.balance).toBe(5000);       // nezmenený
    });

    test('pri nedostatku na portfóliovom účte dopočíta zo zdieľaného hlavného', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        act(() => {
            result.current.deposit(P1, 'EUR', 200, 200);           // portfólio má len 200
            result.current.deposit(MAIN_PORTFOLIO_ID, 'EUR', 5000, 5000); // hlavný má 5000
        });

        act(() => { result.current.deductForBuy(P1, 'EUR', 700, 700); }); // nákup za 700

        const portfolioAcc = result.current.getAccount(P1, 'EUR')!;
        const mainAcc = result.current.getAccount(MAIN_PORTFOLIO_ID, 'EUR')!;

        expect(portfolioAcc.balance).toBe(0);    // vyčerpaný
        expect(mainAcc.balance).toBe(4500);       // 5000 - 500 (zvyšok)
    });

    test('keď portfólio nemá účet, celý odpočet ide z hlavného', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        act(() => { result.current.deposit(MAIN_PORTFOLIO_ID, 'EUR', 3000, 3000); });

        act(() => { result.current.deductForBuy(P1, 'EUR', 1000, 1000); });

        const mainAcc = result.current.getAccount(MAIN_PORTFOLIO_ID, 'EUR')!;
        expect(mainAcc.balance).toBe(2000);
    });

    test('nákup z MAIN_PORTFOLIO_ID odpočítava priamo z hlavného', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        act(() => { result.current.deposit(MAIN_PORTFOLIO_ID, 'EUR', 3000, 3000); });

        act(() => { result.current.deductForBuy(MAIN_PORTFOLIO_ID, 'EUR', 1000, 1000); });

        const mainAcc = result.current.getAccount(MAIN_PORTFOLIO_ID, 'EUR')!;
        expect(mainAcc.balance).toBe(2000);
    });

    test('zostatok neklesne pod nulu keď nie je dostatok prostriedkov', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        act(() => { result.current.deposit(P1, 'EUR', 100, 100); });

        act(() => { result.current.deductForBuy(P1, 'EUR', 5000, 5000); }); // viac ako disponibilné

        const acc = result.current.getAccount(P1, 'EUR')!;
        expect(acc.balance).toBeGreaterThanOrEqual(0);
    });
});

describe('CashContext — addFromSell (pripísanie pri predaji)', () => {
    test('pripíše výťažok predaja na portfóliový účet', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        act(() => { result.current.addFromSell(P1, 'EUR', 800, 800); });

        const acc = result.current.getAccount(P1, 'EUR')!;
        expect(acc.balance).toBe(800);
        expect(acc.eurCostBasis).toBe(800);
    });

    test('akumuluje výťažky z viacerých predajov', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        act(() => { result.current.addFromSell(P1, 'EUR', 300, 300); });
        act(() => { result.current.addFromSell(P1, 'EUR', 500, 500); });

        const acc = result.current.getAccount(P1, 'EUR')!;
        expect(acc.balance).toBe(800);
        expect(acc.eurCostBasis).toBe(800);
    });

    test('predaj v USD zvyšuje USD zostatok na portfóliovom účte', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        act(() => { result.current.addFromSell(P1, 'USD', 1000, 920); });

        const acc = result.current.getAccount(P1, 'USD')!;
        expect(acc.balance).toBe(1000);
        expect(acc.eurCostBasis).toBe(920);
    });
});

describe('CashContext — izolovanosť portfólií', () => {
    test('účty rôznych portfólií sú od seba oddelené', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        act(() => {
            result.current.deposit(P1, 'EUR', 1000, 1000);
            result.current.deposit(P2, 'EUR', 2000, 2000);
        });

        expect(result.current.getAccount(P1, 'EUR')?.balance).toBe(1000);
        expect(result.current.getAccount(P2, 'EUR')?.balance).toBe(2000);
        expect(result.current.getAccountsForPortfolio(P1)).toHaveLength(1);
        expect(result.current.getAccountsForPortfolio(P2)).toHaveLength(1);
    });

    test('výber z P1 neovplyvní P2', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        act(() => {
            result.current.deposit(P1, 'EUR', 500, 500);
            result.current.deposit(P2, 'EUR', 800, 800);
        });
        const p1acc = result.current.getAccount(P1, 'EUR')!;
        act(() => { result.current.withdraw(p1acc.id, 200); });

        expect(result.current.getAccount(P1, 'EUR')?.balance).toBe(300);
        expect(result.current.getAccount(P2, 'EUR')?.balance).toBe(800);
    });
});

describe('CashContext — FX P&L základ', () => {
    test('eurCostBasis sa proporcionálne zníži pri výbere', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        // 1000 USD pri kurze 0.92 = 920 EUR základ
        act(() => { result.current.deposit(P1, 'USD', 1000, 920); });

        const acc = result.current.getAccount(P1, 'USD')!;
        // Vyberieme 40% (400 USD)
        act(() => { result.current.withdraw(acc.id, 400); });

        const updated = result.current.getAccount(P1, 'USD')!;
        expect(updated.balance).toBe(600);
        expect(updated.eurCostBasis).toBeCloseTo(552); // 920 * 0.6
    });

    test('eurCostBasis sa proporcionálne zníži pri nákupe cez deductForBuy', () => {
        const { result } = renderHook(() => useCash(), { wrapper });

        // 1000 USD základ 900 EUR
        act(() => { result.current.deposit(P1, 'USD', 1000, 900); });

        // Nákup za 250 USD
        act(() => { result.current.deductForBuy(P1, 'USD', 250, 225); });

        const acc = result.current.getAccount(P1, 'USD')!;
        expect(acc.balance).toBe(750);
        expect(acc.eurCostBasis).toBeCloseTo(675); // 900 * 0.75
    });
});

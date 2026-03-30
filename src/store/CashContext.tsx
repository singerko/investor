import React, { createContext, useContext, useState, useEffect } from 'react';

export const MAIN_PORTFOLIO_ID = '__main__';

// === Hotovostný Účet ===
// Každé portfólio môže mať účet pre každú menu. Okrem toho existuje
// hlavný (zdieľaný) účet s portfolioId === MAIN_PORTFOLIO_ID.
export interface CashAccount {
    id: string;
    portfolioId: string;   // konkrétne portfólio alebo MAIN_PORTFOLIO_ID
    currency: string;      // 'EUR', 'USD', 'CZK', ...
    balance: number;       // aktuálny zostatok v natívnej mene
    eurCostBasis: number;  // EUR ekvivalent zostatku pri vklade (základ pre P&L)
    createdAt: string;
}

interface CashContextType {
    cashAccounts: CashAccount[];
    // Manuálny vklad
    deposit: (portfolioId: string, currency: string, amount: number, eurEquivalent: number) => void;
    depositBatch: (items: Array<{ portfolioId: string; currency: string; amount: number; eurEquivalent: number }>) => void;
    // Manuálny výber
    withdraw: (accountId: string, amount: number) => void;
    // Odpočet pri nákupe assetu (portfóliový účet → hlavný)
    deductForBuy: (portfolioId: string, currency: string, amount: number, eurEquivalent: number) => void;
    deductForBuyBatch: (items: Array<{ portfolioId: string; currency: string; amount: number; eurEquivalent: number }>) => void;
    // Pripísanie pri predaji assetu
    addFromSell: (portfolioId: string, currency: string, amount: number, eurEquivalent: number) => void;
    addFromSellBatch: (items: Array<{ portfolioId: string; currency: string; amount: number; eurEquivalent: number }>) => void;
    // Pomocné gettery
    getAccountsForPortfolio: (portfolioId: string) => CashAccount[];
    getMainAccounts: () => CashAccount[];
    getAccount: (portfolioId: string, currency: string) => CashAccount | undefined;
}

const CashContext = createContext<CashContextType | undefined>(undefined);

// Nájde alebo vráti novú (nezapísanú) definíciu účtu
function findOrCreate(accounts: CashAccount[], portfolioId: string, currency: string): [CashAccount, CashAccount[]] {
    const existing = accounts.find(a => a.portfolioId === portfolioId && a.currency === currency);
    if (existing) return [existing, accounts];
    const newAcc: CashAccount = {
        id: crypto.randomUUID(),
        portfolioId,
        currency,
        balance: 0,
        eurCostBasis: 0,
        createdAt: new Date().toISOString()
    };
    return [newAcc, [...accounts, newAcc]];
}

// Proporcionálna redukcia eurCostBasis pri výdavku
function spendFromAccount(acc: CashAccount, deductAmount: number): CashAccount {
    const ratio = acc.balance > 0 ? Math.min(deductAmount, acc.balance) / acc.balance : 0;
    return {
        ...acc,
        balance: Math.max(0, acc.balance - deductAmount),
        eurCostBasis: acc.eurCostBasis * (1 - ratio)
    };
}

function deductFromAccounts(
    accounts: CashAccount[],
    portfolioId: string,
    currency: string,
    amount: number
): CashAccount[] {
    let remaining = amount;
    const updatedAccounts = [...accounts];

    // Krok 1: odpočítaj z portfóliového účtu (ak nie je to samotný hlavný)
    if (portfolioId !== MAIN_PORTFOLIO_ID) {
        const idx = updatedAccounts.findIndex(
            a => a.portfolioId === portfolioId && a.currency === currency
        );
        if (idx !== -1 && updatedAccounts[idx].balance > 0) {
            const deduct = Math.min(updatedAccounts[idx].balance, remaining);
            updatedAccounts[idx] = spendFromAccount(updatedAccounts[idx], deduct);
            remaining -= deduct;
        }
    }

    // Krok 2: zvyšok odpočítaj z hlavného účtu
    if (remaining > 0.000001) {
        const mainIdx = updatedAccounts.findIndex(
            a => a.portfolioId === MAIN_PORTFOLIO_ID && a.currency === currency
        );
        if (mainIdx !== -1 && updatedAccounts[mainIdx].balance > 0) {
            const deduct = Math.min(updatedAccounts[mainIdx].balance, remaining);
            updatedAccounts[mainIdx] = spendFromAccount(updatedAccounts[mainIdx], deduct);
        }
    }

    return updatedAccounts;
}

export const CashProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [cashAccounts, setCashAccounts] = useState<CashAccount[]>([]);
    const [dataLoaded, setDataLoaded] = useState(false);

    useEffect(() => {
        try {
            const raw = localStorage.getItem('investor_cash_accounts');
            if (raw) setCashAccounts(JSON.parse(raw));
        } catch {}
        setDataLoaded(true);
    }, []);

    useEffect(() => {
        if (!dataLoaded) return;
        localStorage.setItem('investor_cash_accounts', JSON.stringify(cashAccounts));
    }, [cashAccounts, dataLoaded]);

    // === Vklad ===
    const deposit = (portfolioId: string, currency: string, amount: number, eurEquivalent: number) => {
        setCashAccounts(prev => {
            const [acc, accounts] = findOrCreate(prev, portfolioId, currency);
            return accounts.map(a => a.id !== acc.id ? a : {
                ...a,
                balance: a.balance + amount,
                eurCostBasis: a.eurCostBasis + eurEquivalent
            });
        });
    };

    const depositBatch = (items: Array<{ portfolioId: string; currency: string; amount: number; eurEquivalent: number }>) => {
        setCashAccounts(prev => {
            let accounts = [...prev];

            for (const item of items) {
                const [acc, nextAccounts] = findOrCreate(accounts, item.portfolioId, item.currency);
                accounts = nextAccounts.map(a => a.id !== acc.id ? a : {
                    ...a,
                    balance: a.balance + item.amount,
                    eurCostBasis: a.eurCostBasis + item.eurEquivalent
                });
            }

            return accounts;
        });
    };

    // === Výber ===
    const withdraw = (accountId: string, amount: number) => {
        setCashAccounts(prev => prev.map(a => {
            if (a.id !== accountId) return a;
            return spendFromAccount(a, amount);
        }));
    };

    // === Odpočet pri nákupe (portfólio → hlavný) ===
    const deductForBuy = (portfolioId: string, currency: string, amount: number, _eurEquivalent: number) => {
        setCashAccounts(prev => deductFromAccounts(prev, portfolioId, currency, amount));
    };

    const deductForBuyBatch = (items: Array<{ portfolioId: string; currency: string; amount: number; eurEquivalent: number }>) => {
        setCashAccounts(prev => {
            let accounts = [...prev];
            for (const item of items) {
                accounts = deductFromAccounts(accounts, item.portfolioId, item.currency, item.amount);
            }
            return accounts;
        });
    };

    // === Pripísanie pri predaji ===
    const addFromSell = (portfolioId: string, currency: string, amount: number, eurEquivalent: number) => {
        setCashAccounts(prev => {
            const [acc, accounts] = findOrCreate(prev, portfolioId, currency);
            return accounts.map(a => a.id !== acc.id ? a : {
                ...a,
                balance: a.balance + amount,
                eurCostBasis: a.eurCostBasis + eurEquivalent
            });
        });
    };

    const addFromSellBatch = (items: Array<{ portfolioId: string; currency: string; amount: number; eurEquivalent: number }>) => {
        setCashAccounts(prev => {
            let accounts = [...prev];

            for (const item of items) {
                const [acc, nextAccounts] = findOrCreate(accounts, item.portfolioId, item.currency);
                accounts = nextAccounts.map(a => a.id !== acc.id ? a : {
                    ...a,
                    balance: a.balance + item.amount,
                    eurCostBasis: a.eurCostBasis + item.eurEquivalent
                });
            }

            return accounts;
        });
    };

    const getAccountsForPortfolio = (portfolioId: string) =>
        cashAccounts.filter(a => a.portfolioId === portfolioId);

    const getMainAccounts = () =>
        cashAccounts.filter(a => a.portfolioId === MAIN_PORTFOLIO_ID);

    const getAccount = (portfolioId: string, currency: string) =>
        cashAccounts.find(a => a.portfolioId === portfolioId && a.currency === currency);

    return (
        <CashContext.Provider value={{
            cashAccounts,
            deposit,
            depositBatch,
            withdraw,
            deductForBuy,
            deductForBuyBatch,
            addFromSell,
            addFromSellBatch,
            getAccountsForPortfolio,
            getMainAccounts,
            getAccount
        }}>
            {children}
        </CashContext.Provider>
    );
};

export const useCash = () => {
    const ctx = useContext(CashContext);
    if (!ctx) throw new Error('useCash musí byť použitý vo vnútri CashProvider');
    return ctx;
};

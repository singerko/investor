import React, { useState, useEffect } from 'react';
import { useCash, MAIN_PORTFOLIO_ID, type CashAccount } from '../store/CashContext';
import { useAssetStore } from '../store/AssetContext';
import { PriceService } from '../services/PriceService';
import { Plus } from 'lucide-react';

const fmtCcy = (amount: number, currency: string) =>
    new Intl.NumberFormat('sk-SK', { style: 'currency', currency }).format(amount);
const fmtEUR = (amount: number) =>
    new Intl.NumberFormat('sk-SK', { style: 'currency', currency: 'EUR' }).format(amount);

const CURRENCIES = ['EUR', 'USD', 'CZK', 'GBP', 'CHF'];

export const CashSection: React.FC = () => {
    const { cashAccounts, deposit, withdraw, getAccountsForPortfolio, getMainAccounts } = useCash();
    const { selectedPortfolioId, portfolios } = useAssetStore();

    // EUR prepočítavacie kurzy (currency -> EUR)
    const [eurRates, setEurRates] = useState<Record<string, number>>({ EUR: 1 });

    const [depositOpen, setDepositOpen] = useState(false);
    const [depositTarget, setDepositTarget] = useState<'portfolio' | 'main'>('portfolio');
    const [depositCurrency, setDepositCurrency] = useState('EUR');
    const [depositAmount, setDepositAmount] = useState('');
    const [depositEurAmount, setDepositEurAmount] = useState('');

    const [withdrawAccount, setWithdrawAccount] = useState<CashAccount | null>(null);
    const [withdrawAmount, setWithdrawAmount] = useState('');

    const portfolioAccounts = getAccountsForPortfolio(selectedPortfolioId);
    const mainAccounts = getMainAccounts();
    const currentPortfolio = portfolios.find(p => p.id === selectedPortfolioId);

    // Načítaj EUR kurzy pre všetky meny, ktoré sa vyskytujú v účtoch
    useEffect(() => {
        const allAccounts = [...getAccountsForPortfolio(selectedPortfolioId), ...getMainAccounts()];
        const currencies = [...new Set(allAccounts.map(a => a.currency).filter(c => c !== 'EUR'))];
        if (currencies.length === 0) return;

        Promise.all(currencies.map(async c => {
            try {
                const rate = await PriceService.getExchangeRate(c, 'EUR');
                return [c, rate] as [string, number];
            } catch {
                return [c, 0] as [string, number];
            }
        })).then(results => {
            const rates: Record<string, number> = { EUR: 1 };
            for (const [c, r] of results) rates[c] = r;
            setEurRates(rates);
        });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cashAccounts]);

    const getEurRate = (currency: string) => eurRates[currency] ?? (currency === 'EUR' ? 1 : 0);

    // Po zmene sumy alebo meny — auto-prepočet EUR ekvivalentu
    const recomputeEur = async (amount: string, currency: string) => {
        const amt = parseFloat(amount);
        if (isNaN(amt) || amt <= 0) { setDepositEurAmount(''); return; }
        if (currency === 'EUR') { setDepositEurAmount(amount); return; }
        try {
            const rate = await PriceService.getExchangeRate(currency, 'EUR');
            setDepositEurAmount((amt * rate).toFixed(2));
        } catch {
            setDepositEurAmount('');
        }
    };

    const handleDepositAmountChange = (value: string) => {
        setDepositAmount(value);
        recomputeEur(value, depositCurrency);
    };

    const handleDepositCurrencyChange = (currency: string) => {
        setDepositCurrency(currency);
        recomputeEur(depositAmount, currency);
    };

    const handleDepositSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const amt = parseFloat(depositAmount);
        const eurAmt = parseFloat(depositEurAmount);
        if (isNaN(amt) || amt <= 0 || isNaN(eurAmt) || eurAmt <= 0) return;
        const portfolioId = depositTarget === 'main' ? MAIN_PORTFOLIO_ID : selectedPortfolioId;
        deposit(portfolioId, depositCurrency, amt, eurAmt);
        setDepositOpen(false);
        setDepositAmount('');
        setDepositEurAmount('');
        setDepositCurrency('EUR');
    };

    const handleWithdrawSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!withdrawAccount) return;
        const amt = parseFloat(withdrawAmount);
        if (isNaN(amt) || amt <= 0) return;
        withdraw(withdrawAccount.id, amt);
        setWithdrawAccount(null);
        setWithdrawAmount('');
    };

    const renderAccount = (account: CashAccount, isMain: boolean) => {
        const eurRate = getEurRate(account.currency);
        const currentEurValue = account.balance * eurRate;
        const fxPnl = currentEurValue - account.eurCostBasis;
        const isEur = account.currency === 'EUR';

        return (
            <div key={account.id} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
                padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.05)'
            }}>
                <div>
                    <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>{account.currency}</span>
                    {isMain && (
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginLeft: 6 }}>
                            (zdieľaný)
                        </span>
                    )}
                    {!isEur && account.eurCostBasis > 0 && eurRate > 0 && (
                        <div style={{
                            fontSize: '0.78rem', marginTop: 2,
                            color: fxPnl >= 0 ? 'var(--accent-green)' : 'var(--accent-red)'
                        }}>
                            FX P&L: {fxPnl >= 0 ? '+' : ''}{fmtEUR(fxPnl)}
                        </div>
                    )}
                </div>
                <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 700 }}>{fmtCcy(account.balance, account.currency)}</div>
                    {!isEur && eurRate > 0 && (
                        <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                            ≈ {fmtEUR(currentEurValue)}
                        </div>
                    )}
                    {account.balance > 0 && withdrawAccount?.id !== account.id && (
                        <button
                            onClick={() => { setWithdrawAccount(account); setWithdrawAmount(''); }}
                            style={{
                                fontSize: '0.75rem', marginTop: 4, color: 'var(--accent-red)',
                                background: 'transparent', border: 'none', cursor: 'pointer', padding: 0
                            }}
                        >
                            Vybrať
                        </button>
                    )}
                </div>
            </div>
        );
    };

    const hasAnyAccounts = portfolioAccounts.length > 0 || mainAccounts.length > 0;

    return (
        <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h3 style={{ margin: 0 }}>Hotovosť</h3>
                <button
                    onClick={() => { setDepositOpen(v => !v); setWithdrawAccount(null); }}
                    style={{
                        display: 'flex', alignItems: 'center', gap: 6,
                        background: 'var(--primary-color)', border: 'none', borderRadius: 8,
                        padding: '7px 14px', color: '#fff', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer'
                    }}
                >
                    <Plus size={14} />
                    Vložiť
                </button>
            </div>

            {/* Formulár vkladu */}
            {depositOpen && (
                <form onSubmit={handleDepositSubmit} style={{
                    background: 'rgba(99,102,241,0.08)', border: '1px solid rgba(99,102,241,0.3)',
                    borderRadius: 12, padding: 14, marginBottom: 16
                }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 10 }}>
                        Vložiť hotovosť
                    </div>

                    <div className="input-group">
                        <label>Účet</label>
                        <select value={depositTarget} onChange={e => setDepositTarget(e.target.value as 'portfolio' | 'main')}>
                            <option value="portfolio">{currentPortfolio?.name ?? 'Portfólio'}</option>
                            <option value="main">Hlavný účet (zdieľaný)</option>
                        </select>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 }}>
                        <div className="input-group" style={{ marginBottom: 0 }}>
                            <label>Suma</label>
                            <input
                                type="number" step="any" min="0"
                                value={depositAmount}
                                onChange={e => handleDepositAmountChange(e.target.value)}
                                placeholder="0.00"
                                required
                            />
                        </div>
                        <div className="input-group" style={{ marginBottom: 0 }}>
                            <label>Mena</label>
                            <select value={depositCurrency} onChange={e => handleDepositCurrencyChange(e.target.value)}>
                                {CURRENCIES.map(c => <option key={c}>{c}</option>)}
                            </select>
                        </div>
                    </div>

                    {depositCurrency !== 'EUR' && (
                        <div className="input-group" style={{ marginTop: 8 }}>
                            <label>EUR ekvivalent</label>
                            <input
                                type="number" step="any" min="0"
                                value={depositEurAmount}
                                onChange={e => setDepositEurAmount(e.target.value)}
                                placeholder="0.00"
                                required
                            />
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                                Auto-prepočítané, možno upraviť
                            </div>
                        </div>
                    )}

                    <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                        <button type="submit" style={{
                            flex: 1, background: 'var(--accent-green)', border: 'none', borderRadius: 8,
                            padding: '9px', color: '#fff', fontWeight: 600, cursor: 'pointer', fontSize: '0.9rem'
                        }}>
                            Vložiť
                        </button>
                        <button type="button" onClick={() => setDepositOpen(false)} style={{
                            background: 'transparent', border: '1px solid var(--border-color)', borderRadius: 8,
                            padding: '9px 16px', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '0.9rem'
                        }}>
                            Zrušiť
                        </button>
                    </div>
                </form>
            )}

            {/* Formulár výberu */}
            {withdrawAccount && (
                <form onSubmit={handleWithdrawSubmit} style={{
                    background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)',
                    borderRadius: 12, padding: 14, marginBottom: 16
                }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 8 }}>
                        Vybrať z účtu {withdrawAccount.currency}
                        {withdrawAccount.portfolioId === MAIN_PORTFOLIO_ID ? ' (hlavný)' : ''}
                    </div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 10 }}>
                        Dostupné: {fmtCcy(withdrawAccount.balance, withdrawAccount.currency)}
                    </div>
                    <div className="input-group" style={{ marginBottom: 10 }}>
                        <label>Suma ({withdrawAccount.currency})</label>
                        <input
                            type="number" step="any" min="0" max={withdrawAccount.balance}
                            value={withdrawAmount}
                            onChange={e => setWithdrawAmount(e.target.value)}
                            placeholder="0.00"
                            required
                        />
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                        <button type="submit" style={{
                            flex: 1, background: 'var(--accent-red)', border: 'none', borderRadius: 8,
                            padding: '9px', color: '#fff', fontWeight: 600, cursor: 'pointer', fontSize: '0.9rem'
                        }}>
                            Vybrať
                        </button>
                        <button type="button" onClick={() => setWithdrawAccount(null)} style={{
                            background: 'transparent', border: '1px solid var(--border-color)', borderRadius: 8,
                            padding: '9px 16px', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '0.9rem'
                        }}>
                            Zrušiť
                        </button>
                    </div>
                </form>
            )}

            {/* Účty portfólia */}
            {portfolioAccounts.length > 0 && (
                <div style={{ marginBottom: mainAccounts.length > 0 ? 12 : 0 }}>
                    <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 2 }}>
                        {currentPortfolio?.name}
                    </div>
                    {portfolioAccounts.map(acc => renderAccount(acc, false))}
                </div>
            )}

            {/* Hlavné účty */}
            {mainAccounts.length > 0 && (
                <div>
                    <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 2 }}>
                        Hlavný účet
                    </div>
                    {mainAccounts.map(acc => renderAccount(acc, true))}
                </div>
            )}

            {!hasAnyAccounts && !depositOpen && (
                <div style={{ textAlign: 'center', padding: '16px 0', opacity: 0.5, fontSize: '0.85rem' }}>
                    Žiadne hotovostné účty. Kliknite na "Vložiť" pre prvý vklad.
                </div>
            )}
        </div>
    );
};

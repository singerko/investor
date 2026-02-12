import React, { useState } from 'react';
import { useAssetStore } from '../store/AssetContext';
import { PriceService } from '../services/PriceService';

export const AddTransactionForm: React.FC = () => {
    // Získame funkcie a dáta z nášho globálneho store (Context)
    const { addTransaction, assets, getAssetById } = useAssetStore();

    // === Lokálny Stav Formulára (State) ===
    // React Hook 'useState' používame na uchovanie hodnôt, ktoré používateľ zadáva do formulára.
    // Každá zmena v inpute aktualizuje tento stav a spôsobí pre-renderovanie komponentu.
    const [type, setType] = useState<'BUY' | 'SELL'>('BUY');
    const [assetId, setAssetId] = useState(''); // ID vybraného aktíva
    const [amount, setAmount] = useState('');   // Množstvo (string, aby sa dalo ľahko mazať)
    const [totalPrice, setTotalPrice] = useState(''); // Celková cena za nákup
    const [currency, setCurrency] = useState('USD');
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]); // Dnešný dátum (YYYY-MM-DD)
    const [loading, setLoading] = useState(false); // Indikátor načítavania (deaktivuje tlačidlo)

    // === Odoslanie Formulára ===
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault(); // Zabráni predvolenému správaniu prehliadača (refresh stránky)

        // Validácia: Musí byť vybrané aktívum
        if (!assetId) {
            alert('Prosím vyberte aktívum');
            return;
        }

        setLoading(true);

        try {
            // Konverzia vstupov na čísla (parseFloat)
            const amt = parseFloat(amount);
            const total = parseFloat(totalPrice);
            const asset = getAssetById(assetId);

            if (!asset) {
                alert('Aktívum sa nenašlo');
                return;
            }

            // === Konverzia Meny ===
            // Ak používateľ zadal cenu v inej mene ako EUR, musíme získať aktuálny kurz.
            // Všetky dáta v našej aplikácii interne ukladáme a počítame v EUR.
            let rate = 1;
            if (currency !== 'EUR') {
                rate = await PriceService.getExchangeRate(currency, 'EUR');
            }

            // Výpočet jednotkovej ceny (v pôvodnej mene)
            const pricePerUnit = total / amt;

            // === Pridanie Transakcie ===
            // Voláme funkciu z Contextu, ktorá pridá transakciu do zoznamu a uloží ju.
            addTransaction({
                type,
                assetId: asset.id,
                assetSymbol: asset.symbol,
                amount: amt,
                originalCurrency: currency,
                originalPricePerUnit: pricePerUnit,
                exchangeRateToEUR: rate, // Ukladáme aj kurz pre referenciu
                date: new Date(date).toISOString(),
            });

            // Resetovanie formulára po úspešnom pridaní
            setAssetId('');
            setAmount('');
            setTotalPrice('');
            alert('Transakcia úspešne pridaná!');
        } catch (error) {
            console.error(error);
            alert("Nepodarilo sa pridať transakciu");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="card">
            <h3>Pridať Transakciu</h3>
            <form onSubmit={handleSubmit}>
                {/* Výber Typu (Nákup/Predaj) */}
                <div className="input-group">
                    <label>Typ</label>
                    <select value={type} onChange={e => setType(e.target.value as any)}>
                        <option value="BUY">Nákup (Buy)</option>
                        <option value="SELL">Predaj (Sell)</option>
                    </select>
                </div>

                {/* Výber Aktíva */}
                <div className="input-group">
                    <label>Aktívum *</label>
                    <select
                        value={assetId}
                        onChange={e => setAssetId(e.target.value)}
                        required
                    >
                        <option value="">-- Vyberte Aktívum --</option>
                        {assets.map(asset => (
                            <option key={asset.id} value={asset.id}>
                                {asset.symbol} - {asset.name} ({asset.type})
                            </option>
                        ))}
                    </select>
                    {assets.length === 0 && (
                        <div style={{ fontSize: '0.75rem', color: '#ef4444', marginTop: 4 }}>
                            Nie sú definované žiadne aktíva. Prejdite na záložku "Assets" pre pridanie.
                        </div>
                    )}
                </div>

                {/* Zadanie Množstva */}
                <div className="input-group">
                    <label>Množstvo (Units)</label>
                    <input
                        type="number"
                        step="any" // Povolí desatinné čísla
                        value={amount}
                        onChange={e => setAmount(e.target.value)}
                        placeholder="napr. 0.005"
                        required
                    />
                </div>

                {/* Zadanie Celkovej Ceny */}
                <div className="input-group">
                    <label>Celková Cena (v {currency})</label>
                    <input
                        type="number"
                        step="any"
                        value={totalPrice}
                        onChange={e => setTotalPrice(e.target.value)}
                        placeholder="napr. 200"
                        required
                    />
                </div>

                {/* Výber Meny */}
                <div className="input-group">
                    <label>Mena</label>
                    <select value={currency} onChange={e => setCurrency(e.target.value)}>
                        <option value="USD">USD</option>
                        <option value="EUR">EUR</option>
                        <option value="CZK">CZK</option>
                        <option value="GBP">GBP</option>
                    </select>
                </div>

                {/* Výber Dátumu */}
                <div className="input-group">
                    <label>Dátum</label>
                    <input
                        type="date"
                        value={date}
                        onChange={e => setDate(e.target.value)}
                        required
                    />
                </div>

                <button type="submit" className="btn-primary" disabled={loading}>
                    {loading ? 'Spracovávam...' : (type === 'BUY' ? 'Pridať Nákup' : 'Pridať Predaj')}
                </button>
            </form>
        </div>
    );
};

import React, { createContext, useContext, useState, useEffect } from 'react';

// === Dátový typ nastavení ===
export interface Settings {
    theme: 'dark' | 'light';
    timeTestDaysStock: number;  // Minimálna doba držania pre akcie/fondy (dni)
    timeTestDaysCrypto: number; // Minimálna doba držania pre krypto (dni)
    enablePriceHistory: boolean;
    mainCurrency: string;       // Hlavná mena pre výpočet P&L hotovostných účtov
    cashCurrencies: string[];   // Zoznam mien dostupných pre hotovostné účty
}

const DEFAULT_SETTINGS: Settings = {
    theme: 'dark',
    timeTestDaysStock: 365,
    timeTestDaysCrypto: 365,
    enablePriceHistory: false,
    mainCurrency: 'EUR',
    cashCurrencies: ['EUR', 'USD', 'CZK', 'GBP', 'CHF'],
};

interface SettingsContextType {
    settings: Settings;
    updateSettings: (updates: Partial<Settings>) => void;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [settings, setSettings] = useState<Settings>(() => {
        try {
            const stored = localStorage.getItem('investor_settings');
            if (stored) return { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
        } catch {}
        return DEFAULT_SETTINGS;
    });

    // Uloženie nastavení a aplikovanie témy pri každej zmene
    useEffect(() => {
        localStorage.setItem('investor_settings', JSON.stringify(settings));
        document.documentElement.setAttribute('data-theme', settings.theme);
    }, [settings]);

    // Aplikovanie témy pri prvom načítaní
    useEffect(() => {
        document.documentElement.setAttribute('data-theme', settings.theme);
    }, []);

    const updateSettings = (updates: Partial<Settings>) => {
        setSettings(prev => ({ ...prev, ...updates }));
    };

    return (
        <SettingsContext.Provider value={{ settings, updateSettings }}>
            {children}
        </SettingsContext.Provider>
    );
};

export const useSettings = () => {
    const context = useContext(SettingsContext);
    if (!context) throw new Error('useSettings musí byť použitý vo vnútri SettingsProvider');
    return context;
};

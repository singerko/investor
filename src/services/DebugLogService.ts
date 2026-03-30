export interface DebugLogEntry {
    id: string;
    timestamp: string;
    level: 'info' | 'warn' | 'error';
    source: string;
    message: string;
    context?: string;
}

const STORAGE_KEY = 'investor_debug_logs';
const MAX_LOGS = 100;

export const DebugLogService = {
    getEntries(): DebugLogEntry[] {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return [];
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    },

    add(entry: Omit<DebugLogEntry, 'id' | 'timestamp'>): void {
        const nextEntry: DebugLogEntry = {
            id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
            timestamp: new Date().toISOString(),
            ...entry,
        };

        try {
            const logs = this.getEntries();
            logs.push(nextEntry);
            const trimmed = logs.slice(-MAX_LOGS);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
        } catch (e) {
            console.error('[DebugLogService] Failed to save debug log:', e);
        }
    },

    clear(): void {
        try {
            localStorage.removeItem(STORAGE_KEY);
        } catch (e) {
            console.error('[DebugLogService] Failed to clear logs:', e);
        }
    }
};

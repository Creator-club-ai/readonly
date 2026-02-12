import { create } from "zustand";
import { persist } from "zustand/middleware";

interface ConnectionInfo {
    id: string;
    name: string;
    dbType: string;
    isActive: boolean;
    userMapping: {
        tableName: string;
        idColumn: string;
        emailColumn: string | null;
        nameColumn: string | null;
        createdAtColumn: string | null;
    } | null;
}

interface ConnectionStore {
    activeConnectionId: string | null;
    connections: ConnectionInfo[];
    setActiveConnectionId: (id: string | null) => void;
    setConnections: (connections: ConnectionInfo[]) => void;
    getActiveConnection: () => ConnectionInfo | null;
}

export const useConnectionStore = create<ConnectionStore>()(
    persist(
        (set, get) => ({
            activeConnectionId: null,
            connections: [],
            setActiveConnectionId: (id) => set({ activeConnectionId: id }),
            setConnections: (connections) => {
                set({ connections });
                // Auto-select first connection if none selected
                const current = get().activeConnectionId;
                if (!current && connections.length > 0) {
                    set({ activeConnectionId: connections[0].id });
                }
            },
            getActiveConnection: () => {
                const { activeConnectionId, connections } = get();
                return (
                    connections.find((c) => c.id === activeConnectionId) ?? null
                );
            },
        }),
        {
            name: "visualdb-connection",
            partialize: (state) => ({
                activeConnectionId: state.activeConnectionId,
            }),
        }
    )
);

import useSWR from "swr";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export function useDashboardStats(connectionId: string | null) {
    return useSWR(
        connectionId ? `/api/stats?connectionId=${connectionId}` : null,
        fetcher,
        { refreshInterval: 30000 }
    );
}

export function useUserList(
    connectionId: string | null,
    options: { page?: number; limit?: number; search?: string; sort?: string; order?: string } = {}
) {
    const { page = 1, limit = 20, search = "", sort = "", order = "desc" } = options;
    const params = new URLSearchParams({
        connectionId: connectionId || "",
        page: String(page),
        limit: String(limit),
        search,
        sort,
        order,
    });

    return useSWR(
        connectionId ? `/api/users?${params.toString()}` : null,
        fetcher
    );
}

export function useUserProfile(connectionId: string | null, userId: string) {
    return useSWR(
        connectionId ? `/api/users/${userId}?connectionId=${connectionId}` : null,
        fetcher
    );
}

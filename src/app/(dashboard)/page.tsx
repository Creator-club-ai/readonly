"use client";

import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { useConnectionStore } from "@/store/connection";
import { useDashboardStats, useUserList } from "@/hooks/use-data";

export default function DashboardPage() {
    const { activeConnectionId, connections, setConnections } =
        useConnectionStore();
    const { data: stats, isLoading: statsLoading } =
        useDashboardStats(activeConnectionId);
    const { data: usersData, isLoading: usersLoading } = useUserList(
        activeConnectionId,
        { limit: 5 }
    );

    // Fetch connections list on mount
    useEffect(() => {
        fetch("/api/connections")
            .then((r) => r.json())
            .then((data) => {
                if (Array.isArray(data)) setConnections(data);
            })
            .catch(() => { });
    }, [setConnections]);

    const mapping = usersData?.mapping;
    const noConnection = !activeConnectionId || connections.length === 0;

    // KPI data — real or placeholder
    const kpis = [
        {
            label: "Total Users",
            value: stats ? stats.totalUsers.toLocaleString() : "—",
            change: "",
        },
        {
            label: "New Users (7d)",
            value: stats ? stats.newUsers.toLocaleString() : "—",
            change: stats?.newUsersChange || "",
        },
        {
            label: "Active Now",
            value: stats ? (stats.activeNow || "—") : "—",
            change: "",
        },
    ];

    return (
        <div className="space-y-8">
            {/* Page Header */}
            <div>
                <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                    유저 데이터를 한눈에 확인하세요.
                </p>
            </div>

            {/* No Connection State */}
            {noConnection && (
                <Card className="border shadow-none">
                    <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                        <div className="mb-3 text-3xl">⊘</div>
                        <p className="mb-3 text-sm text-muted-foreground">
                            데이터베이스를 연결하면 실시간 통계를 확인할 수 있습니다.
                        </p>
                        <Link
                            href="/connections"
                            className="text-sm font-medium underline underline-offset-4"
                        >
                            Connect Database →
                        </Link>
                    </CardContent>
                </Card>
            )}

            {/* KPI Cards */}
            {!noConnection && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {kpis.map((kpi) => (
                        <Card key={kpi.label} className="border shadow-none">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-xs font-normal text-muted-foreground">
                                    {kpi.label}
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="flex items-end gap-2">
                                    {statsLoading ? (
                                        <div className="h-8 w-20 animate-pulse rounded bg-secondary" />
                                    ) : (
                                        <span className="text-2xl font-semibold">{kpi.value}</span>
                                    )}
                                    {kpi.change && (
                                        <span className="mb-0.5 text-xs text-muted-foreground">
                                            {kpi.change}
                                        </span>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}

            {/* User List */}
            {!noConnection && (
                <div>
                    <div className="mb-4 flex items-center justify-between">
                        <h2 className="text-base font-medium">User Explorer</h2>
                        <Link
                            href="/users"
                            className="text-xs text-muted-foreground hover:text-foreground"
                        >
                            View all →
                        </Link>
                    </div>

                    <div className="overflow-hidden rounded-md border">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b bg-secondary/50">
                                    {mapping?.nameColumn && (
                                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                                            Name
                                        </th>
                                    )}
                                    {mapping?.emailColumn && (
                                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                                            Email
                                        </th>
                                    )}
                                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                                        ID
                                    </th>
                                    {mapping?.createdAtColumn && (
                                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                                            Joined
                                        </th>
                                    )}
                                </tr>
                            </thead>
                            <tbody>
                                {usersLoading ? (
                                    Array.from({ length: 5 }).map((_, i) => (
                                        <tr key={i} className="border-b">
                                            <td colSpan={4} className="px-4 py-3">
                                                <div className="h-4 w-full animate-pulse rounded bg-secondary" />
                                            </td>
                                        </tr>
                                    ))
                                ) : usersData?.users?.length > 0 ? (
                                    usersData.users.map(
                                        (user: Record<string, unknown>, i: number) => (
                                            <tr
                                                key={i}
                                                className="border-b transition-colors last:border-b-0 hover:bg-secondary/30"
                                            >
                                                {mapping?.nameColumn && (
                                                    <td className="px-4 py-3">
                                                        <Link
                                                            href={`/users/${user[mapping.idColumn]}`}
                                                            className="font-medium hover:underline"
                                                        >
                                                            {String(user[mapping.nameColumn] || "—")}
                                                        </Link>
                                                    </td>
                                                )}
                                                {mapping?.emailColumn && (
                                                    <td className="px-4 py-3 text-muted-foreground">
                                                        {String(user[mapping.emailColumn] || "—")}
                                                    </td>
                                                )}
                                                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                                                    {String(user[mapping.idColumn])}
                                                </td>
                                                {mapping?.createdAtColumn && (
                                                    <td className="px-4 py-3 text-muted-foreground">
                                                        {user[mapping.createdAtColumn]
                                                            ? new Date(
                                                                String(user[mapping.createdAtColumn])
                                                            ).toLocaleDateString()
                                                            : "—"}
                                                    </td>
                                                )}
                                            </tr>
                                        )
                                    )
                                ) : (
                                    <tr>
                                        <td
                                            colSpan={4}
                                            className="px-4 py-8 text-center text-sm text-muted-foreground"
                                        >
                                            No users found
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}

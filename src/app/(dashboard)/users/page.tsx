"use client";

import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Link from "next/link";
import { useConnectionStore } from "@/store/connection";
import { useUserList } from "@/hooks/use-data";

export default function UsersPage() {
    const { activeConnectionId, connections, setConnections } =
        useConnectionStore();
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");

    // Debounce search
    useEffect(() => {
        const t = setTimeout(() => setDebouncedSearch(search), 300);
        return () => clearTimeout(t);
    }, [search]);

    // Reset page when search changes
    useEffect(() => {
        setPage(1);
    }, [debouncedSearch]);

    // Fetch connections on mount
    useEffect(() => {
        fetch("/api/connections")
            .then((r) => r.json())
            .then((data) => {
                if (Array.isArray(data)) setConnections(data);
            })
            .catch(() => { });
    }, [setConnections]);

    const { data, isLoading } = useUserList(activeConnectionId, {
        page,
        limit: 20,
        search: debouncedSearch,
    });

    const mapping = data?.mapping;
    const noConnection = !activeConnectionId || connections.length === 0;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">Users</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        전체 유저를 탐색하고 필터링하세요.
                    </p>
                </div>
            </div>

            {/* No Connection */}
            {noConnection ? (
                <Card className="border shadow-none">
                    <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                        <div className="mb-3 text-3xl">⊘</div>
                        <p className="mb-3 text-sm text-muted-foreground">
                            데이터베이스를 연결하면 유저 목록을 확인할 수 있습니다.
                        </p>
                        <Link
                            href="/connections"
                            className="text-sm font-medium underline underline-offset-4"
                        >
                            Connect Database →
                        </Link>
                    </CardContent>
                </Card>
            ) : (
                <>
                    {/* Toolbar */}
                    <div className="flex items-center gap-3">
                        <Input
                            placeholder="Search by name or email…"
                            className="max-w-xs"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                        {data && (
                            <span className="text-xs text-muted-foreground">
                                {data.total.toLocaleString()} users
                            </span>
                        )}
                    </div>

                    {/* User Table */}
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
                                {isLoading
                                    ? Array.from({ length: 8 }).map((_, i) => (
                                        <tr key={i} className="border-b">
                                            <td colSpan={4} className="px-4 py-3">
                                                <div className="h-4 w-full animate-pulse rounded bg-secondary" />
                                            </td>
                                        </tr>
                                    ))
                                    : data?.users?.map(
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
                                    )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    {data && (
                        <div className="flex items-center justify-between text-sm text-muted-foreground">
                            <span>
                                Page {data.page} of {data.totalPages}
                            </span>
                            <div className="flex gap-1">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={page <= 1}
                                    onClick={() => setPage((p) => p - 1)}
                                >
                                    Previous
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={page >= data.totalPages}
                                    onClick={() => setPage((p) => p + 1)}
                                >
                                    Next
                                </Button>
                            </div>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

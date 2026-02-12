"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import Link from "next/link";
import { useConnectionStore } from "@/store/connection";
import { useUserProfile } from "@/hooks/use-data";
import { useParams } from "next/navigation";

export default function UserProfilePage() {
    const { userId } = useParams<{ userId: string }>();
    const { activeConnectionId } = useConnectionStore();
    const { data, isLoading } = useUserProfile(activeConnectionId, userId);

    if (isLoading) {
        return (
            <div className="space-y-6">
                <div className="h-5 w-32 animate-pulse rounded bg-secondary" />
                <div className="h-14 w-64 animate-pulse rounded bg-secondary" />
                <div className="h-64 w-full animate-pulse rounded bg-secondary" />
            </div>
        );
    }

    if (!data || data.error) {
        return (
            <div className="space-y-6">
                <Link
                    href="/users"
                    className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
                >
                    ← Back to Users
                </Link>
                <Card className="border shadow-none">
                    <CardContent className="py-12 text-center text-sm text-muted-foreground">
                        {data?.error || "User not found"}
                    </CardContent>
                </Card>
            </div>
        );
    }

    const { user, mapping, relatedData } = data;
    const userName = mapping.nameColumn
        ? String(user[mapping.nameColumn] || "Unknown")
        : "User";
    const userEmail = mapping.emailColumn
        ? String(user[mapping.emailColumn] || "")
        : "";

    // All columns of the user record
    const userFields = Object.entries(user).filter(
        ([key]) =>
            key !== mapping.idColumn &&
            key !== mapping.nameColumn &&
            key !== mapping.emailColumn
    );

    return (
        <div className="space-y-6">
            {/* Back button */}
            <Link
                href="/users"
                className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
                ← Back to Users
            </Link>

            {/* Profile Header */}
            <div className="flex items-start justify-between">
                <div className="flex items-center gap-4">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-lg font-semibold">
                        {userName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                        <h1 className="text-xl font-semibold">{userName}</h1>
                        {userEmail && (
                            <p className="text-sm text-muted-foreground">{userEmail}</p>
                        )}
                    </div>
                </div>
                <Badge variant="outline" className="font-mono text-xs">
                    {String(user[mapping.idColumn])}
                </Badge>
            </div>

            <Separator />

            {/* Content */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                {/* User Details */}
                <Card className="col-span-1 border shadow-none">
                    <CardHeader>
                        <CardTitle className="text-sm font-medium">Details</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {userFields.map(([key, value]) => (
                            <div key={key}>
                                <p className="text-xs text-muted-foreground">{key}</p>
                                <p className="mt-0.5 break-all font-mono text-sm">
                                    {value === null
                                        ? "null"
                                        : typeof value === "object"
                                            ? JSON.stringify(value)
                                            : String(value)}
                                </p>
                            </div>
                        ))}
                    </CardContent>
                </Card>

                {/* Related Data */}
                <div className="col-span-1 space-y-6 md:col-span-2">
                    {relatedData && relatedData.length > 0 ? (
                        relatedData.map(
                            (related: {
                                tableName: string;
                                fkColumn: string;
                                rows: Record<string, unknown>[];
                                totalCount: number;
                            }) => (
                                <Card key={related.tableName} className="border shadow-none">
                                    <CardHeader>
                                        <div className="flex items-center justify-between">
                                            <CardTitle className="text-sm font-medium">
                                                {related.tableName}
                                            </CardTitle>
                                            <Badge
                                                variant="secondary"
                                                className="text-[10px] font-normal"
                                            >
                                                {related.totalCount} records
                                            </Badge>
                                        </div>
                                    </CardHeader>
                                    <CardContent>
                                        {related.rows.length > 0 ? (
                                            <div className="overflow-x-auto rounded-md border">
                                                <table className="w-full text-xs">
                                                    <thead>
                                                        <tr className="border-b bg-secondary/50">
                                                            {Object.keys(related.rows[0])
                                                                .filter((k) => k !== related.fkColumn)
                                                                .slice(0, 5)
                                                                .map((col) => (
                                                                    <th
                                                                        key={col}
                                                                        className="px-3 py-2 text-left font-medium text-muted-foreground"
                                                                    >
                                                                        {col}
                                                                    </th>
                                                                ))}
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {related.rows.map((row, i) => (
                                                            <tr
                                                                key={i}
                                                                className="border-b last:border-b-0"
                                                            >
                                                                {Object.entries(row)
                                                                    .filter(([k]) => k !== related.fkColumn)
                                                                    .slice(0, 5)
                                                                    .map(([k, v]) => (
                                                                        <td
                                                                            key={k}
                                                                            className="max-w-[200px] truncate px-3 py-2"
                                                                        >
                                                                            {v === null
                                                                                ? "—"
                                                                                : typeof v === "object"
                                                                                    ? JSON.stringify(v)
                                                                                    : String(v)}
                                                                        </td>
                                                                    ))}
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        ) : (
                                            <p className="text-xs text-muted-foreground">
                                                No records
                                            </p>
                                        )}
                                    </CardContent>
                                </Card>
                            )
                        )
                    ) : (
                        <Card className="border shadow-none">
                            <CardContent className="py-8 text-center text-sm text-muted-foreground">
                                No related data found.
                            </CardContent>
                        </Card>
                    )}
                </div>
            </div>
        </div>
    );
}

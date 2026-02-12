"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface Connection {
    id: string;
    name: string;
    dbType: string;
    isActive: boolean;
    lastConnectedAt: string | null;
    createdAt: string;
    userMapping: {
        tableName: string;
        idColumn: string;
        emailColumn: string | null;
        nameColumn: string | null;
        createdAtColumn: string | null;
    } | null;
}

export default function ConnectionsPage() {
    const [connections, setConnections] = useState<Connection[]>([]);
    const [isAdding, setIsAdding] = useState(false);
    const [loading, setLoading] = useState(false);
    const [testResult, setTestResult] = useState<{
        success: boolean;
        version?: string;
        error?: string;
    } | null>(null);

    // Form state
    const [name, setName] = useState("");
    const [dbType, setDbType] = useState("postgres");
    const [connectionString, setConnectionString] = useState("");

    async function fetchConnections() {
        const res = await fetch("/api/connections");
        const data = await res.json();
        setConnections(data);
    }

    async function handleTest() {
        setTestResult(null);
        setLoading(true);
        try {
            const res = await fetch("/api/connections/test", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ connectionString }),
            });
            const data = await res.json();
            setTestResult(data);
        } catch {
            setTestResult({ success: false, error: "Network error" });
        } finally {
            setLoading(false);
        }
    }

    async function handleCreate() {
        setLoading(true);
        try {
            const res = await fetch("/api/connections", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, dbType, connectionString }),
            });
            if (res.ok) {
                setIsAdding(false);
                setName("");
                setConnectionString("");
                setTestResult(null);
                fetchConnections();
            }
        } finally {
            setLoading(false);
        }
    }

    async function handleDelete(id: string) {
        await fetch(`/api/connections?id=${id}`, { method: "DELETE" });
        fetchConnections();
    }

    // Fetch on mount
    useState(() => {
        fetchConnections();
    });

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">Connections</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        데이터베이스를 연결하여 유저 데이터를 가져오세요.
                    </p>
                </div>
                <Button
                    variant={isAdding ? "secondary" : "default"}
                    size="sm"
                    onClick={() => setIsAdding(!isAdding)}
                >
                    {isAdding ? "Cancel" : "+ Add Connection"}
                </Button>
            </div>

            {/* Add Connection Form */}
            {isAdding && (
                <Card className="border shadow-none">
                    <CardHeader>
                        <CardTitle className="text-sm font-medium">
                            New Connection
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div>
                                <label className="mb-1.5 block text-xs text-muted-foreground">
                                    Connection Name
                                </label>
                                <Input
                                    placeholder="e.g. Production DB"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                />
                            </div>
                            <div>
                                <label className="mb-1.5 block text-xs text-muted-foreground">
                                    Database Type
                                </label>
                                <select
                                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                    value={dbType}
                                    onChange={(e) => setDbType(e.target.value)}
                                >
                                    <option value="postgres">PostgreSQL</option>
                                    <option value="mysql">MySQL (Coming Soon)</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="mb-1.5 block text-xs text-muted-foreground">
                                Connection String
                            </label>
                            <Input
                                placeholder="postgresql://user:password@host:5432/database"
                                value={connectionString}
                                onChange={(e) => setConnectionString(e.target.value)}
                                className="font-mono text-xs"
                            />
                        </div>

                        {testResult && (
                            <div
                                className={`rounded-md border p-3 text-sm ${testResult.success
                                        ? "border-green-200 bg-green-50 text-green-800 dark:border-green-800 dark:bg-green-950 dark:text-green-200"
                                        : "border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
                                    }`}
                            >
                                {testResult.success
                                    ? `✓ Connected — ${testResult.version?.split(",")[0]}`
                                    : `✗ Failed — ${testResult.error}`}
                            </div>
                        )}

                        <div className="flex gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={handleTest}
                                disabled={!connectionString || loading}
                            >
                                {loading ? "Testing…" : "Test Connection"}
                            </Button>
                            <Button
                                size="sm"
                                onClick={handleCreate}
                                disabled={!name || !connectionString || loading}
                            >
                                {loading ? "Connecting…" : "Connect & Introspect"}
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Connection List */}
            {connections.length === 0 && !isAdding ? (
                <Card className="border shadow-none">
                    <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                        <div className="mb-3 text-3xl">⊘</div>
                        <p className="text-sm text-muted-foreground">
                            No connections yet. Add your first database connection.
                        </p>
                    </CardContent>
                </Card>
            ) : (
                <div className="space-y-3">
                    {connections.map((conn) => (
                        <Card key={conn.id} className="border shadow-none">
                            <CardContent className="flex items-center justify-between py-4">
                                <div className="flex items-center gap-4">
                                    <div className="flex h-10 w-10 items-center justify-center rounded-md bg-secondary text-sm font-mono">
                                        {conn.dbType === "postgres" ? "PG" : "MY"}
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium">{conn.name}</p>
                                        <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                                            <Badge variant="outline" className="text-[10px] font-normal">
                                                {conn.dbType}
                                            </Badge>
                                            {conn.userMapping && (
                                                <span>
                                                    User Table:{" "}
                                                    <span className="font-mono">
                                                        {conn.userMapping.tableName}
                                                    </span>
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Badge
                                        variant={conn.isActive ? "default" : "secondary"}
                                        className="text-xs font-normal"
                                    >
                                        {conn.isActive ? "Active" : "Inactive"}
                                    </Badge>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="text-xs text-muted-foreground hover:text-red-600"
                                        onClick={() => handleDelete(conn.id)}
                                    >
                                        Delete
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
}

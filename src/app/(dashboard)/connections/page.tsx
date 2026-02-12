"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CheckCircle, HelpCircle, Info, ChevronDown, ChevronRight, AlertCircle } from "lucide-react";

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

    // Help UI state
    const [showSupabaseGuide, setShowSupabaseGuide] = useState(false);

    // Smart Hints
    const [hints, setHints] = useState<{
        type: 'warning' | 'info' | 'success';
        message: string;
        action?: { label: string; onClick: () => void }
    }[]>([]);

    useEffect(() => {
        analyzeConnectionString(connectionString);
    }, [connectionString]);

    function analyzeConnectionString(str: string) {
        const newHints: typeof hints = [];
        if (!str) {
            setHints([]);
            return;
        }

        // 1. Supabase Detection
        const isSupabase = str.includes("supabase.co") || str.includes("supabase.com");

        if (isSupabase) {
            // 2. Direct vs Pooler (IPv6 issue)
            if (str.includes("db.") && str.includes(".supabase.co")) {
                newHints.push({
                    type: 'warning',
                    message: "Supabase 'Direct Connection' detected. This often fails due to IPv6 issues. Use the 'Pooler' connection string (usually starts with aws-0... or similar) instead."
                });
            } else if (str.includes("pooler")) {
                newHints.push({
                    type: 'success',
                    message: "Great! detecting Supavisor Pooler connection string."
                });
            }

            // 3. SSL Check
            if (!str.includes("sslmode=require")) {
                newHints.push({
                    type: 'info',
                    message: "Supabase requires SSL. We will automatically append '?sslmode=require' for you.",
                    action: {
                        label: "Append now",
                        onClick: () => setConnectionString(prev => prev.includes('?') ? `${prev}&sslmode=require` : `${prev}?sslmode=require`)
                    }
                });
            }
        }

        // 4. Password Special Char Check
        // Simple regex to check protocol://user:pass@host
        try {
            // Hacky parsing because connection strings are loose URIs
            const match = str.match(/:\/\/(?:[^:]+):([^@]+)@/);
            if (match && match[1]) {
                const password = match[1];
                // Check for unencoded special chars that break URLs: @, :, #, /
                // Note: We check specifically for chars that likely break the parser if unencoded
                if (password.match(/[@:#/]/)) {
                    newHints.push({
                        type: 'warning',
                        message: "Password contains special characters (@, :, #, /) which may break the connection string. Please URL Encode them.",
                        action: {
                            label: "Fix Encoding",
                            onClick: () => {
                                const encoded = encodeURIComponent(password);
                                setConnectionString(str.replace(password, encoded));
                            }
                        }
                    });
                }
            }
        } catch (e) {
            // Ignore parsing errors
        }

        setHints(newHints);
    }

    async function fetchConnections() {
        const res = await fetch("/api/connections");
        const data = await res.json();
        setConnections(data);
    }

    async function handleTest() {
        setTestResult(null);
        setLoading(true);
        // Auto-fix SSL for Supabase if missing
        let validString = connectionString;
        if ((validString.includes("supabase.co") || validString.includes("supabase.com")) && !validString.includes("sslmode=")) {
            validString += validString.includes('?') ? "&sslmode=require" : "?sslmode=require";
            setConnectionString(validString); // Update UI too
        }

        try {
            const res = await fetch("/api/connections/test", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ connectionString: validString }),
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
        // Apply same auto-fix
        let validString = connectionString;
        if ((validString.includes("supabase.co") || validString.includes("supabase.com")) && !validString.includes("sslmode=")) {
            validString += validString.includes('?') ? "&sslmode=require" : "?sslmode=require";
        }

        try {
            const res = await fetch("/api/connections", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, dbType, connectionString: validString }),
            });
            if (res.ok) {
                setIsAdding(false);
                setName("");
                setConnectionString("");
                setTestResult(null);
                fetchConnections();
            } else {
                const errorData = await res.json();
                console.error("Connection creation failed:", errorData);

                let errorMessage = errorData.error || `Request failed with status ${res.status}`;

                // Supabase ENOTFOUND 특화 힌트 추가
                if (errorMessage.includes("ENOTFOUND") && connectionString.includes("supabase")) {
                    errorMessage += "\n\n(Tip: You are using a Direct Connection. Please switch to the Pooler connection string as shown in the guide.)";
                }
                if (errorMessage.includes("password authentication failed")) {
                    errorMessage += "\n\n(Tip: Check your password. If it contains special characters, use the 'Fix Encoding' button or reset it to simpler one.)";
                }

                setTestResult({
                    success: false,
                    error: errorMessage
                });
            }
        } catch (error) {
            console.error("Network error:", error);
            setTestResult({ success: false, error: "Network error occurred" });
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
                        Connect your database to start introspecting user data.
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
                            <div className="mb-1.5 flex items-center justify-between">
                                <label className="block text-xs text-muted-foreground">
                                    Connection String
                                </label>
                                <button
                                    onClick={() => setShowSupabaseGuide(!showSupabaseGuide)}
                                    className="flex items-center gap-1 text-xs text-blue-500 hover:text-blue-600"
                                >
                                    <HelpCircle className="h-3 w-3" />
                                    How to connect Supabase?
                                </button>
                            </div>

                            {showSupabaseGuide && (
                                <div className="mb-3 rounded-md bg-slate-50 p-3 text-xs dark:bg-slate-900 border text-muted-foreground">
                                    <h4 className="mb-2 font-semibold text-foreground flex items-center gap-2">
                                        <Info className="h-3 w-3" /> Finding the correct Connection String
                                    </h4>
                                    <ol className="list-decimal list-inside space-y-1 ml-1">
                                        <li>Go to your <strong>Supabase Dashboard</strong>.</li>
                                        <li>Click the green <strong>[Connect]</strong> button at the top header.</li>
                                        <li>Select <strong>Transaction Mode</strong> (Port 6543) or Session Mode.</li>
                                        <li>Copy the URI. It should look like: <br />
                                            <code className="bg-background px-1 py-0.5 rounded border mt-1 inline-block">postgres://[user]:[pass]@[host].pooler.supabase.com:6543...</code>
                                        </li>
                                        <li>Paste it below and replace <code>[YOUR-PASSWORD]</code> with your actual password.</li>
                                    </ol>
                                </div>
                            )}

                            <Input
                                placeholder="postgresql://user:password@host:5432/database"
                                value={connectionString}
                                onChange={(e) => setConnectionString(e.target.value)}
                                className="font-mono text-xs"
                            />

                            {/* Smart Hints */}
                            <div className="mt-2 space-y-2">
                                {hints.map((hint, i) => (
                                    <div key={i} className={`flex items-start gap-2 rounded-md p-2 text-xs ${hint.type === 'warning' ? 'bg-yellow-50 text-yellow-800 border border-yellow-200' :
                                        hint.type === 'success' ? 'bg-green-50 text-green-800 border border-green-200' :
                                            'bg-blue-50 text-blue-800 border border-blue-200'
                                        }`}>
                                        {hint.type === 'warning' && <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />}
                                        {hint.type === 'success' && <CheckCircle className="h-4 w-4 shrink-0 mt-0.5" />}
                                        {hint.type === 'info' && <Info className="h-4 w-4 shrink-0 mt-0.5" />}
                                        <div className="flex-1">
                                            <p>{hint.message}</p>
                                            {hint.action && (
                                                <button
                                                    onClick={hint.action.onClick}
                                                    className="mt-1 font-semibold underline hover:no-underline"
                                                >
                                                    {hint.action.label}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {testResult && (
                            <div
                                className={`rounded-md border p-3 text-sm flex items-start gap-2 ${testResult.success
                                    ? "border-green-200 bg-green-50 text-green-800 dark:border-green-800 dark:bg-green-950 dark:text-green-200"
                                    : "border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
                                    }`}
                            >
                                {testResult.success ? (
                                    <CheckCircle className="h-5 w-5 shrink-0" />
                                ) : (
                                    <AlertCircle className="h-5 w-5 shrink-0" />
                                )}
                                <div className="whitespace-pre-wrap">
                                    {testResult.success
                                        ? `Connected successfully! (Version: ${testResult.version?.split(",")[0]})`
                                        : testResult.error}
                                </div>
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
                        <div className="mb-3 text-3xl opacity-20">⊘</div>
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

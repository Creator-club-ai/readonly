"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { cn } from "@/lib/utils";
import { useConnectionStore } from "@/store/connection";

const navItems = [
    { href: "/", label: "Dashboard", icon: "⌂" },
    { href: "/users", label: "Users", icon: "⊕" },
    { href: "/connections", label: "Connections", icon: "⊘" },
];

interface SidebarProps extends React.HTMLAttributes<HTMLDivElement> { }

export function Sidebar({ className }: SidebarProps) {
    const pathname = usePathname();
    const {
        activeConnectionId,
        connections,
        setActiveConnectionId,
        setConnections,
    } = useConnectionStore();

    // Fetch connections on mount
    useEffect(() => {
        fetch("/api/connections")
            .then((r) => r.json())
            .then((data) => {
                if (Array.isArray(data)) setConnections(data);
            })
            .catch(() => { });
    }, [setConnections]);

    const activeConn = connections.find((c) => c.id === activeConnectionId);

    return (
        <aside
            className={cn(
                "flex h-full w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground",
                className
            )}
        >
            {/* Logo */}
            <div className="flex h-14 items-center px-6">
                <Link href="/" className="flex items-center gap-2">
                    <div className="flex h-6 w-6 items-center justify-center rounded bg-foreground text-[10px] font-bold text-background">
                        V
                    </div>
                    <span className="text-base font-semibold tracking-tight">
                        VisualDB
                    </span>
                </Link>
            </div>

            {/* Navigation */}
            <nav className="flex-1 space-y-1 px-4 py-4">
                {navItems.map((item) => {
                    const isActive =
                        item.href === "/"
                            ? pathname === "/"
                            : pathname.startsWith(item.href);

                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={cn(
                                "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                                isActive
                                    ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                                    : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground"
                            )}
                        >
                            <span className="text-lg leading-none">{item.icon}</span>
                            {item.label}
                        </Link>
                    );
                })}
            </nav>

            {/* Connection Switcher */}
            <div className="border-t border-sidebar-border p-4">
                {connections.length > 0 ? (
                    <div className="space-y-2">
                        <p className="px-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                            Connection
                        </p>
                        <select
                            className="w-full rounded-md border border-sidebar-border bg-transparent px-2 py-1.5 text-xs transition-colors focus:outline-none focus:ring-1 focus:ring-ring"
                            value={activeConnectionId || ""}
                            onChange={(e) =>
                                setActiveConnectionId(e.target.value || null)
                            }
                        >
                            {connections.map((conn) => (
                                <option key={conn.id} value={conn.id}>
                                    {conn.name} ({conn.dbType})
                                </option>
                            ))}
                        </select>
                        {activeConn?.userMapping && (
                            <p className="px-1 text-[10px] text-muted-foreground">
                                Table:{" "}
                                <span className="font-mono">
                                    {activeConn.userMapping.tableName}
                                </span>
                            </p>
                        )}
                    </div>
                ) : (
                    <Link
                        href="/connections"
                        className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground"
                    >
                        <span className="text-sm">⊕</span>
                        <span>Add Connection</span>
                    </Link>
                )}
            </div>
        </aside>
    );
}

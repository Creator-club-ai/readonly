import { Pool, PoolClient } from "pg";
import { parse } from "pg-connection-string";

// Cache connection pools by connection ID
const pools = new Map<string, Pool>();

export function getPool(connectionId: string, connectionString: string): Pool {
    let pool = pools.get(connectionId);
    if (!pool) {
        const config = parse(connectionString);
        const isSupabase =
            connectionString.includes("supabase.com") ||
            connectionString.includes("supabase.co") ||
            (config.host?.includes("supabase") ?? false);

        console.log(`[getPool] Connecting to: ${config.host} as ${config.user}`);

        pool = new Pool({
            host: config.host || undefined,
            user: config.user || undefined,
            password: config.password || undefined,
            database: config.database || undefined,
            port: config.port ? parseInt(config.port as unknown as string) : 5432,
            max: 5,
            ssl: isSupabase ? { rejectUnauthorized: false } : (connectionString.includes("sslmode=") ? { rejectUnauthorized: false } : false),
            idleTimeoutMillis: 30000,
            connectionTimeoutMillis: 10000,
        });
        pools.set(connectionId, pool);
    }
    return pool;
}

export async function getClient(
    connectionId: string,
    connectionString: string
): Promise<PoolClient> {
    const pool = getPool(connectionId, connectionString);
    const client = await pool.connect();

    // Force read-only
    await client.query("SET default_transaction_read_only = ON");

    return client;
}

export async function destroyPool(connectionId: string): Promise<void> {
    const pool = pools.get(connectionId);
    if (pool) {
        await pool.end();
        pools.delete(connectionId);
    }
}

export async function testConnection(connectionString: string): Promise<{
    success: boolean;
    version?: string;
    error?: string;
}> {
    const config = parse(connectionString);
    const isSupabase =
        connectionString.includes("supabase.com") ||
        connectionString.includes("supabase.co") ||
        (config.host?.includes("supabase") ?? false);

    const passLen = config.password?.length || 0;
    const hasBrackets = config.password?.includes('[') || config.password?.includes(']');
    const specialChars = config.password?.match(/[^a-zA-Z0-9]/g) || [];

    console.log(`[testConnection] Host: ${config.host}:${config.port}`);
    console.log(`[testConnection] User: ${config.user}`);
    console.log(`[testConnection] Pass length: ${passLen}${hasBrackets ? ' (WARNING: Brackets [])' : ''}`);
    if (specialChars.length > 0) {
        console.log(`[testConnection] Special chars detected: ${Array.from(new Set(specialChars)).join(' ')}`);
        console.log(`[testConnection] Hint: @, :, /, # 등은 URL 인코딩(%인코딩)이 필요할 수 있습니다.`);
    }

    const pool = new Pool({
        host: config.host || undefined,
        user: config.user || undefined,
        password: config.password || undefined,
        database: config.database || undefined,
        port: config.port ? parseInt(config.port as unknown as string) : 5432,
        max: 1,
        ssl: isSupabase ? { rejectUnauthorized: false } : (connectionString.includes("sslmode=") ? { rejectUnauthorized: false } : false),
        connectionTimeoutMillis: 5000,
    });
    try {
        const client = await pool.connect();
        const result = await client.query("SELECT version()");
        client.release();
        await pool.end();
        return { success: true, version: result.rows[0].version };
    } catch (err: unknown) {
        console.error("Connection test failed:", err);
        await pool.end();
        return {
            success: false,
            error: err instanceof Error ? err.message : "Unknown error",
        };
    }
}

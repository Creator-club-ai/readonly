import { Pool, PoolClient } from "pg";

// Cache connection pools by connection ID
const pools = new Map<string, Pool>();

export function getPool(connectionId: string, connectionString: string): Pool {
    let pool = pools.get(connectionId);
    if (!pool) {
        pool = new Pool({
            connectionString,
            max: 5,
            idleTimeoutMillis: 30000,
            connectionTimeoutMillis: 10000,
            ssl: connectionString.includes("sslmode=require")
                ? { rejectUnauthorized: false }
                : undefined,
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
    const pool = new Pool({
        connectionString,
        max: 1,
        connectionTimeoutMillis: 5000,
    });
    try {
        const client = await pool.connect();
        const result = await client.query("SELECT version()");
        client.release();
        await pool.end();
        return { success: true, version: result.rows[0].version };
    } catch (err: unknown) {
        await pool.end();
        return {
            success: false,
            error: err instanceof Error ? err.message : "Unknown error",
        };
    }
}

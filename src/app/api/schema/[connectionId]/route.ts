import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { getClient, destroyPool } from "@/lib/pool-manager";
import { introspectPostgres } from "@/lib/introspection/postgres";

// GET /api/schema/[connectionId] — Get cached or fresh schema
export async function GET(
    _req: Request,
    { params }: { params: Promise<{ connectionId: string }> }
) {
    const { connectionId } = await params;

    // Try cache first
    const cached = await prisma.schemaCache.findUnique({
        where: { connectionId },
    });

    if (cached) {
        return NextResponse.json({
            connectionId,
            tables: JSON.parse(cached.schemaData),
            cachedAt: cached.cachedAt,
            fromCache: true,
        });
    }

    // Fetch fresh
    const connection = await prisma.connection.findUnique({
        where: { id: connectionId },
    });

    if (!connection) {
        return NextResponse.json(
            { error: "Connection not found" },
            { status: 404 }
        );
    }

    const connStr = decrypt(
        connection.encryptedConnectionString,
        connection.encryptionIv,
        connection.encryptionTag
    );

    try {
        const client = await getClient(connectionId, connStr);
        const tables = await introspectPostgres(client);
        client.release();

        // Cache
        await prisma.schemaCache.upsert({
            where: { connectionId },
            create: {
                connectionId,
                schemaData: JSON.stringify(tables),
            },
            update: {
                schemaData: JSON.stringify(tables),
                cachedAt: new Date(),
            },
        });

        return NextResponse.json({
            connectionId,
            tables,
            cachedAt: new Date(),
            fromCache: false,
        });
    } catch (err: unknown) {
        await destroyPool(connectionId);
        return NextResponse.json(
            {
                error:
                    err instanceof Error ? err.message : "Schema introspection failed",
            },
            { status: 500 }
        );
    }
}

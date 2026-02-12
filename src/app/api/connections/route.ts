import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { encrypt, decrypt } from "@/lib/crypto";
import { testConnection } from "@/lib/pool-manager";
import {
    introspectPostgres,
    type TableInfo,
} from "@/lib/introspection/postgres";
import { detectUserTable } from "@/lib/user-detector";
import { getClient, destroyPool } from "@/lib/pool-manager";

// GET /api/connections — List all connections
export async function GET() {
    const connections = await prisma.connection.findMany({
        select: {
            id: true,
            name: true,
            dbType: true,
            isActive: true,
            lastConnectedAt: true,
            createdAt: true,
            userMapping: {
                select: {
                    tableName: true,
                    idColumn: true,
                    emailColumn: true,
                    nameColumn: true,
                    createdAtColumn: true,
                },
            },
        },
        orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(connections);
}

// POST /api/connections — Create a new connection
export async function POST(req: NextRequest) {
    const body = await req.json();
    const { name, dbType, connectionString } = body;

    if (!name || !dbType || !connectionString) {
        return NextResponse.json(
            { error: "name, dbType, and connectionString are required" },
            { status: 400 }
        );
    }

    // 1. Test connection
    const testResult = await testConnection(connectionString);
    if (!testResult.success) {
        return NextResponse.json(
            { error: `Connection failed: ${testResult.error}` },
            { status: 400 }
        );
    }

    // 2. Encrypt connection string
    const { encrypted, iv, tag } = encrypt(connectionString);

    // 3. Create DB record
    const connection = await prisma.connection.create({
        data: {
            name,
            dbType,
            encryptedConnectionString: encrypted,
            encryptionIv: iv,
            encryptionTag: tag,
            lastConnectedAt: new Date(),
        },
    });

    // 4. Introspect schema & detect user table
    let detectedUserTable: {
        tableName: string;
        idColumn: string;
        emailColumn: string | null;
        nameColumn: string | null;
        createdAtColumn: string | null;
    } | null = null;
    try {
        const connStr = decrypt(encrypted, iv, tag);
        const client = await getClient(connection.id, connStr);

        const tables: TableInfo[] = await introspectPostgres(client);
        client.release();

        // Cache schema
        await prisma.schemaCache.create({
            data: {
                connectionId: connection.id,
                schemaData: JSON.stringify(tables),
            },
        });

        // Detect user table
        const detection = detectUserTable(tables);
        if (detection) {
            await prisma.userMapping.create({
                data: {
                    connectionId: connection.id,
                    tableName: detection.mapping.tableName,
                    idColumn: detection.mapping.idColumn,
                    emailColumn: detection.mapping.emailColumn,
                    nameColumn: detection.mapping.nameColumn,
                    createdAtColumn: detection.mapping.createdAtColumn,
                },
            });
            detectedUserTable = {
                tableName: detection.mapping.tableName,
                idColumn: detection.mapping.idColumn,
                emailColumn: detection.mapping.emailColumn,
                nameColumn: detection.mapping.nameColumn,
                createdAtColumn: detection.mapping.createdAtColumn,
            };
        }
    } catch {
        // Schema introspection failure is non-fatal
        console.error("Schema introspection failed");
    }

    return NextResponse.json(
        {
            id: connection.id,
            name: connection.name,
            dbType: connection.dbType,
            isActive: connection.isActive,
            createdAt: connection.createdAt,
            detectedUserTable,
        },
        { status: 201 }
    );
}

// DELETE /api/connections — Delete connection (by id in body)
export async function DELETE(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
        return NextResponse.json({ error: "id is required" }, { status: 400 });
    }

    await destroyPool(id);
    await prisma.connection.delete({ where: { id } });

    return NextResponse.json({ success: true });
}

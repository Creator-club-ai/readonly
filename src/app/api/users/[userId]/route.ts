import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { getClient } from "@/lib/pool-manager";

interface RelatedTableData {
    tableName: string;
    fkColumn: string;
    rows: Record<string, unknown>[];
    totalCount: number;
}

export async function GET(
    req: Request,
    { params }: { params: Promise<{ userId: string }> }
) {
    const { userId } = await params;
    const { searchParams } = new URL(req.url);
    const connectionId = searchParams.get("connectionId");

    if (!connectionId) {
        return NextResponse.json(
            { error: "connectionId is required" },
            { status: 400 }
        );
    }

    const connection = await prisma.connection.findUnique({
        where: { id: connectionId },
        include: { userMapping: true, schemaCache: true },
    });

    if (!connection || !connection.userMapping) {
        return NextResponse.json(
            { error: "Connection or user mapping not found" },
            { status: 404 }
        );
    }

    const mapping = connection.userMapping;
    const connStr = decrypt(
        connection.encryptedConnectionString,
        connection.encryptionIv,
        connection.encryptionTag
    );

    const client = await getClient(connectionId, connStr);

    try {
        // 1. Core user data
        const userResult = await client.query(
            `SELECT * FROM "${mapping.tableName}" WHERE "${mapping.idColumn}" = $1 LIMIT 1`,
            [userId]
        );

        if (userResult.rows.length === 0) {
            client.release();
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        const user = userResult.rows[0];

        // 2. Discover related tables via FK
        const relatedData: RelatedTableData[] = [];

        if (connection.schemaCache) {
            const tables = JSON.parse(connection.schemaCache.schemaData);

            for (const table of tables) {
                if (table.name === mapping.tableName) continue;

                // Find FKs that reference the user table
                const fks = table.foreignKeys?.filter(
                    (fk: { referencedTable: string; referencedColumn: string }) =>
                        fk.referencedTable === mapping.tableName &&
                        fk.referencedColumn === mapping.idColumn
                ) || [];

                for (const fk of fks) {
                    try {
                        // Count
                        const countResult = await client.query(
                            `SELECT COUNT(*)::int AS count FROM "${table.name}" WHERE "${fk.columnName}" = $1`,
                            [userId]
                        );

                        // Recent rows (limit 5)
                        const rowsResult = await client.query(
                            `SELECT * FROM "${table.name}" WHERE "${fk.columnName}" = $1 ORDER BY 1 DESC LIMIT 5`,
                            [userId]
                        );

                        relatedData.push({
                            tableName: table.name,
                            fkColumn: fk.columnName,
                            rows: rowsResult.rows,
                            totalCount: countResult.rows[0].count,
                        });
                    } catch {
                        // Skip tables that fail
                    }
                }
            }
        }

        client.release();

        return NextResponse.json({
            user,
            mapping: {
                idColumn: mapping.idColumn,
                emailColumn: mapping.emailColumn,
                nameColumn: mapping.nameColumn,
                createdAtColumn: mapping.createdAtColumn,
            },
            relatedData,
        });
    } catch (err: unknown) {
        client.release();
        return NextResponse.json(
            { error: err instanceof Error ? err.message : "Query failed" },
            { status: 500 }
        );
    }
}

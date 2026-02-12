import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { getClient } from "@/lib/pool-manager";

export async function GET(req: NextRequest) {
    const connectionId = req.nextUrl.searchParams.get("connectionId");

    if (!connectionId) {
        return NextResponse.json(
            { error: "connectionId is required" },
            { status: 400 }
        );
    }

    // Get connection + mapping
    const connection = await prisma.connection.findUnique({
        where: { id: connectionId },
        include: { userMapping: true },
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
        // Total users
        const totalResult = await client.query(
            `SELECT COUNT(*)::int AS count FROM "${mapping.tableName}"`
        );
        const totalUsers = totalResult.rows[0].count;

        // New users (last 7 days)
        let newUsers = 0;
        let newUsersChange = "";
        if (mapping.createdAtColumn) {
            const newResult = await client.query(
                `SELECT COUNT(*)::int AS count FROM "${mapping.tableName}" WHERE "${mapping.createdAtColumn}" >= NOW() - INTERVAL '7 days'`
            );
            newUsers = newResult.rows[0].count;

            // Previous 7 days for comparison
            const prevResult = await client.query(
                `SELECT COUNT(*)::int AS count FROM "${mapping.tableName}" WHERE "${mapping.createdAtColumn}" >= NOW() - INTERVAL '14 days' AND "${mapping.createdAtColumn}" < NOW() - INTERVAL '7 days'`
            );
            const prevUsers = prevResult.rows[0].count;
            if (prevUsers > 0) {
                const change = ((newUsers - prevUsers) / prevUsers) * 100;
                newUsersChange = `${change >= 0 ? "+" : ""}${change.toFixed(1)}%`;
            }
        }

        client.release();

        return NextResponse.json({
            totalUsers,
            newUsers,
            newUsersChange,
            activeNow: 0, // Placeholder
        });
    } catch (err: unknown) {
        client.release();
        return NextResponse.json(
            { error: err instanceof Error ? err.message : "Query failed" },
            { status: 500 }
        );
    }
}

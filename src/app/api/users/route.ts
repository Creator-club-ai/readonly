import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { getClient } from "@/lib/pool-manager";

export async function GET(req: NextRequest) {
    const connectionId = req.nextUrl.searchParams.get("connectionId");
    const page = parseInt(req.nextUrl.searchParams.get("page") || "1");
    const limit = parseInt(req.nextUrl.searchParams.get("limit") || "20");
    const search = req.nextUrl.searchParams.get("search") || "";
    const sort = req.nextUrl.searchParams.get("sort") || "";
    const order = req.nextUrl.searchParams.get("order") || "desc";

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

    // Validate sort column against schema to prevent injection
    const schemaData = connection.schemaCache
        ? JSON.parse(connection.schemaCache.schemaData)
        : [];
    const userTable = schemaData.find(
        (t: { name: string }) => t.name === mapping.tableName
    );
    const validColumns = userTable?.columns?.map(
        (c: { name: string }) => c.name
    ) || [];

    const sortColumn =
        sort && validColumns.includes(sort)
            ? sort
            : mapping.createdAtColumn || mapping.idColumn;

    const offset = (page - 1) * limit;
    const client = await getClient(connectionId, connStr);

    try {
        // Build WHERE clause
        const conditions: string[] = [];
        const params: string[] = [];
        let paramIndex = 1;

        if (search) {
            const searchCols: string[] = [];
            if (mapping.nameColumn) {
                searchCols.push(`"${mapping.nameColumn}" ILIKE $${paramIndex}`);
                params.push(`%${search}%`);
                paramIndex++;
            }
            if (mapping.emailColumn) {
                searchCols.push(`"${mapping.emailColumn}" ILIKE $${paramIndex}`);
                params.push(`%${search}%`);
                paramIndex++;
            }
            if (searchCols.length > 0) {
                conditions.push(`(${searchCols.join(" OR ")})`);
            }
        }

        const whereClause =
            conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
        const orderDirection = order === "asc" ? "ASC" : "DESC";

        // Count query
        const countQuery = `SELECT COUNT(*)::int AS count FROM "${mapping.tableName}" ${whereClause}`;
        const countResult = await client.query(countQuery, params);
        const total = countResult.rows[0].count;

        // Data query
        const dataQuery = `SELECT * FROM "${mapping.tableName}" ${whereClause} ORDER BY "${sortColumn}" ${orderDirection} LIMIT ${limit} OFFSET ${offset}`;
        const dataResult = await client.query(dataQuery, params);

        client.release();

        return NextResponse.json({
            users: dataResult.rows,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
            mapping: {
                idColumn: mapping.idColumn,
                emailColumn: mapping.emailColumn,
                nameColumn: mapping.nameColumn,
                createdAtColumn: mapping.createdAtColumn,
            },
        });
    } catch (err: unknown) {
        client.release();
        return NextResponse.json(
            { error: err instanceof Error ? err.message : "Query failed" },
            { status: 500 }
        );
    }
}

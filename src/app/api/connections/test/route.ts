import { NextRequest, NextResponse } from "next/server";
import { testConnection } from "@/lib/pool-manager";

// POST /api/connections/test — Test a connection string
export async function POST(req: NextRequest) {
    const body = await req.json();
    const { connectionString } = body;

    if (!connectionString) {
        return NextResponse.json(
            { error: "connectionString is required" },
            { status: 400 }
        );
    }

    const result = await testConnection(connectionString);

    return NextResponse.json(result);
}

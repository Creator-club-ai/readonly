import type { TableInfo } from "./introspection/postgres";

// User table name patterns (case-insensitive)
const USER_TABLE_PATTERNS = [
    /^users?$/i,
    /^members?$/i,
    /^accounts?$/i,
    /^customers?$/i,
    /^profiles?$/i,
];

// User column patterns
const USER_COLUMN_PATTERNS = {
    email: /^(email|e_mail|user_email|mail)$/i,
    name: /^(name|username|user_name|full_name|display_name|first_name)$/i,
    password: /^(password|password_hash|hashed_password|passwd|pwd)$/i,
    createdAt: /^(created_at|signup_date|registered_at|joined_at|created|registration_date)$/i,
};

export interface UserTableDetectionResult {
    table: TableInfo;
    score: number;
    mapping: UserColumnMapping;
}

export interface UserColumnMapping {
    tableName: string;
    idColumn: string;
    emailColumn: string | null;
    nameColumn: string | null;
    createdAtColumn: string | null;
}

export function detectUserTable(
    tables: TableInfo[]
): UserTableDetectionResult | null {
    let bestResult: UserTableDetectionResult | null = null;

    for (const table of tables) {
        let score = 0;

        // Table name scoring
        if (USER_TABLE_PATTERNS.some((p) => p.test(table.name))) {
            score += 10;
        }

        // Column scoring
        const colNames = table.columns.map((c) => c.name);
        if (colNames.some((c) => USER_COLUMN_PATTERNS.email.test(c))) score += 5;
        if (colNames.some((c) => USER_COLUMN_PATTERNS.name.test(c))) score += 3;
        if (colNames.some((c) => USER_COLUMN_PATTERNS.password.test(c))) score += 3;
        if (colNames.some((c) => USER_COLUMN_PATTERNS.createdAt.test(c))) score += 2;

        if (score > (bestResult?.score ?? 0)) {
            bestResult = {
                table,
                score,
                mapping: mapUserColumns(table),
            };
        }
    }

    // Require minimum score of 8 (table name + at least email)
    return bestResult && bestResult.score >= 8 ? bestResult : null;
}

function mapUserColumns(table: TableInfo): UserColumnMapping {
    const pk = table.columns.find((c) => c.isPrimaryKey);

    return {
        tableName: table.name,
        idColumn: pk?.name || "id",
        emailColumn:
            table.columns.find((c) => USER_COLUMN_PATTERNS.email.test(c.name))
                ?.name ?? null,
        nameColumn:
            table.columns.find((c) => USER_COLUMN_PATTERNS.name.test(c.name))
                ?.name ?? null,
        createdAtColumn:
            table.columns.find((c) => USER_COLUMN_PATTERNS.createdAt.test(c.name))
                ?.name ?? null,
    };
}

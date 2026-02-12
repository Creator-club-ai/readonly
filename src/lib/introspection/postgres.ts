import { PoolClient } from "pg";

export interface ColumnInfo {
    name: string;
    dataType: string;
    isPrimaryKey: boolean;
    isForeignKey: boolean;
    isNullable: boolean;
}

export interface ForeignKeyInfo {
    columnName: string;
    referencedTable: string;
    referencedColumn: string;
}

export interface TableInfo {
    name: string;
    columns: ColumnInfo[];
    foreignKeys: ForeignKeyInfo[];
    rowCount: number;
}

export async function introspectPostgres(
    client: PoolClient
): Promise<TableInfo[]> {
    // 1. Table list
    const tablesResult = await client.query(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    ORDER BY table_name
  `);

    // 2. Columns
    const columnsResult = await client.query(`
    SELECT table_name, column_name, data_type, is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public'
    ORDER BY table_name, ordinal_position
  `);

    // 3. Primary keys
    const pkResult = await client.query(`
    SELECT tc.table_name, kcu.column_name
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
      ON tc.constraint_name = kcu.constraint_name
      AND tc.table_schema = kcu.table_schema
    WHERE tc.constraint_type = 'PRIMARY KEY'
      AND tc.table_schema = 'public'
  `);

    // 4. Foreign keys
    const fkResult = await client.query(`
    SELECT
      tc.table_name,
      kcu.column_name,
      ccu.table_name AS referenced_table,
      ccu.column_name AS referenced_column
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
      ON tc.constraint_name = kcu.constraint_name
    JOIN information_schema.constraint_column_usage ccu
      ON ccu.constraint_name = tc.constraint_name
    WHERE tc.constraint_type = 'FOREIGN KEY'
      AND tc.table_schema = 'public'
  `);

    // 5. Row counts (approximate)
    const rowCountResult = await client.query(`
    SELECT relname AS table_name, reltuples::bigint AS row_count
    FROM pg_class
    WHERE relkind = 'r'
      AND relnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
  `);

    // Build lookup maps
    const pkSet = new Set(
        pkResult.rows.map(
            (r: { table_name: string; column_name: string }) =>
                `${r.table_name}.${r.column_name}`
        )
    );

    const fkSet = new Set(
        fkResult.rows.map(
            (r: { table_name: string; column_name: string }) =>
                `${r.table_name}.${r.column_name}`
        )
    );

    const fkMap = new Map<string, ForeignKeyInfo[]>();
    for (const row of fkResult.rows) {
        const key = row.table_name;
        if (!fkMap.has(key)) fkMap.set(key, []);
        fkMap.get(key)!.push({
            columnName: row.column_name,
            referencedTable: row.referenced_table,
            referencedColumn: row.referenced_column,
        });
    }

    const rowCountMap = new Map<string, number>();
    for (const row of rowCountResult.rows) {
        rowCountMap.set(row.table_name, Number(row.row_count));
    }

    const columnMap = new Map<string, ColumnInfo[]>();
    for (const row of columnsResult.rows) {
        const key = row.table_name;
        if (!columnMap.has(key)) columnMap.set(key, []);
        columnMap.get(key)!.push({
            name: row.column_name,
            dataType: row.data_type,
            isPrimaryKey: pkSet.has(`${row.table_name}.${row.column_name}`),
            isForeignKey: fkSet.has(`${row.table_name}.${row.column_name}`),
            isNullable: row.is_nullable === "YES",
        });
    }

    // Assemble
    return tablesResult.rows.map(
        (row: { table_name: string }): TableInfo => ({
            name: row.table_name,
            columns: columnMap.get(row.table_name) || [],
            foreignKeys: fkMap.get(row.table_name) || [],
            rowCount: rowCountMap.get(row.table_name) || 0,
        })
    );
}

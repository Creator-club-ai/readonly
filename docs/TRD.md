# 기술 요구사항 정의서 (TRD): VisualDB

> 본 문서는 [PRD](./PRD.md)에 정의된 제품 요구사항을 기술적으로 어떻게 구현할 것인지 상세하게 기술합니다.

---

## 1. 시스템 아키텍처 개요

```
┌─────────────────────────────────────────────────────────┐
│                    클라이언트 (Browser)                     │
│  Next.js App Router (React + TypeScript)                │
│  ┌──────────┐  ┌──────────┐  ┌───────────────┐         │
│  │ Dashboard │  │ Schema   │  │ Natural Lang  │         │
│  │    UI     │  │ Viewer   │  │   Query UI    │         │
│  └──────────┘  └──────────┘  └───────────────┘         │
└────────────────────┬────────────────────────────────────┘
                     │ HTTPS (API Routes)
┌────────────────────▼────────────────────────────────────┐
│                   서버 (Next.js API)                      │
│  ┌──────────┐  ┌──────────┐  ┌───────────────┐         │
│  │Connection │  │ Schema   │  │  Query        │         │
│  │ Manager   │  │Introspect│  │  Engine       │         │
│  └─────┬─────┘  └─────┬────┘  └──────┬────────┘         │
│        │              │              │                  │
│  ┌─────▼──────────────▼──────────────▼────────┐         │
│  │           DB Connection Pool                │         │
│  │    (동적 연결 관리 - pg / mysql2)              │         │
│  └─────┬──────────────────────────┬────────────┘         │
└────────┼──────────────────────────┼─────────────────────┘
         │                          │
    ┌────▼─────┐              ┌─────▼──────┐
    │System DB │              │ Target DB  │
    │(Prisma/  │              │(사용자의    │
    │PostgreSQL)│              │ Postgres/  │
    │          │              │  MySQL)    │
    └──────────┘              └────────────┘
```

### 1.1 핵심 설계 원칙
- **이중 DB 구조**: System DB(메타데이터)와 Target DB(사용자 데이터)를 완전히 분리합니다.
- **Proxy 패턴**: 브라우저는 절대 Target DB에 직접 연결하지 않으며, 모든 쿼리는 서버 API를 경유합니다.
- **Read-Only 기본값**: Target DB 연결은 기본적으로 `SELECT` 권한만 허용합니다.
- **User-Centric 접근**: 모든 테이블을 보여주는 것이 아니라, **User Table을 자동으로 감지**하고, 나머지 테이블은 User와의 관계를 중심으로 탐색합니다.

---

## 2. 기술 스택 상세

| 영역 | 기술 | 버전 | 용도 |
|------|------|------|------|
| **프레임워크** | Next.js (App Router) | 16+ | 풀스택 프레임워크 |
| **언어** | TypeScript | latest | 타입 안전성 |
| **스타일링** | Tailwind CSS | 4.x | 유틸리티 CSS | 
| **UI 컴포넌트** | Shadcn/ui | latest | 접근 가능한 컴포넌트 |
| **상태 관리** | Zustand | latest | 클라이언트 상태 |
| **ORM** | Prisma | latest | System DB 관리 |
| **DB 클라이언트** | pg, mysql2 | latest | Target DB 동적 연결 |
| **시각화** | React Flow | latest | ERD/관계 그래프 |
| **데이터 그리드** | TanStack Table | latest | 테이블 뷰 |
| **차트** | Recharts | latest | 데이터 차트 |
| **인증** | NextAuth.js | latest | 사용자 인증 |
| **암호화** | crypto (Node.js) | built-in | AES-256-GCM |

---

## 3. 데이터베이스 스키마 (System DB)

### 3.1 ERD

```mermaid
erDiagram
    User ||--o{ Connection : "has many"
    Connection ||--o{ SavedView : "has many"
    Connection ||--o{ SchemaCache : "has one"
    SavedView ||--o{ Annotation : "has many"
    User ||--o{ Annotation : "writes"

    User {
        string id PK
        string email UK
        string name
        string password_hash
        datetime created_at
        datetime updated_at
    }

    Connection {
        string id PK
        string user_id FK
        string name
        string db_type "postgres | mysql"
        text encrypted_connection_string
        text encryption_iv
        boolean is_active
        datetime last_connected_at
        datetime created_at
    }

    SchemaCache {
        string id PK
        string connection_id FK
        json schema_data "테이블/컬럼/FK 정보"
        json alias_map "AI 생성 별칭 매핑"
        datetime cached_at
    }

    SavedView {
        string id PK
        string connection_id FK
        string user_id FK
        string name
        string view_type "card | table | graph"
        json filter_config
        json column_config
        string share_token "nullable, 공유 링크용"
        datetime created_at
    }

    Annotation {
        string id PK
        string saved_view_id FK
        string user_id FK
        string target_table
        string target_record_id
        text content
        datetime created_at
    }
```

### 3.2 Prisma Schema (핵심 모델)

```prisma
model User {
  id            String       @id @default(cuid())
  email         String       @unique
  name          String?
  passwordHash  String       @map("password_hash")
  connections   Connection[]
  annotations   Annotation[]
  savedViews    SavedView[]
  createdAt     DateTime     @default(now()) @map("created_at")
  updatedAt     DateTime     @updatedAt @map("updated_at")

  @@map("users")
}

model Connection {
  id                        String        @id @default(cuid())
  userId                    String        @map("user_id")
  name                      String
  dbType                    String        @map("db_type") // "postgres" | "mysql"
  encryptedConnectionString String        @map("encrypted_connection_string")
  encryptionIv              String        @map("encryption_iv")
  isActive                  Boolean       @default(true) @map("is_active")
  lastConnectedAt           DateTime?     @map("last_connected_at")
  createdAt                 DateTime      @default(now()) @map("created_at")

  user         User          @relation(fields: [userId], references: [id])
  schemaCache  SchemaCache?
  savedViews   SavedView[]

  @@map("connections")
}

model SchemaCache {
  id            String     @id @default(cuid())
  connectionId  String     @unique @map("connection_id")
  schemaData    Json       @map("schema_data")
  aliasMap      Json?      @map("alias_map")
  cachedAt      DateTime   @default(now()) @map("cached_at")

  connection    Connection @relation(fields: [connectionId], references: [id])

  @@map("schema_caches")
}

model UserMapping {
  id            String  @id @default(cuid())
  connectionId  String  @unique @map("connection_id")
  tableName     String  @map("table_name")     // "users" 테이블명
  idColumn      String  @map("id_column")      // "id" PK 컬럼명
  emailColumn   String? @map("email_column")   // "email" 컬럼명
  nameColumn    String? @map("name_column")    // "name" 컬럼명
  createdAtColumn String? @map("created_at_column") // "created_at" 컬럼명

  connection    Connection @relation(fields: [connectionId], references: [id])

  @@map("user_mappings")
}
```

---

## 4. API 설계

### 4.1 엔드포인트 목록

#### 연결 관리 (`/api/connections`)

| Method | Path | 설명 |
|--------|------|------|
| `POST` | `/api/connections` | 새 DB 연결 생성 |
| `GET` | `/api/connections` | 연결 목록 조회 |
| `POST` | `/api/connections/test` | 연결 테스트 (저장 전 검증) |
| `DELETE` | `/api/connections/:id` | 연결 삭제 |

#### 스키마 탐색 (`/api/schema`)

| Method | Path | 설명 |
|--------|------|------|
| `GET` | `/api/schema/:connectionId` | 전체 스키마 조회 (캐시 우선) |
| `POST` | `/api/schema/:connectionId/refresh` | 스키마 캐시 갱신 |
| `GET` | `/api/schema/:connectionId/tables/:tableName` | 테이블 상세 (컬럼, FK) |

#### 데이터 조회 (`/api/data`)

| Method | Path | 설명 |
|--------|------|------|
| `POST` | `/api/data/:connectionId/query` | 필터 기반 데이터 조회 |
| `GET` | `/api/data/:connectionId/tables/:tableName/rows` | 테이블 데이터 페이지네이션 |
| `GET` | `/api/data/:connectionId/tables/:tableName/rows/:id/relations` | 특정 레코드의 관계 데이터 |

#### 자연어 쿼리 (`/api/ai`)

| Method | Path | 설명 |
|--------|------|------|
| `POST` | `/api/ai/text-to-sql` | 자연어 → SQL 변환 |

### 4.2 주요 Request/Response 형식

#### `POST /api/connections` — 새 연결 생성

```typescript
// Request
interface CreateConnectionRequest {
  name: string;           // "프로덕션 DB"
  dbType: "postgres" | "mysql";
  connectionString: string; // "postgresql://user:pass@host:5432/db"
}

// Response (201)
interface CreateConnectionResponse {
  id: string;
  name: string;
  dbType: string;
  isActive: boolean;
  createdAt: string;
  // connectionString은 절대 반환하지 않음
}

### 4.3 데이터베이스 연결 문제 해결 (Troubleshooting)

#### Supabase 연결 시 `ENOTFOUND` 에러
Supabase의 Direct Connection 주소는 IPv6를 사용하므로 일부 환경에서 도메인 해제 에러가 발생할 수 있습니다. 이 경우 **Supavisor (Pooler)** 주소를 사용해야 합니다.
- **포트**: 6543 (Transaction/Session mode)
- **호스트 형태**: `*.pooler.supabase.com`
- **SSL 옵션**: 반드시 `?sslmode=require`를 추가해야 할 수 있습니다.
```

#### `GET /api/schema/:connectionId` — 스키마 조회

```typescript
// Response (200)
interface SchemaResponse {
  connectionId: string;
  tables: TableInfo[];
  cachedAt: string;
}

interface TableInfo {
  name: string;             // 원본: "tbl_usr_01"
  alias: string;            // AI 별칭: "사용자"
  columns: ColumnInfo[];
  foreignKeys: ForeignKeyInfo[];
  rowCount: number;         // 대략적인 행 수
}

interface ColumnInfo {
  name: string;             // "created_at"
  alias: string;            // "생성일"
  dataType: string;         // "timestamp"
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  isNullable: boolean;
  isHidden: boolean;        // 기술 컬럼 자동 숨김 여부
}

interface ForeignKeyInfo {
  columnName: string;
  referencedTable: string;
  referencedColumn: string;
}
```

---

## 5. 핵심 모듈 상세 설계

### 5.1 Connection Manager (연결 관리자)

**역할**: Target DB 연결 문자열의 암호화/복호화, 연결 풀 관리.

```typescript
// lib/crypto.ts
import { createCipheriv, createDecipheriv, randomBytes } from "crypto";

const ALGORITHM = "aes-256-gcm";
const KEY = Buffer.from(process.env.ENCRYPTION_KEY!, "hex"); // 32 bytes

export function encrypt(text: string): { encrypted: string; iv: string; tag: string } {
  const iv = randomBytes(16);
  const cipher = createCipheriv(ALGORITHM, KEY, iv);
  let encrypted = cipher.update(text, "utf8", "hex");
  encrypted += cipher.final("hex");
  const tag = cipher.getAuthTag().toString("hex");
  return { encrypted, iv: iv.toString("hex"), tag };
}

export function decrypt(encrypted: string, iv: string, tag: string): string {
  const decipher = createDecipheriv(ALGORITHM, KEY, Buffer.from(iv, "hex"));
  decipher.setAuthTag(Buffer.from(tag, "hex"));
  let decrypted = decipher.update(encrypted, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}
```

### 5.2 Schema Introspector (스키마 탐색기)

**역할**: Target DB에 접속하여 테이블, 컬럼, FK 정보를 추출합니다.

```typescript
// lib/introspection/postgres.ts
export async function introspectPostgres(client: PoolClient): Promise<TableInfo[]> {
  // 1. 테이블 목록 조회
  const tables = await client.query(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
  `);

  // 2. 각 테이블별 컬럼 정보 조회
  const columns = await client.query(`
    SELECT table_name, column_name, data_type, is_nullable,
           column_default
    FROM information_schema.columns 
    WHERE table_schema = 'public'
    ORDER BY table_name, ordinal_position
  `);

  // 3. FK 관계 조회
  const foreignKeys = await client.query(`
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
  `);

  // 4. 대략적인 행 수 조회 (pg_stat 활용)
  const rowCounts = await client.query(`
    SELECT relname AS table_name, reltuples::bigint AS row_count
    FROM pg_class
    WHERE relkind = 'r' AND relnamespace = 'public'::regnamespace
  `);

  // ... 조합하여 TableInfo[] 반환
}
```

### 5.3 Smart Column Classifier (스마트 컬럼 분류기)

**역할**: 컬럼의 이름/타입/관계를 분석하여 "숨김 여부"와 "핵심 지표 여부"를 판단합니다.

```typescript
// lib/classifier.ts

// 자동 숨김 대상 패턴
const HIDDEN_PATTERNS = [
  /^id$/i,
  /_id$/i,          // user_id, order_id 등 FK
  /^uuid$/i,
  /^created_at$/i,
  /^updated_at$/i,
  /^deleted_at$/i,
  /^_/,             // 언더스코어로 시작하는 내부 컬럼
];

// 핵심 지표 후보 패턴
const KEY_METRIC_PATTERNS = [
  /^(name|title|label)$/i,
  /^(email|phone)$/i,
  /^(status|state|type)$/i,
  /^(amount|price|total)$/i,
];

export function classifyColumn(columnName: string, dataType: string): ColumnClassification {
  return {
    isHidden: HIDDEN_PATTERNS.some((p) => p.test(columnName)),
    isKeyMetric: KEY_METRIC_PATTERNS.some((p) => p.test(columnName)),
  };
}
```

### 5.4 AI Alias Generator (AI 별칭 생성기)

**역할**: LLM을 활용하여 `tbl_usr_01` → `사용자`, `created_at` → `생성일` 등의 별칭을 자동 생성합니다.

```typescript
// lib/ai/alias-generator.ts
export async function generateAliases(
  schemaData: TableInfo[]
): Promise<AliasMap> {
  const prompt = `
다음 데이터베이스 스키마의 테이블명과 컬럼명을 
비개발자가 이해할 수 있는 한국어 별칭으로 변환해주세요.

스키마:
${JSON.stringify(schemaData, null, 2)}

JSON 형식으로 반환:
{
  "tables": { "원본_테이블명": "한국어_별칭", ... },
  "columns": { "테이블명.컬럼명": "한국어_별칭", ... }
}`;

  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
  });

  return JSON.parse(response.choices[0].message.content!);
}
```

### 5.5 User Table Detector (유저 테이블 감지기)

**역할**: DB 연결 시 여러 테이블 중에서 "User" 테이블을 자동으로 식별합니다.

```typescript
// lib/user-detector.ts

// 유저 테이블 후보 패턴
const USER_TABLE_PATTERNS = [
  /^users?$/i,
  /^members?$/i,
  /^accounts?$/i,
  /^customers?$/i,
];

// 유저 컬럼 후보 패턴
const USER_COLUMN_PATTERNS = {
  email: /^(email|e_mail|user_email)$/i,
  name: /^(name|username|user_name|full_name)$/i,
  password: /^(password|password_hash|hashed_password)$/i,
};

export function detectUserTable(tables: TableInfo[]): TableInfo | null {
  let maxScore = 0;
  let userTable: TableInfo | null = null;

  for (const table of tables) {
    let score = 0;

    // 테이블명 점수
    if (USER_TABLE_PATTERNS.some(p => p.test(table.name))) {
      score += 10;
    }

    // 컬럼명 점수
    const columns = table.columns.map(c => c.name.toLowerCase());
    if (columns.some(c => USER_COLUMN_PATTERNS.email.test(c))) score += 5;
    if (columns.some(c => USER_COLUMN_PATTERNS.name.test(c))) score += 3;
    if (columns.some(c => USER_COLUMN_PATTERNS.password.test(c))) score += 3;

    if (score > maxScore) {
      maxScore = score;
      userTable = table;
    }
  }

  return maxScore >= 8 ? userTable : null; // 최소 점수 8점 이상
}

export function mapUserColumns(table: TableInfo): UserMapping {
  const mapping: Partial<UserMapping> = {
    tableName: table.name,
    idColumn: table.columns.find(c => c.isPrimaryKey)?.name || 'id',
  };

  for (const col of table.columns) {
    if (USER_COLUMN_PATTERNS.email.test(col.name)) {
      mapping.emailColumn = col.name;
    }
    if (USER_COLUMN_PATTERNS.name.test(col.name)) {
      mapping.nameColumn = col.name;
    }
    if (/created_at|signup_date|registered_at/i.test(col.name)) {
      mapping.createdAtColumn = col.name;
    }
  }

  return mapping as UserMapping;
}
```

---

## 6. 프론트엔드 컴포넌트 구조

```
src/
├── app/
│   ├── layout.tsx                    # 루트 레이아웃
│   ├── page.tsx                      # 랜딩 페이지
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── register/page.tsx
│   ├── (dashboard)/
│   │   ├── layout.tsx                # 사이드바 + 헤더
│   │   ├── page.tsx                  # 대시보드 홈
│   │   └── [connectionId]/
│   │       ├── page.tsx              # 스키마 개요
│   │       ├── schema/page.tsx       # ERD 그래프 뷰
│   │       └── tables/
│   │           └── [tableName]/
│   │               └── page.tsx      # 테이블 데이터 뷰
│   └── api/
│       ├── connections/
│       ├── schema/
│       ├── data/
│       └── ai/
├── components/
│   ├── ui/                           # Shadcn/ui 기본 컴포넌트
│   ├── layout/
│   │   ├── Sidebar.tsx               # 연결 목록 + 테이블 트리
│   │   └── Header.tsx                # 검색바 + 유저 메뉴
│   ├── connection/
│   │   ├── ConnectionModal.tsx       # 연결 생성/편집 모달
│   │   └── ConnectionCard.tsx        # 연결 상태 카드
│   ├── schema/
│   │   ├── SchemaGraph.tsx           # React Flow ERD
│   │   ├── TableNode.tsx             # ERD 내 테이블 노드
│   │   └── RelationEdge.tsx          # FK 관계 엣지
│   ├── data/
│   │   ├── CardView.tsx              # 카드형 레코드 뷰
│   │   ├── TableView.tsx             # TanStack Table 그리드
│   │   ├── RecordDetailPanel.tsx     # 레코드 상세 + 관계
│   │   └── FilterBar.tsx             # 노코드 필터 UI
│   └── query/
│       ├── NaturalLanguageInput.tsx   # 자연어 검색창
│       └── QueryResultView.tsx        # 쿼리 결과 표시
├── lib/
│   ├── crypto.ts                     # 암호화/복호화
│   ├── db.ts                         # Prisma 클라이언트
│   ├── pool-manager.ts              # Target DB 연결 풀 관리
│   ├── introspection/
│   │   ├── postgres.ts
│   │   └── mysql.ts
│   ├── classifier.ts                # 스마트 컬럼 분류
│   └── ai/
│       ├── alias-generator.ts       # AI 별칭 생성
│       └── text-to-sql.ts           # 자연어 → SQL
└── stores/
    ├── connectionStore.ts
    ├── schemaStore.ts
    └── queryStore.ts
```

---

## 7. 보안 요구사항

| 항목 | 요구사항 | 구현 방식 |
|------|---------|----------|
| **자격 증명 저장** | 연결 문자열 평문 저장 금지 | AES-256-GCM 암호화 |
| **암호화 키 관리** | 환경 변수로 분리 | `ENCRYPTION_KEY` (32 bytes hex) |
| **Target DB 접근** | Read-Only 강제 | `SET default_transaction_read_only = ON` 또는 DB 유저 권한 제한 권고 |
| **API 인증** | 인증된 사용자만 접근 | NextAuth.js 세션 기반 |
| **SSL 연결** | Target DB에 SSL 연결 지원 | `pg` 클라이언트 `ssl: { rejectUnauthorized: false }` 옵션 |
| **SQL Injection** | 자연어 → SQL 결과 검증 | 파라미터 바인딩 강제, `DROP/DELETE/UPDATE/INSERT` 문 차단 |

---

## 8. 성능 요구사항

| 항목 | 목표 | 전략 |
|------|------|------|
| **스키마 로딩** | < 3초 | `SchemaCache` 테이블에 캐싱, 수동 새로고침 |
| **데이터 조회** | < 2초 (1,000행 이하) | 서버 사이드 페이지네이션 (LIMIT/OFFSET) |
| **대용량 테이블** | 100만행 이상 지원 | 커서 기반 페이지네이션, 행 수 추정치 표시 |
| **동시 연결** | 연결당 풀 5개 | `pg.Pool` / `mysql2.createPool` 사용 |
| **ERD 렌더링** | 50개 테이블까지 부드러운 렌더링 | React Flow 가상화, 초과 시 그룹핑 |

---

## 9. 환경 변수 (.env)

```env
# System DB
DATABASE_URL="postgresql://user:pass@localhost:5432/visualdb"

# 암호화
ENCRYPTION_KEY="64자리_hex_문자열"

# 인증
NEXTAUTH_SECRET="..."
NEXTAUTH_URL="http://localhost:3000"

# AI (자연어 쿼리)
OPENAI_API_KEY="sk-..."
```

---

## 10. 비기능 요구사항

- **브라우저 호환**: Chrome, Safari, Firefox, Edge 최신 2개 버전.
- **반응형**: 데스크톱 우선, 태블릿 지원 (모바일은 Phase 2).
- **접근성**: Shadcn/ui 기반으로 WCAG 2.1 AA 수준 준수.
- **배포**: Vercel (프론트/API) + 관리형 PostgreSQL (Supabase / Neon 등).

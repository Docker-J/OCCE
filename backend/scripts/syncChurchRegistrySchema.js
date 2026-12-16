import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendDir = path.resolve(__dirname, "..");
const rootDir = path.resolve(backendDir, "..");

const devVarsPath = path.join(rootDir, ".dev.vars");
const backendEnvPath = path.join(backendDir, ".env");

if (fs.existsSync(devVarsPath)) {
  dotenv.config({ path: devVarsPath });
}
if (fs.existsSync(backendEnvPath)) {
  dotenv.config({ path: backendEnvPath });
}

const {
  CLOUDFLARE_ACCOUNT_ID,
  CLOUDFLARE_D1_DATABASE_ID,
  CLOUDFLARE_API_KEY,
} = process.env;

if (!CLOUDFLARE_ACCOUNT_ID || !CLOUDFLARE_D1_DATABASE_ID || !CLOUDFLARE_API_KEY) {
  console.error("❌ Missing Cloudflare D1 environment variables.");
  process.exit(1);
}

const executeD1 = async (sql, params = []) => {
  const url = `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/d1/database/${CLOUDFLARE_D1_DATABASE_ID}/query`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${CLOUDFLARE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ sql, params }),
  });

  const data = await res.json();
  if (!data.success) {
    throw new Error(`D1 Query Error (${sql.slice(0, 60)}): ${JSON.stringify(data.errors)}`);
  }
  return data.result?.[0]?.results || [];
};

async function syncSchema() {
  console.log("🚀 Synchronizing church registry D1 schema...\n");

  // 1. gardens columns
  const gardenCols = await executeD1("PRAGMA table_info(gardens)");
  const gardenColNames = new Set(gardenCols.map((c) => c.name));

  if (!gardenColNames.has("category")) {
    console.log("➕ Adding gardens.category column...");
    await executeD1("ALTER TABLE gardens ADD COLUMN category TEXT NOT NULL DEFAULT 'ADULT'");
  }
  if (!gardenColNames.has("sub_leader_member_id")) {
    console.log("➕ Adding gardens.sub_leader_member_id column...");
    await executeD1("ALTER TABLE gardens ADD COLUMN sub_leader_member_id INTEGER NULL");
  }

  // 2. garden_sub_leaders table
  await executeD1(`
    CREATE TABLE IF NOT EXISTS garden_sub_leaders (
      garden_id INTEGER NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
      member_id INTEGER NOT NULL REFERENCES church_members(id) ON DELETE CASCADE,
      PRIMARY KEY (garden_id, member_id)
    )
  `);
  await executeD1("CREATE INDEX IF NOT EXISTS idx_garden_sub_leaders_member ON garden_sub_leaders(member_id)");

  // 3. households.household_name nullable check
  const householdCols = await executeD1("PRAGMA table_info(households)");
  const hhNameCol = householdCols.find((c) => c.name === "household_name");
  if (hhNameCol && hhNameCol.notnull === 1) {
    const [{ cnt: hhCount }] = await executeD1("SELECT COUNT(*) AS cnt FROM households");
    const [{ cnt: memberCount }] = await executeD1("SELECT COUNT(*) AS cnt FROM church_members");
    if (hhCount === 0 && memberCount === 0) {
      console.log("🔄 Recreating empty households table to make household_name nullable...");
      await executeD1("PRAGMA foreign_keys = OFF");
      try {
        await executeD1("DROP TABLE households");
        await executeD1(`
          CREATE TABLE households (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            household_name TEXT,
            garden_id INTEGER NOT NULL DEFAULT 1,
            address TEXT,
            address_detail TEXT,
            city TEXT DEFAULT 'Edmonton',
            province TEXT DEFAULT 'AB',
            postal_code TEXT,
            notes TEXT,
            FOREIGN KEY (garden_id) REFERENCES gardens(id) ON DELETE RESTRICT
          )
        `);
      } finally {
        await executeD1("PRAGMA foreign_keys = ON");
      }
    } else {
      throw new Error(
        `households.household_name is NOT NULL but table is non-empty (households=${hhCount}, members=${memberCount}). Manual migration required.`,
      );
    }
  }

  // 4. Ensure default unassigned garden & all indexes exist
  await executeD1("INSERT OR IGNORE INTO gardens (id, name, order_num, is_active) VALUES (1, '미배정', 999, 1)");

  const indexStatements = [
    "CREATE INDEX IF NOT EXISTS idx_gardens_active_order ON gardens(is_active, order_num)",
    "CREATE INDEX IF NOT EXISTS idx_gardens_leader ON gardens(leader_member_id) WHERE leader_member_id IS NOT NULL",
    "CREATE INDEX IF NOT EXISTS idx_gardens_sub_leader ON gardens(sub_leader_member_id) WHERE sub_leader_member_id IS NOT NULL",
    "CREATE INDEX IF NOT EXISTS idx_households_garden_id ON households(garden_id)",
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_head_per_household ON church_members(household_id) WHERE is_head = 1 AND status != 'REMOVED'",
    "CREATE INDEX IF NOT EXISTS idx_members_household_id ON church_members(household_id)",
    "CREATE INDEX IF NOT EXISTS idx_members_custom_garden ON church_members(custom_garden_id) WHERE custom_garden_id IS NOT NULL",
    "CREATE INDEX IF NOT EXISTS idx_members_auth_lookup ON church_members(name, phone_clean) WHERE status != 'REMOVED'",
    "CREATE INDEX IF NOT EXISTS idx_members_cognito_sub ON church_members(cognito_sub) WHERE cognito_sub IS NOT NULL",
    "CREATE INDEX IF NOT EXISTS idx_members_position ON church_members(position) WHERE status = 'ACTIVE'",
    "CREATE INDEX IF NOT EXISTS idx_members_baptism ON church_members(baptism_status) WHERE status != 'REMOVED'",
    "CREATE INDEX IF NOT EXISTS idx_members_status_dept ON church_members(status, department)",
    "CREATE INDEX IF NOT EXISTS idx_courses_active_order ON courses(is_active, order_num)",
    "CREATE INDEX IF NOT EXISTS idx_course_cohorts_course ON course_cohorts(course_id, status)",
    "CREATE INDEX IF NOT EXISTS idx_member_courses_member ON member_courses(member_id, status)",
    "CREATE INDEX IF NOT EXISTS idx_member_courses_cohort ON member_courses(cohort_id, status)",
    "CREATE INDEX IF NOT EXISTS idx_visitations_timeline ON visitation_records(household_id, visit_date DESC)",
  ];

  for (const stmt of indexStatements) {
    await executeD1(stmt);
  }

  // 5. Verification printout
  const updatedGardens = await executeD1("PRAGMA table_info(gardens)");
  const updatedHouseholds = await executeD1("PRAGMA table_info(households)");
  const subLeaders = await executeD1("PRAGMA table_info(garden_sub_leaders)");

  console.log("\n✅ Schema sync complete!");
  console.log("gardens columns:", updatedGardens.map((c) => c.name).join(", "));
  console.log(
    "households.household_name notnull:",
    updatedHouseholds.find((c) => c.name === "household_name")?.notnull,
  );
  console.log("garden_sub_leaders columns:", subLeaders.map((c) => c.name).join(", "));
}

syncSchema().catch((err) => {
  console.error("❌ Schema sync failed:", err);
  process.exit(1);
});

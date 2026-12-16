import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { getDriveClient, getSheetsClient } from "../api/googleClients.js";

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

const isDryRun = process.argv.includes("--dry-run");
const env = process.env;

const CLOUDFLARE_ACCOUNT_ID = env.CLOUDFLARE_ACCOUNT_ID;
const CLOUDFLARE_D1_DATABASE_ID = env.CLOUDFLARE_D1_DATABASE_ID;
const CLOUDFLARE_API_KEY = env.CLOUDFLARE_API_KEY;
const DRIVE_GATHERING_FOLDER_ID = env.DRIVE_GATHERING_FOLDER_ID;

if (!DRIVE_GATHERING_FOLDER_ID) {
  console.error("❌ Missing DRIVE_GATHERING_FOLDER_ID in environment variables.");
  process.exit(1);
}

if (!isDryRun && (!CLOUDFLARE_ACCOUNT_ID || !CLOUDFLARE_D1_DATABASE_ID || !CLOUDFLARE_API_KEY)) {
  console.error("❌ Missing Cloudflare D1 environment variables (CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_D1_DATABASE_ID, CLOUDFLARE_API_KEY).");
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
    throw new Error(`D1 Query Error: ${JSON.stringify(data.errors)}`);
  }
  return data.result?.[0] || {};
};

const listDriveItems = async (drive, q) => {
  const all = [];
  let pageToken = undefined;
  do {
    const res = await drive.files.list({
      q,
      spaces: "drive",
      fields: "nextPageToken, files(id, name, mimeType, createdTime, modifiedTime)",
      supportsAllDrives: true,
      includeItemsFromAllDrives: true,
      pageSize: 500,
      pageToken,
    });
    if (res.data.files?.length) {
      all.push(...res.data.files);
    }
    pageToken = res.data.nextPageToken;
  } while (pageToken);
  return all;
};

const parseSpreadsheetReport = async (sheets, file, fallbackGardenName) => {
  const meta = await sheets.spreadsheets.get({
    spreadsheetId: file.id,
    fields: "sheets.properties.title",
  });
  const sheetTitles = (meta.data.sheets || []).map((s) => s.properties.title);
  const memberTab =
    sheetTitles.find((t) => t.trim() === fallbackGardenName.trim()) ||
    sheetTitles.find((t) => t !== "모임정보");

  const ranges = [];
  if (sheetTitles.includes("모임정보")) {
    ranges.push("'모임정보'!A1:B10");
  }
  if (memberTab) {
    ranges.push(`'${memberTab}'!A:B`);
  }

  if (ranges.length === 0) return null;

  const batchResp = await sheets.spreadsheets.values.batchGet({
    spreadsheetId: file.id,
    ranges,
  });

  const valueRanges = batchResp.data.valueRanges || [];
  let infoValues = [];
  let memberValues = [];

  valueRanges.forEach((vr, idx) => {
    if (ranges[idx].startsWith("'모임정보'")) {
      infoValues = vr.values || [];
    } else {
      memberValues = vr.values || [];
    }
  });

  const infoMap = {};
  infoValues.forEach(([k, v]) => {
    if (k) infoMap[String(k).trim()] = v != null ? String(v) : "";
  });

  const gardenName = (infoMap["모임정원"] || fallbackGardenName || memberTab || "").trim();
  const gatheringDateTime = (infoMap["모임일시"] || "").trim();
  let date = "";
  let time = "";

  if (gatheringDateTime) {
    const parts = gatheringDateTime.split(/\s+/);
    if (/^\d{4}-\d{2}-\d{2}$/.test(parts[0])) {
      date = parts[0];
    }
    if (parts[1]) {
      time = parts[1];
    }
  }

  if (!date) {
    const fileDateMatch = file.name.match(/_(\d{4}-\d{2}-\d{2})$/);
    if (fileDateMatch) date = fileDateMatch[1];
  }

  if (!gardenName || !date) return null;

  const attendees = [];
  const absentees = [];
  memberValues.forEach((row) => {
    const memberName = (row[0] || "").toString().trim();
    const attendedVal = row[1];
    if (!memberName || memberName === "이름" || memberName === "성명") return;

    if (attendedVal === true || attendedVal === "TRUE" || attendedVal === "true") {
      attendees.push(memberName);
    } else {
      absentees.push(memberName);
    }
  });

  const location = (infoMap["모임장소"] || "").trim();
  const notes = infoMap["모임내용 및 기도제목"] || "";
  const createdAt = file.createdTime || new Date().toISOString();
  const updatedAt = file.modifiedTime || createdAt;

  return {
    id: crypto.randomUUID(),
    gardenName,
    date,
    time,
    location,
    notes,
    attendees,
    absentees,
    attendeeCount: attendees.length,
    totalCount: attendees.length + absentees.length,
    submittedBy: "Drive 마이그레이션",
    createdAt,
    updatedAt,
  };
};

async function runMigration() {
  console.log(
    `🚀 Starting Google Drive -> D1 gathering reports migration (${isDryRun ? "DRY RUN" : "LIVE"})...\n`,
  );

  if (!isDryRun) {
    console.log("1️⃣ Ensuring garden_gathering_reports table & indexes exist in D1...");
    await executeD1(`
      CREATE TABLE IF NOT EXISTS garden_gathering_reports (
        id TEXT PRIMARY KEY,
        garden_name TEXT NOT NULL,
        date TEXT NOT NULL,
        time TEXT DEFAULT '',
        location TEXT DEFAULT '',
        notes TEXT DEFAULT '',
        attendees TEXT NOT NULL DEFAULT '[]',
        absentees TEXT NOT NULL DEFAULT '[]',
        attendee_count INTEGER NOT NULL DEFAULT 0,
        total_count INTEGER NOT NULL DEFAULT 0,
        submitted_by TEXT DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(garden_name, date)
      );
    `);
    await executeD1(
      "CREATE INDEX IF NOT EXISTS idx_garden_gathering_reports_date ON garden_gathering_reports(date DESC, garden_name);",
    );
    await executeD1(
      "CREATE INDEX IF NOT EXISTS idx_garden_gathering_reports_garden_date ON garden_gathering_reports(garden_name, date DESC);",
    );
  }

  const drive = getDriveClient(env);
  const sheets = getSheetsClient(env);

  // List subfolders (one per garden) and any stray root files
  const rootItems = await listDriveItems(
    drive,
    `'${DRIVE_GATHERING_FOLDER_ID}' in parents and trashed = false`,
  );

  const folders = rootItems.filter(
    (f) => f.mimeType === "application/vnd.google-apps.folder",
  );
  const rootFiles = rootItems.filter(
    (f) =>
      f.mimeType === "application/vnd.google-apps.spreadsheet" &&
      /^.+_\d{4}-\d{2}-\d{2}$/.test(f.name),
  );

  console.log(
    `Found ${folders.length} garden folder(s) and ${rootFiles.length} root-level report file(s).`,
  );

  const fileTasks = [];
  for (const folder of folders) {
    const subFiles = await listDriveItems(
      drive,
      `'${folder.id}' in parents and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`,
    );
    for (const file of subFiles) {
      fileTasks.push({ file, gardenName: folder.name.trim() });
    }
  }
  for (const file of rootFiles) {
    const match = file.name.match(/^(.+)_(\d{4}-\d{2}-\d{2})$/);
    if (match) {
      fileTasks.push({ file, gardenName: match[1].trim() });
    }
  }

  console.log(`Total spreadsheet files discovered: ${fileTasks.length}\n`);

  const records = [];
  for (const { file, gardenName } of fileTasks) {
    try {
      const parsed = await parseSpreadsheetReport(sheets, file, gardenName);
      if (!parsed) {
        console.warn(`⚠️ Skipping unreadable/incomplete file: ${file.name} (${file.id})`);
        continue;
      }
      records.push(parsed);
    } catch (err) {
      console.warn(`⚠️ Failed to parse ${file.name} (${file.id}): ${err.message}`);
    }
  }

  console.log(`Parsed ${records.length} valid gathering report(s).`);

  if (isDryRun) {
    console.log("\nSample parsed records (up to 5):");
    records.slice(0, 5).forEach((r) => {
      console.log(
        ` - [${r.date}] ${r.gardenName} | ${r.time || "-"} | ${r.location || "-"} | 참석 ${r.attendeeCount}/${r.totalCount}`,
      );
    });
    console.log("\n✅ Dry run complete. No rows written to D1.");
    return;
  }

  let inserted = 0;
  let skipped = 0;
  for (const r of records) {
    const res = await executeD1(
      `INSERT OR IGNORE INTO garden_gathering_reports (
        id, garden_name, date, time, location, notes,
        attendees, absentees, attendee_count, total_count,
        submitted_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        r.id,
        r.gardenName,
        r.date,
        r.time,
        r.location,
        r.notes,
        JSON.stringify(r.attendees),
        JSON.stringify(r.absentees),
        r.attendeeCount,
        r.totalCount,
        r.submittedBy,
        r.createdAt,
        r.updatedAt,
      ],
    );
    const changes = res?.meta?.changes ?? 0;
    if (changes > 0) inserted += 1;
    else skipped += 1;
  }

  console.log(`\n🎉 Migration complete! Inserted: ${inserted}, Skipped (already exists): ${skipped}`);
}

runMigration().catch((err) => {
  console.error("❌ Migration failed:", err);
  process.exit(1);
});

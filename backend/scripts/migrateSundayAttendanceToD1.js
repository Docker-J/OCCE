import fs from "fs";
import os from "os";
import path from "path";
import { execFileSync } from "child_process";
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
const DRIVE_WEEKLY_FOLDER_ID = env.DRIVE_WEEKLY_FOLDER_ID;

const USE_D1_REST_API = Boolean(
  CLOUDFLARE_ACCOUNT_ID && CLOUDFLARE_D1_DATABASE_ID && CLOUDFLARE_API_KEY,
);

const SYSTEM_TABS = new Set([
  "정원지기",
  "종합통계",
  "출석부",
  "출석보고",
  "정원모임보고",
]);
const EXCLUDED_GARDEN_NAMES = new Set(["온라인", "교역자"]);
const LEGACY_MEMBER_ALIASES = new Map([
  ["푸른숲::김폴라", 378], // 김슬기 (Paula Kim)
  ["새벽::애나 K.", 290], // 애나 칼마노비치 (Anna Jane Kalmanovitch)
  ["샬롬::테오 비곤", 297], // 이테오 (Téo Bigorgne)
  ["가나안::구도미닉", 341], // 구도니믹본 (Dominic Bon Koo)
  ["빛과소금::이언 K.", 112], // 이언 칼마노비치 (Ian Kalmanovitch)
  ["하나::김민회", 382], // 김미회 (오타 보정)
]);
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

if (!DRIVE_WEEKLY_FOLDER_ID) {
  console.error("❌ Missing DRIVE_WEEKLY_FOLDER_ID in environment variables.");
  process.exit(1);
}

const sqlLiteral = (val) => {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "number") return Number.isFinite(val) ? String(val) : "NULL";
  if (typeof val === "boolean") return val ? "1" : "0";
  return `'${String(val).replace(/'/g, "''")}'`;
};

const queryD1Rest = async (sql, params = []) => {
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
  return data.result?.[0]?.results || [];
};

const queryD1Wrangler = (sql) => {
  const raw = execFileSync(
    "npx",
    ["-y", "wrangler", "d1", "execute", "DB", "--remote", "--json", "--command", sql],
    {
      cwd: rootDir,
      encoding: "utf-8",
      maxBuffer: 50 * 1024 * 1024,
    },
  );
  const parsed = JSON.parse(raw);
  const first = Array.isArray(parsed) ? parsed[0] : parsed;
  if (!first?.success) {
    throw new Error(`Wrangler D1 Error: ${raw}`);
  }
  return first.results || [];
};

const queryD1 = async (sql) => {
  if (USE_D1_REST_API) {
    return await queryD1Rest(sql);
  }
  return queryD1Wrangler(sql);
};

const executeSqlBatch = async (statements) => {
  if (statements.length === 0) return;

  if (USE_D1_REST_API) {
    const chunkSize = 40;
    for (let i = 0; i < statements.length; i += chunkSize) {
      const chunk = statements.slice(i, i + chunkSize).join("\n");
      await queryD1Rest(chunk);
    }
    return;
  }

  const chunkSize = 150;
  for (let i = 0; i < statements.length; i += chunkSize) {
    const chunk = statements.slice(i, i + chunkSize).join("\n");
    const tmpFile = path.join(
      os.tmpdir(),
      `occe_sunday_att_mig_${Date.now()}_${i}.sql`,
    );
    fs.writeFileSync(tmpFile, chunk, "utf-8");
    try {
      execFileSync(
        "npx",
        ["-y", "wrangler", "d1", "execute", "DB", "--remote", "--yes", "--file", tmpFile],
        {
          cwd: rootDir,
          stdio: "pipe",
          maxBuffer: 50 * 1024 * 1024,
        },
      );
    } finally {
      try {
        fs.unlinkSync(tmpFile);
      } catch {
        // ignore cleanup errors
      }
    }
  }
};

const listAllWeeklyFiles = async (drive, folderId) => {
  const all = [];
  let pageToken = undefined;
  do {
    const res = await drive.files.list({
      q: `'${folderId}' in parents and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`,
      spaces: "drive",
      fields: "nextPageToken, files(id, name, createdTime, modifiedTime)",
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

  return all
    .filter((f) => f.name && f.name.startsWith("OCCE_정원출석부_"))
    .map((f) => ({
      ...f,
      date: f.name.replace("OCCE_정원출석부_", "").trim(),
    }))
    .filter((f) => DATE_REGEX.test(f.date))
    .sort((a, b) => a.date.localeCompare(b.date));
};

const buildMemberMatcher = (members) => {
  const byId = new Map();
  const byGardenActive = new Map();
  const byGardenInactive = new Map();
  const globalActive = new Map();
  const globalInactive = new Map();

  const push = (map, key, member) => {
    const list = map.get(key);
    if (list) list.push(member);
    else map.set(key, [member]);
  };

  for (const m of members) {
    byId.set(m.id, m);
    const name = String(m.name || "").trim();
    if (!name) continue;
    const gKey = `${m.effective_garden_id}::${name}`;
    if (m.status === "ACTIVE") {
      push(byGardenActive, gKey, m);
      push(globalActive, name, m);
    } else {
      push(byGardenInactive, gKey, m);
      push(globalInactive, name, m);
    }
  }

  return (gardenId, gardenName, rawName) => {
    const name = String(rawName || "").trim();
    const aliasId = LEGACY_MEMBER_ALIASES.get(`${gardenName}::${name}`);
    if (aliasId && byId.has(aliasId)) {
      return byId.get(aliasId);
    }

    const gKey = `${gardenId}::${name}`;

    const candidates = [
      byGardenActive.get(gKey),
      byGardenInactive.get(gKey),
      globalActive.get(name),
      globalInactive.get(name),
    ];

    for (const list of candidates) {
      if (list && list.length === 1) {
        return list[0];
      }
    }
    return null;
  };
};

const escapeSheetTitle = (title) => `'${String(title).replace(/'/g, "''")}'`;

const parseWeeklySpreadsheet = async (sheets, file, gardenByName, matchMember) => {
  const meta = await sheets.spreadsheets.get({
    spreadsheetId: file.id,
    fields: "sheets(properties(title))",
  });

  const allTabs = (meta.data.sheets || [])
    .map((s) => s.properties?.title)
    .filter(Boolean);

  const hasSummaryTab = allTabs.includes("종합통계");
  const candidateGardenTabs = allTabs.filter(
    (name) =>
      !SYSTEM_TABS.has(name.trim()) &&
      !EXCLUDED_GARDEN_NAMES.has(name.trim()) &&
      !DATE_REGEX.test(name.trim()),
  );

  const matchedTabs = [];
  const unmatchedTabs = [];
  for (const tabName of candidateGardenTabs) {
    const trimmed = tabName.trim();
    const garden = gardenByName.get(trimmed);
    if (garden) {
      matchedTabs.push({ tabName, garden });
    } else {
      unmatchedTabs.push(trimmed);
    }
  }

  const ranges = [];
  if (hasSummaryTab) {
    ranges.push(`${escapeSheetTitle("종합통계")}!A:F`);
  }
  for (const { tabName } of matchedTabs) {
    ranges.push(`${escapeSheetTitle(tabName)}!A:B`);
  }

  if (ranges.length === 0) {
    return { gardenReports: [], unmatchedTabs, unmatchedMembers: [], matchedMemberCount: 0 };
  }

  const sheetResp = await sheets.spreadsheets.get({
    spreadsheetId: file.id,
    ranges,
    fields:
      "sheets(properties(title),data(rowData(values(userEnteredValue,formattedValue,note))))",
  });

  const sheetsList = sheetResp.data.sheets || [];
  const sheetByTitle = new Map();
  for (const s of sheetsList) {
    const t = s.properties?.title;
    if (t) sheetByTitle.set(t, s);
  }

  const summaryByGarden = new Map();
  if (hasSummaryTab && sheetByTitle.has("종합통계")) {
    const summaryRows = sheetByTitle.get("종합통계").data?.[0]?.rowData || [];
    for (let i = 1; i < summaryRows.length; i++) {
      const cells = summaryRows[i]?.values || [];
      const gName = (
        cells[1]?.userEnteredValue?.stringValue ||
        cells[1]?.formattedValue ||
        ""
      )
        .toString()
        .trim();
      if (!gName) continue;
      const rawReported =
        cells[0]?.userEnteredValue?.boolValue ?? cells[0]?.formattedValue;
      const reported =
        rawReported === true || rawReported === "TRUE" || rawReported === "true";
      const totalFallback =
        Number(cells[2]?.userEnteredValue?.numberValue ?? cells[2]?.formattedValue) || 0;
      const attendedFallback =
        Number(cells[3]?.userEnteredValue?.numberValue ?? cells[3]?.formattedValue) || 0;
      summaryByGarden.set(gName, { reported, totalFallback, attendedFallback });
    }
  }

  const gardenReports = [];
  const unmatchedMembers = [];
  let matchedMemberCount = 0;
  const nowIso = new Date().toISOString();

  for (const { tabName, garden } of matchedTabs) {
    const gardenSheet = sheetByTitle.get(tabName);
    const summary = summaryByGarden.get(garden.name) || {
      reported: false,
      totalFallback: 0,
      attendedFallback: 0,
    };

    const rowData = gardenSheet?.data?.[0]?.rowData || [];
    const seenKeys = new Set();
    const records = [];

    for (const row of rowData) {
      const cells = row.values || [];
      const memberName = (
        cells[0]?.userEnteredValue?.stringValue ||
        cells[0]?.formattedValue ||
        ""
      )
        .toString()
        .trim();

      if (!memberName || memberName === "이름" || memberName === "성명") {
        continue;
      }

      const rawPresent =
        cells[1]?.userEnteredValue?.boolValue ?? cells[1]?.formattedValue;
      const isPresent =
        rawPresent === true || rawPresent === "TRUE" || rawPresent === "true";
      const note = (cells[1]?.note || "").toString().trim();

      const matched = matchMember(garden.id, garden.name, memberName);
      const dedupeKey = matched ? `id:${matched.id}` : `name:${memberName}`;
      if (seenKeys.has(dedupeKey)) {
        continue;
      }
      seenKeys.add(dedupeKey);

      if (matched) {
        matchedMemberCount += 1;
      } else if (summary.reported) {
        unmatchedMembers.push({ date: file.date, garden: garden.name, name: memberName });
      }

      records.push({
        memberId: matched ? matched.id : null,
        memberName: matched ? matched.name : memberName,
        departmentSnapshot: matched ? matched.department || null : null,
        isPresent: isPresent ? 1 : 0,
        absenceReason: !isPresent && note ? note : "",
      });
    }

    const totalCount =
      records.length > 0 ? records.length : summary.totalFallback;
    const attendeeCount = summary.reported
      ? records.length > 0
        ? records.reduce((acc, r) => acc + r.isPresent, 0)
        : summary.attendedFallback
      : 0;
    const absenteeCount = Math.max(0, totalCount - attendeeCount);

    gardenReports.push({
      date: file.date,
      gardenId: garden.id,
      gardenName: garden.name,
      reported: summary.reported ? 1 : 0,
      totalCount,
      attendeeCount,
      absenteeCount,
      submittedAt: summary.reported ? file.modifiedTime || file.createdTime || nowIso : null,
      createdAt: file.createdTime || nowIso,
      updatedAt: nowIso,
      records: summary.reported ? records : [],
    });
  }

  return { gardenReports, unmatchedTabs, unmatchedMembers, matchedMemberCount };
};

async function runMigration() {
  console.log(
    `🚀 Sunday Attendance D1 Migration (${isDryRun ? "DRY RUN" : "LIVE"})`,
  );
  console.log(`   D1 mode: ${USE_D1_REST_API ? "REST API" : "wrangler CLI fallback"}`);

  const gardens = await queryD1(
    "SELECT id, name FROM gardens WHERE is_active = 1 ORDER BY order_num, id;",
  );
  const members = await queryD1(
    `SELECT cm.id, cm.name, cm.department, cm.status,
            COALESCE(cm.custom_garden_id, h.garden_id) AS effective_garden_id
     FROM church_members cm
     JOIN households h ON h.id = cm.household_id;`,
  );

  const gardenByName = new Map();
  for (const g of gardens) {
    const name = String(g.name || "").trim();
    if (!EXCLUDED_GARDEN_NAMES.has(name)) {
      gardenByName.set(name, g);
    }
  }
  const matchMember = buildMemberMatcher(members);

  console.log(`Loaded ${gardenByName.size} D1 garden(s) and ${members.length} church member(s).`);

  const drive = getDriveClient(env);
  const sheets = getSheetsClient(env);

  const weeklyFiles = await listAllWeeklyFiles(drive, DRIVE_WEEKLY_FOLDER_ID);
  console.log(`Discovered ${weeklyFiles.length} weekly spreadsheet(s).`);
  if (weeklyFiles.length === 0) {
    console.log("No weekly spreadsheets found. Exiting.");
    return;
  }
  console.log(
    `Date range: ${weeklyFiles[0].date} ~ ${weeklyFiles[weeklyFiles.length - 1].date}\n`,
  );

  const allGardenReports = [];
  const unmatchedTabsSet = new Set();
  const unmatchedMemberExamples = new Map();
  let totalMatchedRecords = 0;
  let totalUnmatchedRecords = 0;
  let totalReportedGardens = 0;
  let totalPresentRecords = 0;

  for (const file of weeklyFiles) {
    try {
      const parsed = await parseWeeklySpreadsheet(
        sheets,
        file,
        gardenByName,
        matchMember,
      );
      allGardenReports.push(...parsed.gardenReports);
      for (const t of parsed.unmatchedTabs) unmatchedTabsSet.add(t);
      for (const um of parsed.unmatchedMembers) {
        totalUnmatchedRecords += 1;
        const key = `${um.garden}::${um.name}`;
        unmatchedMemberExamples.set(key, (unmatchedMemberExamples.get(key) || 0) + 1);
      }
      totalMatchedRecords += parsed.matchedMemberCount;

      const weekReported = parsed.gardenReports.filter((g) => g.reported === 1);
      const weekPresent = weekReported.reduce((acc, g) => acc + g.attendeeCount, 0);
      totalReportedGardens += weekReported.length;
      totalPresentRecords += weekPresent;

      console.log(
        ` - [${file.date}] tabs=${parsed.gardenReports.length}, reported=${weekReported.length}, present=${weekPresent}, unmatchedTabs=${parsed.unmatchedTabs.length}, unmatchedMembers(reported)=${parsed.unmatchedMembers.length}`,
      );
    } catch (err) {
      console.error(`⚠️ Failed to parse ${file.name} (${file.id}):`, err.message);
    }
  }

  console.log("\n📊 Summary:");
  console.log(`   Weekly files: ${weeklyFiles.length}`);
  console.log(`   Garden report rows: ${allGardenReports.length} (reported: ${totalReportedGardens})`);
  console.log(`   Reported member records: ${totalMatchedRecords + totalUnmatchedRecords} (matched: ${totalMatchedRecords}, unmatched legacy: ${totalUnmatchedRecords})`);
  console.log(`   Total present marks: ${totalPresentRecords}`);

  if (unmatchedTabsSet.size > 0) {
    console.log(`   ⚠️ Unmatched garden tabs (${unmatchedTabsSet.size}): ${[...unmatchedTabsSet].join(", ")}`);
  } else {
    console.log("   ✅ All garden tabs matched D1 gardens.");
  }

  if (unmatchedMemberExamples.size > 0) {
    console.log(`   ℹ️ Unique unmatched member names in reported tabs (${unmatchedMemberExamples.size}):`);
    [...unmatchedMemberExamples.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 40)
      .forEach(([key, count]) => {
        console.log(`      - ${key} (${count}주)`);
      });
  }

  if (isDryRun) {
    console.log("\n✅ Dry run complete. No rows written to D1.");
    return;
  }

  console.log("\n✍️ Writing migrated records to D1...");
  const sqlStatements = [];
  for (const gr of allGardenReports) {
    sqlStatements.push(
      `INSERT INTO sunday_garden_reports (date, garden_id, garden_name, reported, total_members_snapshot, attendee_count_snapshot, absentee_count_snapshot, submitted_by, submitted_at, created_at, updated_at) VALUES (${sqlLiteral(gr.date)}, ${sqlLiteral(gr.gardenId)}, ${sqlLiteral(gr.gardenName)}, ${sqlLiteral(gr.reported)}, ${sqlLiteral(gr.totalCount)}, ${sqlLiteral(gr.attendeeCount)}, ${sqlLiteral(gr.absenteeCount)}, ${sqlLiteral(gr.reported ? "이관됨" : "")}, ${sqlLiteral(gr.submittedAt)}, ${sqlLiteral(gr.createdAt)}, ${sqlLiteral(gr.updatedAt)}) ON CONFLICT(date, garden_id) DO UPDATE SET garden_name = excluded.garden_name, reported = excluded.reported, total_members_snapshot = excluded.total_members_snapshot, attendee_count_snapshot = excluded.attendee_count_snapshot, absentee_count_snapshot = excluded.absentee_count_snapshot, submitted_by = COALESCE(NULLIF(sunday_garden_reports.submitted_by, ''), excluded.submitted_by), submitted_at = COALESCE(sunday_garden_reports.submitted_at, excluded.submitted_at), updated_at = excluded.updated_at;`,
    );

    if (gr.reported === 1 && gr.records.length > 0) {
      sqlStatements.push(
        `DELETE FROM sunday_attendance_records WHERE date = ${sqlLiteral(gr.date)} AND garden_id = ${sqlLiteral(gr.gardenId)} AND source = 'MIGRATED';`,
      );
      for (const r of gr.records) {
        sqlStatements.push(
          `INSERT OR IGNORE INTO sunday_attendance_records (date, garden_id, member_id, member_name, department_snapshot, is_present, absence_reason, source, checked_in_by_member_id, checked_in_at, created_at, updated_at) VALUES (${sqlLiteral(gr.date)}, ${sqlLiteral(gr.gardenId)}, ${sqlLiteral(r.memberId)}, ${sqlLiteral(r.memberName)}, ${sqlLiteral(r.departmentSnapshot)}, ${sqlLiteral(r.isPresent)}, ${sqlLiteral(r.absenceReason)}, 'MIGRATED', NULL, NULL, ${sqlLiteral(gr.createdAt)}, ${sqlLiteral(gr.updatedAt)});`,
        );
      }
    }
  }

  console.log(`Executing ${sqlStatements.length} SQL statement(s) in batches...`);
  await executeSqlBatch(sqlStatements);
  console.log("🎉 Migration complete!");
}

runMigration().catch((err) => {
  console.error("❌ Migration failed:", err);
  process.exit(1);
});

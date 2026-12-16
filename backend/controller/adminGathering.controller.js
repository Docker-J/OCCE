import { executeD1Batch, executeD1Query } from "../api/d1.js";
import { getSheetsClient } from "../api/googleClients.js";

const NON_GARDEN_TABS = new Set([
  "정원지기",
  "종합통계",
  "출석부",
  "출석보고",
  "정원모임보고",
]);

const parseMemberList = (raw) => {
  if (Array.isArray(raw)) return raw;
  if (!raw || typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const fetchSheetGardenNames = async (env) => {
  const spreadsheetId = env?.ATTENDANCE_SHEET_ID;
  if (!spreadsheetId) return [];

  try {
    const sheets = getSheetsClient(env);
    const spreadsheet = await sheets.spreadsheets.get({
      spreadsheetId,
      fields: "sheets.properties.title",
    });
    return (spreadsheet.data.sheets || [])
      .map((s) => (s.properties?.title || "").trim())
      .filter(
        (name) =>
          name &&
          !NON_GARDEN_TABS.has(name) &&
          !/^\d{4}-\d{2}-\d{2}$/.test(name),
      );
  } catch (err) {
    console.warn("Could not load garden tabs from Google Sheets:", err.message);
    return [];
  }
};

const formatReportRow = (row) => ({
  id: row.id,
  gardenName: row.garden_name,
  date: row.date,
  time: row.time || "",
  location: row.location || "",
  notes: row.notes || "",
  attendees: parseMemberList(row.attendees),
  absentees: parseMemberList(row.absentees),
  attendeeCount: Number(row.attendee_count || 0),
  totalCount: Number(row.total_count || 0),
  submittedBy: row.submitted_by || "",
  createdAt: row.created_at || "",
  updatedAt: row.updated_at || "",
});

/**
 * GET /api/admin/gatherings
 * Staff-only endpoint returning gathering reports filtered by month & garden,
 * plus period summary and unreported garden list.
 */
export const listAdminGatheringsController = async (c) => {
  try {
    const env = c.env;
    const rawMonth = (c.req.query("month") || "all").trim();
    const rawGarden = (c.req.query("garden") || "all").trim();

    const month =
      rawMonth === "all" || /^\d{4}-\d{2}$/.test(rawMonth) ? rawMonth : "all";
    const garden = rawGarden || "all";

    const reportsStatement =
      month === "all"
        ? {
            sql: "SELECT * FROM garden_gathering_reports ORDER BY date DESC, updated_at DESC",
            params: [],
          }
        : {
            sql: "SELECT * FROM garden_gathering_reports WHERE date LIKE ? ORDER BY date DESC, updated_at DESC",
            params: [`${month}-%`],
          };

    const [batchResults, sheetGardens] = await Promise.all([
      executeD1Batch(env.DB, [
        reportsStatement,
        {
          sql: "SELECT DISTINCT substr(date, 1, 7) AS month FROM garden_gathering_reports WHERE length(date) >= 7 ORDER BY month DESC",
          params: [],
        },
        {
          sql: "SELECT DISTINCT garden_name FROM garden_gathering_reports ORDER BY garden_name ASC",
          params: [],
        },
      ]),
      fetchSheetGardenNames(env),
    ]);

    const monthRows = batchResults[0]?.result?.[0]?.results || [];
    const availableMonths = (batchResults[1]?.result?.[0]?.results || [])
      .map((r) => r.month)
      .filter(Boolean);
    const dbGardens = (batchResults[2]?.result?.[0]?.results || [])
      .map((r) => r.garden_name)
      .filter(Boolean);

    const allGardens = Array.from(
      new Set([...sheetGardens, ...dbGardens]),
    ).sort((a, b) => a.localeCompare(b, "ko"));

    const monthReports = monthRows.map(formatReportRow);
    const reportedSet = new Set(monthReports.map((r) => r.gardenName));
    const reportedGardens = allGardens.filter((g) => reportedSet.has(g));
    const unreportedGardens = allGardens.filter((g) => !reportedSet.has(g));

    let totalAttendees = 0;
    let totalMembers = 0;
    for (const r of monthReports) {
      totalAttendees += r.attendeeCount;
      totalMembers += r.totalCount;
    }

    const avgAttendanceRate =
      totalMembers > 0 ? Math.round((totalAttendees / totalMembers) * 100) : 0;

    const items =
      garden === "all"
        ? monthReports
        : monthReports.filter((r) => r.gardenName === garden);

    return c.json({
      items,
      total: items.length,
      availableMonths,
      allGardens,
      summary: {
        reportedGardens,
        unreportedGardens,
        reportedGardensCount: reportedGardens.length,
        totalGardensCount: allGardens.length,
        totalReports: monthReports.length,
        totalAttendees,
        totalMembers,
        avgAttendanceRate,
      },
    });
  } catch (error) {
    console.error("listAdminGatheringsController error:", error);
    return c.json(
      {
        error: "FetchGatheringsError",
        message:
          "정원 모임 보고 목록을 불러오는 중 오류가 발생했습니다: " +
          error.message,
      },
      500,
    );
  }
};

/**
 * DELETE /api/admin/gatherings/:id
 * Staff-only endpoint to delete a gathering report by ID
 */
export const deleteAdminGatheringController = async (c) => {
  try {
    const env = c.env;
    const { id: rawId } = c.req.valid("param");
    const id = decodeURIComponent(rawId || "").trim();

    if (!id) {
      return c.json(
        { error: "InvalidRequest", message: "삭제할 보고서 ID가 필요합니다." },
        400,
      );
    }

    await executeD1Query(env.DB, "DELETE FROM garden_gathering_reports WHERE id = ?", [
      id,
    ]);

    return c.json({
      success: true,
      message: "정원 모임 보고서가 삭제되었습니다.",
      id,
    });
  } catch (error) {
    console.error("deleteAdminGatheringController error:", error);
    return c.json(
      {
        error: "DeleteGatheringError",
        message:
          "정원 모임 보고서 삭제 중 오류가 발생했습니다: " + error.message,
      },
      500,
    );
  }
};

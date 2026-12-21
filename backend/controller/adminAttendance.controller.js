import {
  EXCLUDED_ATTENDANCE_GARDEN_NAMES,
  UNASSIGNED_GARDEN_NAME,
} from "./attendance.helpers.js";

const WEEKDAY_TO_DAYS_FROM_SUNDAY = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const getLatestEdmontonSunday = () => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Edmonton",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).formatToParts(new Date());

  const map = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }

  const daysBack = WEEKDAY_TO_DAYS_FROM_SUNDAY[map.weekday] ?? 0;
  const dt = new Date(
    Date.UTC(Number(map.year), Number(map.month) - 1, Number(map.day) - daysBack),
  );
  return dt.toISOString().slice(0, 10);
};

const computeGardenStat = (garden, report, agg, currentActiveCount) => {
  const reported = Boolean(report?.reported);
  let total = 0;

  if (reported) {
    total = report.total_members_snapshot || agg?.record_count || 0;
  } else if (report && report.total_members_snapshot > 0) {
    total = report.total_members_snapshot;
  } else {
    total = currentActiveCount || 0;
  }

  const attended = reported
    ? agg
      ? Number(agg.present_count) || 0
      : Number(report.attendee_count_snapshot) || 0
    : Number(agg?.present_count) || 0;

  const absent = Math.max(0, total - attended);
  const rate = total > 0 ? Math.round((attended / total) * 1000) / 10 : 0;

  return {
    gardenName: garden.name,
    reported,
    total,
    attended,
    absent,
    rate,
    selfCheckedCount: Number(agg?.self_present_count) || 0,
  };
};

/**
 * Controller to fetch recent weekly attendance statistics and trends from D1
 * GET /api/admin/attendance/summary
 */
export const getAttendanceStatsController = async (c) => {
  try {
    const db = c.env?.DB;
    if (!db) {
      return c.json(
        {
          error: "ConfigError",
          message: "데이터베이스(DB)가 설정되지 않았습니다.",
        },
        500,
      );
    }

    const excludedNames = [...EXCLUDED_ATTENDANCE_GARDEN_NAMES];
    const excludedPlaceholders = excludedNames.map(() => "?").join(", ");

    const [datesRes, gardensRes, activeCountsRes] = await Promise.all([
      db
        .prepare(
          `SELECT date FROM sunday_garden_reports
           UNION
           SELECT date FROM sunday_attendance_records
           ORDER BY date DESC
           LIMIT 24`,
        )
        .all(),
      db
        .prepare(
          `SELECT id, name, order_num
           FROM gardens
           WHERE is_active = 1
             AND name NOT IN (${excludedPlaceholders})
           ORDER BY order_num ASC, id ASC`,
        )
        .bind(...excludedNames)
        .all(),
      db
        .prepare(
          `SELECT COALESCE(cm.custom_garden_id, h.garden_id) AS garden_id,
                  COUNT(*) AS cnt
           FROM church_members cm
           JOIN households h ON h.id = cm.household_id
           WHERE cm.status = 'ACTIVE'
           GROUP BY garden_id`,
        )
        .all(),
    ]);

    const latestSundayStr = getLatestEdmontonSunday();
    const dateSet = new Set((datesRes?.results || []).map((r) => r.date).filter(Boolean));
    dateSet.add(latestSundayStr);
    const targetDates = [...dateSet].sort((a, b) => b.localeCompare(a)).slice(0, 24);

    const allGardens = gardensRes?.results || [];
    const operatingGardens = allGardens.filter((g) => g.name !== UNASSIGNED_GARDEN_NAME);
    const unassignedGarden = allGardens.find((g) => g.name === UNASSIGNED_GARDEN_NAME) || null;

    const currentActiveMap = new Map();
    for (const row of activeCountsRes?.results || []) {
      currentActiveMap.set(row.garden_id, Number(row.cnt) || 0);
    }

    const datePlaceholders = targetDates.map(() => "?").join(", ");
    const [reportsRes, aggRes] = await Promise.all([
      db
        .prepare(
          `SELECT date, garden_id, reported,
                  total_members_snapshot, attendee_count_snapshot, absentee_count_snapshot
           FROM sunday_garden_reports
           WHERE date IN (${datePlaceholders})`,
        )
        .bind(...targetDates)
        .all(),
      db
        .prepare(
          `SELECT date, garden_id,
                  COUNT(*) AS record_count,
                  SUM(is_present) AS present_count,
                  SUM(CASE WHEN is_present = 1 AND source IN ('SELF_NFC', 'SELF_GPS', 'SELF_QR', 'FAMILY') THEN 1 ELSE 0 END) AS self_present_count
           FROM sunday_attendance_records
           WHERE date IN (${datePlaceholders})
           GROUP BY date, garden_id`,
        )
        .bind(...targetDates)
        .all(),
    ]);

    const reportMap = new Map();
    for (const r of reportsRes?.results || []) {
      reportMap.set(`${r.date}::${r.garden_id}`, r);
    }

    const aggMap = new Map();
    for (const a of aggRes?.results || []) {
      aggMap.set(`${a.date}::${a.garden_id}`, a);
    }

    const weeks = targetDates.map((date) => {
      let operatingTotalMembers = 0;
      let operatingTotalAttendees = 0;
      let operatingTotalAbsentees = 0;
      let reportedGardensCount = 0;
      const gardenStats = [];
      const unreportedGardens = [];

      for (const garden of operatingGardens) {
        const key = `${date}::${garden.id}`;
        const stat = computeGardenStat(
          garden,
          reportMap.get(key),
          aggMap.get(key),
          currentActiveMap.get(garden.id) || 0,
        );

        operatingTotalMembers += stat.total;
        operatingTotalAttendees += stat.attended;
        operatingTotalAbsentees += stat.absent;

        if (stat.reported) {
          reportedGardensCount += 1;
        } else {
          unreportedGardens.push(garden.name);
        }

        gardenStats.push(stat);
      }

      const unassigned = unassignedGarden
        ? computeGardenStat(
            unassignedGarden,
            reportMap.get(`${date}::${unassignedGarden.id}`),
            aggMap.get(`${date}::${unassignedGarden.id}`),
            currentActiveMap.get(unassignedGarden.id) || 0,
          )
        : null;

      const includeUnassignedInTotals = Boolean(
        unassigned && (unassigned.reported || unassigned.attended > 0),
      );
      const totalMembers = includeUnassignedInTotals
        ? operatingTotalMembers + unassigned.total
        : operatingTotalMembers;
      const totalAttendees = includeUnassignedInTotals
        ? operatingTotalAttendees + unassigned.attended
        : operatingTotalAttendees;
      const totalAbsentees = Math.max(0, totalMembers - totalAttendees);

      const totalGardensCount = operatingGardens.length;
      const reportingRate =
        totalGardensCount > 0
          ? Math.round((reportedGardensCount / totalGardensCount) * 1000) / 10
          : 0;
      const overallAttendanceRate =
        totalMembers > 0
          ? Math.round((totalAttendees / totalMembers) * 1000) / 10
          : 0;

      return {
        date,
        summary: {
          totalMembers,
          totalAttendees,
          totalAbsentees,
          overallAttendanceRate,
          operatingTotalMembers,
          operatingTotalAttendees,
          reportedGardensCount,
          totalGardensCount,
          reportingRate,
          unreportedGardens,
          unassigned,
        },
        gardenStats,
        unassigned,
      };
    });

    for (let i = 0; i < weeks.length; i++) {
      const current = weeks[i];
      const prev = weeks[i + 1];
      if (prev) {
        current.summary.delta = {
          attendeesDiff:
            current.summary.totalAttendees - prev.summary.totalAttendees,
          rateDiff:
            Math.round(
              (current.summary.overallAttendanceRate -
                prev.summary.overallAttendanceRate) *
                10,
            ) / 10,
        };
      } else {
        current.summary.delta = null;
      }
    }

    const trend = weeks
      .slice(0, 12)
      .reverse()
      .map((w) => ({
        date: w.date,
        totalMembers: w.summary.totalMembers,
        attended: w.summary.totalAttendees,
        absent: w.summary.totalAbsentees,
        rate: w.summary.overallAttendanceRate,
        reportedCount: w.summary.reportedGardensCount,
        totalGardens: w.summary.totalGardensCount,
      }));

    return c.json({
      weeks,
      trend,
    });
  } catch (error) {
    console.error("getAttendanceStatsController Error:", error);
    return c.json(
      {
        error: "GetAttendanceStatsError",
        message: error.message || "출석 통계를 불러오는 중 오류가 발생했습니다.",
      },
      500,
    );
  }
};

/**
 * Controller to fetch detailed member attendance and absence reasons for a specific garden from D1
 * GET /api/admin/attendance/gardens/:gardenName/:date
 */
export const getGardenAttendanceDetailController = async (c) => {
  try {
    const db = c.env?.DB;
    if (!db) {
      return c.json(
        {
          error: "ConfigError",
          message: "데이터베이스(DB)가 설정되지 않았습니다.",
        },
        500,
      );
    }

    const { gardenName: rawGarden, date: rawDate } = c.req.valid("param");
    const gardenName = decodeURIComponent(rawGarden || "").trim();
    const date = decodeURIComponent(rawDate || "").trim();

    if (!gardenName || !date) {
      return c.json(
        {
          error: "BadRequest",
          message: "정원명과 날짜가 필요합니다.",
        },
        400,
      );
    }

    if (EXCLUDED_ATTENDANCE_GARDEN_NAMES.has(gardenName)) {
      return c.json(
        {
          error: "GardenNotFound",
          message: `'${gardenName}' 정원은 출석 통계 대상이 아닙니다.`,
        },
        404,
      );
    }

    const garden = await db
      .prepare("SELECT id, name FROM gardens WHERE name = ? AND is_active = 1 LIMIT 1")
      .bind(gardenName)
      .first();

    if (!garden) {
      return c.json(
        {
          error: "GardenNotFound",
          message: `'${gardenName}' 정원을 찾을 수 없습니다.`,
        },
        404,
      );
    }

    const [reportRow, recordsRes] = await Promise.all([
      db
        .prepare(
          `SELECT reported, submitted_by, submitted_at
           FROM sunday_garden_reports
           WHERE date = ? AND garden_id = ?
           LIMIT 1`,
        )
        .bind(date, garden.id)
        .first(),
      db
        .prepare(
          `SELECT member_id, member_name, is_present, absence_reason, source
           FROM sunday_attendance_records
           WHERE date = ? AND garden_id = ?
           ORDER BY id ASC`,
        )
        .bind(date, garden.id)
        .all(),
    ]);

    const isReported = Boolean(reportRow?.reported);
    const records = recordsRes?.results || [];

    const allMembers = [];
    const attendees = [];
    const absentees = [];
    const absenceReasons = {};

    if (records.length > 0) {
      for (const r of records) {
        allMembers.push(r.member_name);
        const note = (r.absence_reason || "").trim();
        if (r.is_present === 1) {
          attendees.push(r.member_name);
        } else {
          absentees.push(r.member_name);
          if (note) {
            absenceReasons[r.member_name] = note;
          }
        }
      }
    } else {
      const rosterRes = await db
        .prepare(
          `SELECT cm.name
           FROM church_members cm
           JOIN households h ON h.id = cm.household_id
           WHERE cm.status = 'ACTIVE'
             AND COALESCE(cm.custom_garden_id, h.garden_id) = ?
           ORDER BY h.id ASC,
             CASE cm.relationship
               WHEN 'HEAD' THEN 1
               WHEN 'SPOUSE' THEN 2
               WHEN 'PARENT' THEN 3
               WHEN 'CHILD' THEN 4
               ELSE 5
             END ASC,
             cm.name ASC`,
        )
        .bind(garden.id)
        .all();

      for (const m of rosterRes?.results || []) {
        allMembers.push(m.name);
        absentees.push(m.name);
      }
    }

    const total = allMembers.length;
    const rate = total > 0 ? Math.round((attendees.length / total) * 1000) / 10 : 0;

    return c.json({
      gardenName: garden.name,
      date,
      reported: isReported,
      total,
      rate,
      allMembers,
      attendees,
      absentees,
      absenceReasons,
      submittedBy: reportRow?.submitted_by || "",
      submittedAt: reportRow?.submitted_at || null,
    });
  } catch (error) {
    console.error("getGardenAttendanceDetailController Error:", error);
    return c.json(
      {
        error: "GetGardenAttendanceDetailError",
        message:
          error.message || "정원 출석 상세 데이터를 불러오지 못했습니다.",
      },
      500,
    );
  }
};

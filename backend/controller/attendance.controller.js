import {
  EXCLUDED_ATTENDANCE_GARDEN_NAMES,
  UNASSIGNED_GARDEN_NAME,
  getUserAssignedGardens,
} from "./attendance.helpers.js";

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const SELF_SOURCES = new Set(["SELF_NFC", "SELF_GPS", "SELF_QR", "FAMILY"]);

const isValidSunday = (dateStr) => {
  if (!DATE_REGEX.test(dateStr)) return false;
  const d = new Date(`${dateStr}T12:00:00Z`);
  return !isNaN(d.getTime()) && d.getUTCDay() === 0;
};

const getExcludedSqlPlaceholders = () =>
  [...EXCLUDED_ATTENDANCE_GARDEN_NAMES].map(() => "?").join(", ");

const resolveSubmitterName = async (db, user) => {
  if (db && user?.sub) {
    try {
      const row = await db
        .prepare(
          "SELECT name FROM church_members WHERE cognito_sub = ? AND status != 'REMOVED' LIMIT 1",
        )
        .bind(user.sub)
        .first();
      if (row?.name) return row.name;
    } catch (err) {
      console.warn("Failed to resolve submitter name from D1:", err);
    }
  }
  return (user?.name || user?.username || "").toString().trim();
};

export const getGardensController = async (c) => {
  try {
    const db = c.env?.DB;
    const user = c.get("user");

    if (!db) {
      return c.json(
        {
          error: "ConfigError",
          message: "데이터베이스(DB)가 설정되지 않았습니다.",
        },
        500,
      );
    }

    const isStaff = user["cognito:groups"]?.includes("Staff") || false;
    let assignedGardens = [];

    if (!isStaff) {
      assignedGardens = await getUserAssignedGardens(c, user);
      if (assignedGardens.length === 0) {
        return c.json(
          {
            error: "NotAssignedLeader",
            message:
              "계정에 배정된 소속 정원이 없습니다. 온교회 관리자(스태프)에게 문의해 주세요.",
          },
          403,
        );
      }
    }

    const excludedNames = [...EXCLUDED_ATTENDANCE_GARDEN_NAMES];
    const gardensRes = await db
      .prepare(
        `SELECT id, name, category, order_num
         FROM gardens
         WHERE is_active = 1
           AND name NOT IN (${getExcludedSqlPlaceholders()})
         ORDER BY CASE WHEN name = ? THEN 1 ELSE 0 END ASC, order_num ASC, id ASC`,
      )
      .bind(...excludedNames, UNASSIGNED_GARDEN_NAME)
      .all();

    const allGardens = gardensRes?.results || [];
    const assignedSet = new Set(assignedGardens.map((g) => g.trim()));

    const targetGardens = isStaff
      ? allGardens
      : allGardens.filter((g) => assignedSet.has(g.name.trim()));

    const gardenNames = targetGardens.map((g) => g.name);

    const namesOnly = c.req.query("namesOnly") === "true";
    if (namesOnly) {
      return c.json({
        isStaff,
        assignedGarden: assignedGardens[0] || gardenNames[0] || null,
        gardenNames,
        gardens: {},
      });
    }

    const gardens = {};
    const gardenMembers = {};
    const gardenIdToName = new Map();

    for (const g of targetGardens) {
      gardens[g.name] = [];
      gardenMembers[g.name] = [];
      gardenIdToName.set(g.id, g.name);
    }

    if (targetGardens.length > 0) {
      const ids = targetGardens.map((g) => g.id);
      const idPlaceholders = ids.map(() => "?").join(", ");

      const membersRes = await db
        .prepare(
          `SELECT cm.id, cm.name, cm.department, cm.relationship,
                  cm.household_id AS householdId,
                  COALESCE(cm.custom_garden_id, h.garden_id) AS gardenId
           FROM church_members cm
           JOIN households h ON h.id = cm.household_id
           WHERE cm.status = 'ACTIVE'
             AND COALESCE(cm.custom_garden_id, h.garden_id) IN (${idPlaceholders})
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
        .bind(...ids)
        .all();

      for (const m of membersRes?.results || []) {
        const gName = gardenIdToName.get(m.gardenId);
        if (!gName) continue;
        gardens[gName].push(m.name);
        gardenMembers[gName].push({
          id: m.id,
          name: m.name,
          department: m.department,
          relationship: m.relationship,
          householdId: m.householdId,
        });
      }
    }

    return c.json({
      isStaff,
      assignedGarden: assignedGardens[0] || gardenNames[0] || null,
      gardenNames,
      gardens,
      gardenMembers,
    });
  } catch (error) {
    console.error("getGardensController Error:", error);
    return c.json(
      {
        error: "GetGardensError",
        message:
          error.message ||
          "정원 및 교인 목록을 불러오는 중 오류가 발생했습니다.",
      },
      500,
    );
  }
};

export const getReportController = async (c) => {
  try {
    const db = c.env?.DB;
    const user = c.get("user");

    if (!db) {
      return c.json(
        {
          error: "ConfigError",
          message: "데이터베이스(DB)가 설정되지 않았습니다.",
        },
        500,
      );
    }

    const date = (c.req.query("date") || "").trim();
    const gardenName = (c.req.query("gardenName") || "").trim();

    if (!date || !gardenName) {
      return c.json(
        {
          error: "MissingRequiredParams",
          message: "날짜(date)와 정원명(gardenName) 파라미터가 필요합니다.",
        },
        400,
      );
    }

    if (EXCLUDED_ATTENDANCE_GARDEN_NAMES.has(gardenName)) {
      return c.json(
        {
          error: "ExcludedGarden",
          message: `'${gardenName}' 정원은 주일 출석 보고 대상이 아닙니다.`,
        },
        400,
      );
    }

    const isStaff = user["cognito:groups"]?.includes("Staff") || false;
    if (!isStaff) {
      const assignedGardens = await getUserAssignedGardens(c, user);
      if (!assignedGardens.map((g) => g.trim()).includes(gardenName)) {
        return c.json(
          {
            error: "UnauthorizedGardenReport",
            message: "본인이 담당하지 않은 정원의 출석을 조회할 수 없습니다.",
          },
          403,
        );
      }
    }

    const garden = await db
      .prepare("SELECT id, name FROM gardens WHERE name = ? AND is_active = 1 LIMIT 1")
      .bind(gardenName)
      .first();

    if (!garden) {
      return c.json({ reported: false, selfCheckedMemberIds: [] });
    }

    const reportRow = await db
      .prepare(
        `SELECT reported, submitted_by, submitted_at
         FROM sunday_garden_reports
         WHERE date = ? AND garden_id = ?
         LIMIT 1`,
      )
      .bind(date, garden.id)
      .first();

    const recordsRes = await db
      .prepare(
        `SELECT member_id, member_name, is_present, absence_reason, source
         FROM sunday_attendance_records
         WHERE date = ? AND garden_id = ?
         ORDER BY id ASC`,
      )
      .bind(date, garden.id)
      .all();

    const recordsRows = recordsRes?.results || [];

    if (!reportRow || !reportRow.reported) {
      return c.json({
        reported: false,
        selfCheckedMemberIds: recordsRows
          .filter((r) => r.is_present === 1 && r.member_id != null)
          .map((r) => r.member_id),
      });
    }

    const attendees = [];
    const absentees = [];
    const absenceReasons = {};
    const records = [];

    for (const r of recordsRows) {
      const isPresent = r.is_present === 1;
      const reason = (r.absence_reason || "").trim();

      if (isPresent) {
        attendees.push(r.member_name);
      } else {
        absentees.push(r.member_name);
        if (reason) {
          absenceReasons[r.member_name] = reason;
        }
      }

      records.push({
        memberId: r.member_id,
        memberName: r.member_name,
        isPresent,
        absenceReason: reason,
        source: r.source,
      });
    }

    return c.json({
      reported: true,
      date,
      gardenName,
      attendees,
      absentees,
      absenceReasons,
      records,
      submittedBy: reportRow.submitted_by || "",
      submittedAt: reportRow.submitted_at || null,
    });
  } catch (error) {
    console.error("getReportController Error:", error);
    return c.json(
      {
        error: "GetReportError",
        message:
          error.message || "출석 보고 내역을 조회하는 중 오류가 발생했습니다.",
      },
      500,
    );
  }
};

export const postReportController = async (c) => {
  try {
    const db = c.env?.DB;
    const user = c.get("user");

    if (!db) {
      return c.json(
        {
          error: "ConfigError",
          message: "데이터베이스(DB)가 설정되지 않았습니다.",
        },
        500,
      );
    }

    const body = await c.req.json();
    const {
      date: rawDate,
      gardenName: rawGardenName,
      attendees,
      absentees,
      absenceReasons,
      records: rawRecords,
    } = body || {};

    const date = typeof rawDate === "string" ? rawDate.trim() : "";
    const gardenName =
      typeof rawGardenName === "string" ? rawGardenName.trim() : "";

    const hasRecordsArray = Array.isArray(rawRecords);
    const hasLegacyArrays = Array.isArray(attendees) && Array.isArray(absentees);

    if (!date || !gardenName || (!hasRecordsArray && !hasLegacyArrays)) {
      return c.json(
        {
          error: "MissingRequiredFields",
          message:
            "필수 입력 항목(날짜, 정원명, 출석/결석 명단)이 누락되었습니다.",
        },
        400,
      );
    }

    if (!isValidSunday(date)) {
      return c.json(
        {
          error: "InvalidSundayDate",
          message:
            "주일 출석 보고서는 주일(일요일) 날짜로만 보고 및 생성이 가능합니다.",
        },
        400,
      );
    }

    if (EXCLUDED_ATTENDANCE_GARDEN_NAMES.has(gardenName)) {
      return c.json(
        {
          error: "ExcludedGarden",
          message: `'${gardenName}' 정원은 주일 출석 보고 대상이 아닙니다.`,
        },
        400,
      );
    }

    const isStaff = user["cognito:groups"]?.includes("Staff") || false;
    if (!isStaff) {
      const assignedGardens = await getUserAssignedGardens(c, user);
      if (!assignedGardens.map((g) => g.trim()).includes(gardenName)) {
        return c.json(
          {
            error: "UnauthorizedGardenReport",
            message: "본인이 담당하지 않은 정원의 출석을 보고할 수 없습니다.",
          },
          403,
        );
      }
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

    const [rosterRes, existingRes, submitterName] = await Promise.all([
      db
        .prepare(
          `SELECT cm.id, cm.name, cm.department
           FROM church_members cm
           JOIN households h ON h.id = cm.household_id
           WHERE cm.status = 'ACTIVE'
             AND COALESCE(cm.custom_garden_id, h.garden_id) = ?`,
        )
        .bind(garden.id)
        .all(),
      db
        .prepare(
          `SELECT member_id, source, checked_in_by_member_id, checked_in_at
           FROM sunday_attendance_records
           WHERE date = ? AND garden_id = ?`,
        )
        .bind(date, garden.id)
        .all(),
      resolveSubmitterName(db, user),
    ]);

    const roster = rosterRes?.results || [];
    const rosterById = new Map();
    const rosterByName = new Map();
    for (const m of roster) {
      rosterById.set(m.id, m);
      const list = rosterByName.get(m.name);
      if (list) list.push(m);
      else rosterByName.set(m.name, [m]);
    }

    const priorSelfByMemberId = new Map();
    for (const row of existingRes?.results || []) {
      if (row.member_id != null && SELF_SOURCES.has(row.source)) {
        priorSelfByMemberId.set(row.member_id, row);
      }
    }

    const normalized = [];
    const seenKeys = new Set();

    const pushRow = (memberId, memberName, isPresent, absenceReason) => {
      const trimmedName = String(memberName || "").trim();
      if (!trimmedName) return;

      const resolvedMember =
        memberId != null ? rosterById.get(Number(memberId)) || null : null;
      const finalMemberId = resolvedMember
        ? resolvedMember.id
        : memberId != null && Number.isInteger(Number(memberId))
        ? Number(memberId)
        : null;

      const dedupeKey =
        finalMemberId != null ? `id:${finalMemberId}` : `name:${trimmedName}`;
      if (seenKeys.has(dedupeKey)) return;
      seenKeys.add(dedupeKey);

      const priorSelf =
        isPresent && finalMemberId != null
          ? priorSelfByMemberId.get(finalMemberId)
          : null;

      normalized.push({
        memberId: finalMemberId,
        memberName: resolvedMember ? resolvedMember.name : trimmedName,
        departmentSnapshot: resolvedMember ? resolvedMember.department || null : null,
        isPresent: isPresent ? 1 : 0,
        absenceReason: !isPresent ? String(absenceReason || "").trim() : "",
        source: priorSelf ? priorSelf.source : "LEADER",
        checkedInByMemberId: priorSelf ? priorSelf.checked_in_by_member_id : null,
        checkedInAt: priorSelf ? priorSelf.checked_in_at : null,
      });
    };

    if (hasRecordsArray) {
      for (const rec of rawRecords) {
        pushRow(
          rec?.memberId,
          rec?.memberName,
          Boolean(rec?.isPresent),
          rec?.absenceReason || "",
        );
      }
    } else {
      const consumedIds = new Set();
      const pickByName = (name) => {
        const list = rosterByName.get(String(name || "").trim()) || [];
        for (const m of list) {
          if (!consumedIds.has(m.id)) {
            consumedIds.add(m.id);
            return m;
          }
        }
        return null;
      };

      for (const name of attendees) {
        const m = pickByName(name);
        pushRow(m?.id ?? null, name, true, "");
      }
      for (const name of absentees) {
        const m = pickByName(name);
        pushRow(m?.id ?? null, name, false, absenceReasons?.[name] || "");
      }
    }

    const totalCount = normalized.length;
    const attendeeCount = normalized.reduce((acc, r) => acc + r.isPresent, 0);
    const absenteeCount = Math.max(0, totalCount - attendeeCount);
    const nowIso = new Date().toISOString();

    const batchStmts = [
      db
        .prepare(
          "DELETE FROM sunday_attendance_records WHERE date = ? AND garden_id = ?",
        )
        .bind(date, garden.id),
      ...normalized.map((r) =>
        db
          .prepare(
            `INSERT INTO sunday_attendance_records (
               date, garden_id, member_id, member_name, department_snapshot,
               is_present, absence_reason, source,
               checked_in_by_member_id, checked_in_at, created_at, updated_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            date,
            garden.id,
            r.memberId,
            r.memberName,
            r.departmentSnapshot,
            r.isPresent,
            r.absenceReason,
            r.source,
            r.checkedInByMemberId,
            r.checkedInAt,
            nowIso,
            nowIso,
          ),
      ),
      db
        .prepare(
          `INSERT INTO sunday_garden_reports (
             date, garden_id, garden_name, reported,
             total_members_snapshot, attendee_count_snapshot, absentee_count_snapshot,
             submitted_by, submitted_at, created_at, updated_at
           ) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(date, garden_id) DO UPDATE SET
             garden_name = excluded.garden_name,
             reported = 1,
             total_members_snapshot = excluded.total_members_snapshot,
             attendee_count_snapshot = excluded.attendee_count_snapshot,
             absentee_count_snapshot = excluded.absentee_count_snapshot,
             submitted_by = excluded.submitted_by,
             submitted_at = excluded.submitted_at,
             updated_at = excluded.updated_at`,
        )
        .bind(
          date,
          garden.id,
          garden.name,
          totalCount,
          attendeeCount,
          absenteeCount,
          submitterName,
          nowIso,
          nowIso,
          nowIso,
        ),
    ];

    await db.batch(batchStmts);

    return c.json({
      success: true,
      date,
      gardenName: garden.name,
      totalCount,
      attendeeCount,
      absenteeCount,
    });
  } catch (error) {
    console.error("postReportController Error:", error);
    return c.json(
      {
        error: "PostReportError",
        message:
          error.message || "출석 보고서를 제출하는 중 오류가 발생했습니다.",
      },
      500,
    );
  }
};

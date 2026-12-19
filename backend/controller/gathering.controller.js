import { executeD1Query } from "../api/d1.js";
import sendNotification from "../api/sendNotification.js";
import { getUserAssignedGardens } from "./attendance.helpers.js";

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

export const getGatheringReportController = async (c) => {
  try {
    const env = c.env;
    const user = c.get("user");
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

    const isStaff = user["cognito:groups"]?.includes("Staff") || false;
    if (!isStaff) {
      const assignedGardens = await getUserAssignedGardens(c, user);
      if (!assignedGardens.map((g) => g.trim()).includes(gardenName)) {
        return c.json(
          {
            error: "UnauthorizedGardenReport",
            message:
              "본인이 담당하지 않은 정원의 모임 보고를 조회할 수 없습니다.",
          },
          403,
        );
      }
    }

    const res = await executeD1Query(
      env.DB,
      "SELECT date, time, location, notes, attendees, absentees FROM garden_gathering_reports WHERE garden_name = ? AND date = ? LIMIT 1",
      [gardenName, date],
    );
    const row = res.result?.[0]?.results?.[0];

    if (!row) {
      return c.json({ reported: false });
    }

    return c.json({
      reported: true,
      date: row.date,
      time: row.time || "",
      location: row.location || "",
      notes: row.notes || "",
      attendees: parseMemberList(row.attendees),
      absentees: parseMemberList(row.absentees),
    });
  } catch (error) {
    console.error("getGatheringReportController Error:", error);
    return c.json(
      {
        error: "GetGatheringReportError",
        message:
          error.message ||
          "기존 정원 모임 보고를 불러오는 중 오류가 발생했습니다.",
      },
      500,
    );
  }
};

export const getGatheringHistoryController = async (c) => {
  try {
    const env = c.env;
    const user = c.get("user");
    const gardenName = (c.req.query("gardenName") || "").trim();

    if (!gardenName) {
      return c.json(
        {
          error: "MissingRequiredParams",
          message: "정원명(gardenName) 파라미터가 필요합니다.",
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
            message:
              "본인이 담당하지 않은 정원의 모임 보고 내역을 조회할 수 없습니다.",
          },
          403,
        );
      }
    }

    const res = await executeD1Query(
      env.DB,
      "SELECT date FROM garden_gathering_reports WHERE garden_name = ? ORDER BY date DESC",
      [gardenName],
    );
    const rows = res.result?.[0]?.results || [];

    return c.json({
      dates: rows.map((r) => r.date).filter(Boolean),
    });
  } catch (error) {
    console.error("getGatheringHistoryController Error:", error);
    return c.json(
      {
        error: "GetGatheringHistoryError",
        message:
          "정원 모임 보고 내역 조회 중 오류가 발생했습니다: " + error.message,
      },
      500,
    );
  }
};

export const postGatheringReportController = async (c) => {
  try {
    const env = c.env;
    const user = c.get("user");
    const body = await c.req.json();
    const {
      date: rawDate,
      time: rawTime = "",
      location: rawLocation = "",
      notes: rawNotes = "",
      gardenName: rawGardenName,
      attendees,
      absentees,
    } = body || {};

    const date = typeof rawDate === "string" ? rawDate.trim() : "";
    const gardenName =
      typeof rawGardenName === "string" ? rawGardenName.trim() : "";

    if (!date || !gardenName || !Array.isArray(attendees) || !Array.isArray(absentees)) {
      return c.json(
        {
          error: "MissingRequiredFields",
          message:
            "필수 입력 항목(날짜, 정원명, 출석/결석 명단)이 누락되었습니다.",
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

    const cleanAttendees = attendees.map((n) => String(n).trim()).filter(Boolean);
    const cleanAbsentees = absentees.map((n) => String(n).trim()).filter(Boolean);
    const attendeeCount = cleanAttendees.length;
    const totalCount = attendeeCount + cleanAbsentees.length;
    const submittedBy =
      user?.name || user?.username || user?.["cognito:username"] || "";
    const now = new Date().toISOString();
    const id = crypto.randomUUID();

    const existingRes = await executeD1Query(
      env.DB,
      "SELECT id FROM garden_gathering_reports WHERE garden_name = ? AND date = ? LIMIT 1",
      [gardenName, date],
    );
    const isNewReport = !(existingRes.result?.[0]?.results?.length > 0);

    await executeD1Query(
      env.DB,
      `INSERT INTO garden_gathering_reports (
        id, garden_name, date, time, location, notes,
        attendees, absentees, attendee_count, total_count,
        submitted_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(garden_name, date) DO UPDATE SET
        time = excluded.time,
        location = excluded.location,
        notes = excluded.notes,
        attendees = excluded.attendees,
        absentees = excluded.absentees,
        attendee_count = excluded.attendee_count,
        total_count = excluded.total_count,
        submitted_by = excluded.submitted_by,
        updated_at = excluded.updated_at`,
      [
        id,
        gardenName,
        date,
        typeof rawTime === "string" ? rawTime.trim() : "",
        typeof rawLocation === "string" ? rawLocation.trim() : "",
        typeof rawNotes === "string" ? rawNotes : "",
        JSON.stringify(cleanAttendees),
        JSON.stringify(cleanAbsentees),
        attendeeCount,
        totalCount,
        submittedBy,
        now,
        now,
      ],
    );

    if (isNewReport) {
      const notifyPromise = sendNotification(
        env,
        `새 정원 모임 보고 - ${gardenName}`,
        `${date} 모임 보고가 등록되었습니다. (참석 ${attendeeCount}/${totalCount}명)`,
        "/admin/gatherings",
        "Staff",
      ).catch((notifyErr) => {
        console.error(
          "Failed to send gathering report notification to Staff:",
          notifyErr,
        );
      });

      if (c.executionCtx?.waitUntil) {
        c.executionCtx.waitUntil(notifyPromise);
      }
    }

    return c.json({
      success: true,
      message: "정원 모임 보고서가 성공적으로 저장되었습니다.",
      date,
      gardenName,
      isNew: isNewReport,
    });
  } catch (error) {
    console.error("postGatheringReportController Error:", error);
    return c.json(
      {
        error: "PostGatheringReportError",
        message:
          error.message ||
          "정원 모임 보고서를 제출하는 중 오류가 발생했습니다.",
      },
      500,
    );
  }
};

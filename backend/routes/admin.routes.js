import { Hono } from "hono";
import { authStaff, authLeader } from "../middleware/auth.js";
import {
  validateJson,
  validateParam,
} from "../middleware/validator.js";
import {
  listUsersController,
  createMemberController,
  updateMemberController,
  updateMemberStatusController,
  deleteMemberController,
  importRosterFromDriveController,
  listGardensController,
  manageGardensController,
  reorderGardensController,
  createGardenController,
  updateGardenController,
  deleteGardenController,
  listHouseholdsController,
  bulkSaveHouseholdController,
  updateUserRoleController,
  updateUserStatusController,
  deleteUserController,
} from "../controller/admin.controller.js";
import {
  getAttendanceStatsController,
  getGardenAttendanceDetailController,
} from "../controller/adminAttendance.controller.js";
import {
  listAdminGatheringsController,
  deleteAdminGatheringController,
} from "../controller/adminGathering.controller.js";
import {
  listCoursesController,
  createCourseController,
  reorderCoursesController,
  updateCourseController,
  deleteCourseController,
  listCohortsController,
  createCohortController,
  updateCohortController,
  deleteCohortController,
  listCohortMembersController,
  enrollCohortMemberController,
  updateEnrollmentStatusController,
  completeAllCohortMembersController,
  removeCohortMemberController,
  getMemberCoursesController,
  getCourseAllMembersController,
} from "../controller/adminCourse.controller.js";

const router = new Hono();

// Attendance administration & analytics (Accessible by Staff and Garden Keepers)
router.use("/attendance*", authLeader);

// Staff-only administrative endpoints
router.use("/users*", authStaff);
router.use("/members*", authStaff);
router.use("/gardens*", authStaff);
router.use("/households*", authStaff);
router.use("/courses*", authStaff);
router.use("/cohorts*", authStaff);
router.use("/gatherings*", authStaff);

// User and Church Member management
router.get("/users", listUsersController);
router.post("/members", validateJson(["name"]), createMemberController);
router.put(
  "/members/:id",
  validateParam({ id: { required: true } }),
  updateMemberController,
);
router.patch(
  "/members/:id/status",
  validateParam({ id: { required: true } }),
  validateJson(["status"]),
  updateMemberStatusController,
);
router.delete(
  "/members/:id",
  validateParam({ id: { required: true } }),
  deleteMemberController,
);
router.post("/members/import-drive", importRosterFromDriveController);

// Master data lookups & Garden Management
router.get("/gardens", listGardensController);
router.get("/gardens/manage", manageGardensController);
router.put("/gardens/reorder", validateJson(["orderedIds"]), reorderGardensController);
router.post("/gardens", validateJson(["name"]), createGardenController);
router.put("/gardens/:id", validateParam({ id: { required: true } }), updateGardenController);
router.delete("/gardens/:id", validateParam({ id: { required: true } }), deleteGardenController);
router.get("/households", listHouseholdsController);
router.post("/households/bulk-save", bulkSaveHouseholdController);

// Legacy Cognito User operations
router.post(
  "/users/:username/role",
  validateParam({ username: { required: true } }),
  validateJson(["action"]),
  updateUserRoleController,
);

router.post(
  "/users/:username/status",
  validateParam({ username: { required: true } }),
  validateJson(["enabled"]),
  updateUserStatusController,
);

router.delete(
  "/users/:username",
  validateParam({ username: { required: true } }),
  deleteUserController,
);

// Attendance administration & analytics
router.get("/attendance/summary", getAttendanceStatsController);

router.get(
  "/attendance/gardens/:gardenName/:date",
  validateParam({
    gardenName: { required: true },
    date: {
      required: true,
      pattern: /^\d{4}-\d{2}-\d{2}$/,
      message: "Date parameter must follow YYYY-MM-DD format.",
    },
  }),
  getGardenAttendanceDetailController,
);

// Garden gathering reports management
router.get("/gatherings", listAdminGatheringsController);
router.delete(
  "/gatherings/:id",
  validateParam({ id: { required: true } }),
  deleteAdminGatheringController,
);

// Course and Cohort Management
router.get("/courses", listCoursesController);
router.post("/courses", validateJson(["name"]), createCourseController);
router.put(
  "/courses/reorder",
  validateJson(["orderedIds"]),
  reorderCoursesController,
);
router.put(
  "/courses/:id",
  validateParam({ id: { required: true } }),
  validateJson(["name"]),
  updateCourseController,
);
router.delete(
  "/courses/:id",
  validateParam({ id: { required: true } }),
  deleteCourseController,
);

router.get(
  "/courses/:courseId/cohorts",
  validateParam({ courseId: { required: true } }),
  listCohortsController,
);
router.get(
  "/courses/:courseId/all-members",
  validateParam({ courseId: { required: true } }),
  getCourseAllMembersController,
);
router.post(
  "/courses/:courseId/cohorts",
  validateParam({ courseId: { required: true } }),
  validateJson(["termName"]),
  createCohortController,
);
router.put(
  "/cohorts/:cohortId",
  validateParam({ cohortId: { required: true } }),
  validateJson(["termName"]),
  updateCohortController,
);
router.delete(
  "/cohorts/:cohortId",
  validateParam({ cohortId: { required: true } }),
  deleteCohortController,
);

// Cohort Member Enrollments
router.get(
  "/cohorts/:cohortId/members",
  validateParam({ cohortId: { required: true } }),
  listCohortMembersController,
);
router.post(
  "/cohorts/:cohortId/members",
  validateParam({ cohortId: { required: true } }),
  enrollCohortMemberController,
);
router.patch(
  "/cohorts/:cohortId/members/:memberId",
  validateParam({ cohortId: { required: true }, memberId: { required: true } }),
  validateJson(["status"]),
  updateEnrollmentStatusController,
);
router.post(
  "/cohorts/:cohortId/complete-all",
  validateParam({ cohortId: { required: true } }),
  completeAllCohortMembersController,
);
router.delete(
  "/cohorts/:cohortId/members/:memberId",
  validateParam({ cohortId: { required: true }, memberId: { required: true } }),
  removeCohortMemberController,
);

// Individual Member Course History
router.get(
  "/members/:memberId/courses",
  validateParam({ memberId: { required: true } }),
  getMemberCoursesController,
);

export default router;

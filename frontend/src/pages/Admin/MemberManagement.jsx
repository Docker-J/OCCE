/**
 * @file MemberManagement.jsx
 * @description 온교회 디지털 교적부 및 정원지기 역할 관리 대시보드
 * 개별 컴포넌트, 커스텀 훅, 풀 CRUD 및 Google Autocomplete 지원
 */

import { useMemo, useState } from "react";
import { Link, useLocation } from "react-router";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";

// 커스텀 훅 & 유틸
import { useMemberManagement } from "./hooks/useMemberManagement";
import { TITLE_BG_STYLE } from "./utils/memberUtils";
import ProtectedRoute from "../../common/ProtectedRoute";

// 분리된 하위 컴포넌트들
import MemberStats from "./components/MemberStats";
import MemberFilterToolbar from "./components/MemberFilterToolbar";
import MemberTableRow from "./components/MemberTableRow";
import MemberFormModal from "./components/MemberFormModal";
import GardenManagementDashboard from "./components/GardenManagementDashboard";
import DeleteConfirmModal from "./components/DeleteConfirmModal";

import {
  Typography,
  Box,
  Card,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  CircularProgress,
  TableSortLabel,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
} from "@mui/material";

import CourseManagementDashboard from "./components/CourseManagementDashboard";

const MemberManagement = () => {
  const location = useLocation();
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [startFamilyNoInput, setStartFamilyNoInput] = useState("");
  const [importInputError, setImportInputError] = useState("");

  const tabRoutes = [
    "/admin/members",
    "/admin/courses",
    "/admin/gardens",
  ];
  const currentTabIndex = tabRoutes.indexOf(location.pathname);
  const adminTab = currentTabIndex !== -1 ? currentTabIndex : 0;


  // 커스텀 훅에서 상태와 액션 추출
  const { state, actions } = useMemberManagement();
  const {
    loading,
    refreshing,
    importing,
    submittingMember,
    searchTerm,
    isSearchPending,
    registrationFilter,
    roleFilter,
    gardenFilter,
    statusFilter,
    notificationFilter,
    page,
    rowsPerPage,
    sortDirection,
    availableGardens,
    availableHouseholds,
    users,
    filteredUsers,
    paginatedUsers,
    totalHouseholds,
    metrics,
    memberFormOpen,
    memberForEdit,
    userToDelete,
    deleting,
  } = state;

  const {
    setSearchTerm,
    setRegistrationFilter,
    setRoleFilter,
    setGardenFilter,
    setStatusFilter,
    setNotificationFilter,
    setPage,
    setRowsPerPage,
    setSortDirection,
    handleRequestSort,
    fetchUsers,
    handleOpenCreateModal,
    handleOpenEditModal,
    setMemberFormOpen,
    handleSubmitMemberForm,
    handleSeparateMember,
    handleTransferMember,
    setUserToDelete,
    handleConfirmRemoveStatus,
    handleConfirmPermanentDelete,
    handleImportFromDrive,
    refreshGardens,
  } = actions;

  // 수정 대상 교인의 세대 전체 구성원 목록 산출 (세대주 우선 정렬)
  const householdMembersForEdit = useMemo(() => {
    if (!memberForEdit) return [];
    if (!memberForEdit.householdId) return [memberForEdit];
    const list = (users || []).filter(
      (u) =>
        String(u.householdId) === String(memberForEdit.householdId) &&
        (u.status !== "REMOVED" || u.id === memberForEdit.id)
    );
    const order = { HEAD: 1, SPOUSE: 2, CHILD: 3, PARENT: 4, OTHER: 5 };
    list.sort((a, b) => {
      if (a.isHead) return -1;
      if (b.isHead) return 1;
      return (order[a.relationship] || 99) - (order[b.relationship] || 99);
    });
    return list.length > 0 ? list : [memberForEdit];
  }, [memberForEdit, users]);

  // DeleteConfirmModal에 전달할 대상 교인 정보 보강 및 동일 세대 잔여 가족 목록 산출
  const effectiveUserToDelete = useMemo(() => {
    if (!userToDelete) return null;
    const matched = (users || []).find((u) => String(u.id) === String(userToDelete.id));
    return {
      ...(matched || {}),
      ...userToDelete,
      householdId: userToDelete.householdId || matched?.householdId || null,
      householdName: userToDelete.householdName || matched?.householdName || "",
      isHead: userToDelete.isHead ?? matched?.isHead ?? false,
    };
  }, [userToDelete, users]);

  const familyMembersToDelete = useMemo(() => {
    if (!effectiveUserToDelete?.householdId) return [];
    return (users || []).filter(
      (u) =>
        String(u.householdId) === String(effectiveUserToDelete.householdId) &&
        String(u.id) !== String(effectiveUserToDelete.id) &&
        u.status !== "REMOVED"
    );
  }, [effectiveUserToDelete, users]);

  return (
    <>
      <title>
        {adminTab === 0
          ? "교적 및 교인 관리 - OCCE"
          : adminTab === 1
          ? "양육 및 교육과정 관리 - OCCE"
          : "정원 관리 - OCCE"}
      </title>

      {/* 상단 타이틀 배너 */}
      <div className="title-wrapper" style={TITLE_BG_STYLE}>
        <div className="title">
          <Typography
            variant="h4"
            sx={{ fontWeight: 830, letterSpacing: "0.2em", pl: "0.2em", color: "white" }}
          >
            {adminTab === 0
              ? "통합 교적 및 교인 관리"
              : adminTab === 1
              ? "양육 및 교육과정 관리"
              : "정원 관리"}
          </Typography>
          <Typography
            variant="h6"
            sx={{
              textAlign: "center",
              fontWeight: 500,
              color: "rgba(255, 255, 255, 0.85)",
              mt: "8px",
            }}
          >
            {adminTab === 0
              ? "온교회 세대별 교적부, 웹 가입 상태, 소속 정원 및 알림을 통합 관리합니다."
              : adminTab === 1
              ? "교육과정 및 개설 기수별 수강생 등록과 수료 상태를 체계적으로 관리합니다."
              : "온교회 정원 마스터 목록, 정원지기 배정 및 소속 세대·교인 현황을 체계적으로 관리합니다."}
          </Typography>
        </div>
      </div>

      <div className="container-wrapper">
        <div
          className="container"
          style={{ maxWidth: "1200px", width: "100%", margin: "0 auto", padding: "32px 16px" }}
        >
          {/* 상단 행정 대시보드 홈 링크 */}
          <Box
            sx={{
              mb: 3,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 1.5,
              pb: 2,
              borderBottom: "1px solid rgba(0, 0, 0, 0.06)",
            }}
          >
            <Button
              component={Link}
              to="/admin"
              startIcon={<ArrowBackIcon />}
              sx={{
                color: "#475569",
                fontWeight: 700,
                fontSize: "0.92rem",
                textTransform: "none",
                borderRadius: "12px",
                px: 2,
                py: 0.8,
                backgroundColor: "#f8fafc",
                border: "1px solid #e2e8f0",
                "&:hover": {
                  backgroundColor: "#f1f5f9",
                  borderColor: "#cbd5e1",
                  color: "#0f172a",
                },
              }}
            >
              행정 대시보드 홈으로
            </Button>
          </Box>

          <ProtectedRoute requiredRole="admin">
            <>
              {/* Tab 0: 통합 교적부 관리 */}
              <Box sx={{ display: adminTab === 0 ? "block" : "none" }}>
                {/* 1) 4대 통계 요약 카드 */}
                <MemberStats metrics={metrics} />

                {/* 2) 메인 테이블 카드 */}
                <Card
                  sx={{
                    background: "#ffffff",
                    borderRadius: "20px",
                    border: "1px solid rgba(0, 0, 0, 0.08)",
                    boxShadow: "0 8px 32px rgba(0, 0, 0, 0.04)",
                    overflow: "hidden",
                  }}
                >
                  {/* 검색 및 필터 툴바 */}
                  <MemberFilterToolbar
                    searchTerm={searchTerm}
                    onSearchChange={setSearchTerm}
                    registrationFilter={registrationFilter}
                    onRegistrationFilterChange={setRegistrationFilter}
                    roleFilter={roleFilter}
                    onRoleFilterChange={setRoleFilter}
                    gardenFilter={gardenFilter}
                    onGardenFilterChange={setGardenFilter}
                    availableGardens={availableGardens}
                    statusFilter={statusFilter}
                    onStatusFilterChange={setStatusFilter}
                    notificationFilter={notificationFilter}
                    onNotificationFilterChange={setNotificationFilter}
                    sortDirection={sortDirection}
                    onSortDirectionChange={setSortDirection}
                    onRefresh={() => fetchUsers(true)}
                    loading={loading}
                    refreshing={refreshing}
                    onOpenCreateModal={handleOpenCreateModal}
                    onImportFromDrive={() => {
                      setStartFamilyNoInput("");
                      setImportInputError("");
                      setImportDialogOpen(true);
                    }}
                    importing={importing}
                  />

                  {/* 테이블 본문 */}
                  {loading ? (
                    <Box
                      sx={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        py: 8,
                      }}
                    >
                      <CircularProgress sx={{ color: "#FF6B00", mb: 2 }} />
                      <Typography variant="body2" sx={{ color: "#666" }}>
                        교적 목록을 불러오고 있습니다...
                      </Typography>
                    </Box>
                  ) : filteredUsers.length === 0 ? (
                    <Box sx={{ textAlign: "center", py: 8 }}>
                      <Typography variant="body1" sx={{ color: "#888", fontWeight: 500 }}>
                        {searchTerm ||
                        registrationFilter !== "all" ||
                        roleFilter !== "all" ||
                        gardenFilter !== "all" ||
                        statusFilter !== "active" ||
                        notificationFilter !== "all"
                          ? "검색 조건에 일치하는 교인이 없습니다."
                          : "등록된 교인이 없습니다. [+ 새 교인 등록] 버튼으로 첫 교인을 등록해 보세요."}
                      </Typography>
                    </Box>
                  ) : (
                    <>
                      <TableContainer
                        component={Box}
                        sx={{
                          opacity: isSearchPending ? 0.6 : 1,
                          transition: "opacity 0.15s ease",
                          maxHeight: "calc(100vh - 280px)",
                          minHeight: 420,
                          overflow: "auto",
                        }}
                      >
                        <Table stickyHeader sx={{ minWidth: 950 }} aria-label="교적부 목록 테이블">
                          <TableHead
                            sx={{
                              "& th": {
                                backgroundColor: "#f8fafc !important",
                                zIndex: 2,
                                borderBottom: "2px solid #e2e8f0",
                              },
                            }}
                          >
                            <TableRow>
                              <TableCell sx={{ fontWeight: 700, color: "#555", py: 1.8 }}>
                                <Tooltip title="세대주 이름을 기준으로 가정을 묶어 정렬합니다.">
                                  <TableSortLabel
                                    active={true}
                                    direction={sortDirection}
                                    onClick={handleRequestSort}
                                    sx={{
                                      fontWeight: 700,
                                      "&.Mui-active": { color: "#ea580c" },
                                      "& .MuiTableSortLabel-icon": { color: "#ea580c !important" },
                                    }}
                                  >
                                    세대주 및 교인 (가정별)
                                  </TableSortLabel>
                                </Tooltip>
                              </TableCell>
                              <TableCell
                                align="center"
                                sx={{
                                  fontWeight: 700,
                                  color: "#555",
                                  py: 1.8,
                                  whiteSpace: "nowrap",
                                }}
                              >
                                생년월일
                              </TableCell>
                              <TableCell
                                align="center"
                                sx={{
                                  fontWeight: 700,
                                  color: "#555",
                                  py: 1.8,
                                  whiteSpace: "nowrap",
                                }}
                              >
                                직분 / 세례
                              </TableCell>
                              <TableCell
                                sx={{
                                  fontWeight: 700,
                                  color: "#555",
                                  py: 1.8,
                                  whiteSpace: "nowrap",
                                }}
                              >
                                연락처
                              </TableCell>
                              <TableCell
                                align="center"
                                sx={{
                                  fontWeight: 700,
                                  color: "#555",
                                  py: 1.8,
                                  whiteSpace: "nowrap",
                                }}
                              >
                                정원
                              </TableCell>
                              <TableCell
                                align="center"
                                sx={{
                                  fontWeight: 700,
                                  color: "#555",
                                  py: 1.8,
                                  whiteSpace: "nowrap",
                                }}
                              >
                                웹 가입
                              </TableCell>
                              <TableCell
                                align="center"
                                sx={{
                                  fontWeight: 700,
                                  color: "#555",
                                  py: 1.8,
                                  whiteSpace: "nowrap",
                                }}
                              >
                                알림
                              </TableCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {paginatedUsers.map((user) => (
                              <MemberTableRow
                                key={user.id ? `member_${user.id}` : user.username}
                                user={user}
                                onOpenEditModal={(u) => handleOpenEditModal(u)}
                              />
                            ))}
                          </TableBody>
                        </Table>
                      </TableContainer>

                      {/* 테이블 하단 요약 정보 바 */}
                      <Box
                        sx={{
                          py: 1.5,
                          px: 2.5,
                          backgroundColor: "#f8fafc",
                          borderTop: "1px solid rgba(0, 0, 0, 0.08)",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: 1,
                        }}
                      >
                        <Typography variant="body2" sx={{ color: "#475569", fontWeight: 600, fontSize: "0.85rem" }}>
                          총 <strong>{totalHouseholds}</strong>세대{" "}
                          <span style={{ color: "#94a3b8", fontWeight: 500, marginLeft: 4 }}>
                            (교인 {paginatedUsers.length}명 표시 중)
                          </span>
                        </Typography>
                        <Typography variant="caption" sx={{ color: "#94a3b8" }}>
                          목록을 스크롤하여 전체 교적을 연속으로 탐색할 수 있습니다
                        </Typography>
                      </Box>
                    </>
                  )}
                </Card>
              </Box>

              {/* Tab 1: 양육·훈련 과정 및 기수 관리 */}
              {adminTab === 1 && (
                <Box>
                  <CourseManagementDashboard users={users} />
                </Box>
              )}

              {/* Tab 2: 정원 관리 */}
              {adminTab === 2 && (
                <Box>
                  <GardenManagementDashboard
                    users={users}
                    onGardensUpdated={() => {
                      refreshGardens();
                      fetchUsers();
                    }}
                    onOpenEditMemberModal={(user) => handleOpenEditModal(user)}
                  />
                </Box>
              )}
            </>
          </ProtectedRoute>
        </div>
      </div>

      {/* 새 교인 등록 및 정보 수정 통합 모달 */}
      <MemberFormModal
        open={memberFormOpen}
        onClose={() => !submittingMember && setMemberFormOpen(false)}
        onSubmit={handleSubmitMemberForm}
        initialData={memberForEdit}
        householdMembers={householdMembersForEdit}
        availableGardens={availableGardens}
        availableHouseholds={availableHouseholds}
        isSubmitting={submittingMember}
        onOpenDeleteDialog={(u) => {
          setMemberFormOpen(false);
          setUserToDelete(u);
        }}
        onSeparateMember={handleSeparateMember}
        onTransferMember={handleTransferMember}
        allUsers={users}
      />


      {/* 제적 및 계정 삭제 모달 */}
      <DeleteConfirmModal
        open={Boolean(userToDelete)}
        user={effectiveUserToDelete}
        familyMembers={familyMembersToDelete}
        deleting={deleting}
        onClose={() => !deleting && setUserToDelete(null)}
        onConfirmRemoveStatus={handleConfirmRemoveStatus}
        onConfirmPermanentDelete={handleConfirmPermanentDelete}
      />

      {/* 구글 엑셀 교적부 가져오기 다이얼로그 */}
      <Dialog
        open={importDialogOpen}
        onClose={() => !importing && setImportDialogOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const trimmed = startFamilyNoInput.trim();
            if (trimmed === "") {
              setImportDialogOpen(false);
              handleImportFromDrive(null);
              return;
            }
            const parsed = Number(trimmed);
            if (!Number.isInteger(parsed) || parsed < 1) {
              setImportInputError("시작 세대번호는 1 이상의 정수로 입력해 주세요.");
              return;
            }
            setImportInputError("");
            setImportDialogOpen(false);
            handleImportFromDrive(parsed);
          }}
        >
          <DialogTitle sx={{ fontWeight: 700 }}>
            구글 엑셀 교적부 가져오기
          </DialogTitle>
          <DialogContent>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ mb: 2, wordBreak: "keep-all" }}
            >
              시작 세대번호를 입력하면 해당 번호부터 끝까지 가져옵니다. 비워두면 전체 교적부를 가져옵니다.
            </Typography>
            <TextField
              autoFocus
              fullWidth
              size="small"
              type="number"
              label="시작 세대번호 (선택)"
              placeholder="예: 213 (비워두면 전체)"
              value={startFamilyNoInput}
              onChange={(e) => {
                setStartFamilyNoInput(e.target.value);
                if (importInputError) setImportInputError("");
              }}
              error={Boolean(importInputError)}
              helperText={importInputError || "이미 가져온 세대번호는 중복 생성하지 않습니다."}
              slotProps={{ htmlInput: { min: 1, step: 1 } }}
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button
              onClick={() => setImportDialogOpen(false)}
              disabled={importing}
              color="inherit"
            >
              취소
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={importing}
              sx={{
                bgcolor: "#FF6B00",
                "&:hover": { bgcolor: "#ea580c" },
                fontWeight: 700,
              }}
            >
              {importing ? "가져오는 중..." : "가져오기"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  );
};

export default MemberManagement;

/**
 * @file GatheringReportsPage.jsx
 * @description 스태프(Staff) 전용 정원 모임 보고 열람 및 관리 독립 페이지 (/admin/gatherings)
 */

import { useState } from "react";
import { Link } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useShallow } from "zustand/react/shallow";
import {
  Typography,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Alert,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  IconButton,
  Tooltip,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import RefreshIcon from "@mui/icons-material/Refresh";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import EventAvailableOutlinedIcon from "@mui/icons-material/EventAvailableOutlined";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";

import useAuthStore from "../../store/useAuthStore";
import ProtectedRoute from "../../common/ProtectedRoute";
import { useConfirm } from "../../common/ConfirmProvider";
import useSnackbar from "../../util/useSnackbar";
import { getAdminGatherings, deleteAdminGathering } from "../../api/admin";
import { TITLE_BG_STYLE } from "./utils/memberUtils";
import GatheringReportDetailModal from "./components/GatheringReportDetailModal";

const getCurrentMonthStr = () => {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  return `${yyyy}-${mm}`;
};

const formatMonthLabel = (monthStr) => {
  if (!monthStr || monthStr === "all") return "전체 기간";
  const [y, m] = monthStr.split("-");
  return `${y}년 ${parseInt(m, 10)}월`;
};

const GatheringReportsPage = () => {
  const currentMonth = getCurrentMonthStr();
  const [month, setMonth] = useState(currentMonth);
  const [garden, setGarden] = useState("all");
  const [selectedReport, setSelectedReport] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const { openSnackbar } = useSnackbar();
  const { authenticated, authInitialized, admin } = useAuthStore(
    useShallow((state) => ({
      authenticated: state.authenticated,
      authInitialized: state.authInitialized,
      admin: state.admin,
    })),
  );

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ["admin-gatherings", month, garden],
    queryFn: () => getAdminGatherings({ month, garden }),
    enabled: authInitialized && authenticated && admin,
    staleTime: 1000 * 60 * 2,
  });

  const items = data?.items || [];
  const summary = data?.summary || {
    reportedGardensCount: 0,
    totalGardensCount: 0,
    unreportedGardens: [],
    totalReports: 0,
    totalAttendees: 0,
    totalMembers: 0,
    avgAttendanceRate: 0,
  };
  const allGardens = data?.allGardens || [];
  const monthOptions = Array.from(
    new Set([currentMonth, ...(data?.availableMonths || [])]),
  ).sort((a, b) => b.localeCompare(a));

  const gardenPct =
    summary.totalGardensCount > 0
      ? Math.round((summary.reportedGardensCount / summary.totalGardensCount) * 100)
      : 0;

  const handleResetFilters = () => {
    setMonth(currentMonth);
    setGarden("all");
  };

  const handleDeleteReport = async (report) => {
    const ok = await confirm({
      title: "정원 모임 보고서 삭제",
      message: `${report.gardenName} (${report.date}) 모임 보고서를 삭제하시겠습니까? 삭제 후 복구할 수 없습니다.`,
      confirmText: "삭제",
      cancelText: "취소",
      confirmColor: "error",
      severity: "error",
    });
    if (!ok) return;

    setDeleting(true);
    try {
      await deleteAdminGathering(report.id);
      setSelectedReport(null);
      await queryClient.invalidateQueries({ queryKey: ["admin-gatherings"] });
      openSnackbar("success", "정원 모임 보고서가 삭제되었습니다.");
    } catch (err) {
      openSnackbar(
        "error",
        err?.response?.data?.message || "정원 모임 보고서 삭제에 실패했습니다.",
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <title>정원 모임 보고 열람 - OCCE</title>

      {/* 상단 타이틀 배너 */}
      <div className="title-wrapper" style={TITLE_BG_STYLE}>
        <div className="title">
          <Typography
            variant="h4"
            sx={{ fontWeight: 830, letterSpacing: "0.2em", pl: "0.2em", color: "white" }}
          >
            정원 모임 보고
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
            각 정원의 모임 일시, 장소, 참석자 및 나눔·기도제목을 열람합니다.
          </Typography>
        </div>
      </div>

      <div className="container-wrapper">
        <div
          className="container"
          style={{ maxWidth: "1100px", width: "100%", margin: "0 auto", padding: "32px 16px" }}
        >
          {/* 상단 네비게이션 */}
          <Box sx={{ mb: 3, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <Button
              component={Link}
              to="/admin"
              startIcon={<ArrowBackIcon />}
              sx={{
                color: "#64748b",
                fontWeight: 700,
                fontSize: "0.9rem",
                "&:hover": { color: "#FF6B00", backgroundColor: "rgba(255, 107, 0, 0.05)" },
              }}
            >
              관리자 대시보드 홈
            </Button>
          </Box>

          <ProtectedRoute requiredRole="admin">
            {isLoading && !data ? (
              <Box
                sx={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  py: 12,
                }}
              >
                <CircularProgress sx={{ color: "#FF6B00", mb: 2 }} />
                <Typography variant="body1" sx={{ color: "#64748b", fontWeight: 500 }}>
                  정원 모임 보고 내역을 불러오고 있습니다...
                </Typography>
              </Box>
            ) : isError && !data ? (
              <Box sx={{ py: 4 }}>
                <Alert
                  severity="error"
                  action={
                    <Button color="inherit" size="small" onClick={() => refetch()}>
                      다시 시도
                    </Button>
                  }
                  sx={{ borderRadius: "12px" }}
                >
                  {error?.response?.data?.message || "정원 모임 보고를 불러오지 못했습니다."}
                </Alert>
              </Box>
            ) : (
              <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5, pb: 4 }}>
                {/* 1. 요약 카드 3종 */}
                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" },
                    gap: 2,
                  }}
                >
                  <Card
                    sx={{
                      p: 2.5,
                      borderRadius: "18px",
                      border: "1px solid rgba(0, 0, 0, 0.08)",
                      boxShadow: "0 4px 20px rgba(0, 0, 0, 0.03)",
                    }}
                  >
                    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
                      <Typography variant="caption" sx={{ color: "#64748b", fontWeight: 700 }}>
                        보고 완료 정원
                      </Typography>
                      <FactCheckOutlinedIcon sx={{ color: "#FF6B00", fontSize: "1.25rem" }} />
                    </Box>
                    <Box sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
                      <Typography
                        variant="h5"
                        sx={{ fontWeight: 800, color: "#0f172a", fontVariantNumeric: "tabular-nums" }}
                      >
                        {summary.reportedGardensCount} / {summary.totalGardensCount}
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{ fontWeight: 700, color: "#ea580c", fontVariantNumeric: "tabular-nums" }}
                      >
                        {gardenPct}%
                      </Typography>
                    </Box>
                    <Typography variant="caption" sx={{ color: "#94a3b8", display: "block", mt: 0.5 }}>
                      {formatMonthLabel(month)} 기준
                    </Typography>
                  </Card>

                  <Card
                    sx={{
                      p: 2.5,
                      borderRadius: "18px",
                      border: "1px solid rgba(0, 0, 0, 0.08)",
                      boxShadow: "0 4px 20px rgba(0, 0, 0, 0.03)",
                    }}
                  >
                    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
                      <Typography variant="caption" sx={{ color: "#64748b", fontWeight: 700 }}>
                        총 모임 보고 건수
                      </Typography>
                      <EventAvailableOutlinedIcon sx={{ color: "#0f766e", fontSize: "1.25rem" }} />
                    </Box>
                    <Box sx={{ display: "flex", alignItems: "baseline", gap: 0.75 }}>
                      <Typography
                        variant="h5"
                        sx={{ fontWeight: 800, color: "#0f172a", fontVariantNumeric: "tabular-nums" }}
                      >
                        {summary.totalReports}
                      </Typography>
                      <Typography variant="body2" sx={{ color: "#64748b", fontWeight: 600 }}>
                        건
                      </Typography>
                    </Box>
                    <Typography variant="caption" sx={{ color: "#94a3b8", display: "block", mt: 0.5 }}>
                      {formatMonthLabel(month)} 전체 정원 합산
                    </Typography>
                  </Card>

                  <Card
                    sx={{
                      p: 2.5,
                      borderRadius: "18px",
                      border: "1px solid rgba(0, 0, 0, 0.08)",
                      boxShadow: "0 4px 20px rgba(0, 0, 0, 0.03)",
                    }}
                  >
                    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
                      <Typography variant="caption" sx={{ color: "#64748b", fontWeight: 700 }}>
                        평균 모임 참석률
                      </Typography>
                      <GroupsOutlinedIcon sx={{ color: "#2563eb", fontSize: "1.25rem" }} />
                    </Box>
                    <Box sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
                      <Typography
                        variant="h5"
                        sx={{ fontWeight: 800, color: "#0f172a", fontVariantNumeric: "tabular-nums" }}
                      >
                        {summary.avgAttendanceRate}%
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{ color: "#64748b", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}
                      >
                        ({summary.totalAttendees}/{summary.totalMembers}명)
                      </Typography>
                    </Box>
                    <Typography variant="caption" sx={{ color: "#94a3b8", display: "block", mt: 0.5 }}>
                      참석 인원 / 보고된 정원 총원
                    </Typography>
                  </Card>
                </Box>

                {/* 2. 선택 기간 미보고 정원 */}
                <Card
                  sx={{
                    p: 2.25,
                    borderRadius: "18px",
                    border: "1px solid rgba(0, 0, 0, 0.08)",
                    boxShadow: "0 4px 20px rgba(0, 0, 0, 0.03)",
                  }}
                >
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: 1,
                      mb: 1.25,
                    }}
                  >
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <Box
                        sx={{
                          width: 8,
                          height: 8,
                          borderRadius: "50%",
                          backgroundColor:
                            summary.unreportedGardens.length > 0 ? "#FF6B00" : "#16a34a",
                        }}
                      />
                      <Typography variant="subtitle2" sx={{ fontWeight: 700, color: "#1e293b" }}>
                        선택 기간 미보고 정원
                      </Typography>
                    </Box>
                    <Typography
                      variant="caption"
                      sx={{ color: "#64748b", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}
                    >
                      {summary.unreportedGardens.length === 0
                        ? "모든 정원 보고 완료"
                        : `${summary.unreportedGardens.length}개 정원 미보고`}
                    </Typography>
                  </Box>

                  {summary.unreportedGardens.length === 0 ? (
                    <Typography variant="body2" sx={{ color: "#16a34a", fontWeight: 600 }}>
                      선택한 기간에 모든 정원이 모임 보고를 완료했습니다.
                    </Typography>
                  ) : (
                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.8 }}>
                      {summary.unreportedGardens.map((g) => (
                        <Chip
                          key={g}
                          label={g}
                          size="small"
                          sx={{
                            fontWeight: 600,
                            fontSize: "0.8rem",
                            borderRadius: "8px",
                            backgroundColor: "#f8fafc",
                            color: "#475569",
                            border: "1px solid #e2e8f0",
                          }}
                        />
                      ))}
                    </Box>
                  )}
                </Card>

                {/* 3. 필터 툴바 (기간 + 정원 + 초기화 + 새로고침) */}
                <Card
                  sx={{
                    p: 2,
                    borderRadius: "18px",
                    border: "1px solid rgba(0, 0, 0, 0.08)",
                    boxShadow: "0 4px 20px rgba(0, 0, 0, 0.03)",
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1.5,
                  }}
                >
                  <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, alignItems: "center" }}>
                    <FormControl size="small" sx={{ minWidth: 150 }}>
                      <InputLabel id="gathering-month-label">기간</InputLabel>
                      <Select
                        labelId="gathering-month-label"
                        label="기간"
                        value={month}
                        onChange={(e) => setMonth(e.target.value)}
                        sx={{ borderRadius: "10px" }}
                      >
                        <MenuItem value="all">전체 기간</MenuItem>
                        {monthOptions.map((m) => (
                          <MenuItem key={m} value={m}>
                            {formatMonthLabel(m)}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl size="small" sx={{ minWidth: 160 }}>
                      <InputLabel id="gathering-garden-label">정원</InputLabel>
                      <Select
                        labelId="gathering-garden-label"
                        label="정원"
                        value={garden}
                        onChange={(e) => setGarden(e.target.value)}
                        sx={{ borderRadius: "10px" }}
                      >
                        <MenuItem value="all">전체 정원</MenuItem>
                        {allGardens.map((g) => (
                          <MenuItem key={g} value={g}>
                            {g}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Box>

                  <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <Button
                      size="small"
                      startIcon={<RestartAltIcon />}
                      onClick={handleResetFilters}
                      disabled={month === currentMonth && garden === "all"}
                      sx={{
                        color: "#64748b",
                        fontWeight: 600,
                        borderRadius: "10px",
                      }}
                    >
                      초기화
                    </Button>
                    <Tooltip title="목록 새로고침">
                      <span>
                        <IconButton
                          onClick={() => refetch()}
                          disabled={isFetching}
                          size="small"
                          sx={{
                            border: "1px solid rgba(0, 0, 0, 0.12)",
                            borderRadius: "10px",
                            color: "#475569",
                          }}
                        >
                          {isFetching ? (
                            <CircularProgress size={18} sx={{ color: "#FF6B00" }} />
                          ) : (
                            <RefreshIcon fontSize="small" />
                          )}
                        </IconButton>
                      </span>
                    </Tooltip>
                  </Box>
                </Card>

                {/* 4. 보고서 피드 목록 */}
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", px: 0.5 }}>
                  <Typography variant="caption" sx={{ color: "#64748b", fontWeight: 700 }}>
                    총 {items.length}건의 모임 보고
                  </Typography>
                  <Typography variant="caption" sx={{ color: "#94a3b8" }}>
                    카드를 클릭하면 상세 내용을 볼 수 있습니다
                  </Typography>
                </Box>

                {items.length === 0 ? (
                  <Card
                    sx={{
                      p: 6,
                      textAlign: "center",
                      borderRadius: "18px",
                      border: "1px solid rgba(0, 0, 0, 0.08)",
                      boxShadow: "0 4px 20px rgba(0, 0, 0, 0.03)",
                    }}
                  >
                    <Typography variant="body1" sx={{ color: "#64748b", fontWeight: 600, mb: 0.5 }}>
                      선택한 조건의 정원 모임 보고가 없습니다.
                    </Typography>
                    <Typography variant="caption" sx={{ color: "#94a3b8" }}>
                      기간을 &apos;전체 기간&apos;으로 변경하면 이전 모임 보고를 확인할 수 있습니다.
                    </Typography>
                  </Card>
                ) : (
                  <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
                    {items.map((report) => (
                      <Card
                        key={report.id}
                        component="button"
                        type="button"
                        onClick={() => setSelectedReport(report)}
                        sx={{
                          width: "100%",
                          textAlign: "left",
                          p: { xs: 2, sm: 2.5 },
                          borderRadius: "18px",
                          border: "1px solid rgba(0, 0, 0, 0.08)",
                          boxShadow: "0 4px 18px rgba(0, 0, 0, 0.03)",
                          backgroundColor: "#ffffff",
                          cursor: "pointer",
                          transition: "border-color 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease",
                          "&:hover": {
                            borderColor: "rgba(255, 107, 0, 0.45)",
                            boxShadow: "0 8px 24px rgba(255, 107, 0, 0.08)",
                            transform: "translateY(-1px)",
                          },
                          "&:focus-visible": {
                            outline: "2px solid #FF6B00",
                            outlineOffset: "2px",
                          },
                        }}
                      >
                        <Box
                          sx={{
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 1,
                            mb: 1.25,
                          }}
                        >
                          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, minWidth: 0 }}>
                            <Chip
                              label={report.gardenName}
                              size="small"
                              sx={{
                                fontWeight: 700,
                                fontSize: "0.78rem",
                                height: 24,
                                borderRadius: "8px",
                                backgroundColor: "rgba(234, 88, 12, 0.1)",
                                color: "#c2410c",
                                border: "1px solid rgba(234, 88, 12, 0.25)",
                              }}
                            />
                            <Typography
                              variant="body2"
                              sx={{
                                fontWeight: 700,
                                color: "#0f172a",
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {report.date}
                              {report.time ? ` (${report.time})` : ""}
                            </Typography>
                            {report.location && (
                              <Typography
                                variant="caption"
                                sx={{
                                  color: "#64748b",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 0.3,
                                }}
                              >
                                <PlaceOutlinedIcon sx={{ fontSize: "0.9rem" }} />
                                {report.location}
                              </Typography>
                            )}
                          </Box>

                          <Chip
                            label={`참석 ${report.attendeeCount}/${report.totalCount}명`}
                            size="small"
                            sx={{
                              fontWeight: 700,
                              fontSize: "0.75rem",
                              height: 24,
                              borderRadius: "999px",
                              backgroundColor: "#f0fdf4",
                              color: "#15803d",
                              border: "1px solid #bbf7d0",
                              fontVariantNumeric: "tabular-nums",
                            }}
                          />
                        </Box>

                        <Typography
                          variant="body2"
                          sx={{
                            color: report.notes ? "#475569" : "#94a3b8",
                            lineHeight: 1.55,
                            display: "-webkit-box",
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: "vertical",
                            overflow: "hidden",
                            wordBreak: "keep-all",
                            mb: 1.25,
                          }}
                        >
                          {report.notes ? report.notes.replace(/\n+/g, " ") : "(입력된 나눔 및 기도제목이 없습니다)"}
                        </Typography>

                        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <Typography variant="caption" sx={{ color: "#94a3b8" }}>
                            작성: {report.submittedBy || "-"}
                          </Typography>
                          <Typography variant="caption" sx={{ color: "#ea580c", fontWeight: 700 }}>
                            상세 보기 →
                          </Typography>
                        </Box>
                      </Card>
                    ))}
                  </Box>
                )}
              </Box>
            )}
          </ProtectedRoute>
        </div>
      </div>

      {/* 상세 열람 및 삭제 모달 */}
      <GatheringReportDetailModal
        open={Boolean(selectedReport)}
        report={selectedReport}
        deleting={deleting}
        onClose={() => setSelectedReport(null)}
        onDelete={handleDeleteReport}
      />
    </>
  );
};

export default GatheringReportsPage;

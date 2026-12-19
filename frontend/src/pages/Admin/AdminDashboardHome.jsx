/**
 * @file AdminDashboardHome.jsx
 * @description 온교회 통합 행정 & 정원지기 대시보드 홈 (포털 허브)
 * - 스태프(Staff) 및 정원지기(GardenKeeper) 역할별 맞춤형 바로가기 카드 제공
 * - 스태프 로그인 시 교적부/정원/양육과정 실시간 핵심 지표 브리핑 제공
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router";
import { useShallow } from "zustand/react/shallow";
import {
  Box,
  Typography,
  Grid,
  Card,
  CardActionArea,
  Button,
  Chip,
  Divider,
} from "@mui/material";

import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import BarChartOutlinedIcon from "@mui/icons-material/BarChartOutlined";
import ForestOutlinedIcon from "@mui/icons-material/ForestOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import AssessmentOutlinedIcon from "@mui/icons-material/AssessmentOutlined";
import RefreshIcon from "@mui/icons-material/Refresh";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";

import useAuthStore from "../../store/useAuthStore";
import ProtectedRoute from "../../common/ProtectedRoute";
import { getAdminUsers, getAdminGardens, getCourses } from "../../api/admin";
import { TITLE_BG_STYLE, isNonOperatingGarden } from "./utils/memberUtils";

export default function AdminDashboardHome() {
  const navigate = useNavigate();
  const { authenticated, authInitialized, admin } = useAuthStore(
    useShallow((state) => ({
      authenticated: state.authenticated,
      authInitialized: state.authInitialized,
      admin: state.admin,
    })),
  );

  const [loading, setLoading] = useState(false);
  const [metrics, setMetrics] = useState({
    totalMembers: 0,
    totalHouseholds: 0,
    totalGardens: 0,
    totalCourses: 0,
  });

  const fetchOverviewData = useCallback(async () => {
    if (!authenticated || !admin) return;
    setLoading(true);
    try {
      const [usersData, gardensData, coursesData] = await Promise.all([
        getAdminUsers().catch(() => ({})),
        getAdminGardens().catch(() => ({ gardens: [] })),
        getCourses().catch(() => ({ courses: [] })),
      ]);

      const members = usersData?.members || usersData?.users || [];
      const activeMembers = members.filter((m) => m.status !== "REMOVED");
      const householdsSet = new Set(
        activeMembers.map((m) => m.householdId).filter(Boolean),
      );

      setMetrics({
        totalMembers: activeMembers.length || usersData?.total || 0,
        totalHouseholds: householdsSet.size || usersData?.householdCount || 0,
        totalGardens:
          gardensData?.gardens?.filter((g) => !isNonOperatingGarden(g))?.length || 0,
        totalCourses: coursesData?.courses?.length || 0,
      });
    } catch (err) {
      console.error("fetchOverviewData error:", err);
    } finally {
      setLoading(false);
    }
  }, [authenticated, admin]);

  useEffect(() => {
    if (authInitialized && authenticated && admin) {
      fetchOverviewData();
    }
  }, [authInitialized, authenticated, admin, fetchOverviewData]);

  // 관리자(Staff) 전용 카드 목록
  const adminCards = [
    {
      id: "members",
      title: "교인 및 교적부 관리",
      engTitle: "Member & Household Directory",
      description:
        "전체 등록 교인 명부 조회, 세대 분가 및 합가, 신규 교인 등록, 엑셀 연동 및 알림 상태를 관리합니다.",
      path: "/admin/members",
      icon: <PeopleAltOutlinedIcon sx={{ fontSize: "1.8rem" }} />,
      tag: "교적부",
      themeColor: "#2563eb",
      bgColor: "#eff6ff",
      borderColor: "#bfdbfe",
      actionText: `교인 ${metrics.totalMembers}명 관리하기`,
    },
    {
      id: "gardens",
      title: "정원(소그룹) 관리",
      engTitle: "Garden (Small Group) Management",
      description:
        "정원 마스터 목록 및 순서 관리, 정원지기·부정원지기 배정 및 소속 세대·교인 명부를 관리합니다.",
      path: "/admin/gardens",
      icon: <ForestOutlinedIcon sx={{ fontSize: "1.8rem" }} />,
      tag: "소그룹",
      themeColor: "#0284c7",
      bgColor: "#f0f9ff",
      borderColor: "#bae6fd",
      actionText: `정원 ${metrics.totalGardens}개 관리하기`,
    },
    {
      id: "courses",
      title: "양육 및 훈련 과정 관리",
      engTitle: "Discipleship & Training Courses",
      description:
        "새가족·세례·제자훈련 과정 개설, 기수별 수강생 등록 및 수료 이력을 체계적으로 관리합니다.",
      path: "/admin/courses",
      icon: <SchoolOutlinedIcon sx={{ fontSize: "1.8rem" }} />,
      tag: "양육·훈련",
      themeColor: "#d97706",
      bgColor: "#fffbeb",
      borderColor: "#fde68a",
      actionText: `과정 ${metrics.totalCourses}개 관리하기`,
    },
    {
      id: "attendance",
      title: "출석 통계 대시보드",
      engTitle: "Weekly Attendance Analytics",
      description:
        "구글 드라이브 주간 출석부의 실시간 출석 현황, 주차별 출석률 및 정원별 상세 내역을 분석합니다.",
      path: "/admin/attendance",
      icon: <BarChartOutlinedIcon sx={{ fontSize: "1.8rem" }} />,
      tag: "스태프 & 정원지기",
      themeColor: "#FF6B00",
      bgColor: "#fff7ed",
      borderColor: "#fed7aa",
      actionText: "대시보드 보기",
    },
    {
      id: "gatherings",
      title: "정원 모임 보고 열람",
      engTitle: "Garden Gathering Reports",
      description:
        "각 정원의 모임 일시, 장소, 참석자 및 나눔·기도제목을 한눈에 열람하고 관리합니다.",
      path: "/admin/gatherings",
      icon: <ForumOutlinedIcon sx={{ fontSize: "1.8rem" }} />,
      tag: "스태프 전용",
      themeColor: "#0f766e",
      bgColor: "#f0fdfa",
      borderColor: "#99f6e4",
      actionText: "보고서 열람하기",
    },
    {
      id: "sunday-report",
      title: "주일 출석 보고하기",
      engTitle: "Sunday Attendance Report",
      description:
        "주일 예배 후 각 정원별 주일 출석 현황을 보고서 양식에 맞추어 제출합니다.",
      path: "/community/smallgroup/report?type=sunday",
      icon: <AssignmentTurnedInIcon sx={{ fontSize: "1.8rem" }} />,
      tag: "출석 보고",
      themeColor: "#dc2626",
      bgColor: "#fef2f2",
      borderColor: "#fecaca",
      actionText: "보고서 작성하기",
    },
    {
      id: "gathering-report",
      title: "정원 모임 보고하기",
      engTitle: "Garden Gathering Report",
      description:
        "정원 모임(나눔) 진행 후 모임 일시, 장소, 참석자 및 나눔 내용을 보고합니다.",
      path: "/community/smallgroup/report?type=gathering",
      icon: <AssignmentTurnedInIcon sx={{ fontSize: "1.8rem" }} />,
      tag: "정원 모임",
      themeColor: "#ea580c",
      bgColor: "#fff7ed",
      borderColor: "#fed7aa",
      actionText: "보고서 작성하기",
    },
  ];

  // 정원지기(GardenKeeper) 전용 카드 목록
  const leaderCards = [
    {
      id: "attendance",
      title: "출석 통계 대시보드",
      engTitle: "Weekly Attendance Analytics",
      description:
        "구글 드라이브 주간 출석부의 실시간 출석 현황, 주차별 출석률 및 정원별 상세 출석 현황을 확인합니다.",
      path: "/admin/attendance",
      icon: <BarChartOutlinedIcon sx={{ fontSize: "1.8rem" }} />,
      tag: "출석 분석",
      themeColor: "#FF6B00",
      bgColor: "#fff7ed",
      borderColor: "#fed7aa",
      actionText: "대시보드 보기",
    },
    {
      id: "sunday-report",
      title: "주일 출석 보고하기",
      engTitle: "Sunday Attendance Report",
      description: "주일 예배 후 담당 정원의 주일 출석 현황을 간편하게 제출합니다.",
      path: "/community/smallgroup/report?type=sunday",
      icon: <AssignmentTurnedInIcon sx={{ fontSize: "1.8rem" }} />,
      tag: "주일 보고",
      themeColor: "#dc2626",
      bgColor: "#fef2f2",
      borderColor: "#fecaca",
      actionText: "보고서 작성하기",
    },
    {
      id: "gathering-report",
      title: "정원 모임 보고하기",
      engTitle: "Garden Gathering Report",
      description: "주중 또는 주일 정원 모임(나눔) 후 출석 및 나눔 내용을 제출합니다.",
      path: "/community/smallgroup/report?type=gathering",
      icon: <AssignmentTurnedInIcon sx={{ fontSize: "1.8rem" }} />,
      tag: "모임 보고",
      themeColor: "#ea580c",
      bgColor: "#fff7ed",
      borderColor: "#fed7aa",
      actionText: "보고서 작성하기",
    },
  ];

  const cards = admin ? adminCards : leaderCards;

  return (
    <>
      <title>{admin ? "관리자 대시보드 - OCCE" : "정원지기 대시보드 - OCCE"}</title>

      {/* 상단 타이틀 배너 */}
      <div className="title-wrapper" style={TITLE_BG_STYLE}>
        <div className="title">
          <Typography
            variant="h4"
            sx={{ fontWeight: 830, letterSpacing: "0.2em", pl: "0.2em", color: "white" }}
          >
            {admin ? "온교회 행정 대시보드" : "정원지기 대시보드"}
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
            {admin
              ? "온교회 교적부, 정원, 양육과정 및 출석 행정을 통합 관리하는 포털입니다."
              : "정원 출석 보고 및 실시간 통계를 확인하고 관리하는 허브입니다."}
          </Typography>
        </div>
      </div>

      <div className="container-wrapper">
        <div
          className="container"
          style={{ maxWidth: "1200px", width: "100%", margin: "0 auto", padding: "32px 16px" }}
        >
          <ProtectedRoute requiredRole="leader">
            <Box sx={{ pb: 4 }}>
              {/* 스태프 전용 핵심 지표 요약 브리핑 */}
              {admin ? (
                <>
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: { xs: "flex-start", sm: "center" },
                      flexDirection: { xs: "column", sm: "row" },
                      gap: 2,
                      mb: 3,
                    }}
                  >
                    <Box>
                      <Typography
                        variant="h5"
                        sx={{
                          fontWeight: 800,
                          color: "#0f172a",
                          letterSpacing: "-0.5px",
                          display: "flex",
                          alignItems: "center",
                          gap: 1.2,
                        }}
                      >
                        <AssessmentOutlinedIcon sx={{ fontSize: "1.8rem", color: "#FF6B00" }} />
                        행정 센터 핵심 지표
                      </Typography>
                      <Typography variant="body2" sx={{ color: "#64748b", mt: 0.5, fontWeight: 500 }}>
                        실시간 등록 교인 및 주요 사역 운영 현황 요약입니다.
                      </Typography>
                    </Box>

                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<RefreshIcon />}
                      onClick={fetchOverviewData}
                      disabled={loading}
                      sx={{
                        borderRadius: "12px",
                        borderColor: "#cbd5e1",
                        color: "#475569",
                        fontWeight: 700,
                        backgroundColor: "#fff",
                        "&:hover": { backgroundColor: "#f1f5f9", borderColor: "#94a3b8" },
                      }}
                    >
                      {loading ? "조회 중..." : "현황 새로고침"}
                    </Button>
                  </Box>

                  <Grid container spacing={2} sx={{ mb: 4 }}>
                    <Grid size={{ xs: 6, sm: 3 }}>
                      <Card
                        sx={{
                          p: 2.2,
                          borderRadius: "18px",
                          boxShadow: "0 2px 10px rgba(0,0,0,0.03)",
                          border: "1px solid #e2e8f0",
                          backgroundColor: "#fff",
                        }}
                      >
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                          <Box
                            sx={{
                              width: 44,
                              height: 44,
                              borderRadius: "12px",
                              backgroundColor: "#eff6ff",
                              color: "#2563eb",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <PeopleAltOutlinedIcon />
                          </Box>
                          <Box>
                            <Typography variant="caption" sx={{ color: "#64748b", fontWeight: 600 }}>
                              전체 등록 교인
                            </Typography>
                            <Typography
                              variant="h6"
                              sx={{
                                fontWeight: 800,
                                color: "#1e293b",
                                lineHeight: 1.2,
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {loading ? "..." : `${metrics.totalMembers}명`}
                            </Typography>
                          </Box>
                        </Box>
                      </Card>
                    </Grid>

                    <Grid size={{ xs: 6, sm: 3 }}>
                      <Card
                        sx={{
                          p: 2.2,
                          borderRadius: "18px",
                          boxShadow: "0 2px 10px rgba(0,0,0,0.03)",
                          border: "1px solid #e2e8f0",
                          backgroundColor: "#fff",
                        }}
                      >
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                          <Box
                            sx={{
                              width: 44,
                              height: 44,
                              borderRadius: "12px",
                              backgroundColor: "#f5f3ff",
                              color: "#7c3aed",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <HomeOutlinedIcon />
                          </Box>
                          <Box>
                            <Typography variant="caption" sx={{ color: "#64748b", fontWeight: 600 }}>
                              등록 세대(가구)
                            </Typography>
                            <Typography
                              variant="h6"
                              sx={{
                                fontWeight: 800,
                                color: "#1e293b",
                                lineHeight: 1.2,
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {loading ? "..." : `${metrics.totalHouseholds}가구`}
                            </Typography>
                          </Box>
                        </Box>
                      </Card>
                    </Grid>

                    <Grid size={{ xs: 6, sm: 3 }}>
                      <Card
                        sx={{
                          p: 2.2,
                          borderRadius: "18px",
                          boxShadow: "0 2px 10px rgba(0,0,0,0.03)",
                          border: "1px solid #e2e8f0",
                          backgroundColor: "#fff",
                        }}
                      >
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                          <Box
                            sx={{
                              width: 44,
                              height: 44,
                              borderRadius: "12px",
                              backgroundColor: "#f0fdf4",
                              color: "#16a34a",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <ForestOutlinedIcon />
                          </Box>
                          <Box>
                            <Typography variant="caption" sx={{ color: "#64748b", fontWeight: 600 }}>
                              운영 정원
                            </Typography>
                            <Typography
                              variant="h6"
                              sx={{
                                fontWeight: 800,
                                color: "#1e293b",
                                lineHeight: 1.2,
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {loading ? "..." : `${metrics.totalGardens}개`}
                            </Typography>
                          </Box>
                        </Box>
                      </Card>
                    </Grid>

                    <Grid size={{ xs: 6, sm: 3 }}>
                      <Card
                        sx={{
                          p: 2.2,
                          borderRadius: "18px",
                          boxShadow: "0 2px 10px rgba(0,0,0,0.03)",
                          border: "1px solid #e2e8f0",
                          backgroundColor: "#fff",
                        }}
                      >
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                          <Box
                            sx={{
                              width: 44,
                              height: 44,
                              borderRadius: "12px",
                              backgroundColor: "#fffbeb",
                              color: "#d97706",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <SchoolOutlinedIcon />
                          </Box>
                          <Box>
                            <Typography variant="caption" sx={{ color: "#64748b", fontWeight: 600 }}>
                              양육·훈련 과정
                            </Typography>
                            <Typography
                              variant="h6"
                              sx={{
                                fontWeight: 800,
                                color: "#1e293b",
                                lineHeight: 1.2,
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {loading ? "..." : `${metrics.totalCourses}개`}
                            </Typography>
                          </Box>
                        </Box>
                      </Card>
                    </Grid>
                  </Grid>
                </>
              ) : (
                <Box sx={{ mb: 4 }}>
                  <Typography variant="h5" sx={{ fontWeight: 800, color: "#1e293b", mb: 1 }}>
                    정원지기 대시보드
                  </Typography>
                  <Typography variant="body1" sx={{ color: "#64748b", fontWeight: 500 }}>
                    원하시는 메뉴를 선택하여 이동해 주세요.
                  </Typography>
                </Box>
              )}

              {/* 주요 서비스 바로가기 카드 Grid */}
              <Grid container spacing={3}>
                {cards.map((m) => (
                  <Grid size={{ xs: 12, sm: admin ? 6 : 12, md: admin ? 6 : 4 }} key={m.id}>
                    <Card
                      sx={{
                        height: "100%",
                        borderRadius: "20px",
                        border: "1px solid #e2e8f0",
                        boxShadow: "0 4px 20px rgba(0,0,0,0.03)",
                        transition: "all 0.25s ease",
                        "&:hover": {
                          transform: "translateY(-4px)",
                          boxShadow: "0 12px 30px rgba(0,0,0,0.08)",
                          borderColor: m.borderColor,
                        },
                      }}
                    >
                      <CardActionArea
                        onClick={() => navigate(m.path)}
                        sx={{
                          p: 3.5,
                          height: "100%",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "stretch",
                          justifyContent: "flex-start",
                        }}
                      >
                        <Box
                          sx={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "flex-start",
                            mb: 2,
                          }}
                        >
                          <Box
                            sx={{
                              width: 56,
                              height: 56,
                              borderRadius: "16px",
                              backgroundColor: m.bgColor,
                              color: m.themeColor,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            {m.icon}
                          </Box>
                          <Chip
                            label={m.tag}
                            size="small"
                            sx={{
                              backgroundColor: m.bgColor,
                              color: m.themeColor,
                              fontWeight: 800,
                              fontSize: "0.75rem",
                              borderRadius: "8px",
                            }}
                          />
                        </Box>

                        <Typography variant="h6" sx={{ fontWeight: 800, color: "#0f172a", mb: 0.4 }}>
                          {m.title}
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{ color: "#94a3b8", display: "block", mb: 1.5, fontWeight: 600 }}
                        >
                          {m.engTitle}
                        </Typography>

                        <Typography
                          variant="body2"
                          sx={{ color: "#475569", lineHeight: 1.5, minHeight: 42, mb: 2 }}
                        >
                          {m.description}
                        </Typography>

                        <Divider sx={{ my: 1.5, borderColor: "#f1f5f9" }} />

                        <Box
                          sx={{
                            display: "flex",
                            justifyContent: "flex-end",
                            alignItems: "center",
                          }}
                        >
                          <Box
                            sx={{
                              display: "flex",
                              alignItems: "center",
                              gap: 0.5,
                              color: m.themeColor,
                              fontWeight: 800,
                              fontSize: "0.85rem",
                            }}
                          >
                            {m.actionText} <ArrowForwardIcon sx={{ fontSize: "1rem" }} />
                          </Box>
                        </Box>
                      </CardActionArea>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            </Box>
          </ProtectedRoute>
        </div>
      </div>
    </>
  );
}

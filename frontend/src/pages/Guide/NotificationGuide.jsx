/**
 * @file NotificationGuide.jsx
 * @description 에드먼턴 온 교회 웹 푸시 알림 설정 안내 페이지 (/notification-guide)
 * 카카오톡 인앱 브라우저 탈출 방법, iOS 홈 화면에 추가(PWA), Android, PC 웹 설정 가이드 및 환경 자동 감지
 */

import { useMemo, useState } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Card,
  Chip,
  Divider,
  Stack,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import NotificationsActiveIcon from "@mui/icons-material/NotificationsActive";
import NotificationsOffIcon from "@mui/icons-material/NotificationsOff";
import PhoneIphoneIcon from "@mui/icons-material/PhoneIphone";
import PhoneAndroidIcon from "@mui/icons-material/PhoneAndroid";
import ComputerIcon from "@mui/icons-material/Computer";
import IosShareIcon from "@mui/icons-material/IosShare";
import AddBoxOutlinedIcon from "@mui/icons-material/AddBoxOutlined";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import HelpOutlineOutlinedIcon from "@mui/icons-material/HelpOutlineOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import BlockIcon from "@mui/icons-material/Block";
import TouchAppIcon from "@mui/icons-material/TouchApp";

import { useNotification } from "../../context/NotificationContext";
import { useConfirm } from "../../common/ConfirmProvider";
import useSnackbar from "../../util/useSnackbar";
import {
  copyTextToClipboard,
  detectPushEnvironment,
  getAndroidChromeIntentUrl,
  usePwaInstall,
} from "../../util/pushEnvironment";

const TITLE_BACKGROUND = {
  backgroundImage: 'url("/img/News/Announcements/Announcements.webp")',
};

const SHARE_URL = "https://oncce.ca/notification-guide";

const STEP_BADGE_SX = {
  width: 34,
  height: 34,
  borderRadius: "50%",
  bgcolor: "#FF6B00",
  color: "#ffffff",
  fontWeight: 800,
  fontSize: "0.95rem",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  boxShadow: "0 4px 10px rgba(255, 107, 0, 0.25)",
};

const InlineShareIcon = () => (
  <Box
    component="span"
    aria-label="공유 아이콘"
    sx={{
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      verticalAlign: "middle",
      px: 0.6,
      py: 0.2,
      mx: 0.25,
      borderRadius: "6px",
      bgcolor: "#fff7ed",
      border: "1px solid #fed7aa",
      color: "#ea580c",
      lineHeight: 1,
    }}
  >
    <IosShareIcon sx={{ fontSize: 16 }} />
  </Box>
);

const InlineBellIcon = ({ active = false }) => (
  <Box
    component="span"
    aria-label={active ? "알림 켜짐 아이콘" : "알림 아이콘"}
    sx={{
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      verticalAlign: "middle",
      width: 22,
      height: 22,
      mx: 0.35,
      borderRadius: "50%",
      bgcolor: active ? "#FF6B00" : "#475569",
      color: "#ffffff",
      lineHeight: 1,
    }}
  >
    {active ? (
      <NotificationsActiveIcon sx={{ fontSize: 13 }} />
    ) : (
      <NotificationsOffIcon sx={{ fontSize: 13 }} />
    )}
  </Box>
);

const StepCard = ({ step, title, description, visual, action }) => (
  <Card
    elevation={0}
    sx={{
      borderRadius: "16px",
      p: { xs: 2.25, sm: 3 },
      border: "1px solid #e2e8f0",
      bgcolor: "#ffffff",
      display: "flex",
      gap: 2,
      alignItems: "flex-start",
    }}
  >
    <Box sx={STEP_BADGE_SX}>{step}</Box>
    <Box sx={{ flex: 1, minWidth: 0, textAlign: "left" }}>
      <Typography
        variant="subtitle1"
        sx={{
          fontWeight: 800,
          color: "#1e293b",
          mb: 0.75,
          wordBreak: "keep-all",
          lineHeight: 1.4,
        }}
      >
        {title}
      </Typography>
      <Typography
        variant="body2"
        sx={{
          color: "#475569",
          lineHeight: 1.7,
          wordBreak: "keep-all",
        }}
      >
        {description}
      </Typography>
      {visual && <Box sx={{ mt: 2 }}>{visual}</Box>}
      {action && <Box sx={{ mt: 1.75 }}>{action}</Box>}
    </Box>
  </Card>
);

const SafariShareMockup = () => (
  <Box
    sx={{
      bgcolor: "#f8fafc",
      border: "1px solid #e2e8f0",
      borderRadius: "14px",
      px: 2.5,
      py: 1.5,
      maxWidth: 340,
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      color: "#94a3b8",
    }}
    aria-hidden="true"
  >
    <Typography sx={{ fontSize: "1.1rem", fontWeight: 500, userSelect: "none" }}>
      &lt;
    </Typography>
    <Typography sx={{ fontSize: "1.1rem", fontWeight: 500, userSelect: "none" }}>
      &gt;
    </Typography>
    <Box
      sx={{
        width: 44,
        height: 44,
        borderRadius: "50%",
        bgcolor: "#fff7ed",
        border: "2.5px solid #FF6B00",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "#ea580c",
        boxShadow: "0 0 0 4px rgba(255, 107, 0, 0.14)",
        position: "relative",
      }}
    >
      <IosShareIcon sx={{ fontSize: 22 }} />
    </Box>
    <Box
      sx={{
        width: 20,
        height: 16,
        border: "1.5px solid #94a3b8",
        borderRadius: "3px",
      }}
    />
    <Box
      sx={{
        width: 18,
        height: 18,
        border: "1.5px solid #94a3b8",
        borderRadius: "3px",
      }}
    />
  </Box>
);

const AddToHomeScreenMockup = () => (
  <Box
    sx={{
      bgcolor: "#f8fafc",
      border: "1px solid #e2e8f0",
      borderRadius: "14px",
      p: 1,
      maxWidth: 320,
    }}
    aria-hidden="true"
  >
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        bgcolor: "#ffffff",
        borderRadius: "10px",
        px: 2,
        py: 1.25,
        border: "2px solid #FF6B00",
        boxShadow: "0 4px 12px rgba(255, 107, 0, 0.12)",
      }}
    >
      <Typography sx={{ fontWeight: 700, fontSize: "0.95rem", color: "#0f172a" }}>
        홈 화면에 추가
      </Typography>
      <AddBoxOutlinedIcon sx={{ color: "#ea580c", fontSize: 22 }} />
    </Box>
    <Typography
      variant="caption"
      sx={{ display: "block", color: "#64748b", mt: 0.75, px: 1 }}
    >
      보이지 않으면 공유 메뉴를 아래로 스크롤해 주세요.
    </Typography>
  </Box>
);

const HomeScreenLaunchMockup = () => (
  <Box
    sx={{
      display: "flex",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 2,
      bgcolor: "#f8fafc",
      border: "1px solid #e2e8f0",
      borderRadius: "14px",
      p: 2,
      maxWidth: 420,
    }}
    aria-hidden="true"
  >
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 0.5 }}>
      <Box
        component="img"
        src="/favicons/apple-touch-icon.png"
        alt="OCCE 앱 아이콘"
        sx={{
          width: 56,
          height: 56,
          borderRadius: "14px",
          boxShadow: "0 6px 14px rgba(15, 23, 42, 0.14)",
          border: "1px solid rgba(0, 0, 0, 0.06)",
          bgcolor: "#ffffff",
        }}
      />
      <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: "#334155" }}>
        OCCE
      </Typography>
    </Box>

    <Typography sx={{ color: "#94a3b8", fontWeight: 700, fontSize: "1.2rem" }}>
      →
    </Typography>

    <Box
      sx={{
        flex: 1,
        minWidth: 180,
        bgcolor: "#ffffff",
        border: "1px solid #e2e8f0",
        borderRadius: "12px",
        overflow: "hidden",
        boxShadow: "0 4px 12px rgba(15, 23, 42, 0.06)",
      }}
    >
      <Box sx={{ px: 1.75, py: 1.1, textAlign: "center" }}>
        <Typography sx={{ fontSize: "0.78rem", fontWeight: 700, color: "#0f172a" }}>
          OCCE에서 알림을 보내고자 합니다
        </Typography>
      </Box>
      <Divider />
      <Box sx={{ display: "flex" }}>
        <Box
          sx={{
            flex: 1,
            py: 0.9,
            textAlign: "center",
            borderRight: "1px solid #e2e8f0",
          }}
        >
          <Typography sx={{ fontSize: "0.8rem", color: "#64748b" }}>
            허용 안 함
          </Typography>
        </Box>
        <Box
          sx={{
            flex: 1,
            py: 0.9,
            textAlign: "center",
            bgcolor: "#fff7ed",
          }}
        >
          <Typography sx={{ fontSize: "0.8rem", fontWeight: 800, color: "#ea580c" }}>
            허용
          </Typography>
        </Box>
      </Box>
    </Box>
  </Box>
);

const NotificationGuide = () => {
  const { enabled, setupPush, disablePush } = useNotification();
  const { canInstall, promptInstall } = usePwaInstall();
  const confirm = useConfirm();
  const { openSnackbar } = useSnackbar();

  const env = useMemo(() => detectPushEnvironment(), []);
  const status = env.getStatus(enabled);

  const [tab, setTab] = useState(env.recommendedTab);
  const [expandedFaq, setExpandedFaq] = useState(
    status === "denied" ? "faq-unblock" : false,
  );

  const handleInstallApp = async () => {
    const outcome = await promptInstall();
    if (outcome === "accepted") {
      openSnackbar("success", "홈 화면에 온교회 앱이 추가되었습니다!");
    } else if (outcome === "unavailable") {
      openSnackbar(
        "info",
        "브라우저 메뉴(⋮)에서 '홈 화면에 추가'를 선택해 주세요.",
      );
    }
  };

  const handleCopyUrl = async (urlToCopy, successMessage) => {
    const ok = await copyTextToClipboard(urlToCopy);
    if (ok) {
      openSnackbar("success", successMessage);
    } else {
      openSnackbar(
        "warning",
        "자동 복사에 실패했습니다. 브라우저 주소창에서 주소를 직접 복사해 주세요.",
      );
    }
  };

  const handleDisablePush = async () => {
    const ok = await confirm({
      title: "알림 수신 거부",
      message:
        "정말로 알림 수신을 거부하시겠습니까? 더 이상 새 소식 알림을 받으실 수 없습니다.",
      confirmText: "알림 끄기",
      cancelText: "취소",
      confirmColor: "warning",
    });
    if (ok) {
      disablePush();
    }
  };

  const scrollToElement = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleShowIosSteps = () => {
    setTab("ios");
    scrollToElement("guide-steps");
  };

  const handleShowUnblockFaq = () => {
    setExpandedFaq("faq-unblock");
    setTimeout(() => scrollToElement("faq-unblock"), 80);
  };

  const renderStatusCard = () => {
    if (status === "in_app") {
      return (
        <Card
          elevation={0}
          sx={{
            borderRadius: "20px",
            p: { xs: 2.5, sm: 3.5 },
            border: "2px solid #f59e0b",
            background: "linear-gradient(135deg, #fffbeb 0%, #fff7ed 100%)",
            boxShadow: "0 10px 28px rgba(245, 158, 11, 0.12)",
          }}
        >
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "flex-start" }}>
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: "14px",
                bgcolor: "#fef3c7",
                color: "#d97706",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <WarningAmberIcon sx={{ fontSize: 28 }} />
            </Box>
            <Box sx={{ flex: 1, textAlign: "left" }}>
              <Chip
                label="현재 접속 환경 감지됨"
                size="small"
                sx={{
                  mb: 1,
                  bgcolor: "#fde68a",
                  color: "#92400e",
                  fontWeight: 700,
                  fontSize: "0.75rem",
                }}
              />
              <Typography
                variant="h6"
                sx={{ fontWeight: 800, color: "#78350f", mb: 1, wordBreak: "keep-all" }}
              >
                {env.inAppName}에서 열렸습니다
              </Typography>
              <Typography
                variant="body2"
                sx={{ color: "#92400e", lineHeight: 1.7, mb: 2, wordBreak: "keep-all" }}
              >
                {env.isAndroid
                  ? "아래 버튼으로 Chrome에서 열거나, 우측 하단 ⋮ 메뉴에서 '다른 브라우저로 열기'를 선택해 주세요."
                  : "우측 하단 ··· (또는 공유) 아이콘에서 'Safari로 열기'를 선택하거나, 아래 버튼으로 주소를 복사해 Safari 또는 Chrome과 같은 브라우저 앱으로 열어주세요."}
              </Typography>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25}>
                {env.isAndroid ? (
                  <>
                    <Button
                      variant="contained"
                      component="a"
                      href={getAndroidChromeIntentUrl(window.location.href)}
                      startIcon={<OpenInNewIcon />}
                      sx={{
                        bgcolor: "#ea580c",
                        "&:hover": { bgcolor: "#c2410c" },
                        borderRadius: "12px",
                        fontWeight: 700,
                        px: 2.5,
                        py: 1.1,
                      }}
                    >
                      Chrome으로 바로 열기
                    </Button>
                    <Button
                      variant="outlined"
                      onClick={() =>
                        handleCopyUrl(window.location.href, "현재 페이지 주소가 복사되었습니다.")
                      }
                      startIcon={<ContentCopyIcon />}
                      sx={{
                        borderColor: "#d97706",
                        color: "#92400e",
                        "&:hover": { borderColor: "#b45309", bgcolor: "#fef3c7" },
                        borderRadius: "12px",
                        fontWeight: 700,
                        px: 2.5,
                        py: 1.1,
                      }}
                    >
                      주소 복사하기
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="contained"
                    onClick={() =>
                      handleCopyUrl(
                        window.location.href,
                        "주소가 복사되었습니다. Safari 또는 Chrome 주소창에 붙여넣어 열어주세요.",
                      )
                    }
                    startIcon={<ContentCopyIcon />}
                    sx={{
                      bgcolor: "#ea580c",
                      "&:hover": { bgcolor: "#c2410c" },
                      borderRadius: "12px",
                      fontWeight: 700,
                      px: 2.5,
                      py: 1.1,
                    }}
                  >
                    주소 복사하기
                  </Button>
                )}
              </Stack>
            </Box>
          </Stack>
        </Card>
      );
    }

    if (status === "ios_needs_pwa") {
      return (
        <Card
          elevation={0}
          sx={{
            borderRadius: "20px",
            p: { xs: 2.5, sm: 3.5 },
            border: "1.5px solid #fdba74",
            background: "linear-gradient(135deg, #fff7ed 0%, #ffffff 100%)",
            boxShadow: "0 10px 28px rgba(255, 107, 0, 0.08)",
          }}
        >
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "flex-start" }}>
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: "14px",
                bgcolor: "#ffedd5",
                color: "#ea580c",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <PhoneIphoneIcon sx={{ fontSize: 28 }} />
            </Box>
            <Box sx={{ flex: 1, textAlign: "left" }}>
              <Chip
                label="iPhone / iPad 감지됨"
                size="small"
                sx={{
                  mb: 1,
                  bgcolor: "#ffedd5",
                  color: "#c2410c",
                  fontWeight: 700,
                  fontSize: "0.75rem",
                }}
              />
              <Typography
                variant="h6"
                sx={{ fontWeight: 800, color: "#1e293b", mb: 1, wordBreak: "keep-all" }}
              >
                홈 화면에 추가 후 알림을 켜주세요
              </Typography>
              <Typography
                variant="body2"
                sx={{ color: "#475569", lineHeight: 1.7, mb: 2, wordBreak: "keep-all" }}
              >
                아래 순서대로 홈 화면에 추가한 뒤, 홈 화면에 생긴 <strong>OCCE 아이콘</strong>으로 열어 알림을 허용해 주세요.
              </Typography>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25}>
                <Button
                  variant="contained"
                  onClick={handleShowIosSteps}
                  startIcon={<TouchAppIcon />}
                  sx={{
                    bgcolor: "#FF6B00",
                    "&:hover": { bgcolor: "#ea580c" },
                    borderRadius: "12px",
                    fontWeight: 700,
                    px: 2.5,
                    py: 1.1,
                  }}
                >
                  아이폰 설정 방법 보기
                </Button>
                <Button
                  variant="outlined"
                  onClick={() =>
                    handleCopyUrl(window.location.href, "주소가 복사되었습니다.")
                  }
                  startIcon={<ContentCopyIcon />}
                  sx={{
                    borderColor: "#fdba74",
                    color: "#c2410c",
                    "&:hover": { borderColor: "#ea580c", bgcolor: "#fff7ed" },
                    borderRadius: "12px",
                    fontWeight: 700,
                    px: 2.5,
                    py: 1.1,
                  }}
                >
                  주소 복사하기
                </Button>
              </Stack>
            </Box>
          </Stack>
        </Card>
      );
    }

    if (status === "enabled") {
      return (
        <Card
          elevation={0}
          sx={{
            borderRadius: "20px",
            p: { xs: 2.5, sm: 3.5 },
            border: "1.5px solid #86efac",
            background: "linear-gradient(135deg, #f0fdf4 0%, #ffffff 100%)",
            boxShadow: "0 10px 28px rgba(22, 163, 74, 0.08)",
          }}
        >
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "center" }}>
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: "14px",
                bgcolor: "#dcfce7",
                color: "#16a34a",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <CheckCircleOutlinedIcon sx={{ fontSize: 28 }} />
            </Box>
            <Box sx={{ flex: 1, textAlign: "left" }}>
              <Typography
                variant="h6"
                sx={{ fontWeight: 800, color: "#14532d", mb: 0.5, wordBreak: "keep-all" }}
              >
                현재 이 기기에서 온교회 알림을 받고 있습니다
              </Typography>
              <Typography variant="body2" sx={{ color: "#166534", wordBreak: "keep-all" }}>
                공지사항과 새 소식이 올라오면 이 기기로 바로 알려드립니다.
              </Typography>
            </Box>
            <Button
              variant="outlined"
              color="warning"
              startIcon={<NotificationsOffIcon />}
              onClick={handleDisablePush}
              sx={{ borderRadius: "12px", fontWeight: 700, flexShrink: 0, px: 2.25 }}
            >
              알림 끄기
            </Button>
          </Stack>
        </Card>
      );
    }

    if (status === "denied") {
      return (
        <Card
          elevation={0}
          sx={{
            borderRadius: "20px",
            p: { xs: 2.5, sm: 3.5 },
            border: "1.5px solid #fca5a5",
            background: "linear-gradient(135deg, #fef2f2 0%, #ffffff 100%)",
            boxShadow: "0 10px 28px rgba(220, 38, 38, 0.08)",
          }}
        >
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "flex-start" }}>
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: "14px",
                bgcolor: "#fee2e2",
                color: "#dc2626",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <BlockIcon sx={{ fontSize: 28 }} />
            </Box>
            <Box sx={{ flex: 1, textAlign: "left" }}>
              <Typography
                variant="h6"
                sx={{ fontWeight: 800, color: "#7f1d1d", mb: 0.75, wordBreak: "keep-all" }}
              >
                알림 권한이 차단되어 있습니다
              </Typography>
              <Typography
                variant="body2"
                sx={{ color: "#991b1b", lineHeight: 1.7, mb: 2, wordBreak: "keep-all" }}
              >
                브라우저 또는 기기 설정에서 알림 권한을 '허용'으로 변경해 주세요.
              </Typography>
              <Button
                variant="contained"
                onClick={handleShowUnblockFaq}
                startIcon={<SettingsOutlinedIcon />}
                sx={{
                  bgcolor: "#dc2626",
                  "&:hover": { bgcolor: "#b91c1c" },
                  borderRadius: "12px",
                  fontWeight: 700,
                  px: 2.5,
                  py: 1.1,
                }}
              >
                차단 해제 방법 보기
              </Button>
            </Box>
          </Stack>
        </Card>
      );
    }

    if (status === "ready") {
      return (
        <Card
          elevation={0}
          sx={{
            borderRadius: "20px",
            p: { xs: 2.5, sm: 3.5 },
            border: "none",
            background: "linear-gradient(135deg, #FF6B00 0%, #ea580c 100%)",
            color: "#ffffff",
            boxShadow: "0 14px 32px rgba(255, 107, 0, 0.25)",
          }}
        >
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "center" }}>
            <Box
              sx={{
                width: 52,
                height: 52,
                borderRadius: "16px",
                bgcolor: "rgba(255, 255, 255, 0.2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <NotificationsActiveIcon sx={{ fontSize: 30, color: "#ffffff" }} />
            </Box>
            <Box sx={{ flex: 1, textAlign: "left" }}>
              <Typography
                variant="h6"
                sx={{ fontWeight: 800, mb: 0.5, wordBreak: "keep-all" }}
              >
                지금 바로 알림을 켤 수 있는 환경입니다
              </Typography>
              <Typography
                variant="body2"
                sx={{ color: "rgba(255, 255, 255, 0.92)", wordBreak: "keep-all" }}
              >
                <strong>'지금 알림 켜기'</strong> 버튼을 누른 뒤 브라우저 팝업에서 <strong>'허용'</strong>을 선택하시면 설정이 완료됩니다.
              </Typography>
            </Box>
            <Button
              variant="contained"
              onClick={() => setupPush()}
              startIcon={<NotificationsActiveIcon />}
              sx={{
                bgcolor: "#ffffff",
                color: "#ea580c",
                "&:hover": { bgcolor: "#fff7ed" },
                borderRadius: "12px",
                fontWeight: 800,
                px: 3,
                py: 1.25,
                flexShrink: 0,
                boxShadow: "0 6px 16px rgba(0, 0, 0, 0.15)",
              }}
            >
              지금 알림 켜기
            </Button>
          </Stack>
        </Card>
      );
    }

    return (
      <Card
        elevation={0}
        sx={{
          borderRadius: "20px",
          p: { xs: 2.5, sm: 3.5 },
          border: "1px solid #cbd5e1",
          bgcolor: "#ffffff",
        }}
      >
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "center" }}>
          <Box
            sx={{
              width: 48,
              height: 48,
              borderRadius: "14px",
              bgcolor: "#f1f5f9",
              color: "#475569",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <InfoOutlinedIcon sx={{ fontSize: 28 }} />
          </Box>
          <Box sx={{ flex: 1, textAlign: "left" }}>
            <Typography
              variant="h6"
              sx={{ fontWeight: 800, color: "#1e293b", mb: 0.5, wordBreak: "keep-all" }}
            >
              현재 브라우저는 웹 알림을 지원하지 않습니다
            </Typography>
            <Typography variant="body2" sx={{ color: "#475569", lineHeight: 1.7, wordBreak: "keep-all" }}>
              iOS 16.4 이상의 <strong>Safari</strong> 또는 최신 <strong>Chrome / Edge</strong> 브라우저에서 접속해 주세요.
            </Typography>
          </Box>
        </Stack>
      </Card>
    );
  };

  return (
    <>
      <title>알림 설정 안내 - OCCE</title>
      <div className="title-wrapper" style={TITLE_BACKGROUND}>
        <div className="title">
          <Typography
            variant="h4"
            sx={{
              fontWeight: 800,
              textAlign: "center",
              letterSpacing: "0.2em",
              pl: "0.2em",
              color: "white",
              mb: 1,
            }}
          >
            알림 설정 안내
          </Typography>
          <Typography
            variant="body2"
            sx={{
              textAlign: "center",
              color: "rgba(255, 255, 255, 0.9)",
              wordBreak: "keep-all",
              fontSize: { xs: "0.9rem", sm: "1rem" },
            }}
          >
            에드먼턴 온 교회 새 소식과 공지를 실시간으로 받아보세요
          </Typography>
        </div>
      </div>

      <Box sx={{ backgroundColor: "#fafafa", pb: 12, pt: { xs: 4, md: 6 }, flexGrow: 1 }}>
        <Box sx={{ maxWidth: "920px", margin: "0 auto", px: { xs: 2, sm: 3, md: 4 } }}>
          <Stack spacing={4}>
            {/* Section 1: Live Environment Status Card */}
            {renderStatusCard()}

            {/* Section 2: KakaoTalk External Browser Escape Card (only inside KakaoTalk) */}
            {env.isKakaoTalk && (
              <Card
                elevation={0}
                sx={{
                  borderRadius: "20px",
                  p: { xs: 2.5, sm: 3.5 },
                  bgcolor: "#ffffff",
                  border: "2px solid #f59e0b",
                  boxShadow: "0 4px 20px rgba(15, 23, 42, 0.04)",
                  textAlign: "left",
                }}
              >
                <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1.5 }}>
                  <Chip
                    label="중요"
                    size="small"
                    sx={{
                      bgcolor: "#fef3c7",
                      color: "#b45309",
                      fontWeight: 800,
                      fontSize: "0.75rem",
                    }}
                  />
                  <Typography variant="h6" sx={{ fontWeight: 800, color: "#1e293b", wordBreak: "keep-all" }}>
                    카카오톡에서 외부 브라우저로 열기
                  </Typography>
                </Stack>
                <Typography
                  variant="body2"
                  sx={{ color: "#475569", lineHeight: 1.7, mb: 2.5, wordBreak: "keep-all" }}
                >
                  먼저 <strong>Safari 또는 Chrome</strong>과 같은 브라우저 앱으로 열어주세요.
                </Typography>

                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns:
                      env.isIOS || env.isAndroid
                        ? "1fr"
                        : { xs: "1fr", md: "1fr 1fr" },
                    gap: 2,
                  }}
                >
                  {!env.isAndroid && (
                    <Box
                      sx={{
                        p: 2.25,
                        borderRadius: "14px",
                        bgcolor: "#f8fafc",
                        border: "1px solid #e2e8f0",
                      }}
                    >
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                        <PhoneIphoneIcon sx={{ color: "#ea580c", fontSize: 20 }} />
                        <Typography variant="subtitle2" sx={{ fontWeight: 800, color: "#0f172a" }}>
                          아이폰(iOS) 카카오톡
                        </Typography>
                      </Stack>
                      <Typography
                        variant="body2"
                        sx={{ color: "#475569", lineHeight: 1.75, wordBreak: "keep-all" }}
                      >
                        화면 우측 하단{" "}
                        <Box
                          component="span"
                          sx={{
                            display: "inline-flex",
                            alignItems: "center",
                            verticalAlign: "middle",
                            px: 0.75,
                            py: 0.15,
                            borderRadius: "6px",
                            bgcolor: "#e2e8f0",
                            color: "#0f172a",
                            fontWeight: 700,
                          }}
                        >
                          <MoreHorizIcon sx={{ fontSize: 16 }} />
                        </Box>{" "}
                        또는 <InlineShareIcon /> 아이콘 → <strong>'Safari로 열기'</strong> 선택
                        <br />
                        <Typography component="span" variant="caption" sx={{ color: "#64748b" }}>
                          * 메뉴가 안 보이면 주소를 복사해 Safari 앱 주소창에 붙여넣어 주세요.
                        </Typography>
                      </Typography>
                    </Box>
                  )}

                  {!env.isIOS && (
                    <Box
                      sx={{
                        p: 2.25,
                        borderRadius: "14px",
                        bgcolor: "#f8fafc",
                        border: "1px solid #e2e8f0",
                      }}
                    >
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                        <PhoneAndroidIcon sx={{ color: "#ea580c", fontSize: 20 }} />
                        <Typography variant="subtitle2" sx={{ fontWeight: 800, color: "#0f172a" }}>
                          안드로이드(Android) 카카오톡
                        </Typography>
                      </Stack>
                      <Typography
                        variant="body2"
                        sx={{ color: "#475569", lineHeight: 1.75, wordBreak: "keep-all" }}
                      >
                        화면 우측 하단{" "}
                        <Box
                          component="span"
                          sx={{
                            display: "inline-flex",
                            alignItems: "center",
                            verticalAlign: "middle",
                            px: 0.5,
                            py: 0.15,
                            borderRadius: "6px",
                            bgcolor: "#e2e8f0",
                            color: "#0f172a",
                            fontWeight: 700,
                          }}
                        >
                          <MoreVertIcon sx={{ fontSize: 16 }} />
                        </Box>{" "}
                        아이콘 → <strong>'다른 브라우저로 열기'</strong> 선택
                        <br />
                        <Typography component="span" variant="caption" sx={{ color: "#64748b" }}>
                          * Chrome 또는 삼성 인터넷 같은 브라우저 앱을 선택해 열어주세요.
                        </Typography>
                      </Typography>
                    </Box>
                  )}
                </Box>
              </Card>
            )}

            {/* Section 3: Device-specific Tabbed Step Guide */}
            <Box id="guide-steps" sx={{ scrollMarginTop: "96px" }}>
              <Typography variant="h5" sx={{ fontWeight: 800, color: "#1e293b", mb: 2 }}>
                기기별 알림 설정 방법
              </Typography>

              <Card
                elevation={0}
                sx={{
                  borderRadius: "20px",
                  border: "1px solid #e2e8f0",
                  bgcolor: "#ffffff",
                  overflow: "hidden",
                  boxShadow: "0 4px 20px rgba(15, 23, 42, 0.04)",
                }}
              >
                <Tabs
                  value={tab}
                  onChange={(_, next) => setTab(next)}
                  variant="fullWidth"
                  aria-label="기기별 알림 설정 탭"
                  sx={{
                    borderBottom: "1px solid #e2e8f0",
                    bgcolor: "#f8fafc",
                    "& .MuiTab-root": {
                      py: 2,
                      fontWeight: 700,
                      fontSize: { xs: "0.82rem", sm: "0.95rem" },
                      color: "#64748b",
                      textTransform: "none",
                    },
                    "& .Mui-selected": {
                      color: "#ea580c !important",
                    },
                    "& .MuiTabs-indicator": {
                      backgroundColor: "#FF6B00",
                      height: 3,
                    },
                  }}
                >
                  <Tab
                    value="ios"
                    icon={<PhoneIphoneIcon fontSize="small" />}
                    iconPosition="start"
                    label="아이폰 / iPad"
                  />
                  <Tab
                    value="android"
                    icon={<PhoneAndroidIcon fontSize="small" />}
                    iconPosition="start"
                    label="안드로이드"
                  />
                  <Tab
                    value="desktop"
                    icon={<ComputerIcon fontSize="small" />}
                    iconPosition="start"
                    label="PC 웹"
                  />
                </Tabs>

                <Box sx={{ p: { xs: 2, sm: 3.5 }, bgcolor: "#fcfbf9" }}>
                  {tab === "ios" && (
                    <Stack spacing={2.25}>
                      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                        <Chip
                          label="iOS 16.4 이상 필요"
                          size="small"
                          sx={{ bgcolor: "#fff7ed", color: "#c2410c", fontWeight: 700 }}
                        />
                        <Chip
                          label="Safari · Chrome 지원"
                          size="small"
                          sx={{ bgcolor: "#f1f5f9", color: "#334155", fontWeight: 700 }}
                        />
                      </Stack>

                      <StepCard
                        step={1}
                        title="Safari 또는 Chrome으로 oncce.ca 접속하기"
                        description="카카오톡이 아닌 Safari 또는 Chrome과 같은 브라우저 앱으로 온교회 홈페이지(oncce.ca)를 열어주세요."
                        action={
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<ContentCopyIcon fontSize="small" />}
                            onClick={() =>
                              handleCopyUrl(
                                SHARE_URL,
                                "안내 페이지 주소가 복사되었습니다. Safari 또는 Chrome에 붙여넣어 주세요.",
                              )
                            }
                            sx={{
                              borderRadius: "10px",
                              borderColor: "#cbd5e1",
                              color: "#334155",
                              fontWeight: 700,
                            }}
                          >
                            주소 복사하기
                          </Button>
                        }
                      />

                      <StepCard
                        step={2}
                        title={
                          <>
                            공유 <InlineShareIcon /> 버튼 누르기
                          </>
                        }
                        description={
                          <>
                            Safari는 화면 맨 아래 가운데, Chrome은 주소창 오른쪽의 공유{" "}
                            <InlineShareIcon /> 아이콘을 눌러주세요.
                          </>
                        }
                        visual={<SafariShareMockup />}
                      />

                      <StepCard
                        step={3}
                        title="'홈 화면에 추가' 선택 후 '추가' 누르기"
                        description="열린 메뉴에서 아래로 스크롤하여 '홈 화면에 추가'를 누른 뒤, 우측 상단의 '추가' 버튼을 눌러주세요."
                        visual={<AddToHomeScreenMockup />}
                      />

                      <StepCard
                        step={4}
                        title="홈 화면의 'OCCE' 아이콘으로 열기 → 알림 허용"
                        description={
                          <>
                            홈 화면에 새로 생긴 'OCCE' 아이콘을 눌러 실행한 뒤, 이 페이지 상단의 '지금 알림 켜기' 버튼 또는 페이지 맨 아래의 알림{" "}
                            <InlineBellIcon /> 버튼을 눌러 '허용'을 선택해 주세요.
                          </>
                        }
                        visual={<HomeScreenLaunchMockup />}
                      />
                    </Stack>
                  )}

                  {tab === "android" && (
                    <Stack spacing={2.25}>
                      <StepCard
                        step={1}
                        title="Chrome 또는 삼성 인터넷 같은 브라우저 앱으로 열기"
                        description="카카오톡이 아닌 Chrome 또는 삼성 인터넷 같은 브라우저 앱으로 oncce.ca를 열어주세요."
                      />

                      <StepCard
                        step={2}
                        title={
                          <>
                            '지금 알림 켜기' 또는 하단 알림 <InlineBellIcon /> 버튼 누르기
                          </>
                        }
                        description={
                          <>
                            이 페이지 상단의 주황색 '지금 알림 켜기' 버튼 또는 모든 페이지 맨 아래의{" "}
                            <InlineBellIcon /> 아이콘을 눌러주세요.
                          </>
                        }
                      />

                      <StepCard
                        step={3}
                        title="권한 팝업에서 '허용' 선택하기"
                        description="화면에 알림 권한 요청 창이 뜨면 '허용'을 눌러주시면 바로 설정이 완료됩니다."
                      />

                      <Box
                        sx={{
                          p: 2,
                          borderRadius: "14px",
                          bgcolor: "#fff7ed",
                          border: "1px solid #fed7aa",
                          display: "flex",
                          flexDirection: { xs: "column", sm: "row" },
                          gap: 1.5,
                          alignItems: { xs: "flex-start", sm: "center" },
                          justifyContent: "space-between",
                        }}
                      >
                        <Box sx={{ display: "flex", gap: 1.25, alignItems: "flex-start", textAlign: "left" }}>
                          <InfoOutlinedIcon sx={{ color: "#ea580c", fontSize: 20, mt: 0.2, flexShrink: 0 }} />
                          <Typography
                            variant="body2"
                            sx={{ color: "#9a3412", lineHeight: 1.65, wordBreak: "keep-all" }}
                          >
                            <strong>팁:</strong>{" "}
                            {canInstall
                              ? "'홈 화면에 추가 (앱 설치)' 버튼을 누르면 홈 화면에 온교회 아이콘을 바로 추가해 앱처럼 편하게 접속할 수 있습니다."
                              : "Chrome 우측 상단 ⋮ 메뉴 → '홈 화면에 추가'를 누르면 홈 화면에 온교회 아이콘이 생겨 앱처럼 편하게 접속할 수 있습니다."}
                          </Typography>
                        </Box>
                        {canInstall && (
                          <Button
                            variant="contained"
                            size="small"
                            startIcon={<AddBoxOutlinedIcon />}
                            onClick={handleInstallApp}
                            sx={{
                              bgcolor: "#FF6B00",
                              "&:hover": { bgcolor: "#ea580c" },
                              borderRadius: "10px",
                              fontWeight: 700,
                              whiteSpace: "nowrap",
                              flexShrink: 0,
                              px: 2,
                              py: 0.9,
                            }}
                          >
                            홈 화면에 추가 (앱 설치)
                          </Button>
                        )}
                      </Box>
                    </Stack>
                  )}

                  {tab === "desktop" && (
                    <Stack spacing={2.25}>
                      <StepCard
                        step={1}
                        title={
                          <>
                            상단 '지금 알림 켜기' 또는 하단 알림 <InlineBellIcon /> 버튼 클릭
                          </>
                        }
                        description={
                          <>
                            Chrome, Edge, Safari 등 최신 브라우저에서 oncce.ca를 연 뒤, 이 페이지 상단의 '지금 알림 켜기' 버튼이나 홈페이지 맨 아래의{" "}
                            <InlineBellIcon /> 아이콘을 클릭하세요.
                          </>
                        }
                      />

                      <StepCard
                        step={2}
                        title="브라우저 좌측 상단 팝업에서 '허용' 클릭"
                        description="주소창 아래에 뜨는 'oncce.ca에서 알림을 표시하려고 합니다' 팝업에서 '허용'을 누르시면 설정이 완료됩니다."
                      />

                      <Box
                        sx={{
                          p: 2,
                          borderRadius: "14px",
                          bgcolor: "#f1f5f9",
                          border: "1px solid #cbd5e1",
                          display: "flex",
                          flexDirection: { xs: "column", sm: "row" },
                          gap: 1.5,
                          alignItems: { xs: "flex-start", sm: "center" },
                          justifyContent: "space-between",
                        }}
                      >
                        <Box sx={{ display: "flex", gap: 1.25, alignItems: "flex-start", textAlign: "left" }}>
                          <InfoOutlinedIcon sx={{ color: "#475569", fontSize: 20, mt: 0.2, flexShrink: 0 }} />
                          <Typography
                            variant="body2"
                            sx={{ color: "#334155", lineHeight: 1.65, wordBreak: "keep-all" }}
                          >
                            macOS나 Windows의 <strong>'방해 금지 모드(집중 모드)'</strong>가 켜져 있거나 시스템 설정에서 브라우저 알림이 꺼져 있으면 알림이 표시되지 않을 수 있습니다.
                          </Typography>
                        </Box>
                        {canInstall && (
                          <Button
                            variant="outlined"
                            size="small"
                            startIcon={<AddBoxOutlinedIcon />}
                            onClick={handleInstallApp}
                            sx={{
                              borderColor: "#94a3b8",
                              color: "#1e293b",
                              "&:hover": { borderColor: "#ea580c", color: "#ea580c", bgcolor: "#fff7ed" },
                              borderRadius: "10px",
                              fontWeight: 700,
                              whiteSpace: "nowrap",
                              flexShrink: 0,
                              px: 2,
                              py: 0.9,
                            }}
                          >
                            앱 설치하기
                          </Button>
                        )}
                      </Box>
                    </Stack>
                  )}
                </Box>
              </Card>
            </Box>

            {/* Section 4: FAQ & Troubleshooting */}
            <Box>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
                <HelpOutlineOutlinedIcon sx={{ color: "#ea580c" }} />
                <Typography variant="h5" sx={{ fontWeight: 800, color: "#1e293b" }}>
                  자주 묻는 질문 & 문제 해결
                </Typography>
              </Stack>

              <Stack spacing={1.25} sx={{ textAlign: "left" }}>
                <Accordion
                  id="faq-unblock"
                  expanded={expandedFaq === "faq-unblock"}
                  onChange={(_, isExpanded) =>
                    setExpandedFaq(isExpanded ? "faq-unblock" : false)
                  }
                  elevation={0}
                  sx={{
                    scrollMarginTop: "96px",
                    borderRadius: "14px !important",
                    border: "1px solid #e2e8f0",
                    "&:before": { display: "none" },
                    overflow: "hidden",
                  }}
                >
                  <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                    <Typography sx={{ fontWeight: 700, color: "#1e293b", wordBreak: "keep-all" }}>
                      실수로 '차단(허용 안 함)'을 눌렀어요. 다시 허용하는 방법
                    </Typography>
                  </AccordionSummary>
                  <AccordionDetails sx={{ pt: 0, color: "#475569", lineHeight: 1.8 }}>
                    <Typography variant="body2" sx={{ mb: 1, wordBreak: "keep-all" }}>
                      <strong>아이폰 / iPad:</strong> 기기 <strong>설정 → 알림 → OCCE</strong>로 이동한 뒤 <strong>'알림 허용'</strong>을 켜 주세요.
                    </Typography>
                    <Typography variant="body2" sx={{ mb: 1, wordBreak: "keep-all" }}>
                      <strong>안드로이드 Chrome:</strong> 주소창 왼쪽 설정(슬라이더 또는 자물쇠) 아이콘 → <strong>권한 → 알림 → 허용</strong>으로 변경 후 페이지를 새로고침하세요.
                    </Typography>
                    <Typography variant="body2" sx={{ wordBreak: "keep-all" }}>
                      <strong>PC 웹:</strong> 주소창 왼쪽 설정/자물쇠 아이콘 클릭 → <strong>알림을 '허용'</strong>으로 변경한 뒤 페이지를 새로고침하세요.
                    </Typography>
                  </AccordionDetails>
                </Accordion>

                <Accordion
                  expanded={expandedFaq === "faq-ios-menu"}
                  onChange={(_, isExpanded) =>
                    setExpandedFaq(isExpanded ? "faq-ios-menu" : false)
                  }
                  elevation={0}
                  sx={{
                    borderRadius: "14px !important",
                    border: "1px solid #e2e8f0",
                    "&:before": { display: "none" },
                    overflow: "hidden",
                  }}
                >
                  <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                    <Typography sx={{ fontWeight: 700, color: "#1e293b", wordBreak: "keep-all" }}>
                      아이폰에서 '홈 화면에 추가' 메뉴가 안 보여요
                    </Typography>
                  </AccordionSummary>
                  <AccordionDetails sx={{ pt: 0, color: "#475569", lineHeight: 1.8 }}>
                    <Typography variant="body2" sx={{ wordBreak: "keep-all" }}>
                      <strong>Safari 또는 Chrome</strong>에서 연 뒤 공유 <InlineShareIcon /> 버튼을 눌러 메뉴를 아래로 스크롤하면{" "}
                      <strong>'홈 화면에 추가'</strong>가 보입니다.
                    </Typography>
                  </AccordionDetails>
                </Accordion>

                <Accordion
                  expanded={expandedFaq === "faq-roles"}
                  onChange={(_, isExpanded) =>
                    setExpandedFaq(isExpanded ? "faq-roles" : false)
                  }
                  elevation={0}
                  sx={{
                    borderRadius: "14px !important",
                    border: "1px solid #e2e8f0",
                    "&:before": { display: "none" },
                    overflow: "hidden",
                  }}
                >
                  <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                    <Typography sx={{ fontWeight: 700, color: "#1e293b", wordBreak: "keep-all" }}>
                      정원지기·스태프 전용 알림(주일 모임 보고 알림 등)이 오지 않아요
                    </Typography>
                  </AccordionSummary>
                  <AccordionDetails sx={{ pt: 0, color: "#475569", lineHeight: 1.8 }}>
                    <Typography variant="body2" sx={{ wordBreak: "keep-all" }}>
                      로그아웃 후 로그인 화면에서 <strong>'로그인 상태 유지'</strong>를 체크해 다시 로그인해 주세요.
                    </Typography>
                  </AccordionDetails>
                </Accordion>

                <Accordion
                  expanded={expandedFaq === "faq-off"}
                  onChange={(_, isExpanded) =>
                    setExpandedFaq(isExpanded ? "faq-off" : false)
                  }
                  elevation={0}
                  sx={{
                    borderRadius: "14px !important",
                    border: "1px solid #e2e8f0",
                    "&:before": { display: "none" },
                    overflow: "hidden",
                  }}
                >
                  <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                    <Typography sx={{ fontWeight: 700, color: "#1e293b", wordBreak: "keep-all" }}>
                      알림을 끄고 싶을 때는 어떻게 하나요?
                    </Typography>
                  </AccordionSummary>
                  <AccordionDetails sx={{ pt: 0, color: "#475569", lineHeight: 1.8 }}>
                    <Typography variant="body2" sx={{ wordBreak: "keep-all" }}>
                      이 페이지 맨 위의 <strong>'알림 끄기'</strong> 버튼 또는 홈페이지 맨 아래의 주황색{" "}
                      <InlineBellIcon active /> 버튼을 눌러 언제든지 알림을 해제할 수 있습니다.
                    </Typography>
                  </AccordionDetails>
                </Accordion>
              </Stack>
            </Box>
          </Stack>
        </Box>
      </Box>
    </>
  );
};

export default NotificationGuide;

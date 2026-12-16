/**
 * @file GatheringReportDetailModal.jsx
 * @description 스태프 전용 정원 모임 보고서 상세 열람 및 삭제 모달
 */

import PropTypes from "prop-types";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  Typography,
  Chip,
  Button,
  IconButton,
  CircularProgress,
  Divider,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import PersonOutlineIcon from "@mui/icons-material/PersonOutlineOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";

const formatUpdatedTimestamp = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${yyyy}.${mm}.${dd} ${hh}:${min}`;
};

const GatheringReportDetailModal = ({
  open,
  report,
  deleting,
  onClose,
  onDelete,
}) => {
  const attendees = report?.attendees || [];
  const absentees = report?.absentees || [];

  return (
    <Dialog
      open={open}
      onClose={() => !deleting && onClose()}
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: {
          sx: { borderRadius: "20px", overflow: "hidden" },
        },
      }}
    >
      <DialogTitle
        sx={{
          px: 3,
          py: 2.25,
          borderBottom: "1px solid rgba(0, 0, 0, 0.08)",
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 1.5,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", mb: 0.75 }}>
            <Chip
              label={report?.gardenName || ""}
              size="small"
              sx={{
                fontWeight: 700,
                fontSize: "0.78rem",
                height: 24,
                borderRadius: "8px",
                backgroundColor: "rgba(234, 88, 12, 0.12)",
                color: "#c2410c",
                border: "1px solid rgba(234, 88, 12, 0.25)",
              }}
            />
            <Typography
              variant="caption"
              sx={{
                color: "#64748b",
                fontWeight: 600,
                fontVariantNumeric: "tabular-nums",
                display: "inline-flex",
                alignItems: "center",
                gap: 0.4,
              }}
            >
              <EventOutlinedIcon sx={{ fontSize: "0.95rem" }} />
              {report?.date}
              {report?.time ? ` (${report.time})` : ""}
            </Typography>
          </Box>
          <Typography variant="h6" sx={{ fontWeight: 800, color: "#0f172a", fontSize: "1.1rem" }}>
            정원 모임 보고 상세
          </Typography>
        </Box>

        <IconButton
          aria-label="닫기"
          onClick={onClose}
          disabled={deleting}
          size="small"
          sx={{ color: "#64748b" }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ px: 3, py: 2.5, display: "flex", flexDirection: "column", gap: 2.25 }}>
        {/* 장소 & 제출 정보 */}
        <Box
          sx={{
            p: 2,
            borderRadius: "14px",
            backgroundColor: "#f8fafc",
            border: "1px solid #e2e8f0",
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
            gap: 1.5,
          }}
        >
          <Box>
            <Typography
              variant="caption"
              sx={{
                color: "#64748b",
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                gap: 0.5,
                mb: 0.35,
              }}
            >
              <PlaceOutlinedIcon sx={{ fontSize: "0.95rem", color: "#ea580c" }} />
              모임 장소
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 700, color: "#0f172a" }}>
              {report?.location || "-"}
            </Typography>
          </Box>

          <Box>
            <Typography
              variant="caption"
              sx={{
                color: "#64748b",
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                gap: 0.5,
                mb: 0.35,
              }}
            >
              <PersonOutlineIcon sx={{ fontSize: "0.95rem", color: "#ea580c" }} />
              작성 / 최근 수정
            </Typography>
            <Typography
              variant="body2"
              sx={{ fontWeight: 600, color: "#334155", fontVariantNumeric: "tabular-nums" }}
            >
              {report?.submittedBy || "-"}
              {report?.updatedAt ? ` · ${formatUpdatedTimestamp(report.updatedAt)}` : ""}
            </Typography>
          </Box>
        </Box>

        {/* 참석 명단 */}
        <Box>
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: "#1e293b" }}>
              참석 명단
            </Typography>
            <Typography
              variant="caption"
              sx={{ fontWeight: 700, color: "#16a34a", fontVariantNumeric: "tabular-nums" }}
            >
              {attendees.length}명
            </Typography>
          </Box>
          {attendees.length > 0 ? (
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
              {attendees.map((name) => (
                <Chip
                  key={name}
                  label={name}
                  size="small"
                  sx={{
                    fontWeight: 600,
                    fontSize: "0.8rem",
                    borderRadius: "8px",
                    backgroundColor: "#f0fdf4",
                    color: "#15803d",
                    border: "1px solid #bbf7d0",
                  }}
                />
              ))}
            </Box>
          ) : (
            <Typography variant="caption" sx={{ color: "#94a3b8" }}>
              참석자가 없습니다.
            </Typography>
          )}
        </Box>

        {/* 결석 명단 */}
        <Box>
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: "#1e293b" }}>
              결석 명단
            </Typography>
            <Typography
              variant="caption"
              sx={{ fontWeight: 600, color: "#64748b", fontVariantNumeric: "tabular-nums" }}
            >
              {absentees.length}명
            </Typography>
          </Box>
          {absentees.length > 0 ? (
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
              {absentees.map((name) => (
                <Chip
                  key={name}
                  label={name}
                  size="small"
                  sx={{
                    fontWeight: 500,
                    fontSize: "0.8rem",
                    borderRadius: "8px",
                    backgroundColor: "#f8fafc",
                    color: "#64748b",
                    border: "1px solid #e2e8f0",
                  }}
                />
              ))}
            </Box>
          ) : (
            <Typography variant="caption" sx={{ color: "#94a3b8" }}>
              결석자 없음
            </Typography>
          )}
        </Box>

        <Divider sx={{ borderColor: "rgba(0, 0, 0, 0.06)" }} />

        {/* 모임 내용 및 기도제목 */}
        <Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, color: "#1e293b", mb: 1 }}>
            모임 내용 및 기도제목
          </Typography>
          <Box
            sx={{
              p: 2,
              borderRadius: "14px",
              backgroundColor: "#fcfbf9",
              border: "1px solid rgba(0, 0, 0, 0.08)",
              minHeight: 80,
            }}
          >
            <Typography
              variant="body2"
              sx={{
                color: report?.notes ? "#1e293b" : "#94a3b8",
                lineHeight: 1.65,
                whiteSpace: "pre-line",
                wordBreak: "keep-all",
              }}
            >
              {report?.notes || "입력된 나눔 및 기도제목이 없습니다."}
            </Typography>
          </Box>
        </Box>
      </DialogContent>

      <DialogActions
        sx={{
          px: 3,
          py: 2,
          borderTop: "1px solid rgba(0, 0, 0, 0.08)",
          justifyContent: "space-between",
        }}
      >
        <Button
          onClick={() => report && onDelete(report)}
          disabled={deleting}
          color="error"
          startIcon={
            deleting ? (
              <CircularProgress size={16} color="error" />
            ) : (
              <DeleteOutlineIcon fontSize="small" />
            )
          }
          sx={{ fontWeight: 600, borderRadius: "10px" }}
        >
          보고서 삭제
        </Button>

        <Button
          onClick={onClose}
          disabled={deleting}
          variant="contained"
          sx={{
            backgroundColor: "#FF6B00",
            fontWeight: 700,
            borderRadius: "12px",
            px: 2.5,
            "&:hover": { backgroundColor: "#e05e00" },
          }}
        >
          닫기
        </Button>
      </DialogActions>
    </Dialog>
  );
};

GatheringReportDetailModal.propTypes = {
  open: PropTypes.bool.isRequired,
  report: PropTypes.object,
  deleting: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
};

export default GatheringReportDetailModal;

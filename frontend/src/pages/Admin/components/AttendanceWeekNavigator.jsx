/**
 * @file AttendanceWeekNavigator.jsx
 * @description 주차 선택, 이전/다음 주일 이동 및 실시간 새로고침 툴바 컴포넌트
 */

import PropTypes from "prop-types";
import { format } from "date-fns";
import {
  Box,
  Card,
  Typography,
  IconButton,
  Tooltip,
  CircularProgress,
} from "@mui/material";
import ArrowBackIosNewIcon from "@mui/icons-material/ArrowBackIosNew";
import ArrowForwardIosIcon from "@mui/icons-material/ArrowForwardIos";
import RefreshIcon from "@mui/icons-material/Refresh";
import ButtonDatePicker from "../../../common/ButtonDatePicker";
import { useAttendanceDashboardContext } from "../AdminDashboardContexts";

const parseYmdToLocalDate = (dateStr) => {
  if (!dateStr || typeof dateStr !== "string") return null;
  const [y, m, d] = dateStr.split("-");
  const year = Number(y);
  const monthIdx = Number(m) - 1;
  const day = Number(d);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(monthIdx) ||
    !Number.isInteger(day)
  ) {
    return null;
  }
  const parsed = new Date(year, monthIdx, day);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const AttendanceWeekNavigator = ({
  selectedDate: selectedDateProp,
  availableDates: availableDatesProp,
  hasPrevious: hasPreviousProp,
  hasNext: hasNextProp,
  loading: loadingProp,
  refreshing: refreshingProp,
  onPrevDate: onPrevDateProp,
  onNextDate: onNextDateProp,
  onDateChange: onDateChangeProp,
  onRefresh: onRefreshProp,
}) => {
  const ctx = useAttendanceDashboardContext();

  const selectedDate = selectedDateProp ?? ctx?.state?.selectedDate ?? "";
  const availableDates =
    availableDatesProp ?? ctx?.state?.availableDates ?? [];
  const hasPrevious = hasPreviousProp ?? ctx?.state?.hasPrevious ?? false;
  const hasNext = hasNextProp ?? ctx?.state?.hasNext ?? false;
  const loading = loadingProp ?? ctx?.state?.loading ?? false;
  const refreshing = refreshingProp ?? ctx?.state?.refreshing ?? false;
  const onPrevDate = onPrevDateProp ?? ctx?.actions?.handlePrevDate;
  const onNextDate = onNextDateProp ?? ctx?.actions?.handleNextDate;
  const onDateChange = onDateChangeProp ?? ctx?.actions?.handleDateChange;
  const onRefresh =
    onRefreshProp ?? (() => ctx?.actions?.fetchData?.(true));

  const availableDateSet = new Set(availableDates);
  const sortedDates = [...availableDates].sort();
  const minDate = sortedDates.length > 0 ? parseYmdToLocalDate(sortedDates[0]) : undefined;
  const maxDate =
    sortedDates.length > 0
      ? parseYmdToLocalDate(sortedDates[sortedDates.length - 1])
      : undefined;

  return (
    <Card
      sx={{
        mb: 3,
        p: 2,
        borderRadius: "16px",
        background: "#fff",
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
          gap: 2,
        }}
      >
        {/* Left: 날짜 선택 및 이전/다음 이동 */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Tooltip title="이전 주일 출석부">
            <span>
              <IconButton
                aria-label="이전 주일로 이동"
                size="small"
                onClick={onPrevDate}
                disabled={!hasPrevious || refreshing || loading}
                sx={{
                  border: "1px solid rgba(0, 0, 0, 0.12)",
                  borderRadius: "10px",
                  p: 0.8,
                }}
              >
                <ArrowBackIosNewIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>

          <ButtonDatePicker
            iconPosition="start"
            value={parseYmdToLocalDate(selectedDate)}
            minDate={minDate}
            maxDate={maxDate}
            disabled={loading || refreshing || availableDates.length === 0}
            disableDate={(date) => !availableDateSet.has(format(date, "yyyy-MM-dd"))}
            onChange={(newDate) => {
              if (newDate && !Number.isNaN(newDate.getTime())) {
                const next = format(newDate, "yyyy-MM-dd");
                if (availableDateSet.has(next)) {
                  onDateChange?.(next);
                }
              }
            }}
            buttonSx={{
              height: 40,
              minWidth: 165,
              px: 2,
              borderRadius: "10px",
              fontSize: "0.95rem",
              fontWeight: 700,
              borderColor: "rgba(0, 0, 0, 0.23)",
              color: "#0f172a",
            }}
          />

          <Tooltip title="다음 주일 출석부">
            <span>
              <IconButton
                aria-label="다음 주일로 이동"
                size="small"
                onClick={onNextDate}
                disabled={!hasNext || refreshing || loading}
                sx={{
                  border: "1px solid rgba(0, 0, 0, 0.12)",
                  borderRadius: "10px",
                  p: 0.8,
                }}
              >
                <ArrowForwardIosIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </Box>

        {/* Right: 현황 라벨 및 새로고침 */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography variant="body2" sx={{ color: "#666", fontWeight: 500 }}>
            {selectedDate} 주일 출석 현황
          </Typography>
          <Tooltip title="실시간 새로고침">
            <span>
              <IconButton
                aria-label="출석 통계 새로고침"
                onClick={onRefresh}
                disabled={refreshing || loading}
                sx={{
                  border: "1px solid rgba(0, 0, 0, 0.12)",
                  borderRadius: "10px",
                  p: 0.8,
                }}
              >
                {refreshing ? (
                  <CircularProgress size={18} sx={{ color: "#FF6B00" }} />
                ) : (
                  <RefreshIcon fontSize="small" sx={{ color: "#555" }} />
                )}
              </IconButton>
            </span>
          </Tooltip>
        </Box>
      </Box>
    </Card>
  );
};

AttendanceWeekNavigator.propTypes = {
  selectedDate: PropTypes.string,
  availableDates: PropTypes.arrayOf(PropTypes.string),
  hasPrevious: PropTypes.bool,
  hasNext: PropTypes.bool,
  loading: PropTypes.bool,
  refreshing: PropTypes.bool,
  onPrevDate: PropTypes.func,
  onNextDate: PropTypes.func,
  onDateChange: PropTypes.func,
  onRefresh: PropTypes.func,
};

export default AttendanceWeekNavigator;

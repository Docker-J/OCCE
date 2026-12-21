/**
 * @file ButtonSundayPicker.jsx
 * @description OCCE 공용 월별 주차(주일) 선택 팝오버 버튼 컴포넌트
 */

import { useState, useMemo } from "react";
import PropTypes from "prop-types";
import {
  Box,
  Button,
  IconButton,
  Popover,
  Typography,
} from "@mui/material";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import ChevronLeftRoundedIcon from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";

const pad2 = (num) => String(num).padStart(2, "0");

const parseYmd = (input) => {
  if (!input) return null;
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    return {
      year: input.getFullYear(),
      month: input.getMonth(),
      day: input.getDate(),
      ymd: `${input.getFullYear()}-${pad2(input.getMonth() + 1)}-${pad2(input.getDate())}`,
    };
  }
  if (typeof input !== "string") return null;
  const parts = input.split("-");
  if (parts.length !== 3) return null;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 0 ||
    month > 11 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }
  return {
    year,
    month,
    day,
    ymd: `${year}-${pad2(month + 1)}-${pad2(day)}`,
  };
};

const getSundaysOfMonth = (year, month) => {
  const sundays = [];
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  let weekIndex = 1;

  for (let day = 1; day <= daysInMonth; day++) {
    const dt = new Date(year, month, day);
    if (dt.getDay() === 0) {
      sundays.push({
        week: weekIndex,
        year,
        month,
        day,
        ymd: `${year}-${pad2(month + 1)}-${pad2(day)}`,
      });
      weekIndex += 1;
    }
  }
  return sundays;
};

const compareYearMonth = (y1, m1, y2, m2) => {
  if (y1 !== y2) return y1 - y2;
  return m1 - m2;
};

const formatDisplayDate = (ymd) => {
  const parsed = parseYmd(ymd);
  if (!parsed) return "";
  return `${parsed.year}. ${pad2(parsed.month + 1)}. ${pad2(parsed.day)}.`;
};

const ButtonSundayPicker = ({
  value = "",
  availableDates,
  minDate,
  maxDate,
  disabled = false,
  onChange,
  buttonSx,
  placeholder = "주일 선택",
}) => {
  const [anchorEl, setAnchorEl] = useState(null);
  const [viewMode, setViewMode] = useState("week"); // "week" | "month"
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());

  const open = Boolean(anchorEl);
  const hasAvailableFilter = Array.isArray(availableDates);

  const availableDateSet = useMemo(
    () => (hasAvailableFilter ? new Set(availableDates) : null),
    [availableDates, hasAvailableFilter],
  );

  const availableMonthSet = useMemo(() => {
    if (!hasAvailableFilter) return null;
    const months = new Set();
    for (const d of availableDates) {
      const parsed = parseYmd(d);
      if (parsed) {
        months.add(`${parsed.year}-${pad2(parsed.month + 1)}`);
      }
    }
    return months;
  }, [availableDates, hasAvailableFilter]);

  const minParsed = useMemo(() => parseYmd(minDate), [minDate]);
  const maxParsed = useMemo(() => parseYmd(maxDate), [maxDate]);
  const selectedParsed = useMemo(() => parseYmd(value), [value]);

  const handleOpen = (event) => {
    if (disabled) return;
    const fallbackDate =
      hasAvailableFilter && availableDates.length > 0
        ? parseYmd([...availableDates].sort().at(-1))
        : null;
    const initial = selectedParsed || fallbackDate || parseYmd(new Date());
    if (initial) {
      setViewYear(initial.year);
      setViewMonth(initial.month);
    }
    setViewMode("week");
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const canGoPrevMonth =
    !minParsed ||
    compareYearMonth(viewYear, viewMonth, minParsed.year, minParsed.month) > 0;
  const canGoNextMonth =
    !maxParsed ||
    compareYearMonth(viewYear, viewMonth, maxParsed.year, maxParsed.month) < 0;

  const canGoPrevYear = !minParsed || viewYear > minParsed.year;
  const canGoNextYear = !maxParsed || viewYear < maxParsed.year;

  const handlePrevMonth = () => {
    if (!canGoPrevMonth) return;
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (!canGoNextMonth) return;
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectSunday = (ymd) => {
    onChange?.(ymd);
    handleClose();
  };

  const sundays = useMemo(
    () => getSundaysOfMonth(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  const isDateDisabled = (ymd) => {
    if (minParsed && ymd < minParsed.ymd) return true;
    if (maxParsed && ymd > maxParsed.ymd) return true;
    if (availableDateSet && !availableDateSet.has(ymd)) return true;
    return false;
  };

  const isMonthDisabled = (year, month) => {
    if (minParsed && compareYearMonth(year, month, minParsed.year, minParsed.month) < 0) {
      return true;
    }
    if (maxParsed && compareYearMonth(year, month, maxParsed.year, maxParsed.month) > 0) {
      return true;
    }
    if (availableMonthSet && !availableMonthSet.has(`${year}-${pad2(month + 1)}`)) {
      return true;
    }
    return false;
  };

  return (
    <>
      <Button
        variant="outlined"
        size="large"
        disabled={disabled}
        onClick={handleOpen}
        aria-haspopup="dialog"
        aria-expanded={open}
        startIcon={
          <CalendarMonthOutlinedIcon
            sx={{ color: disabled ? "inherit" : "#ea580c", fontSize: "1.1rem" }}
          />
        }
        sx={{
          height: 40,
          minWidth: 165,
          px: 2,
          borderRadius: "10px",
          fontWeight: 700,
          fontSize: "0.95rem",
          borderColor: "rgba(0, 0, 0, 0.23)",
          color: "#0f172a",
          textTransform: "none",
          whiteSpace: "nowrap",
          fontVariantNumeric: "tabular-nums",
          "&:hover": {
            backgroundColor: "rgba(255, 107, 0, 0.04)",
            borderColor: "rgba(0, 0, 0, 0.45)",
          },
          ...buttonSx,
        }}
      >
        {selectedParsed ? formatDisplayDate(selectedParsed.ymd) : placeholder}
      </Button>

      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{
          paper: {
            sx: {
              mt: 1,
              width: 284,
              borderRadius: "20px",
              boxShadow:
                "0 10px 40px rgba(255, 107, 0, 0.08), 0 2px 10px rgba(0, 0, 0, 0.06)",
              border: "1px solid rgba(255, 107, 0, 0.14)",
              p: 2,
            },
          },
        }}
      >
        {viewMode === "week" ? (
          <Box>
            {/* Header: Prev Month / YYYY년 M월 / Next Month */}
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                mb: 1.5,
              }}
            >
              <IconButton
                size="small"
                aria-label="이전 달"
                disabled={!canGoPrevMonth}
                onClick={handlePrevMonth}
                sx={{
                  borderRadius: "10px",
                  color: "#475569",
                  "&:hover": { backgroundColor: "rgba(255, 107, 0, 0.08)" },
                }}
              >
                <ChevronLeftRoundedIcon />
              </IconButton>

              <Button
                size="small"
                onClick={() => setViewMode("month")}
                sx={{
                  color: "#1e293b",
                  fontWeight: 800,
                  fontSize: "0.95rem",
                  borderRadius: "10px",
                  px: 1.5,
                  py: 0.4,
                  textTransform: "none",
                  "&:hover": {
                    backgroundColor: "rgba(255, 107, 0, 0.08)",
                    color: "#ea580c",
                  },
                }}
              >
                {viewYear}년 {viewMonth + 1}월
              </Button>

              <IconButton
                size="small"
                aria-label="다음 달"
                disabled={!canGoNextMonth}
                onClick={handleNextMonth}
                sx={{
                  borderRadius: "10px",
                  color: "#475569",
                  "&:hover": { backgroundColor: "rgba(255, 107, 0, 0.08)" },
                }}
              >
                <ChevronRightRoundedIcon />
              </IconButton>
            </Box>

            {/* Sunday Weeks List */}
            <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
              {sundays.map((s) => {
                const isSelected = selectedParsed?.ymd === s.ymd;
                const isDisabled = isDateDisabled(s.ymd);

                return (
                  <Button
                    key={s.ymd}
                    fullWidth
                    disabled={isDisabled}
                    onClick={() => handleSelectSunday(s.ymd)}
                    sx={{
                      justifyContent: "space-between",
                      px: 1.5,
                      py: 1.1,
                      borderRadius: "12px",
                      textTransform: "none",
                      border: isSelected
                        ? "1px solid #FF6B00"
                        : "1px solid rgba(15, 23, 42, 0.08)",
                      backgroundColor: isSelected ? "#FF6B00" : "#ffffff",
                      color: isSelected
                        ? "#ffffff"
                        : isDisabled
                        ? "#94a3b8"
                        : "#1e293b",
                      "&:hover": {
                        backgroundColor: isSelected
                          ? "#e65100"
                          : "rgba(255, 107, 0, 0.08)",
                        borderColor: isSelected
                          ? "#e65100"
                          : "rgba(255, 107, 0, 0.35)",
                      },
                      "&.Mui-disabled": {
                        backgroundColor: "#f8fafc",
                        borderColor: "#f1f5f9",
                        color: "#94a3b8",
                      },
                    }}
                  >
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
                      <Box
                        component="span"
                        sx={{
                          fontSize: "0.75rem",
                          fontWeight: 800,
                          px: 0.9,
                          py: 0.25,
                          borderRadius: "8px",
                          backgroundColor: isSelected
                            ? "rgba(255, 255, 255, 0.22)"
                            : isDisabled
                            ? "#e2e8f0"
                            : "rgba(255, 107, 0, 0.1)",
                          color: isSelected
                            ? "#ffffff"
                            : isDisabled
                            ? "#94a3b8"
                            : "#ea580c",
                        }}
                      >
                        {s.week}주차
                      </Box>
                      <Typography
                        component="span"
                        sx={{
                          fontSize: "0.9rem",
                          fontWeight: isSelected ? 800 : 600,
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {s.month + 1}월 {s.day}일 (주일)
                      </Typography>
                    </Box>

                    {isSelected ? (
                      <CheckRoundedIcon sx={{ fontSize: "1.1rem", color: "#fff" }} />
                    ) : isDisabled ? (
                      <Typography
                        component="span"
                        sx={{ fontSize: "0.72rem", fontWeight: 600, color: "#94a3b8" }}
                      >
                        미집계
                      </Typography>
                    ) : null}
                  </Button>
                );
              })}
            </Box>
          </Box>
        ) : (
          <Box>
            {/* Month Quick-Jump Header */}
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                mb: 1.5,
              }}
            >
              <IconButton
                size="small"
                aria-label="이전 연도"
                disabled={!canGoPrevYear}
                onClick={() => setViewYear((y) => y - 1)}
                sx={{
                  borderRadius: "10px",
                  color: "#475569",
                  "&:hover": { backgroundColor: "rgba(255, 107, 0, 0.08)" },
                }}
              >
                <ChevronLeftRoundedIcon />
              </IconButton>

              <Button
                size="small"
                onClick={() => setViewMode("week")}
                sx={{
                  color: "#1e293b",
                  fontWeight: 800,
                  fontSize: "0.95rem",
                  borderRadius: "10px",
                  px: 1.5,
                  py: 0.4,
                  textTransform: "none",
                  "&:hover": {
                    backgroundColor: "rgba(255, 107, 0, 0.08)",
                    color: "#ea580c",
                  },
                }}
              >
                {viewYear}년
              </Button>

              <IconButton
                size="small"
                aria-label="다음 연도"
                disabled={!canGoNextYear}
                onClick={() => setViewYear((y) => y + 1)}
                sx={{
                  borderRadius: "10px",
                  color: "#475569",
                  "&:hover": { backgroundColor: "rgba(255, 107, 0, 0.08)" },
                }}
              >
                <ChevronRightRoundedIcon />
              </IconButton>
            </Box>

            {/* 3x4 Months Grid */}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: 0.75,
              }}
            >
              {Array.from({ length: 12 }, (_, m) => {
                const isSelectedMonth =
                  selectedParsed?.year === viewYear &&
                  selectedParsed?.month === m;
                const isCurrentView = viewMonth === m;
                const monthDisabled = isMonthDisabled(viewYear, m);

                return (
                  <Button
                    key={m}
                    disabled={monthDisabled}
                    onClick={() => {
                      setViewMonth(m);
                      setViewMode("week");
                    }}
                    sx={{
                      py: 1,
                      borderRadius: "12px",
                      fontSize: "0.875rem",
                      fontWeight: isSelectedMonth ? 800 : 600,
                      textTransform: "none",
                      backgroundColor: isSelectedMonth ? "#FF6B00" : "transparent",
                      color: isSelectedMonth
                        ? "#ffffff"
                        : isCurrentView
                        ? "#ea580c"
                        : "#1e293b",
                      border:
                        !isSelectedMonth && isCurrentView
                          ? "1px solid rgba(255, 107, 0, 0.4)"
                          : "1px solid transparent",
                      "&:hover": {
                        backgroundColor: isSelectedMonth
                          ? "#e65100"
                          : "rgba(255, 107, 0, 0.1)",
                      },
                      "&.Mui-disabled": {
                        color: "#cbd5e1",
                      },
                    }}
                  >
                    {m + 1}월
                  </Button>
                );
              })}
            </Box>
          </Box>
        )}
      </Popover>
    </>
  );
};

ButtonSundayPicker.propTypes = {
  value: PropTypes.string,
  availableDates: PropTypes.arrayOf(PropTypes.string),
  minDate: PropTypes.oneOfType([PropTypes.string, PropTypes.instanceOf(Date)]),
  maxDate: PropTypes.oneOfType([PropTypes.string, PropTypes.instanceOf(Date)]),
  disabled: PropTypes.bool,
  onChange: PropTypes.func,
  buttonSx: PropTypes.object,
  placeholder: PropTypes.string,
};

export default ButtonSundayPicker;

/**
 * @file ButtonMonthPicker.jsx
 * @description OCCE 공용 MUI Month Picker 버튼 컴포넌트 (ButtonYearPicker.jsx 패턴 준수)
 */

import { Button, useForkRef } from "@mui/material";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import {
  DatePicker,
  LocalizationProvider,
  usePickerContext,
  useSplitFieldProps,
} from "@mui/x-date-pickers";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import { format } from "date-fns";
import { ko } from "date-fns/locale/ko";

const MonthButtonField = (props) => {
  const { internalProps, forwardedProps } = useSplitFieldProps(props, "date");
  const {
    slotProps,
    inputRef,
    slots,
    ownerState,
    emptyLabel = "전체 기간",
    formatStr = "yyyy년 M월",
    ...buttonProps
  } = forwardedProps;
  const pickerContext = usePickerContext();
  const handleRef = useForkRef(pickerContext.triggerRef, pickerContext.rootRef, inputRef);

  return (
    <Button
      {...buttonProps}
      variant="outlined"
      size="small"
      ref={handleRef}
      startIcon={<CalendarMonthOutlinedIcon sx={{ color: "#ea580c", fontSize: "1.1rem" }} />}
      onClick={() => pickerContext.setOpen((prev) => !prev)}
      sx={{
        height: 40,
        minWidth: 150,
        px: 1.75,
        borderRadius: "10px",
        borderColor: "rgba(0, 0, 0, 0.23)",
        color: "#0f172a",
        fontWeight: 600,
        fontSize: "0.875rem",
        justifyContent: "flex-start",
        whiteSpace: "nowrap",
        textTransform: "none",
        "&:hover": {
          borderColor: "rgba(0, 0, 0, 0.87)",
          backgroundColor: "rgba(255, 107, 0, 0.04)",
        },
        ...internalProps.sx,
      }}
    >
      {pickerContext.value ? format(pickerContext.value, formatStr) : emptyLabel}
    </Button>
  );
};

const ButtonMonthPicker = ({
  emptyLabel = "전체 기간",
  clearLabel = "전체 기간",
  formatStr = "yyyy년 M월",
  buttonSx,
  slotProps,
  slots,
  ...restProps
}) => {
  return (
    <LocalizationProvider
      dateAdapter={AdapterDateFns}
      adapterLocale={ko}
      localeText={{ clearButtonLabel: clearLabel }}
    >
      <DatePicker
        views={["year", "month"]}
        openTo="month"
        yearsOrder="desc"
        slots={{ field: MonthButtonField, ...slots }}
        slotProps={{
          field: {
            emptyLabel,
            formatStr,
            ...(buttonSx ? { sx: buttonSx } : {}),
            ...slotProps?.field,
          },
          popper: { placement: "bottom-start", ...slotProps?.popper },
          actionBar: {
            actions: ["clear"],
            sx: {
              px: 2,
              pb: 1.5,
              "& .MuiButton-root": {
                color: "#FF6B00",
                fontWeight: 700,
                borderRadius: "10px",
                "&:hover": {
                  backgroundColor: "rgba(255, 107, 0, 0.08)",
                },
              },
            },
            ...slotProps?.actionBar,
          },
          layout: {
            sx: {
              ".MuiMonthCalendar-root, .MuiYearCalendar-root": {
                pt: 2,
                px: 1.5,
              },
              ".MuiPickersMonth-monthButton, .MuiPickersYear-yearButton": {
                borderRadius: "12px",
                fontWeight: 600,
                transition: "all 0.2s ease",
              },
              ".MuiPickersMonth-monthButton:hover, .MuiPickersYear-yearButton:hover": {
                backgroundColor: "rgba(255, 107, 0, 0.1)",
                color: "#FF6B00",
              },
              ".MuiPickersMonth-monthButton.Mui-selected, .MuiPickersYear-yearButton.Mui-selected": {
                backgroundColor: "#FF6B00 !important",
                color: "#fff !important",
                fontWeight: 800,
              },
              ".MuiPickersMonth-monthButton.Mui-selected:hover, .MuiPickersMonth-monthButton.Mui-selected:focus, .MuiPickersYear-yearButton.Mui-selected:hover, .MuiPickersYear-yearButton.Mui-selected:focus": {
                backgroundColor: "#e65100 !important",
              },
              ".MuiPickersCalendarHeader-label": {
                fontWeight: 800,
              },
            },
            ...slotProps?.layout,
          },
          desktopPaper: {
            sx: {
              borderRadius: "24px",
              boxShadow:
                "0 10px 40px rgba(255, 107, 0, 0.08), 0 2px 10px rgba(0, 0, 0, 0.05)",
              border: "1px solid rgba(255, 107, 0, 0.1)",
              marginTop: "8px",
            },
            ...slotProps?.desktopPaper,
          },
          mobilePaper: {
            sx: {
              borderRadius: "24px",
            },
            ...slotProps?.mobilePaper,
          },
        }}
        {...restProps}
      />
    </LocalizationProvider>
  );
};

export default ButtonMonthPicker;

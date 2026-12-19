import React, { useState, useEffect, useRef, Suspense } from "react";
import { Box, Typography } from "@mui/material";
import HelpOutlineOutlinedIcon from "@mui/icons-material/HelpOutlineOutlined";
import SocialIconsBar from "./SocialIconsBar";
import { Link } from "react-router";
import OCCEErrorBoundary from "../common/OCCEErrorBoundary";

const GoogleMap = React.lazy(() => import("./GoogleMap"));

const Footer = () => {
  const [showMap, setShowMap] = useState(false);
  const mapContainerRef = useRef(null);

  useEffect(() => {
    if (showMap) return;
    if (typeof window === "undefined" || !("IntersectionObserver" in window)) {
      setShowMap(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShowMap(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" }
    );

    if (mapContainerRef.current) {
      observer.observe(mapContainerRef.current);
    }

    return () => observer.disconnect();
  }, [showMap]);

  return (
    <div
      style={{
        width: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        backgroundColor: "#e8eaed",
        paddingTop: 30,
      }}
    >
      <Link to="/">
        <img loading="lazy" alt="Footer Logo"
          src="/img/HeaderLogoBW.png"
          style={{ width: "196.22px", height: "40px" }}
        />
      </Link>
      <Typography>Based ON the OLD Truth</Typography>
      <Typography>Moving ON to the NEW Calling</Typography>
      <Typography>온 맘 다해 하나님을 사랑하고</Typography>
      <Typography>온 힘 다해 이웃을 사랑하는 교회</Typography>

      <div style={{ marginTop: 10, marginBottom: 10 }}>
        <SocialIconsBar />
      </div>

      <Box
        component={Link}
        to="/notification-guide"
        sx={{
          display: "inline-flex",
          alignItems: "center",
          gap: 0.5,
          mb: 3,
          fontSize: "0.82rem",
          fontWeight: 600,
          color: "#475569",
          textDecoration: "none",
          transition: "color 0.2s ease",
          "&:hover": {
            color: "#ea580c",
            textDecoration: "underline",
          },
        }}
      >
        <HelpOutlineOutlinedIcon sx={{ fontSize: 16 }} />
        <span>알림 설정 방법 안내</span>
      </Box>

      <div ref={mapContainerRef} style={{ width: "100%", minHeight: 300 }}>
        {showMap ? (
          <OCCEErrorBoundary
            title="지도를 불러올 수 없습니다"
            fallbackLink={{
              label: "Google 지도에서 보기",
              url: "https://goo.gl/maps/gqpiA88gJSvbjfDD9",
            }}
            compact
          >
            <Suspense fallback={<div style={{ height: 300 }} />}>
              <GoogleMap />
            </Suspense>
          </OCCEErrorBoundary>
        ) : (
          <div style={{ height: 300 }} />
        )}
      </div>
    </div>
  );
};

export default Footer;

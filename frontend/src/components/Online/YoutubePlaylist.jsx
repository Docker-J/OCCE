import { useState } from "react";
import PropTypes from "prop-types";
import { useInfiniteQuery } from "@tanstack/react-query";
import {
  Box,
  Button,
  CircularProgress,
  Skeleton,
  Typography,
} from "@mui/material";
import PlaylistPlayIcon from "@mui/icons-material/PlaylistPlay";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import RefreshIcon from "@mui/icons-material/Refresh";
import OCCEErrorBoundary from "../../common/OCCEErrorBoundary";
import { getYoutubePlaylistItems } from "../../api/youtube";

const extractPlaylistId = (src) => {
  if (!src || typeof src !== "string") return null;
  try {
    const url = new URL(src, "https://www.youtube.com");
    const listParam = url.searchParams.get("list");
    if (listParam) return listParam.trim();
  } catch {
    // Fallback to regex when src is not a full URL
  }
  const match = src.match(/[?&]list=([^#&?]+)/);
  return match?.[1] ? match[1].trim() : null;
};

const formatPublishedDate = (isoString) => {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}.${mm}.${dd}`;
};

const YoutubePlaylist = ({ src }) => {
  const playlistId = extractPlaylistId(src);
  const [selection, setSelection] = useState({
    playlistId: null,
    videoId: null,
    autoplay: false,
  });

  const {
    data,
    isLoading,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["youtube-playlist", playlistId],
    queryFn: ({ pageParam, signal }) =>
      getYoutubePlaylistItems(playlistId, {
        pageToken: pageParam,
        maxResults: 20,
        signal,
      }),
    initialPageParam: undefined,
    getNextPageParam: (lastPage) => lastPage?.nextPageToken || undefined,
    enabled: Boolean(playlistId),
    staleTime: 1000 * 60 * 10,
  });

  const items = [];
  const seenIds = new Set();
  for (const page of data?.pages || []) {
    for (const item of page?.items || []) {
      if (item?.videoId && !seenIds.has(item.videoId)) {
        seenIds.add(item.videoId);
        items.push(item);
      }
    }
  }

  const firstPage = data?.pages?.[0];
  const totalResults = firstPage?.totalResults ?? items.length;

  const isSelectionForCurrentPlaylist =
    Boolean(playlistId) &&
    selection.playlistId === playlistId &&
    Boolean(selection.videoId);

  const selectedItem = isSelectionForCurrentPlaylist
    ? items.find((item) => item.videoId === selection.videoId)
    : null;

  const activeVideo = selectedItem || items[0] || null;
  const activeVideoId = activeVideo?.videoId || null;
  const activeIndex = activeVideoId
    ? items.findIndex((item) => item.videoId === activeVideoId)
    : -1;
  const shouldAutoplay = isSelectionForCurrentPlaylist && selection.autoplay;

  const embedSrc =
    activeVideoId && playlistId
      ? `https://www.youtube.com/embed/${encodeURIComponent(activeVideoId)}?list=${encodeURIComponent(playlistId)}&rel=0${shouldAutoplay ? "&autoplay=1" : ""}`
      : src;

  const playlistExternalUrl = playlistId
    ? `https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`
    : "https://www.youtube.com/@oncce";

  const watchExternalUrl =
    activeVideoId && playlistId
      ? `https://www.youtube.com/watch?v=${encodeURIComponent(activeVideoId)}&list=${encodeURIComponent(playlistId)}`
      : playlistExternalUrl;

  const handleSelectVideo = (videoId) => {
    setSelection({
      playlistId,
      videoId,
      autoplay: true,
    });
  };

  if (!playlistId) {
    return (
      <div className="video">
        <div className="video-container">
          <OCCEErrorBoundary
            title="영상을 불러올 수 없습니다"
            description="YouTube 플레이어를 불러오지 못했습니다. 아래 링크를 통해 YouTube에서 직접 시청하실 수 있습니다."
            fallbackLink={{
              label: "YouTube에서 시청하기",
              url: "https://www.youtube.com/@oncce",
            }}
            compact
          >
            <iframe
              src={src}
              title="YouTube video player"
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </OCCEErrorBoundary>
        </div>
      </div>
    );
  }

  return (
    <Box
      sx={{
        display: { xs: "flex", md: "grid" },
        flexDirection: { xs: "column" },
        gridTemplateColumns: { md: "minmax(0, 1fr) 350px", lg: "minmax(0, 1fr) 380px" },
        gap: { xs: 2.5, md: 3 },
        alignItems: "stretch",
        width: "100%",
      }}
    >
      {/* Left / Top: Main Video Player */}
      <Box sx={{ minWidth: 0 }}>
        <Box
          sx={{
            position: "relative",
            width: "100%",
            height: 0,
            paddingBottom: "56.25%",
            borderRadius: "16px",
            overflow: "hidden",
            backgroundColor: "#0f172a",
            boxShadow: "0 8px 28px rgba(0, 0, 0, 0.08)",
          }}
        >
          <OCCEErrorBoundary
            title="영상을 불러올 수 없습니다"
            description="YouTube 플레이어를 불러오지 못했습니다. 아래 링크를 통해 YouTube에서 직접 시청하실 수 있습니다."
            fallbackLink={{
              label: "YouTube에서 시청하기",
              url: watchExternalUrl,
            }}
            compact
          >
            {isLoading ? (
              <Skeleton
                variant="rectangular"
                sx={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  bgcolor: "rgba(255, 255, 255, 0.08)",
                }}
              />
            ) : (
              <iframe
                key={embedSrc}
                src={embedSrc}
                title={activeVideo?.title || "YouTube video player"}
                loading="lazy"
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  border: 0,
                  borderRadius: 0,
                  display: "block",
                }}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            )}
          </OCCEErrorBoundary>
        </Box>

        {/* Active Video Meta Bar */}
        <Box
          sx={{
            mt: 1.75,
            px: 0.5,
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            alignItems: { xs: "flex-start", sm: "center" },
            justifyContent: "space-between",
            gap: 1,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography
              variant="h6"
              sx={{
                fontWeight: 700,
                fontSize: { xs: "1rem", sm: "1.1rem" },
                color: "#1e293b",
                lineHeight: 1.4,
                wordBreak: "keep-all",
              }}
            >
              {activeVideo?.title ||
                (isLoading ? "재생목록을 불러오는 중..." : "온교회 영상")}
            </Typography>
            {activeVideo?.publishedAt && (
              <Typography
                variant="caption"
                sx={{
                  color: "#64748b",
                  fontVariantNumeric: "tabular-nums",
                  mt: 0.25,
                  display: "block",
                }}
              >
                {formatPublishedDate(activeVideo.publishedAt)}
              </Typography>
            )}
          </Box>

          <Button
            component="a"
            href={watchExternalUrl}
            target="_blank"
            rel="noopener noreferrer"
            size="small"
            endIcon={<OpenInNewIcon sx={{ fontSize: "0.95rem !important" }} />}
            sx={{
              flexShrink: 0,
              color: "#64748b",
              fontWeight: 600,
              fontSize: "0.82rem",
              borderRadius: "10px",
              px: 1.25,
              "&:hover": {
                color: "#FF6B00",
                backgroundColor: "rgba(255, 107, 0, 0.06)",
              },
            }}
          >
            YouTube에서 보기
          </Button>
        </Box>
      </Box>

      {/* Right / Bottom: Interactive Playlist Panel */}
      <Box sx={{ position: "relative", minWidth: 0 }}>
        <Box
          sx={{
            position: { xs: "static", md: "absolute" },
            inset: { md: 0 },
            width: "100%",
            height: { xs: "auto", md: "100%" },
            display: "flex",
            flexDirection: "column",
            backgroundColor: "#ffffff",
            border: "1px solid rgba(0, 0, 0, 0.08)",
            borderRadius: "16px",
            boxShadow: "0 4px 20px rgba(0, 0, 0, 0.04)",
            overflow: "hidden",
          }}
        >
          {/* Playlist Header */}
          <Box
            sx={{
              flexShrink: 0,
              px: 2,
              py: 1.5,
              borderBottom: "1px solid rgba(0, 0, 0, 0.06)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              backgroundColor: "#fafafa",
            }}
          >
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.85 }}>
            <PlaylistPlayIcon sx={{ color: "#FF6B00", fontSize: "1.35rem" }} />
            <Typography
              variant="subtitle1"
              sx={{ fontWeight: 700, color: "#1e293b", fontSize: "0.96rem" }}
            >
              재생목록
            </Typography>
            {items.length > 0 && (
              <Typography
                variant="caption"
                sx={{
                  color: "#64748b",
                  fontWeight: 600,
                  fontVariantNumeric: "tabular-nums",
                  ml: 0.5,
                }}
              >
                {activeIndex >= 0 ? `${activeIndex + 1} / ` : ""}
                {totalResults || items.length}
              </Typography>
            )}
          </Box>

          <Button
            component="a"
            href={playlistExternalUrl}
            target="_blank"
            rel="noopener noreferrer"
            size="small"
            sx={{
              fontSize: "0.78rem",
              fontWeight: 600,
              color: "#ea580c",
              minWidth: "auto",
              px: 1,
              py: 0.4,
              borderRadius: "8px",
              "&:hover": { backgroundColor: "rgba(255, 107, 0, 0.08)" },
            }}
          >
            전체 보기
          </Button>
        </Box>

        {/* Scrollable Playlist Body */}
        <Box
          sx={{
            flex: { md: 1 },
            minHeight: 0,
            maxHeight: { xs: 380, md: "none" },
            overflowY: "auto",
            p: 1,
            display: "flex",
            flexDirection: "column",
            gap: 0.5,
          }}
        >
          {isLoading ? (
            Array.from({ length: 5 }).map((_, idx) => (
              <Box
                key={idx}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1.25,
                  p: 1,
                }}
              >
                <Skeleton
                  variant="rounded"
                  width={96}
                  height={54}
                  sx={{ borderRadius: "8px", flexShrink: 0 }}
                />
                <Box sx={{ flex: 1 }}>
                  <Skeleton variant="text" width="90%" height={20} />
                  <Skeleton variant="text" width="45%" height={16} />
                </Box>
              </Box>
            ))
          ) : isError ? (
            <Box sx={{ py: 4, px: 2, textAlign: "center" }}>
              <Typography
                variant="body2"
                sx={{ color: "#64748b", mb: 1.5, wordBreak: "keep-all" }}
              >
                재생목록을 불러오지 못했습니다.
              </Typography>
              <Box sx={{ display: "flex", justifyContent: "center", gap: 1 }}>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<RefreshIcon />}
                  onClick={() => refetch()}
                  sx={{
                    borderColor: "#FF6B00",
                    color: "#FF6B00",
                    borderRadius: "10px",
                    fontWeight: 600,
                  }}
                >
                  다시 시도
                </Button>
                <Button
                  component="a"
                  href={playlistExternalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  size="small"
                  sx={{ color: "#64748b", fontWeight: 600 }}
                >
                  YouTube에서 보기
                </Button>
              </Box>
            </Box>
          ) : items.length === 0 ? (
            <Box sx={{ py: 4, px: 2, textAlign: "center" }}>
              <Typography variant="body2" sx={{ color: "#64748b", mb: 1.5 }}>
                표시할 영상이 없습니다.
              </Typography>
              <Button
                component="a"
                href={playlistExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                size="small"
                endIcon={<OpenInNewIcon />}
                sx={{ color: "#FF6B00", fontWeight: 600 }}
              >
                YouTube에서 확인하기
              </Button>
            </Box>
          ) : (
            <>
              {items.map((item, idx) => {
                const isActive = item.videoId === activeVideoId;
                const formattedDate = formatPublishedDate(item.publishedAt);
                return (
                  <Box
                    key={item.videoId}
                    component="button"
                    type="button"
                    aria-current={isActive ? "true" : undefined}
                    onClick={() => handleSelectVideo(item.videoId)}
                    sx={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      gap: 1.25,
                      p: 1,
                      borderRadius: "10px",
                      border: isActive
                        ? "1px solid rgba(255, 107, 0, 0.35)"
                        : "1px solid transparent",
                      backgroundColor: isActive
                        ? "rgba(255, 107, 0, 0.08)"
                        : "transparent",
                      textAlign: "left",
                      cursor: "pointer",
                      transition: "background-color 0.15s ease, border-color 0.15s ease",
                      "&:hover": {
                        backgroundColor: isActive
                          ? "rgba(255, 107, 0, 0.12)"
                          : "rgba(0, 0, 0, 0.035)",
                      },
                      "&:focus-visible": {
                        outline: "2px solid #FF6B00",
                        outlineOffset: "-2px",
                      },
                    }}
                  >
                    {/* Index / Playing Indicator */}
                    <Box
                      sx={{
                        width: 20,
                        flexShrink: 0,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: isActive ? "#FF6B00" : "#94a3b8",
                        fontSize: "0.78rem",
                        fontWeight: 700,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {isActive ? (
                        <PlayArrowIcon sx={{ fontSize: "1.1rem" }} />
                      ) : (
                        idx + 1
                      )}
                    </Box>

                    {/* Thumbnail */}
                    <Box
                      sx={{
                        width: 96,
                        height: 54,
                        borderRadius: "8px",
                        overflow: "hidden",
                        backgroundColor: "#e2e8f0",
                        flexShrink: 0,
                      }}
                    >
                      <img
                        src={item.thumbnail}
                        alt={item.title}
                        loading="lazy"
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          display: "block",
                        }}
                      />
                    </Box>

                    {/* Title & Date */}
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: isActive ? 700 : 600,
                          fontSize: "0.84rem",
                          color: isActive ? "#c2410c" : "#1e293b",
                          lineHeight: 1.35,
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                          wordBreak: "keep-all",
                        }}
                      >
                        {item.title}
                      </Typography>
                      {formattedDate && (
                        <Typography
                          variant="caption"
                          sx={{
                            color: "#64748b",
                            fontSize: "0.74rem",
                            fontVariantNumeric: "tabular-nums",
                            mt: 0.35,
                            display: "block",
                          }}
                        >
                          {formattedDate}
                        </Typography>
                      )}
                    </Box>
                  </Box>
                );
              })}

              {hasNextPage ? (
                <Button
                  onClick={() => fetchNextPage()}
                  disabled={isFetchingNextPage}
                  fullWidth
                  sx={{
                    mt: 0.75,
                    py: 1,
                    borderRadius: "10px",
                    fontWeight: 700,
                    fontSize: "0.85rem",
                    color: "#ea580c",
                    backgroundColor: "rgba(255, 107, 0, 0.06)",
                    "&:hover": {
                      backgroundColor: "rgba(255, 107, 0, 0.12)",
                    },
                  }}
                >
                  {isFetchingNextPage ? (
                    <CircularProgress size={18} sx={{ color: "#ea580c" }} />
                  ) : (
                    "영상 더 보기"
                  )}
                </Button>
              ) : (
                <Button
                  component="a"
                  href={playlistExternalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  fullWidth
                  endIcon={<OpenInNewIcon sx={{ fontSize: "0.9rem !important" }} />}
                  sx={{
                    mt: 0.5,
                    py: 0.9,
                    borderRadius: "10px",
                    fontWeight: 600,
                    fontSize: "0.8rem",
                    color: "#64748b",
                    "&:hover": {
                      color: "#FF6B00",
                      backgroundColor: "rgba(255, 107, 0, 0.05)",
                    },
                  }}
                >
                  YouTube에서 전체 재생목록 보기
                </Button>
              )}
            </>
          )}
        </Box>
        </Box>
      </Box>
    </Box>
  );
};

YoutubePlaylist.propTypes = {
  src: PropTypes.string.isRequired,
};

export default YoutubePlaylist;

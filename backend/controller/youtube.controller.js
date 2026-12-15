const YOUTUBE_API_URL = "https://www.googleapis.com/youtube/v3/playlistItems";
const YOUTUBE_RSS_URL = "https://www.youtube.com/feeds/videos.xml";
const CACHE_CONTROL_HEADER =
  "public, max-age=300, s-maxage=900, stale-while-revalidate=3600";

const decodeXmlEntities = (str = "") =>
  str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();

const extractTagValue = (block, tagName) => {
  const escapedTag = tagName.replace(":", "\\:");
  const match = block.match(
    new RegExp(`<${escapedTag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escapedTag}>`, "i"),
  );
  return match ? decodeXmlEntities(match[1]) : "";
};

const parseRssPlaylistFeed = (xml) => {
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/gi) || [];
  const items = [];

  entries.forEach((entry, index) => {
    const videoId = extractTagValue(entry, "yt:videoId");
    if (!videoId) return;

    const title = extractTagValue(entry, "title") || "제목 없음";
    const publishedAt = extractTagValue(entry, "published") || "";
    const thumbMatch = entry.match(/<media:thumbnail[^>]*\burl=["']([^"']+)["']/i);
    const thumbnail = thumbMatch?.[1]
      ? decodeXmlEntities(thumbMatch[1])
      : `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;

    items.push({
      videoId,
      title,
      publishedAt,
      thumbnail,
      position: index,
    });
  });

  return items;
};

const fetchFromYoutubeApi = async ({ apiKey, playlistId, pageToken, maxResults }) => {
  const params = new URLSearchParams({
    part: "snippet,contentDetails",
    playlistId,
    maxResults: String(maxResults),
    key: apiKey,
  });
  if (pageToken) {
    params.set("pageToken", pageToken);
  }

  const res = await fetch(`${YOUTUBE_API_URL}?${params.toString()}`);
  if (!res.ok) {
    let reason = `HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      reason = errBody?.error?.errors?.[0]?.reason || errBody?.error?.message || reason;
    } catch {
      // ignore non-JSON error body
    }
    return { ok: false, status: res.status, reason };
  }

  const data = await res.json();
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const items = rawItems
    .filter((item) => {
      const title = item?.snippet?.title;
      const videoId =
        item?.contentDetails?.videoId || item?.snippet?.resourceId?.videoId;
      return Boolean(videoId) && title !== "Deleted video" && title !== "Private video";
    })
    .map((item, idx) => {
      const snippet = item.snippet || {};
      const videoId =
        item?.contentDetails?.videoId || snippet?.resourceId?.videoId;
      const thumbs = snippet.thumbnails || {};
      const thumbnail =
        thumbs.medium?.url ||
        thumbs.high?.url ||
        thumbs.default?.url ||
        `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;

      return {
        videoId,
        title: snippet.title || "제목 없음",
        publishedAt:
          item?.contentDetails?.videoPublishedAt || snippet.publishedAt || "",
        thumbnail,
        position: typeof snippet.position === "number" ? snippet.position : idx,
      };
    });

  return {
    ok: true,
    payload: {
      playlistId,
      source: "api",
      items,
      nextPageToken: data.nextPageToken || null,
      totalResults: data.pageInfo?.totalResults ?? items.length,
    },
  };
};

const fetchFromYoutubeRss = async (playlistId) => {
  const res = await fetch(
    `${YOUTUBE_RSS_URL}?playlist_id=${encodeURIComponent(playlistId)}`,
  );
  if (!res.ok) {
    return { ok: false, status: res.status };
  }

  const xml = await res.text();
  const items = parseRssPlaylistFeed(xml);
  return {
    ok: true,
    payload: {
      playlistId,
      source: "rss",
      items,
      nextPageToken: null,
      totalResults: items.length,
    },
  };
};

/**
 * GET /api/youtube/playlist/:playlistId
 * Fetches YouTube playlist items via Data API v3 with KV cache and RSS fallback
 */
export const getYoutubePlaylistController = async (c) => {
  try {
    const { playlistId } = c.req.valid("param");
    const pageToken = (c.req.query("pageToken") || "").trim();
    const rawMax = parseInt(c.req.query("maxResults") || "20", 10);
    const maxResults = Number.isFinite(rawMax)
      ? Math.min(50, Math.max(1, rawMax))
      : 20;

    const kv = c.env?.weeklyupdate_kv;
    const cacheKey = `yt_pl:${playlistId}:${pageToken || "first"}:${maxResults}`;

    if (kv) {
      try {
        const cached = await kv.get(cacheKey, "json");
        if (cached) {
          c.header("Cache-Control", CACHE_CONTROL_HEADER);
          return c.json(cached);
        }
      } catch (err) {
        console.warn("Failed to read YouTube playlist from KV:", err.message);
      }
    }

    const apiKey = c.env?.YOUTUBE_API_KEY || c.env?.GOOGLE_API_KEY;
    if (apiKey) {
      const apiResult = await fetchFromYoutubeApi({
        apiKey,
        playlistId,
        pageToken,
        maxResults,
      });

      if (apiResult.ok) {
        if (kv) {
          try {
            await kv.put(cacheKey, JSON.stringify(apiResult.payload), {
              expirationTtl: 900,
            });
          } catch (err) {
            console.warn("Failed to cache YouTube playlist in KV:", err.message);
          }
        }
        c.header("Cache-Control", CACHE_CONTROL_HEADER);
        return c.json(apiResult.payload);
      }

      console.warn(
        `YouTube Data API v3 failed for ${playlistId} (${apiResult.status}): ${apiResult.reason}`,
      );

      if (pageToken) {
        return c.json(
          {
            error: "YoutubePlaylistError",
            message: "재생목록 추가 항목을 불러오지 못했습니다.",
          },
          502,
        );
      }
    } else if (pageToken) {
      return c.json(
        {
          error: "YoutubePlaylistError",
          message: "재생목록 추가 페이지를 불러올 수 없습니다.",
        },
        502,
      );
    }

    const rssResult = await fetchFromYoutubeRss(playlistId);
    if (rssResult.ok) {
      if (kv) {
        try {
          await kv.put(cacheKey, JSON.stringify(rssResult.payload), {
            expirationTtl: 600,
          });
        } catch (err) {
          console.warn("Failed to cache YouTube RSS playlist in KV:", err.message);
        }
      }
      c.header("Cache-Control", CACHE_CONTROL_HEADER);
      return c.json(rssResult.payload);
    }

    return c.json(
      {
        error: "YoutubePlaylistError",
        message: "재생목록을 불러오지 못했습니다.",
      },
      502,
    );
  } catch (error) {
    console.error("getYoutubePlaylistController error:", error);
    return c.json(
      {
        error: "YoutubePlaylistError",
        message: "재생목록을 불러오지 못했습니다.",
      },
      502,
    );
  }
};

import axios from "axios";

/**
 * Fetches items for a YouTube playlist via backend proxy (/api/youtube/playlist/:playlistId)
 * @param {string} playlistId
 * @param {object} [options]
 * @param {string} [options.pageToken]
 * @param {number} [options.maxResults=20]
 * @param {AbortSignal} [options.signal]
 */
export const getYoutubePlaylistItems = async (
  playlistId,
  { pageToken, maxResults = 20, signal } = {},
) => {
  const params = { maxResults };
  if (pageToken) {
    params.pageToken = pageToken;
  }
  const res = await axios.get(
    `/api/youtube/playlist/${encodeURIComponent(playlistId)}`,
    { params, signal },
  );
  return res.data;
};

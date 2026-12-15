import { Hono } from "hono";
import { validateParam } from "../middleware/validator.js";
import { getYoutubePlaylistController } from "../controller/youtube.controller.js";

const router = new Hono();

router.get(
  "/playlist/:playlistId",
  validateParam({
    playlistId: {
      required: true,
      pattern: /^[A-Za-z0-9_-]{10,64}$/,
      message: "유효하지 않은 재생목록 ID입니다.",
    },
  }),
  getYoutubePlaylistController,
);

export default router;

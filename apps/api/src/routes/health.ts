import { Hono } from "hono";

/** GET /api/health: what this process is running with, for the Docker health check and for people. */
export function healthRoute(deps: {
  photosMode: "unsplash" | "samples";
  interpreterMode: "claude" | "rules";
}): Hono {
  const app = new Hono();
  app.get("/", (c) => c.json({ status: "ok", photos: deps.photosMode, interpreter: deps.interpreterMode }));
  return app;
}

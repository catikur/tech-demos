import index from "./index.html";

const port = Number(process.env.PORT ?? 3000);

const server = Bun.serve({
  port,
  routes: {
    "/": index,
    "/health": () => Response.json({ ok: true, app: "istanbul-timelapse-crew", mode: "mock" }),
  },
  development: process.env.NODE_ENV !== "production" ? { hmr: true, console: true } : false,
});

console.log(`İstanbul Timelapse Ekibi → ${server.url}`);

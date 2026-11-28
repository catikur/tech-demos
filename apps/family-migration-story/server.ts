import index from "./index.html";

const port = Number(process.env.PORT ?? 3000);

const server = Bun.serve({
  port,
  development: process.env.NODE_ENV !== "production",
  routes: {
    "/": index,
  },
  fetch() {
    return new Response("Bulunamadı", { status: 404 });
  },
});

console.log(`Aile Göç Hikâyesi → ${server.url}`);

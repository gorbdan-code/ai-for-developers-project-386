// PLACEHOLDER dev server for ticket 01.
// Ticket 03 replaces this file and the package `dev` script with Vite + React + Mantine.
import http from "node:http";

const port = Number(process.env.PORT ?? 5173);

const server = http.createServer((req, res) => {
  if (req.url === "/") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end("<!doctype html><html><body><h1>Call Calendar placeholder</h1></body></html>");
    return;
  }
  res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
  res.end("not found");
});

server.listen(port, "0.0.0.0", () => {
  console.log(`placeholder frontend listening on http://0.0.0.0:${port}`);
});

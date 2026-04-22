const http = require("http");
const fs = require("fs");
const path = require("path");

const DATA_FILE = path.join(__dirname, "results.json");
const HTML_FILE = path.join(__dirname, "suspense.html");
const PORT = Number(process.env.PORT) || 3000;

function readData() {
  try {
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const data = JSON.parse(raw);
    return (data && typeof data === "object") ? data : {};
  } catch {
    return {};
  }
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf8");
}

function sendJson(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(body));
}

const server = http.createServer((req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    return res.end();
  }

  if (req.url === "/results" && req.method === "GET") {
    return sendJson(res, 200, readData());
  }

  if (req.url === "/results" && req.method === "POST") {
    let body = "";
    req.on("data", chunk => { body += chunk; if (body.length > 1e6) req.destroy(); });
    req.on("end", () => {
      let incoming;
      try { incoming = JSON.parse(body || "{}"); }
      catch { return sendJson(res, 400, { error: "invalid json" }); }
      if (!incoming || typeof incoming !== "object") {
        return sendJson(res, 400, { error: "expected object" });
      }
      const existing = readData();
      const merged = { ...existing };
      for (const [date, result] of Object.entries(incoming)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
        if (result !== "OUI" && result !== "NON") continue;
        if (!(date in merged)) merged[date] = result; // do not overwrite history
      }
      writeData(merged);
      sendJson(res, 200, merged);
    });
    return;
  }

  if ((req.url === "/" || req.url === "/suspense.html") && req.method === "GET") {
    fs.readFile(HTML_FILE, (err, data) => {
      if (err) { res.writeHead(500); return res.end("error"); }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(data);
    });
    return;
  }

  res.writeHead(404); res.end();
});

server.listen(PORT, () => {
  console.log(`verdict server running at http://localhost:${PORT}`);
  console.log(`storage: ${DATA_FILE}`);
});

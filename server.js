const http = require("http");
const WebSocket = require("ws");

const TARGET_URL = "wss://eagler263.eagler.host";
const PORT = process.env.PORT || 8080;

const server = http.createServer((req, res) => {
  res.writeHead(200);
  res.end("Relay running");
});

const wss = new WebSocket.Server({ server });

wss.on("connection", (clientWs, req) => {
  console.log("Client connected from:", req.headers.origin || "unknown");

  const upstreamWs = new WebSocket(TARGET_URL, {
    headers: {
      Origin: req.headers.origin || "https://eaglercraft.com",
    },
  });

  const queue = [];

  clientWs.on("message", (data, isBinary) => {
    if (upstreamWs.readyState === WebSocket.OPEN) {
      upstreamWs.send(data, { binary: isBinary });
    } else if (upstreamWs.readyState === WebSocket.CONNECTING) {
      queue.push({ data, isBinary });
    }
  });

  upstreamWs.on("open", () => {
    console.log("Connected to upstream:", TARGET_URL);
    while (queue.length > 0) {
      const msg = queue.shift();
      upstreamWs.send(msg.data, { binary: msg.isBinary });
    }
  });

  upstreamWs.on("message", (data, isBinary) => {
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(data, { binary: isBinary });
    }
  });

  upstreamWs.on("error", (err) => {
    console.error("Upstream error:", err.message);
    clientWs.close();
  });

  clientWs.on("

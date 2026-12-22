const http = require("http");
const WebSocket = require("ws");

const TARGET_URL = "wss://eagler263.eagler.host";
const PORT = process.env.PORT || 8080;

const server = http.createServer((req, res) => {
  res.writeHead(200);
  res.end("Relay running");
});

const wss = new WebSocket.Server({ server });

wss.on("connection", (clientWs) => {
  const pendingMessages = [];

  const upstreamWs = new WebSocket(TARGET_URL, {
    headers: {
      "Origin": "https://eagler263.eagler.host",
      "User-Agent": "Mozilla/5.0"
    }
  });

  upstreamWs.on("open", () => {
    console.log("Connected to upstream:", TARGET_URL);
    while (pendingMessages.length > 0) {
      const { data, isBinary } = pendingMessages.shift();
      upstreamWs.send(data, { binary: isBinary });
    }
  });

  clientWs.on("message", (data, isBinary) => {
    if (upstreamWs.readyState === WebSocket.OPEN) {
      upstreamWs.send(data, { binary: isBinary });
    } else if (upstreamWs.readyState === WebSocket.CONNECTING) {
      pendingMessages.push({ data, isBinary });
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

  clientWs.on("close", () => upstreamWs.close());
  upstreamWs.on("close", (code, reason) => {
    console.log(`Upstream closed: ${code} ${reason.toString()}`);
    clientWs.close();
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Relay listening on port ${PORT}`);
});

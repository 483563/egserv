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
  const upstreamWs = new WebSocket(TARGET_URL);

  clientWs.on("message", (data, isBinary) => {
    if (upstreamWs.readyState === WebSocket.OPEN) {
      upstreamWs.send(data, { binary: isBinary });
    }
  });

  upstreamWs.on("message", (data, isBinary) => {
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(data, { binary: isBinary });
    }
  });

  clientWs.on("close", () => upstreamWs.close());
  upstreamWs.on("close", () => clientWs.close());
  clientWs.on("error", () => upstreamWs.close());
  upstreamWs.on("error", () => clientWs.close());
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Relay listening on port ${PORT}`);
});

import { spawn } from "node:child_process";
import net from "node:net";
import { fileURLToPath } from "node:url";
import "dotenv/config";

const host = "127.0.0.1";

async function isPortAvailable(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.listen(port, host, () => {
      server.close(() => resolve(true));
    });
  });
}

async function findAvailablePort(preferredPort, reservedPorts = new Set()) {
  if (
    !Number.isInteger(preferredPort) ||
    preferredPort < 1 ||
    preferredPort > 65535
  ) {
    throw new Error("PORT와 VITE_PORT는 1부터 65535 사이의 정수여야 합니다.");
  }

  for (let offset = 0; offset < 256; offset += 1) {
    const port = ((preferredPort - 1 + offset) % 65535) + 1;
    if (!reservedPorts.has(port) && (await isPortAvailable(port))) return port;
  }

  throw new Error(
    `${preferredPort}번부터 사용할 수 있는 포트를 찾지 못했습니다.`,
  );
}

try {
  const preferredApiPort = Number(process.env.PORT || 3001);
  const preferredWebPort = Number(process.env.VITE_PORT || 5173);
  const apiPort = await findAvailablePort(preferredApiPort);
  const webPort = await findAvailablePort(preferredWebPort, new Set([apiPort]));

  if (apiPort !== preferredApiPort) {
    console.log(
      `API 포트 ${preferredApiPort}번이 사용 중이어서 ${apiPort}번을 사용합니다.`,
    );
  }
  if (webPort !== preferredWebPort) {
    console.log(
      `화면 포트 ${preferredWebPort}번이 사용 중이어서 ${webPort}번을 사용합니다.`,
    );
  }

  console.log(`잇픽 개발 주소: http://${host}:${webPort}`);
  const env = {
    ...process.env,
    PORT: String(apiPort),
    VITE_PORT: String(webPort),
  };
  const tsxCli = fileURLToPath(
    new URL("../node_modules/tsx/dist/cli.mjs", import.meta.url),
  );
  const viteCli = fileURLToPath(
    new URL("../node_modules/vite/bin/vite.js", import.meta.url),
  );
  const children = [
    spawn(process.execPath, [tsxCli, "watch", "server/index.ts"], {
      env,
      stdio: "inherit",
    }),
    spawn(process.execPath, [viteCli, "--host", host], {
      env,
      stdio: "inherit",
    }),
  ];
  let shuttingDown = false;

  function stopChildren(source, exitCode) {
    if (shuttingDown) return;
    shuttingDown = true;
    if (exitCode !== undefined) process.exitCode = exitCode;
    for (const child of children) {
      if (
        child !== source &&
        child.exitCode === null &&
        child.signalCode === null
      ) {
        child.kill("SIGTERM");
      }
    }
  }

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () =>
      stopChildren(null, signal === "SIGINT" ? 130 : 1),
    );
  }

  for (const child of children) {
    child.once("error", (error) => {
      console.error(`개발 서버를 시작하지 못했습니다: ${error.message}`);
      stopChildren(child, 1);
    });
    child.once("exit", (code, signal) => {
      if (!shuttingDown) {
        if (code !== 0 || signal) process.exitCode = code ?? 1;
        stopChildren(child, process.exitCode ?? 0);
      }
    });
  }
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "개발 서버 설정을 확인해 주세요.",
  );
  process.exitCode = 1;
}

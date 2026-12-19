import app from "./app";

const port = Number(process.env.PORT ?? 3001);
const host = process.env.HOST ?? "127.0.0.1";

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT는 1부터 65535 사이의 정수여야 합니다.");
}

app.listen(port, host, () => {
  console.log(`잇픽 API: http://${host}:${port}`);
});

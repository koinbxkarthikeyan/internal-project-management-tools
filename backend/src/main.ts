import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { WsAdapter } from "@nestjs/platform-ws";
import compression from "compression";
import { AppModule } from "./app.module";
import { cors } from "./cors";
import { initStore } from "./lib/server/init";

async function bootstrap() {
  // The data is read from PostgreSQL (DATABASE_URL, or the embedded one in the data folder) before anything is served.
  console.log(`Data: ${await initStore()}`);
  // The routes read the raw request themselves (JSON, image bytes, chat files, backups), exactly as the Next routes did, so Nest's body parser is off.
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.useWebSocketAdapter(new WsAdapter(app));
  // JSON answers (the lists are the big ones) are compressed; pictures, video and other files already are, and the default filter leaves them alone.
  app.use(compression());
  app.use(cors);
  const port = Number(process.env.PORT) || 4000;
  // Local by default. The page calls this address directly (see cors.ts for which pages may); set HOST=0.0.0.0 to reach it from other machines.
  await app.listen(port, process.env.HOST || "127.0.0.1");
  console.log(`KoinBX backend listening on ${process.env.HOST || "127.0.0.1"}:${port}`);
}
void bootstrap();

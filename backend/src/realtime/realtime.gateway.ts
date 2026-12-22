import type { IncomingMessage } from "node:http";
import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from "@nestjs/websockets";
import type { Server, WebSocket } from "ws";
import { allowed } from "../cors";
import { readCookie } from "../auth/auth.cookie";
import { sessionUser } from "../auth/session.store";
import { onRevChange, rev } from "../lib/server/store";

const PING_MS = 30_000;
const COALESCE_MS = 100;

/**
 * The live channel (ws://host:4000/api/ws). The page opens it once; whenever anybody saves a change the backend pushes `{ "rev": "<boot>:<n>" }` and the page reloads what it shows,
 * instead of asking every few seconds. Only signed-in people on an allowed page (same rules as CORS) may connect. Sends nothing but the revision, never any data.
 * Several saves within 100 ms are sent as one push. Dead connections are dropped by a ping every 30 s.
 */
@WebSocketGateway({ path: "/api/ws" })
@Injectable()
export class RealtimeGateway implements OnGatewayConnection, OnModuleInit, OnModuleDestroy {
  @WebSocketServer() private server!: Server;
  private stop?: () => void;
  private timer?: NodeJS.Timeout;
  private ping?: NodeJS.Timeout;
  private alive = new WeakSet<WebSocket>();

  onModuleInit() {
    this.stop = onRevChange(() => {
      if (this.timer) return;
      this.timer = setTimeout(() => {
        this.timer = undefined;
        this.broadcast();
      }, COALESCE_MS);
    });
    this.ping = setInterval(() => {
      this.server?.clients.forEach((c) => {
        if (!this.alive.has(c)) return c.terminate();
        this.alive.delete(c);
        c.ping();
      });
    }, PING_MS);
  }

  onModuleDestroy() {
    this.stop?.();
    if (this.timer) clearTimeout(this.timer);
    if (this.ping) clearInterval(this.ping);
  }

  handleConnection(client: WebSocket, req: IncomingMessage) {
    const origin = req.headers.origin;
    const token = readCookie(new Request("http://x/", { headers: { cookie: req.headers.cookie ?? "" } }));
    if ((origin && !allowed(origin, req.headers.host)) || !sessionUser(token)) return client.close(1008, "Sign in to continue.");
    this.alive.add(client);
    client.on("pong", () => this.alive.add(client));
    client.send(JSON.stringify({ rev: rev() })); // where the data is now, so a page that was away catches up
  }

  private broadcast() {
    const message = JSON.stringify({ rev: rev() });
    this.server?.clients.forEach((c) => c.readyState === c.OPEN && c.send(message));
  }
}

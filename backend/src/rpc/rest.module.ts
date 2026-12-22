import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { RestController } from "./rpc.controller";
import { RpcService } from "./rpc.service";

/** The screens' real HTTP calls under /api. Imported last in the app so the fixed addresses (blob, chat-file, import, rev) are matched before this catch-all. */
@Module({ imports: [AuthModule], controllers: [RestController], providers: [RpcService] })
export class RestModule {}

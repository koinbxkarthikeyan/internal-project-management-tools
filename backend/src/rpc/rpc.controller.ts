import { All, Controller, Get, Post, Req, Res } from "@nestjs/common";
import type { Request as ExpressRequest, Response as ExpressResponse } from "express";
import { sendWeb, toWebRequest } from "../web";
import { RpcService } from "./rpc.service";

@Controller("api")
export class RpcController {
  constructor(private readonly rpc: RpcService) {}

  @Post("rpc")
  async call(@Req() req: ExpressRequest, @Res() res: ExpressResponse) {
    await sendWeb(res, await this.rpc.handle(toWebRequest(req)));
  }

  @Get(["rev", "rpc/rev"])
  async rev(@Req() req: ExpressRequest, @Res() res: ExpressResponse) {
    await sendWeb(res, this.rpc.revision(toWebRequest(req)));
  }
}

/**
 * Every other address under /api is a call the screens make as a real HTTP request (GET /api/items, PATCH /api/users/2 ...). This class must be registered after the
 * controllers that own fixed addresses (/api/blob, /api/chat-file, /api/import), which are matched first.
 */
@Controller("api")
export class RestController {
  constructor(private readonly rpc: RpcService) {}

  @All("*path")
  async call(@Req() req: ExpressRequest, @Res() res: ExpressResponse) {
    await sendWeb(res, await this.rpc.handleRest(toWebRequest(req)));
  }
}

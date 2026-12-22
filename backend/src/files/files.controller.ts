import { Controller, Get, Param, Post, Put, Req, Res } from "@nestjs/common";
import type { Request as ExpressRequest, Response as ExpressResponse } from "express";
import { sendWeb, toWebRequest } from "../web";
import { GET as blobGet, PUT as blobPut } from "./blob";
import { GET as chatFileGet, PUT as chatFilePut } from "./chatFile";
import { POST as importPost } from "./import";

type Ctx = { params: Promise<{ id: string }> };
const withId = (id: string): Ctx => ({ params: Promise.resolve({ id }) });

/** Attachment images, chat files and the first-run import: the same routes and checks as before (the handlers sit beside this file). */
@Controller("api")
export class FilesController {
  @Get("blob/:id")
  async getBlob(@Param("id") id: string, @Req() req: ExpressRequest, @Res() res: ExpressResponse) {
    await sendWeb(res, await blobGet(toWebRequest(req), withId(id)));
  }

  @Put("blob/:id")
  async putBlob(@Param("id") id: string, @Req() req: ExpressRequest, @Res() res: ExpressResponse) {
    await sendWeb(res, await blobPut(toWebRequest(req), withId(id)));
  }

  @Get("chat-file/:id")
  async getChatFile(@Param("id") id: string, @Req() req: ExpressRequest, @Res() res: ExpressResponse) {
    await sendWeb(res, await chatFileGet(toWebRequest(req), withId(id)));
  }

  @Put("chat-file/:id")
  async putChatFile(@Param("id") id: string, @Req() req: ExpressRequest, @Res() res: ExpressResponse) {
    await sendWeb(res, await chatFilePut(toWebRequest(req), withId(id)));
  }

  @Post("import")
  async importData(@Req() req: ExpressRequest, @Res() res: ExpressResponse) {
    await sendWeb(res, await importPost(toWebRequest(req)));
  }
}

import { Module } from "@nestjs/common";

/**
 * Work Chat: one chat per POD and one per task, text, code, voice and files, replies, reactions, edits and deletes, typing and read marks. The calls are `messages.routes.ts`
 * (answered through /api/rpc); the chat files themselves travel through FilesModule (/api/chat-file).
 */
@Module({})
export class MessagesModule {}

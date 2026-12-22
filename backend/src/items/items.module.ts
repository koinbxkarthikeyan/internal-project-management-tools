import { Module } from "@nestjs/common";

/**
 * Tasks and Subtasks: list, create, change, status, hand over / reopen, hide, lead, and the comments and image attachments on them. The calls are `items.routes.ts` (answered through
 * /api/rpc); the rules (who may change what on a Subtask, status changes, activity and notifications) are in the `*.handlers.ts` files.
 */
@Module({})
export class ItemsModule {}

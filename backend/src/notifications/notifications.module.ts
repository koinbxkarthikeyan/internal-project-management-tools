import { Module } from "@nestjs/common";

/** Notifications: who is told about task changes, comments and chat, and the read marks. `notify` and `followers` in `notifications.handlers.ts` are how other modules raise them. */
@Module({})
export class NotificationsModule {}

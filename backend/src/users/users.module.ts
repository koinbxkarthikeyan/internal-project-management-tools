import { Module } from "@nestjs/common";

/**
 * Team Members: list, add, change, enable / disable and remove people. The calls themselves are `users.routes.ts` (answered through /api/rpc); `users.handlers.ts` also gives the
 * rest of the backend the one way to read a person (`userOut`) and the email and password rules.
 */
@Module({})
export class UsersModule {}

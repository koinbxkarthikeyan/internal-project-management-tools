import { Module } from "@nestjs/common";

/** The audit log of access changes, deletions and password resets. `recordAudit` in `audit.ts` is how the other modules write to it. */
@Module({})
export class AuditModule {}

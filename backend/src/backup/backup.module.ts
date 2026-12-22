import { Module } from "@nestjs/common";

/** Export, check and restore the whole database. The first-run import (/api/import, FilesModule) uses the same checks. */
@Module({})
export class BackupModule {}

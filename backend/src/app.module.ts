import { Module } from "@nestjs/common";
import { AuditModule } from "./audit/audit.module";
import { AuthModule } from "./auth/auth.module";
import { BackupModule } from "./backup/backup.module";
import { BulkModule } from "./bulk/bulk.module";
import { DirectoryModule } from "./directory/directory.module";
import { FilesModule } from "./files/files.module";
import { GuideModule } from "./guide/guide.module";
import { ItemsModule } from "./items/items.module";
import { MessagesModule } from "./messages/messages.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { RealtimeModule } from "./realtime/realtime.module";
import { RestModule } from "./rpc/rest.module";
import { RpcModule } from "./rpc/rpc.module";
import { SearchModule } from "./search/search.module";
import { SprintsModule } from "./sprints/sprints.module";
import { UsersModule } from "./users/users.module";
import { TimeTrackingModule } from "./timetracking/timetracking.module";
import { TimesheetsModule } from "./timesheets/timesheets.module";
import { WorkModule } from "./work/work.module";

@Module({
  imports: [AuthModule, UsersModule, SprintsModule, DirectoryModule, ItemsModule, WorkModule, TimesheetsModule, TimeTrackingModule, NotificationsModule, SearchModule, MessagesModule, BulkModule, AuditModule, BackupModule, RpcModule, FilesModule, GuideModule, RealtimeModule, RestModule],
})
export class AppModule {}

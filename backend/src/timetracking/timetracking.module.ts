import { Module, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { save } from "../lib/localApi/db";
import { runExclusive } from "../lib/server/store";
import { reconcileTimers } from "./timeTracking";

/**
 * Automatic time tracking: task timers follow statuses and the fixed daily schedule (`timeTracking.ts`); the calls are `timetracking.routes.ts` (answered through /api/rpc).
 * The schedule's start, break and 7 PM stop are applied by the server itself every 30 seconds (and before every request), so nobody has to open the app at 10 AM; each run is
 * idempotent and, after downtime, catches up with the moments missed.
 */
@Module({})
export class TimeTrackingModule implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  onModuleInit() {
    this.timer = setInterval(() => {
      runExclusive(async () => {
        if (reconcileTimers()) save();
      }).catch((err) => console.error("The time-tracking schedule could not be applied:", err));
    }, 30_000);
    this.timer.unref();
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }
}

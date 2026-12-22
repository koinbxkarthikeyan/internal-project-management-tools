"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { todayISO } from "@/features/backlog/utils";
import { getTimesheet } from "@/services/timesheetService";

/** From this hour on (local time), a working day without the person's update gets a warning. */
const REMIND_HOUR = 17;
const late = () => {
  const now = new Date();
  return now.getDay() !== 0 && now.getDay() !== 6 && now.getHours() >= REMIND_HOUR;
};

/** Every working day from 5 PM: a warning at the top of the Daily Timesheet while the person has not posted today's update. `version` changes when an update is added or removed. */
export default function EveningReminder({ version }: { version: number }) {
  const { user } = useAuth();
  const [isLate, setIsLate] = useState(late);
  const [posted, setPosted] = useState<boolean | null>(null);
  const userId = user?.id;

  useEffect(() => {
    const tick = setInterval(() => setIsLate(late()), 60_000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    if (!userId || !isLate) return;
    let live = true;
    const today = todayISO();
    getTimesheet({ from: today, to: today, userId }).then((d) => live && setPosted(d.entries.some((e) => e.userId === userId && e.date === today)), () => undefined);
    return () => {
      live = false;
    };
  }, [userId, isLate, version]);

  if (!isLate || posted !== false) return null;
  return (
    <p role="alert" className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
      It is past 5 PM and you have not posted today&apos;s work update yet. Please add it to the Daily Timesheet before you finish for the day.
    </p>
  );
}

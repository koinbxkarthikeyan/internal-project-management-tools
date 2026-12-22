import { create } from "zustand";
import { getDay, pauseOrResumeDay, type DaySummary } from "@/services/timeTrackingService";

/** The signed-in person's working day, shared by every place that shows it (the top bar has two buttons). The server keeps the truth; this reads it again every minute and after each action. */
type DayStore = {
  day: DaySummary | null;
  error: string;
  load: () => Promise<void>;
  act: (mode: "pause" | "resume" | "start" | "stop") => Promise<void>;
};

export const useDayStore = create<DayStore>((set) => ({
  day: null,
  error: "",
  load: async () => {
    try {
      set({ day: await getDay(), error: "" });
    } catch {
      /* keeps the last reading; the next poll tries again */
    }
  },
  act: async (mode) => {
    set({ day: await pauseOrResumeDay(mode), error: "" });
  },
}));

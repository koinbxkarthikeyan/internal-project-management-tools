"use client";

import { useEffect, useState } from "react";
import { MoonIcon, SunIcon } from "@/components/ui/icons";
import { useThemeStore } from "@/stores/themeStore";

/** The look that is on screen now: the saved choice, or (System Default) what the device gives. */
function useIsDark() {
  const preference = useThemeStore((s) => s.preference);
  const [system, setSystem] = useState(false);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const read = () => setSystem(media.matches);
    read();
    media.addEventListener("change", read);
    return () => media.removeEventListener("change", read);
  }, []);
  return preference === "dark" || (preference === "system" && system);
}

/**
 * The sidebar's theme button: one click switches between Light and Dark (no menu). It shows a sun in amber for light and a moon in soft blue for dark; hovering or focusing it
 * previews what a click will give (the icon turns into the other one and the button takes a faint tint of that colour, easing over about 0.3s, instantly with reduced motion).
 * With System Default chosen it shows the look the device gives and a click picks the opposite one; System Default itself is chosen in Settings. Hidden in the collapsed desktop rail (see globals.css).
 */
export default function ThemeMenu() {
  const dark = useIsDark();
  useEffect(() => useThemeStore.getState().start(), []);
  const next = dark ? "light" : "dark";
  const label = dark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      onClick={() => useThemeStore.getState().setPreference(next)}
      aria-label={label}
      title={label}
      className={`sb-theme group relative inline-flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg border border-border transition-colors duration-300 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-accent ${
        dark ? "hover:bg-amber-500/10 focus-visible:bg-amber-500/10" : "hover:bg-sky-500/10 focus-visible:bg-sky-500/10"
      }`}
    >
      {/* Current icon; on hover / focus it fades out while the one a click gives fades in. */}
      <span className={`theme-shake absolute transition-opacity duration-300 motion-reduce:transition-none group-hover:opacity-0 group-focus-visible:opacity-0 ${dark ? "text-sky-300" : "text-amber-500"}`}>
        {dark ? <MoonIcon width={18} height={18} /> : <SunIcon width={18} height={18} />}
      </span>
      <span className={`theme-shake absolute opacity-0 transition-opacity duration-300 motion-reduce:transition-none group-hover:opacity-100 group-focus-visible:opacity-100 ${dark ? "text-amber-500" : "text-sky-500"}`}>
        {dark ? <SunIcon width={18} height={18} /> : <MoonIcon width={18} height={18} />}
      </span>
    </button>
  );
}

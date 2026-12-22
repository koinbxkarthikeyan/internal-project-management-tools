"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

const COLUMN_MIN_PX = 240;
const RAIL_PX = 44;
const SETTLE_MS = 300; // longer than the sidebar's slide (200 ms)

/** How many of `count` columns can be open side by side in `width` px, leaving room for the one line of slim bars of the folded ones. At least one. */
function openThatFit(count: number, width: number) {
  for (let open = count; open > 1; open--) {
    const rails = count - open;
    if (open * COLUMN_MIN_PX + (open - 1) * 12 + (rails ? rails * RAIL_PX + (rails - 1) * 8 + 12 : 0) <= width) return open;
  }
  return 1;
}

/**
 * The status columns of a board that fold into slim vertical bars. How many are open follows the width of the board (`ref`) all the time: as many as fit side by side at a readable
 * width (at least one; all of them when there is room). When the board gets tight (the window or a panel resizes) the surplus folds by itself and opens again when there is room. `openFirst` is the order in which
 * statuses open by default. With `hasItems`, a status with nothing in it is always folded and its bar can't be opened (unless every status is empty). Opening a bar never folds another, but once as many are open as the screen has room for (`capacity`) opening one folds the one that has been open longest; the last open status can't be folded away (the first of `openFirst`
 * opens instead). A `pinned` status is never folded by itself (not by opening another, not by a tight board); only its own bar folds it.
 */
export function useStatusFold(ref: RefObject<HTMLElement | null>, titles: readonly string[], openFirst: readonly string[], hasItems?: (title: string) => boolean, hold = false, pinned?: string) {
  const count = titles.length;
  // How many fit side by side in the board's width right now (follows every resize, also when a panel or the sidebar takes or gives width).
  const [capacity, setCapacity] = useState(count);
  // While `hold` is true (a card is open, which folds the sidebar and so makes the board wider) the statuses stay as they are: opening a card must not unfold or fold other statuses.
  // After a resize (or when the card closes and the sidebar slides back) the new width is read only once it has stopped changing, so a status never opens for a moment while the sidebar
  // is still moving.
  const holding = useRef(hold);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const measure = useRef<(delay: number) => void>(() => {});
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let first = true;
    measure.current = (delay) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => !holding.current && setCapacity(openThatFit(count, el.clientWidth)), delay);
    };
    const ro = new ResizeObserver(() => {
      if (holding.current) return;
      measure.current(first ? 0 : SETTLE_MS);
      first = false;
    });
    ro.observe(el);
    return () => (ro.disconnect(), clearTimeout(timer.current));
  }, [ref, count]);
  useEffect(() => {
    holding.current = hold;
    if (!hold) measure.current(SETTLE_MS); // the card was closed: fit the board to its width once the sidebar has settled
  }, [hold]);
  const [picked, setPicked] = useState<string[] | null>(null);
  // A status with nothing in it stays folded and can't be opened (unless every status is empty, then none is held back).
  const anyItems = !hasItems || titles.some(hasItems);
  const empty = (title: string) => !!hasItems && anyItems && !hasItems(title);
  const ranked = titles.filter((t) => !empty(t)).sort((a, b) => Number(hasItems ? !hasItems(a) : 0) - Number(hasItems ? !hasItems(b) : 0) || openFirst.indexOf(a) - openFirst.indexOf(b));
  const room = Math.max(1, capacity);
  const wanted = (picked ?? ranked.slice(0, room)).filter((t) => !empty(t));
  // Tight board: more are open than fit, so the surplus folds by itself. The ones opened last stay; with no choice made, the first by rank stay. They open again when there is room.
  const fit = (list: string[], last: boolean) => (last ? list.slice(-room) : list.slice(0, room));
  const shown = wanted.length <= room ? wanted : !pinned || !wanted.includes(pinned) ? fit(wanted, !!picked) : [pinned, ...fit(wanted.filter((t) => t !== pinned), !!picked).slice(0, room - 1)].filter((t) => wanted.includes(t));
  const isFolded = (title: string) => !shown.includes(title);
  const toggle = (title: string) => {
    if (empty(title)) return;
    if (isFolded(title)) {
      // Make room for it by folding the one open longest, never the pinned one.
      const keep = shown.filter((t) => t === pinned);
      const others = shown.filter((t) => t !== pinned);
      const slots = Math.max(0, room - 1 - keep.length);
      return setPicked([...keep, ...others.slice(others.length - Math.min(slots, others.length)), title]);
    }
    const rest = shown.filter((t) => t !== title);
    setPicked(rest.length ? rest : [openFirst.find((t) => titles.includes(t) && !empty(t)) ?? title]);
  };
  return { isFolded, toggle, isEmpty: empty };
}

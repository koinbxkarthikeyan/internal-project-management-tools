// The columns share the width evenly (each grows with the list), Title and Owner a little more, so the gaps between them are equal at every width, as in the Sprint plan table; the
// minimums keep every column readable. The grid applies when the list itself is 56rem wide (a container query, not the screen's width): in a narrower list each row is a card.
export const ROW_GRID =
  "@4xl:grid @4xl:grid-cols-[minmax(7rem,2.4fr)_minmax(6rem,1fr)_minmax(4.75rem,1fr)_minmax(5.5rem,1fr)_minmax(5rem,1fr)_minmax(5.5rem,1.2fr)_minmax(4.5rem,1fr)_minmax(5.25rem,1fr)_3.5rem] @4xl:items-center @4xl:gap-2";

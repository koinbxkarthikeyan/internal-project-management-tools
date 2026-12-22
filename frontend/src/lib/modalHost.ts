/**
 * Where a floating panel (a menu, a tooltip, a small form) is drawn: inside the open modal dialog when there is one, otherwise the page. A modal <dialog> hides everything outside it,
 * so a panel placed in document.body would open behind it, unseen.
 */
export function modalHost(): HTMLElement {
  const dialogs = [...document.querySelectorAll("dialog[open]")].filter((d) => d.matches(":modal"));
  return (dialogs.pop() as HTMLElement | undefined) ?? document.body;
}

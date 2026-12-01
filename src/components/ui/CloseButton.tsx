import { CloseIcon } from "./icons";

/**
 * The × that closes a panel, popup or sheet (instead of the word "Close"). On hover or focus the × turns a quarter turn and goes red (the shared rule in globals.css for buttons labelled
 * "Close…"); pressed, it shrinks a little. The label is kept for screen readers and the tooltip.
 */
export default function CloseButton({ onClick, label = "Close", className = "" }: { onClick: () => void; label?: string; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition-[background-color,color,transform] duration-150 hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent active:scale-90 ${className}`}
    >
      <CloseIcon width={18} height={18} className="transition-[transform,color] duration-200" />
    </button>
  );
}

"use client";

import { useRouter } from "next/navigation";
import ActionsMenu from "@/components/ui/ActionsMenu";
import { EyeIcon, EyeOffIcon, ListIcon, TrashIcon } from "@/components/ui/icons";
import type { BacklogItemData } from "@/types/backlog";
import { itemHref } from "../hierarchyHref";

type RowActionsMenuProps = {
  item: BacklogItemData;
  onToggleHidden: () => void;
  onDelete: () => void;
};

/** Row menu for a backlog item: Open (its Subtasks and Tickets) and Hide in the Visible tab (a row click opens Edit); Unhide and Delete in the Hidden tab. */
export default function RowActionsMenu({ item, onToggleHidden, onDelete }: RowActionsMenuProps) {
  const router = useRouter();
  const HideIcon = item.hidden ? EyeIcon : EyeOffIcon;
  return (
    <ActionsMenu
      label={`Actions for ${item.title}`}
      actions={[
        ...(!item.hidden ? [{ key: "open", label: "Open Subtasks", icon: <ListIcon />, onSelect: () => router.push(itemHref(item)) }] : []),
        { key: "hide", label: item.hidden ? "Unhide" : "Hide", icon: <HideIcon />, onSelect: onToggleHidden },
        ...(item.hidden ? [{ key: "delete", label: "Delete", icon: <TrashIcon />, onSelect: onDelete, danger: true }] : []),
      ]}
    />
  );
}

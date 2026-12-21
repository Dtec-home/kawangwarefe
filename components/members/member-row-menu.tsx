"use client";

/**
 * The "⋯" menu on a member row (F3 UX): Merge… (admins and treasurers; opens
 * the merge page with this member's number as the record to keep), Family…
 * (admins and treasurers; parents and children, ADR-0026), then
 * Activate/Deactivate (admin or pastor) and Delete (admin). An action whose
 * handler is omitted is not offered; with nothing to offer there is no menu
 * (MP-11 F.12b).
 */

import Link from "next/link";
import { Baby, GitMerge, MoreHorizontal, Trash2, UserCheck, UserX } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface RowMember {
  id: string;
  fullName: string;
  phoneNumber: string | null;
  isActive: boolean;
}

interface MemberRowMenuProps<M extends RowMember> {
  member: M;
  canMerge: boolean;
  /** Omitted for roles the backend refuses (createMember/updateMember rule). */
  onToggleStatus?: (member: M) => void;
  /** Omitted unless the user is an admin (deleteMember). */
  onDelete?: (member: M) => void;
  /** Opens the member's parents-and-children dialog; omitted when not allowed. */
  onFamily?: (member: M) => void;
  /** Wider trigger for the mobile card layout. */
  variant?: "ghost" | "outline";
}

export function MemberRowMenu<M extends RowMember>({
  member, canMerge, onToggleStatus, onDelete, onFamily, variant = "ghost",
}: MemberRowMenuProps<M>) {
  if (!canMerge && !onFamily && !onToggleStatus && !onDelete) return null;
  const mergeHref = `/admin/members/merge${member.phoneNumber ? `?keep=${encodeURIComponent(member.phoneNumber)}` : ""}`;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant={variant} aria-label={`More actions for ${member.fullName}`} title="More actions">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {canMerge && (
          <>
            <DropdownMenuItem asChild>
              <Link href={mergeHref}>
                <GitMerge className="h-4 w-4 mr-2" /> Merge…
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        {onFamily && (
          <DropdownMenuItem onSelect={() => onFamily(member)}>
            <Baby className="h-4 w-4 mr-2" /> Family…
          </DropdownMenuItem>
        )}
        {onToggleStatus && (
          <DropdownMenuItem onSelect={() => onToggleStatus(member)}>
            {member.isActive ? (
              <><UserX className="h-4 w-4 mr-2 text-warning" />Deactivate</>
            ) : (
              <><UserCheck className="h-4 w-4 mr-2 text-success" />Activate</>
            )}
          </DropdownMenuItem>
        )}
        {onDelete && (
          <DropdownMenuItem onSelect={() => onDelete(member)} className="text-destructive focus:text-destructive">
            <Trash2 className="h-4 w-4 mr-2" />Delete
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

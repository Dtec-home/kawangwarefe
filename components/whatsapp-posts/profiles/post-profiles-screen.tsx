/**
 * /admin/whatsapp-profiles — every WhatsApp post profile the caller may see
 * (S6, ADR-0020, US-6.1): daily-totals and long-list profiles, who owns each,
 * when it posts, where to, and how many campaigns use it. Admins create church
 * profiles and choose the church defaults; department admins create profiles
 * for their own departments. A profile in use or a church default cannot be
 * deleted (the server says why).
 */

"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@apollo/client/react";
import { MessageCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Empty } from "@/components/ui/empty";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CREATE_POST_PROFILE,
  DELETE_POST_PROFILE,
  GET_POST_BLOCKS,
  GET_POST_PROFILES,
  UPDATE_POST_PROFILE,
  type CreatePostProfileData,
  type DeletePostProfileData,
  type PostBlocksData,
  type PostProfile,
  type PostProfileKind,
  type PostProfilesData,
  type UpdatePostProfileData,
} from "@/lib/graphql/post-profiles";
import { useUserRole } from "@/lib/hooks/use-user-role";
import { KIND_LABELS, newDraft, ownerLabel, toDraft, toProfileInput, type ProfileDraft } from "@/lib/whatsapp-posts/profiles";
import { scheduleSummary } from "@/lib/whatsapp-posts/schedule";

import { PostProfileEditor, type OwnerOption } from "./post-profile-editor";

interface Editing {
  id: string | null;
  draft: ProfileDraft;
  wasDefault: boolean;
}

export function PostProfilesScreen() {
  const { isAdmin, adminCategories } = useUserRole();
  const { data, loading, error, refetch } = useQuery<PostProfilesData>(GET_POST_PROFILES, {
    fetchPolicy: "cache-and-network",
  });
  const { data: blocksData } = useQuery<PostBlocksData>(GET_POST_BLOCKS);
  const [createProfile] = useMutation<CreatePostProfileData>(CREATE_POST_PROFILE);
  const [updateProfile] = useMutation<UpdatePostProfileData>(UPDATE_POST_PROFILE);
  const [deleteProfile] = useMutation<DeletePostProfileData>(DELETE_POST_PROFILE);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [deleting, setDeleting] = useState<PostProfile | null>(null);

  // A refresh after a change; it may be cut short when the page closes (Apollo rejects with AbortError).
  const reload = () => { refetch().catch(() => undefined); };
  const blocks = blocksData?.whatsappPostBlocks ?? [];
  const owners: OwnerOption[] = [
    ...(isAdmin ? [{ id: null, label: "Church" }] : []),
    ...adminCategories.map((c) => ({ id: String(c.id), label: `${c.name} department` })),
  ];
  const profiles = data?.whatsappPostProfiles ?? [];

  const startNew = (kind: PostProfileKind) =>
    setEditing({ id: null, draft: newDraft(kind, blocks, owners[0]?.id ?? null), wasDefault: false });

  const save = async () => {
    if (!editing) return { success: false, message: "Nothing to save." };
    const input = toProfileInput(editing.draft, { create: editing.id === null });
    const result = editing.id === null
      ? (await createProfile({ variables: { input } })).data?.createWhatsappPostProfile
      : (await updateProfile({ variables: { id: editing.id, input } })).data?.updateWhatsappPostProfile;
    if (!result) return { success: false, message: "The server did not answer. Try again." };
    if (result.success) {
      toast.success(result.message);
      setEditing(null);
      reload();
    }
    return result;
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    const result = (await deleteProfile({ variables: { id: deleting.id } })).data?.deleteWhatsappPostProfile;
    setDeleting(null);
    if (result?.success) {
      toast.success(result.message);
      reload();
    } else {
      toast.error(result?.message ?? "The profile could not be deleted.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="WhatsApp post profiles"
        description="Reusable set-ups for the daily totals post and the long list. Each campaign picks one of each, and switches tagging on or off, on its WhatsApp posts tab."
        actions={owners.length > 0 ? (
          <>
            <Button variant="outline" onClick={() => startNew("totals")}><Plus className="size-4" />Totals profile</Button>
            <Button onClick={() => startNew("list")}><Plus className="size-4" />Long-list profile</Button>
          </>
        ) : null}
      />

      {loading && !data ? <Skeleton className="h-64 w-full" /> : error ? (
        <Empty icon={MessageCircle} title="Profiles could not be loaded" description={error.message} />
      ) : (
        (["totals", "list"] as PostProfileKind[]).map((kind) => {
          const ofKind = profiles.filter((p) => p.kind === kind);
          return (
            <Card key={kind}>
              <CardHeader>
                <CardTitle>{KIND_LABELS[kind]}</CardTitle>
                <CardDescription>
                  {kind === "totals" ? "Today's total, posted to the group on a schedule."
                    : "Every giver and amount, posted to the group on a schedule (split into parts when long)."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {ofKind.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No profiles yet.</p>
                ) : (
                  <ul className="divide-y" aria-label={`${KIND_LABELS[kind]} profiles`}>
                    {ofKind.map((p) => (
                      <li key={p.id} className="flex flex-wrap items-center gap-3 py-3" data-testid="post-profile-row">
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-2 font-medium">
                            {p.name}
                            {p.isChurchDefault && <Badge>Church default</Badge>}
                            <Badge variant="outline">{ownerLabel(p)}</Badge>
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {scheduleSummary(toDraft(p, blocks).settings)}
                            {" · "}{p.groupId ? `Group ${p.groupId}` : "The campaign's own group"}
                            {" · "}Used by {p.usedByCampaigns} campaign{p.usedByCampaigns === 1 ? "" : "s"}
                          </p>
                        </div>
                        {p.canEdit && (
                          <div className="flex gap-1">
                            <Button variant="ghost" size="sm" aria-label={`Edit ${p.name}`}
                              onClick={() => setEditing({ id: p.id, draft: toDraft(p, blocks), wasDefault: p.isChurchDefault })}>
                              <Pencil className="size-4" />Edit
                            </Button>
                            {!p.isChurchDefault && (
                              <Button variant="ghost" size="sm" aria-label={`Delete ${p.name}`} onClick={() => setDeleting(p)}>
                                <Trash2 className="size-4" />Delete
                              </Button>
                            )}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          );
        })
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => { if (!open) setEditing(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Edit post profile" : "New post profile"}</DialogTitle>
            <DialogDescription>Campaigns using this profile follow every change you save.</DialogDescription>
          </DialogHeader>
          {editing && (
            <PostProfileEditor value={editing.draft} creating={editing.id === null} owners={owners}
              canSetDefault={isAdmin && !editing.wasDefault}
              onChange={(draft) => setEditing({ ...editing, draft })} onSave={save} onCancel={() => setEditing(null)} />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => { if (!open) setDeleting(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleting?.name}?</AlertDialogTitle>
            <AlertDialogDescription>A profile still used by a campaign cannot be deleted.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmDelete()}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

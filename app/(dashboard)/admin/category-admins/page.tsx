/**
 * Category Admins Management Page
 *
 * Allows assigning and managing admin roles for specific contribution categories
 */

"use client";

import { useState } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { GET_CONTRIBUTION_CATEGORIES } from "@/lib/graphql/queries";
import { GET_MEMBERS_LIST } from "@/lib/graphql/admin-queries";
import {
  GET_CATEGORY_ADMINS,
  ASSIGN_CATEGORY_ADMIN,
  REMOVE_CATEGORY_ADMIN,
} from "@/lib/graphql/category-admin-queries";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Empty } from "@/components/ui/empty";
import { PageHeader } from "@/components/ui/page-header";
import { RoleBadge } from "@/components/ui/status-badge";
import { AdminLayout } from "@/components/layouts/admin-layout";
import { AdminProtectedRoute } from "@/components/auth/admin-protected-route";
import { ReplayTourButton } from "@/components/help/ReplayTourButton";
import { useTour } from "@/hooks/use-tour";
import { ADMIN_CATEGORY_ADMINS_TOUR_CONFIG } from "@/lib/tours/configs/admin-category-admins";
import {
  Shield,
  UserPlus,
  Trash2,
  Search,
  Users,
  FolderKey,
} from "lucide-react";
import { toast } from "sonner";
import {
  EMPTY_PROFILE_DRAFT,
  EditLeaderProfileDialog,
  EditProfileButton,
  LeaderProfileFields,
  LeaderProfileStatus,
  draftHasProfile,
  profileFromDraft,
  type LeaderProfile,
  type LeaderProfileDraft,
} from "@/components/category-admins/leader-profile";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { ErrorState } from "@/components/ui/error-state";

interface Category {
  id: string;
  name: string;
  code: string;
  description: string;
  isActive: boolean;
}

interface Member {
  id: string;
  fullName: string;
  phoneNumber: string;
  memberNumber: string | null;
  email: string | null;
}

interface CategoryAdmin {
  id: string;
  member: Member;
  category: Category;
  assignedBy: {
    id: string;
    fullName: string;
  } | null;
  assignedAt: string;
  isActive: boolean;
  /** R3: the leader profile carried by this assignment, if any. */
  profile?: LeaderProfile | null;
}

interface CategoriesData {
  contributionCategories: Category[];
}

interface MembersData {
  membersList: {
    items: Member[];
    total: number;
    hasMore: boolean;
  };
}

interface CategoryAdminsData {
  categoryAdmins: CategoryAdmin[];
}

interface AssignCategoryAdminResult {
  assignCategoryAdmin: {
    success: boolean;
    message: string;
    categoryAdmin?: CategoryAdmin;
  };
}

interface RemoveCategoryAdminResult {
  removeCategoryAdmin: {
    success: boolean;
    message: string;
  };
}

function CategoryAdminsPageContent() {
  const { confirm: askConfirm, ConfirmDialog } = useConfirmDialog();
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedMember, setSelectedMember] = useState<string>("");
  const [assignCategory, setAssignCategory] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [profileDraft, setProfileDraft] = useState<LeaderProfileDraft>(EMPTY_PROFILE_DRAFT);
  const [editingProfile, setEditingProfile] = useState<CategoryAdmin | null>(null);

  const { start: startTour, isReady: isTourReady } = useTour({
    tourKey: "admin_category_admins_v1",
    steps: ADMIN_CATEGORY_ADMINS_TOUR_CONFIG.steps || [],
    autoStart: true,
  });

  // Fetch categories
  const { data: categoriesData } = useQuery<CategoriesData>(
    GET_CONTRIBUTION_CATEGORIES
  );

  // Fetch members for assignment
  const { data: membersData } = useQuery<MembersData>(GET_MEMBERS_LIST, {
    variables: {
      search: searchTerm || null,
      isActive: true,
      limit: 50,
      offset: 0,
    },
  });

  // Fetch category admins
  const {
    data: adminsData,
    loading,
    error,
    refetch,
  } = useQuery<CategoryAdminsData>(GET_CATEGORY_ADMINS, {
    variables: {
      categoryId: selectedCategory === "all" ? null : selectedCategory,
    },
  });

  // Assign admin mutation
  const [assignAdmin, { loading: assigning }] =
    useMutation<AssignCategoryAdminResult>(ASSIGN_CATEGORY_ADMIN, {
      onCompleted: (data) => {
        if (data.assignCategoryAdmin.success) {
          toast.success(data.assignCategoryAdmin.message);
          setSelectedMember("");
          setAssignCategory("");
          setProfileDraft(EMPTY_PROFILE_DRAFT);
          refetch();
        } else {
          toast.error(data.assignCategoryAdmin.message);
        }
      },
      onError: (error) => {
        toast.error(error.message || "Failed to assign department admin");
      },
    });

  // Remove admin mutation
  const [removeAdmin, { loading: removing }] =
    useMutation<RemoveCategoryAdminResult>(REMOVE_CATEGORY_ADMIN, {
      onCompleted: (data) => {
        if (data.removeCategoryAdmin.success) {
          toast.success(data.removeCategoryAdmin.message);
          refetch();
        } else {
          toast.error(data.removeCategoryAdmin.message);
        }
      },
      onError: (error) => {
        toast.error(error.message || "Failed to remove department admin");
      },
    });

  const categories = categoriesData?.contributionCategories || [];
  const members = membersData?.membersList.items || [];
  const categoryAdmins = adminsData?.categoryAdmins || [];

  const handleAssignAdmin = () => {
    if (!selectedMember || !assignCategory) {
      toast.error("Please select both a member and a department");
      return;
    }

    assignAdmin({
      variables: {
        memberId: selectedMember,
        categoryId: assignCategory,
        // R3: the leader profile travels with the assignment (none if left blank).
        profile: draftHasProfile(profileDraft) ? profileFromDraft(profileDraft) : null,
      },
    });
  };

  const handleRemoveAdmin = async (categoryAdminId: string) => {
    const ok = await askConfirm({
      title: "Remove this department admin role?",
      description: "They lose access to this department's admin pages. You can add them again later.",
      confirmText: "Remove",
      destructive: true,
    });
    if (!ok) return;
    removeAdmin({
      variables: {
        categoryAdminId,
      },
    });
  };

  // Group admins by category for display
  const adminsByCategory = categoryAdmins.reduce(
    (acc, admin) => {
      const categoryId = admin.category.id;
      if (!acc[categoryId]) {
        acc[categoryId] = {
          category: admin.category,
          admins: [],
        };
      }
      acc[categoryId].admins.push(admin);
      return acc;
    },
    {} as Record<string, { category: Category; admins: CategoryAdmin[] }>
  );

  return (
    <AdminLayout>
      <ConfirmDialog />
      <div className="space-y-6">
        {/* Page Header */}
        <div data-tour="category-admins-header">
          <PageHeader
            title="Department Admins"
            description="Assign members as administrators for specific contribution departments"
            actions={<ReplayTourButton onClick={() => startTour()} disabled={!isTourReady} />}
          />
        </div>

        {/* Statistics */}
        <div className="grid md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Total Departments
              </CardTitle>
              <FolderKey className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{categories.length}</div>
              <p className="text-xs text-muted-foreground">
                Active contribution departments
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Department Admins
              </CardTitle>
              <Shield className="h-4 w-4 text-info" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-info">
                {categoryAdmins.length}
              </div>
              <p className="text-xs text-muted-foreground">
                Total admin assignments
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Departments with Admins
              </CardTitle>
              <Users className="h-4 w-4 text-success" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-success">
                {Object.keys(adminsByCategory).length}
              </div>
              <p className="text-xs text-muted-foreground">
                Departments with assigned admins
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Assign New Department Admin */}
        <Card data-tour="category-admins-assign">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5" />
              Assign Department Admin
            </CardTitle>
            <CardDescription>
              Grant a member admin privileges for a specific contribution
              department
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-3 gap-4">
              {/* Member Search/Select */}
              <div className="space-y-2">
                <Label htmlFor="member-search">Search Member</Label>
                <div className="relative">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="member-search"
                    placeholder="Search by name or phone..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-8"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="member-select">Select Member</Label>
                <Select value={selectedMember} onValueChange={setSelectedMember}>
                  <SelectTrigger id="member-select">
                    <SelectValue placeholder="Choose a member" />
                  </SelectTrigger>
                  <SelectContent>
                    {members.map((member) => (
                      <SelectItem key={member.id} value={member.id}>
                        {member.fullName} ({member.phoneNumber})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Department Select */}
              <div className="space-y-2">
                <Label htmlFor="category-select">Select Department</Label>
                <Select value={assignCategory} onValueChange={setAssignCategory}>
                  <SelectTrigger id="category-select">
                    <SelectValue placeholder="Choose a department" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <fieldset className="mt-6 space-y-3 rounded-md border p-4" aria-labelledby="leader-profile-legend">
              <legend id="leader-profile-legend" className="px-1 text-sm font-medium">
                Leader profile
              </legend>
              <p className="text-xs text-muted-foreground">
                Optional. Shown on the website Leaders page and in the yearly department report. Name and phone come
                from the member.
              </p>
              <LeaderProfileFields idPrefix="assign-profile" value={profileDraft} onChange={setProfileDraft} />
            </fieldset>

            <div className="flex justify-end mt-4">
              <Button
                onClick={handleAssignAdmin}
                disabled={assigning || !selectedMember || !assignCategory}
              >
                {assigning ? (
                  "Assigning..."
                ) : (
                  <>
                    <UserPlus className="h-4 w-4 mr-2" />
                    Assign Admin
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Filter by Department */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Search className="h-5 w-5" />
              Filter Department Admins
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="max-w-sm">
              <Label htmlFor="filter-category">Filter by Department</Label>
              <Select
                value={selectedCategory}
                onValueChange={setSelectedCategory}
              >
                <SelectTrigger id="filter-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Departments</SelectItem>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Department Admins List */}
        <Card data-tour="category-admins-list">
          <CardHeader>
            <CardTitle>Current Department Admins</CardTitle>
            <CardDescription>
              {categoryAdmins.length} admin assignment
              {categoryAdmins.length !== 1 ? "s" : ""} found
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading && (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-16 w-full rounded-lg" />
                ))}
              </div>
            )}

            {error && (
              <ErrorState title="We couldn't load this page" onRetry={() => refetch()} />
            )}

            {!loading && !error && categoryAdmins.length === 0 && (
              <Empty
                icon={Shield}
                title="No department admins yet"
                description="Assign a member as an administrator for a contribution department above."
              />
            )}

            {!loading && !error && categoryAdmins.length > 0 && (
              <div className="space-y-6">
                {Object.values(adminsByCategory).map(({ category, admins }) => (
                  <div key={category.id} className="border border-border rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-4">
                      <FolderKey className="h-5 w-5 text-info" />
                      <h3 className="font-semibold text-lg">{category.name}</h3>
                      <span className="text-sm text-muted-foreground">
                        ({category.code})
                      </span>
                      <RoleBadge tone="info" className="ml-auto">
                        {admins.length} admin{admins.length !== 1 ? "s" : ""}
                      </RoleBadge>
                    </div>
                    {category.description && (
                      <p className="text-sm text-muted-foreground mb-4">
                        {category.description}
                      </p>
                    )}
                    {/* Mobile card view */}
                    <div className="space-y-3 md:hidden">
                      {admins.map((admin) => (
                        <div key={admin.id} data-admin-id={admin.id} className="border border-border rounded-lg p-3 space-y-2">
                          <div className="flex items-start justify-between">
                            <div>
                              <div className="font-medium">{admin.member.fullName}</div>
                              <div className="text-sm font-mono text-muted-foreground">{admin.member.phoneNumber}</div>
                              <LeaderProfileStatus profile={admin.profile} />
                            </div>
                            <div className="flex items-center">
                            <EditProfileButton memberName={admin.member.fullName} onClick={() => setEditingProfile(admin)} />
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive hover:bg-destructive/12"
                              onClick={() => handleRemoveAdmin(admin.id)}
                              aria-label={`Remove ${admin.member.fullName}`}
                              disabled={removing}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                            </div>
                          </div>
                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>{admin.member.memberNumber ? `#${admin.member.memberNumber}` : 'No member #'}</span>
                            <span>By {admin.assignedBy?.fullName || "System"}</span>
                          </div>
                          <div className="text-xs text-muted-foreground">
                            Assigned {new Date(admin.assignedAt).toLocaleDateString("en-GB", {
                              day: "2-digit", month: "short", year: "numeric",
                            })}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop table view */}
                    <div className="overflow-x-auto hidden md:block">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b">
                            <th className="text-left p-2 font-medium">
                              Admin Name
                            </th>
                            <th className="text-left p-2 font-medium">
                              Leader profile
                            </th>
                            <th className="text-left p-2 font-medium">
                              Phone Number
                            </th>
                            <th className="text-left p-2 font-medium">
                              Member #
                            </th>
                            <th className="text-left p-2 font-medium">
                              Assigned By
                            </th>
                            <th className="text-left p-2 font-medium">
                              Assigned On
                            </th>
                            <th className="text-center p-2 font-medium">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {admins.map((admin) => (
                            <tr
                              key={admin.id}
                              data-admin-id={admin.id}
                              className="border-b hover:bg-muted/60"
                            >
                              <td className="p-2">
                                <div className="font-medium">
                                  {admin.member.fullName}
                                </div>
                                {admin.member.email && (
                                  <div className="text-xs text-muted-foreground">
                                    {admin.member.email}
                                  </div>
                                )}
                              </td>
                              <td className="p-2">
                                <LeaderProfileStatus profile={admin.profile} />
                              </td>
                              <td className="p-2 font-mono text-sm">
                                {admin.member.phoneNumber}
                              </td>
                              <td className="p-2 font-mono text-sm">
                                {admin.member.memberNumber || "-"}
                              </td>
                              <td className="p-2 text-sm">
                                {admin.assignedBy?.fullName || "System"}
                              </td>
                              <td className="p-2 text-sm">
                                {new Date(admin.assignedAt).toLocaleDateString(
                                  "en-GB",
                                  {
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric",
                                  }
                                )}
                              </td>
                              <td className="p-2 text-center whitespace-nowrap">
                                <EditProfileButton memberName={admin.member.fullName} onClick={() => setEditingProfile(admin)} />
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-destructive hover:text-destructive hover:bg-destructive/12"
                                  onClick={() => handleRemoveAdmin(admin.id)}
                                  aria-label={`Remove ${admin.member.fullName}`}
                                  disabled={removing}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {editingProfile ? (
        <EditLeaderProfileDialog
          key={editingProfile.id}
          open
          onOpenChange={(open) => {
            if (!open) setEditingProfile(null);
          }}
          categoryAdminId={editingProfile.id}
          memberName={editingProfile.member.fullName}
          departmentName={editingProfile.category.name}
          profile={editingProfile.profile}
          onSaved={() => refetch()}
        />
      ) : null}
    </AdminLayout>
  );
}

export default function CategoryAdminsPage() {
  return (
    <AdminProtectedRoute requiredAccess="staff">
      <CategoryAdminsPageContent />
    </AdminProtectedRoute>
  );
}

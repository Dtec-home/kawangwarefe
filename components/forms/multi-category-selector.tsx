/**
 * Multi-Category Selector Component
 * Manages multiple category-amount rows with add/remove functionality
 */

"use client";

import type { ChildSplit } from "@/lib/family-giving/split";
import React from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CategoryAmountRow } from "./category-amount-row";
import { useQuery } from "@apollo/client/react";
import { GET_GIVING_CATEGORIES } from "@/lib/graphql/queries";

interface Category {
  id: string;
  name: string;
  code: string;
  description: string;
  routingMode?: "TOP_LEVEL" | "AUTO_MEMBER_GROUP" | "REQUIRES_PURPOSE" | "OPTIONAL_DETAILS";
  tracksMemberIdentifier?: boolean;
  identifierLabel?: string;
  identifierFormat?: string;
}

interface GetCategoriesData {
  contributionCategories: Category[];
}

export interface CategoryAmount {
  categoryId: string;
  amount: string;
  purposeId?: string;
  memberIdentifier?: string;
  /** Fundraising campaign this line is given towards (manual entry only). */
  campaignId?: string;
  /** Campaign champion code the gift came through. */
  championCode?: string;
  /** Giving for children (ADR-0026): how this line is shared between the giver's children. */
  childSplit?: ChildSplit;
}

interface MultiCategorySelectorProps {
  contributions: CategoryAmount[];
  onChange: (contributions: CategoryAmount[]) => void;
  errors?: Array<{ categoryId?: string; amount?: string; purposeId?: string; memberIdentifier?: string }>;
  maxCategories?: number;
  phoneNumber?: string;
  /** Whose money this is (see CategoryAmountRow) */
  giver?: "self" | "other";
}

export function MultiCategorySelector({
  contributions,
  onChange,
  errors = [],
  maxCategories = 10,
  phoneNumber,
  giver = "self",
}: MultiCategorySelectorProps) {
  const { data, loading } = useQuery<GetCategoriesData>(
    GET_GIVING_CATEGORIES
  );

  const allCategories = data?.contributionCategories || [];

  // Keep all departments available per row to allow multi-purpose entries
  // within the same department.
  const getAvailableCategories = () => allCategories;

  const handleChange = (
    index: number,
    field: "categoryId" | "amount" | "purposeId" | "memberIdentifier",
    value: string
  ) => {
    const updated = [...contributions];
    updated[index] = { ...updated[index], [field]: value };

    // Reset purpose and identifier if department changes.
    if (field === "categoryId") {
      updated[index].purposeId = "";
      updated[index].memberIdentifier = "";
    }

    onChange(updated);
  };

  const handleRemove = (index: number) => {
    const updated = contributions.filter((_, i) => i !== index);
    onChange(updated);
  };

  const handleAdd = () => {
    if (contributions.length < maxCategories) {
      onChange([...contributions, { categoryId: "", amount: "", purposeId: "" }]);
    }
  };

  const canAddMore =
    contributions.length < maxCategories;

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 w-full rounded-lg" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {contributions.map((contribution, index) => (
          <CategoryAmountRow
            key={index}
            index={index}
            value={contribution}
            onChange={handleChange}
            onRemove={handleRemove}
            availableCategories={getAvailableCategories()}
            selectedCategory={allCategories.find((c) => c.id === contribution.categoryId)}
            canRemove={contributions.length > 1}
            errors={errors && errors[index] ? errors[index] : undefined}
            phoneNumber={phoneNumber}
            giver={giver}
          />
        ))}
      </div>

      {canAddMore && (
        <Button
          type="button"
          variant="outline"
          onClick={handleAdd}
          className="w-full border-dashed border-2 border-primary/40 text-primary hover:bg-primary/5 hover:text-primary"
        >
          <Plus className="mr-2 h-4 w-4" />
          Add another fund
        </Button>
      )}

      {contributions.length >= maxCategories && (
        <p className="text-xs text-muted-foreground text-center">
          Maximum {maxCategories} departments reached
        </p>
      )}
    </div>
  );
}

"use client";

import { Select } from "@/components/ui/Select";
import { COPY } from "@/lib/copy";

export type SortSelectProps = {
  formId: string;
  value: string;
  options: { value: string; label: string }[];
};

// 排序下拉：換了就送出（page 自然回 1）；沒有 JavaScript 時按「搜尋」送出
export function SortSelect({ formId, value, options }: SortSelectProps) {
  return (
    <Select
      form={formId}
      id="search-sort"
      name="sort"
      label={COPY.search.sortLabel}
      hideLabel
      defaultValue={value}
      options={options}
      className="w-36"
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
    />
  );
}

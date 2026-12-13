import type {
  BillDiscussionItem,
  BillDiscussionSpeakerRole,
  BillStanceGranularity,
  MemberStance,
} from "../types";

export type MemberStanceBucketKey = "for" | "against" | "other";

export type MemberStanceGroup = {
  key: MemberStanceBucketKey;
  label: string;
  items: MemberStance[];
};

export type BillDiscussionSessionGroup = {
  sessionLabel: string;
  meetingDate: string | null;
  items: BillDiscussionItem[];
};

/**
 * 後方互換の `showFactionStances` と新しい `stanceGranularity` から実効粒度を決定する。
 * - `stanceGranularity` が "member" または "none" の場合はそのまま優先
 * - `stanceGranularity` が "faction" かつ `showFactionStances === false` の場合は "none"
 */
export function resolveBillStanceGranularity(params: {
  showFactionStances: boolean;
  stanceGranularity: BillStanceGranularity;
}): BillStanceGranularity {
  if (params.stanceGranularity === "none") return "none";
  if (params.stanceGranularity === "member") return "member";
  return params.showFactionStances ? "faction" : "none";
}

export function classifyStanceBucket(
  stance: MemberStance["stance"]
): MemberStanceBucketKey {
  switch (stance) {
    case "for":
    case "conditional_for":
      return "for";
    case "against":
    case "conditional_against":
      return "against";
    default:
      return "other";
  }
}

export function groupMemberStancesByBucket(
  stances: MemberStance[]
): MemberStanceGroup[] {
  const buckets: Record<MemberStanceBucketKey, MemberStance[]> = {
    for: [],
    against: [],
    other: [],
  };

  for (const item of stances) {
    buckets[classifyStanceBucket(item.stance)].push(item);
  }

  const ordered: Array<{ key: MemberStanceBucketKey; label: string }> = [
    { key: "for", label: "賛成" },
    { key: "against", label: "反対" },
    { key: "other", label: "その他・保留" },
  ];

  return ordered
    .filter((entry) => buckets[entry.key].length > 0)
    .map((entry) => ({
      key: entry.key,
      label: entry.label,
      items: buckets[entry.key],
    }));
}

export function normalizeSpeakerRole(role: string): BillDiscussionSpeakerRole {
  if (
    role === "member" ||
    role === "executive" ||
    role === "chair" ||
    role === "other"
  ) {
    return role;
  }
  return "other";
}

export function groupDiscussionsBySession(
  discussions: BillDiscussionItem[]
): BillDiscussionSessionGroup[] {
  const sorted = [...discussions].sort((a, b) => a.sortOrder - b.sortOrder);
  const groups: BillDiscussionSessionGroup[] = [];
  const indexByLabel = new Map<string, number>();

  for (const item of sorted) {
    const existingIndex = indexByLabel.get(item.sessionLabel);
    if (existingIndex === undefined) {
      indexByLabel.set(item.sessionLabel, groups.length);
      groups.push({
        sessionLabel: item.sessionLabel,
        meetingDate: item.meetingDate,
        items: [item],
      });
    } else {
      const target = groups[existingIndex];
      target.items.push(item);
      if (!target.meetingDate && item.meetingDate) {
        target.meetingDate = item.meetingDate;
      }
    }
  }

  return groups;
}

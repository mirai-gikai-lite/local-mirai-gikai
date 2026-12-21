import type { Database } from "@mirai-gikai/supabase";

// Database types
type BillRow = Database["public"]["Tables"]["bills"]["Row"];
export type Bill = Omit<BillRow, "status"> & { status: BillStatusEnum };
export type BillInsert = Database["public"]["Tables"]["bills"]["Insert"];
export type BillUpdate = Database["public"]["Tables"]["bills"]["Update"];

export type BillContent = Database["public"]["Tables"]["bill_contents"]["Row"];
export type BillContentInsert =
  Database["public"]["Tables"]["bill_contents"]["Insert"];
export type BillContentUpdate =
  Database["public"]["Tables"]["bill_contents"]["Update"];

// Enums
// JSON版で追加できる議決結果。DBへの書き込み型は変更しない。
export const JSON_RESULTS = [
  "certified",
  "consented",
  "ratified",
  "advisory_response",
  "withdrawn",
  "not_adopted",
] as const;
export type JsonResult = (typeof JSON_RESULTS)[number];
export type BillStatusEnum = BillRow["status"] | JsonResult;
export type StanceTypeEnum = Database["public"]["Enums"]["stance_type_enum"];

// mirai_stances テーブルは現在のDB上には存在しないが、
// stance-styles.ts と関連テストが参照するためローカル型として定義する
export type MiraiStance = {
  id: string;
  bill_id: string;
  type: StanceTypeEnum;
  comment: string | null;
  created_at: string;
  updated_at: string;
};

// 公開ステータス型（議案の公開/非公開を管理）
export type BillPublishStatus = "draft" | "published" | "coming_soon";

// Coming Soon議案の型（最小限の情報のみ）
export type ComingSoonBill = {
  id: string;
  name: string; // 正式名称
  title: string | null; // わかりやすいタイトル（bill_contentsから）
  council_url: string | null;
  status: BillStatusEnum;
  tags: BillTag[];
};

// Combined types for UI
export type FactionStance = {
  id: string;
  stance: StanceTypeEnum;
  comment: string | null;
  faction: {
    id: string;
    name: string;
    display_name: string;
    sort_order: number;
  };
};

export type MemberStance = {
  id: string;
  stance: StanceTypeEnum | "absent" | "other";
  comment: string | null;
  member: {
    id: string;
    slug: string;
    name: string;
    factionName: string | null;
    district: string | null;
  };
};

export type BillDiscussionSpeakerRole =
  | "member"
  | "executive"
  | "chair"
  | "other";

export type BillDiscussionItem = {
  id: string;
  sessionLabel: string;
  meetingDate: string | null;
  speakerName: string;
  speakerRole: BillDiscussionSpeakerRole;
  factionName: string | null;
  memberSlug: string | null;
  content: string;
  sortOrder: number;
};

export type BillStanceGranularity = "faction" | "member" | "none";

export type BillWithStance = Bill & {
  faction_stances?: FactionStance[];
};

export type BillTag = {
  id: string;
  label: string;
};

export type FeaturedTag = {
  id: string;
  label: string;
  priority: number;
};

export type BillWithContent = Bill & {
  bill_content?: BillContent;
  faction_stances?: FactionStance[];
  member_stances?: MemberStance[];
  discussions?: BillDiscussionItem[];
  committee_id: string | null;
  tags: BillTag[];
  featured_tag?: FeaturedTag;
  hasPublicInterview?: boolean;
};

// タグごとにグループ化された議案
export type BillsByTag = {
  tag: BillTag & { description?: string; priority: number };
  bills: BillWithContent[];
};

// ステータスのソート順（DBのstatus_order generated columnと一致させる）
export const BILL_STATUS_ORDER: Record<BillStatusEnum, number> = {
  certified: 0,
  consented: 0,
  ratified: 0,
  advisory_response: 0,
  withdrawn: 0,
  not_adopted: 2,
  approved: 0,
  adopted: 0,
  reported: 0,
  partially_adopted: 1,
  rejected: 2,
  plenary_session: 3,
  in_committee: 4,
  submitted: 5,
  preparing: 6,
};

// ステータスを日本語ラベルに変換する関数
export function getBillStatusLabel(status: BillStatusEnum): string {
  switch (status) {
    case "preparing":
      return "準備中";
    case "submitted":
      return "上程済み";
    case "in_committee":
      return "委員会審査中";
    case "plenary_session":
      return "本会議採決中";
    case "certified":
      return "認定";
    case "consented":
      return "同意";
    case "ratified":
      return "承認";
    case "advisory_response":
      return "答申";
    case "withdrawn":
      return "撤回";
    case "not_adopted":
      return "不採択";
    case "approved":
      return "可決";
    case "rejected":
      return "否決";
    case "adopted":
      return "採択";
    case "partially_adopted":
      return "趣旨採択";
    case "reported":
      return "専決処分報告";
    default:
      return status;
  }
}

export const STANCE_LABELS: Record<MemberStance["stance"], string> = {
  absent: "欠席",
  other: "その他",
  for: "賛成",
  against: "反対",
  neutral: "中立",
  conditional_for: "条件付き賛成",
  conditional_against: "条件付き反対",
  considering: "検討中",
  continued_deliberation: "継続審査中",
};

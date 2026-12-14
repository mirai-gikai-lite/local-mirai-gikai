import { type BillStatusEnum, getBillStatusLabel } from "../types";

/** カード用の簡略化されたステータスラベルを取得 */
export function getCardStatusLabel(status: BillStatusEnum): string {
  switch (status) {
    case "submitted":
    case "in_committee":
    case "plenary_session":
      return "議会審議中";
    case "preparing":
      return "議案上程前";
    default:
      return getBillStatusLabel(status);
  }
}

/** ステータスに対応するBadgeのvariantを取得 */
export function getStatusVariant(
  status: BillStatusEnum
): "light" | "default" | "dark" | "muted" {
  switch (status) {
    case "submitted":
    case "in_committee":
    case "plenary_session":
      return "light";
    case "rejected":
      return "dark";
    case "preparing":
      return "muted";
    default:
      return "default";
  }
}

import { Badge } from "@/components/ui/badge";
import { type BillStatusEnum, getBillStatusLabel } from "../../../shared/types";
import { getStatusVariant } from "../../../shared/utils/bill-status";

interface BillStatusBadgeProps {
  status: BillStatusEnum;
  className?: string;
}

export function BillStatusBadge({ status, className }: BillStatusBadgeProps) {
  return (
    <Badge variant={getStatusVariant(status)} className={className}>
      {status === "preparing" ? "議案上程前" : getBillStatusLabel(status)}
    </Badge>
  );
}

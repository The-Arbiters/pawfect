import ApprovalQueue from "@/components/features/admin/ApprovalQueue";

export default function AdminMerchantApprovalsPage() {
  return (
    <ApprovalQueue
      title="Merchant Verification"
      description="Check business registration documents before a store can sell on Pawfect."
      merchants
    />
  );
}

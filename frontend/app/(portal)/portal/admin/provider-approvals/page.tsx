import ApprovalQueue from "@/components/features/admin/ApprovalQueue";

export default function AdminProviderApprovalsPage() {
  return (
    <ApprovalQueue
      title="Service Provider Verification"
      description="Check the licences and certificates of vets, groomers, sitters and trainers."
      merchants={false}
    />
  );
}

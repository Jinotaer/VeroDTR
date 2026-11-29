import { getSessionUser } from "@/lib/auth";
import { SupervisorDashboard } from "@/components/SupervisorDashboard";

export default async function SupervisorApprovalsPage() {
  const user = await getSessionUser();
  return <SupervisorDashboard section="approvals" existingSignature={user?.signatureDataUrl ?? null} />;
}

import { getSessionUser } from "@/lib/auth";
import { SupervisorDashboard } from "@/components/SupervisorDashboard";

export default async function SupervisorOverviewPage() {
  const user = await getSessionUser();
  return <SupervisorDashboard section="overview" existingSignature={user?.signatureDataUrl ?? null} />;
}

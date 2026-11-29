import { getSessionUser } from "@/lib/auth";
import { SupervisorDashboard } from "@/components/SupervisorDashboard";

export default async function SupervisorSignaturePage() {
  const user = await getSessionUser();
  return <SupervisorDashboard section="signature" existingSignature={user?.signatureDataUrl ?? null} />;
}

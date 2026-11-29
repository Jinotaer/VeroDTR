import { getSessionUser } from "@/lib/auth";
import { SupervisorDashboard } from "@/components/SupervisorDashboard";

export default async function SupervisorInternsPage() {
  const user = await getSessionUser();
  return <SupervisorDashboard section="interns" existingSignature={user?.signatureDataUrl ?? null} />;
}

import { CoordinatorActivityDetail } from "@/components/CoordinatorActivities";

export default async function CoordinatorReportBinDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CoordinatorActivityDetail activityId={id} />;
}

import { StudentActivityDetail } from "@/components/StudentActivities";

export default async function StudentReportSubmissionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <StudentActivityDetail activityId={id} />;
}

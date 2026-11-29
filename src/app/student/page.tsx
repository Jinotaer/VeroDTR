import { getSessionUser } from "@/lib/auth";
import { StudentDashboard } from "@/components/StudentDashboard";

async function getStudentProps() {
  const user = await getSessionUser();
  if (!user?.studentProfile) return null;
  return {
    id: user.studentProfile.id,
    studentNumber: user.studentProfile.studentNumber,
    course: user.studentProfile.course,
    section: user.studentProfile.section,
    requiredHours: user.studentProfile.requiredHours,
    companyName: user.studentProfile.company?.name || "Unassigned",
    supervisorName: user.studentProfile.supervisorName || "On-site Supervisor",
    coordinatorName: user.studentProfile.coordinator?.fullName || null,
    departmentName: user.studentProfile.coordinator?.departmentName || null,
  };
}

export default async function StudentOverviewPage() {
  const profile = await getStudentProps();
  return <StudentDashboard section="overview" studentProfile={profile} />;
}

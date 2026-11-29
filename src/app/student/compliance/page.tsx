import { getSessionUser } from "@/lib/auth";
import { StudentDashboard } from "@/components/StudentDashboard";

export default async function StudentCompliancePage() {
  const user = await getSessionUser();
  const profile = user?.studentProfile
    ? {
        id: user.studentProfile.id,
        studentNumber: user.studentProfile.studentNumber,
        course: user.studentProfile.course,
        section: user.studentProfile.section,
        requiredHours: user.studentProfile.requiredHours,
        companyName: user.studentProfile.company?.name || "Unassigned",
        supervisorName: user.studentProfile.supervisorName || "On-site Supervisor",
        coordinatorName: user.studentProfile.coordinator?.fullName || null,
        departmentName: user.studentProfile.coordinator?.departmentName || null,
      }
    : null;
  return <StudentDashboard section="compliance" studentProfile={profile} />;
}

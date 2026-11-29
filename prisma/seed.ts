import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();

function makeDateTime(dateStr: string, timeStr: string): Date {
  // Store as local-like ISO timestamp so formatting is consistent
  return new Date(`${dateStr}T${timeStr}:00`);
}

async function main() {
  console.log("Seeding VeroDTR database...");

  const passwordHash = await bcrypt.hash("password123", 10);

  // 1. Department Coordinators & Students
  const coordinator = await prisma.user.upsert({
    where: { email: "coordinator@ojt.edu" },
    update: {
      departmentName: "College of Computer Studies",
      inviteCode: "CCS-2026-VERO",
    },
    create: {
      email: "coordinator@ojt.edu",
      passwordHash,
      fullName: "Prof. Elena Reyes",
      role: "COORDINATOR",
      departmentName: "College of Computer Studies",
      inviteCode: "CCS-2026-VERO",
    },
  });

  const ceCoordinator = await prisma.user.upsert({
    where: { email: "ce.coordinator@ojt.edu" },
    update: {
      departmentName: "College of Engineering",
      inviteCode: "COE-2026-VERO",
    },
    create: {
      email: "ce.coordinator@ojt.edu",
      passwordHash,
      fullName: "Engr. Carlo Mendoza",
      role: "COORDINATOR",
      departmentName: "College of Engineering",
      inviteCode: "COE-2026-VERO",
    },
  });

  // 1b. Sample OJT Cohorts
  const bsitCohort = await prisma.ojtCohort.upsert({
    where: { inviteCode: "BSIT41-VERO" },
    update: { coordinatorId: coordinator.id },
    create: {
      name: "BSIT 4-1 OJT Batch",
      course: "BS Information Technology",
      section: "BSIT 4-1",
      academicTerm: "1st Sem 2026–2027",
      requiredHours: 500,
      inviteCode: "BSIT41-VERO",
      coordinatorId: coordinator.id,
    },
  });

  const bscsCohort = await prisma.ojtCohort.upsert({
    where: { inviteCode: "BSCS42-VERO" },
    update: { coordinatorId: coordinator.id },
    create: {
      name: "BSCS 4-2 OJT Batch",
      course: "BS Computer Science",
      section: "BSCS 4-2",
      academicTerm: "1st Sem 2026–2027",
      requiredHours: 486,
      inviteCode: "BSCS42-VERO",
      coordinatorId: coordinator.id,
    },
  });

  await prisma.ojtCohort.upsert({
    where: { inviteCode: "BSCE4A-VERO" },
    update: { coordinatorId: ceCoordinator.id },
    create: {
      name: "BSCE 4-A Practicum",
      course: "BS Civil Engineering",
      section: "BSCE 4-A",
      academicTerm: "1st Sem 2026–2027",
      requiredHours: 500,
      inviteCode: "BSCE4A-VERO",
      coordinatorId: ceCoordinator.id,
    },
  });

  // Remove any legacy supervisor account if present
  await prisma.user.deleteMany({ where: { role: "SUPERVISOR" } });

  const studentUser1 = await prisma.user.upsert({
    where: { email: "student@ojt.edu" },
    update: {},
    create: {
      email: "student@ojt.edu",
      passwordHash,
      fullName: "Juan Dela Cruz",
      role: "STUDENT",
    },
  });

  const studentUser2 = await prisma.user.upsert({
    where: { email: "maria@ojt.edu" },
    update: {},
    create: {
      email: "maria@ojt.edu",
      passwordHash,
      fullName: "Maria Clara Santos",
      role: "STUDENT",
    },
  });

  // 2. Host Company
  let company = await prisma.hostCompany.findFirst({
    where: { name: "Acme Tech Solutions Inc." },
  });
  if (!company) {
    company = await prisma.hostCompany.create({
      data: {
        name: "Acme Tech Solutions Inc.",
        address: "12F Ayala Tower, Makati City, Metro Manila",
      },
    });
  }

  // 3. Student Profiles (enrolled under College of Computer Studies cohorts)
  const student1 = await prisma.studentProfile.upsert({
    where: { userId: studentUser1.id },
    update: {
      coordinatorId: coordinator.id,
      cohortId: bsitCohort.id,
      supervisorName: "Engr. Marco Villanueva",
    },
    create: {
      userId: studentUser1.id,
      studentNumber: "2023-00412-MN-0",
      course: "BS Information Technology",
      section: "BSIT 4-1",
      requiredHours: 500,
      companyId: company.id,
      coordinatorId: coordinator.id,
      cohortId: bsitCohort.id,
      supervisorName: "Engr. Marco Villanueva",
    },
  });

  const student2 = await prisma.studentProfile.upsert({
    where: { userId: studentUser2.id },
    update: {
      coordinatorId: coordinator.id,
      cohortId: bscsCohort.id,
      supervisorName: "Engr. Marco Villanueva",
    },
    create: {
      userId: studentUser2.id,
      studentNumber: "2023-00418-MN-0",
      course: "BS Computer Science",
      section: "BSCS 4-2",
      requiredHours: 486,
      companyId: company.id,
      coordinatorId: coordinator.id,
      cohortId: bscsCohort.id,
      supervisorName: "Engr. Marco Villanueva",
    },
  });

  // 4. Sample Attendance Logs for current month
  const now = new Date();
  const year = now.getFullYear();
  const monthNum = now.getMonth() + 1;
  const ym = `${year}-${String(monthNum).padStart(2, "0")}`;

  const sampleDays = [
    { day: 2, amIn: "08:00", amOut: "12:00", pmIn: "13:00", pmOut: "17:00", rendered: 480, undertime: 0, status: "APPROVED", note: "Onboarding orientation, workstation setup, and Git repository access." },
    { day: 3, amIn: "08:05", amOut: "12:00", pmIn: "13:00", pmOut: "17:05", rendered: 480, undertime: 0, status: "APPROVED", note: "Reviewed system architecture docs and shadowed senior backend engineer." },
    { day: 4, amIn: "08:15", amOut: "12:00", pmIn: "13:00", pmOut: "16:45", rendered: 450, undertime: 30, status: "APPROVED", note: "Built responsive form components and wrote unit tests for validation." },
    { day: 5, amIn: "07:55", amOut: "12:00", pmIn: "13:00", pmOut: "17:00", rendered: 485, undertime: 0, status: "APPROVED", note: "Assisted QA team in reproducing and patching UI layout bugs." },
    { day: 6, amIn: "08:00", amOut: "12:00", pmIn: "13:00", pmOut: "17:00", rendered: 480, undertime: 0, status: "APPROVED", note: "Participated in weekly sprint demo and documented API endpoints." },
    { day: 9, amIn: "08:00", amOut: "12:00", pmIn: "13:00", pmOut: "17:10", rendered: 490, undertime: 0, status: "APPROVED", note: "Implemented database indexing improvements and benchmarked queries." },
    { day: 10, amIn: "08:02", amOut: "12:00", pmIn: "13:00", pmOut: "17:00", rendered: 478, undertime: 2, status: "PENDING", note: "Created dashboard summary cards and integrated REST endpoints." },
    { day: 11, amIn: "08:00", amOut: "12:00", pmIn: "13:00", pmOut: "17:00", rendered: 480, undertime: 0, status: "PENDING", note: "Refactored authentication middleware and prepared Week 2 narrative report." },
  ];

  for (const item of sampleDays) {
    const dateStr = `${ym}-${String(item.day).padStart(2, "0")}`;
    await prisma.attendanceLog.upsert({
      where: {
        studentId_date: {
          studentId: student1.id,
          date: dateStr,
        },
      },
      update: {},
      create: {
        studentId: student1.id,
        date: dateStr,
        amIn: makeDateTime(dateStr, item.amIn),
        amOut: makeDateTime(dateStr, item.amOut),
        pmIn: makeDateTime(dateStr, item.pmIn),
        pmOut: makeDateTime(dateStr, item.pmOut),
        renderedMinutes: item.rendered,
        undertimeMinutes: item.undertime,
        taskNote: item.note,
        status: item.status,
        approvedById: item.status === "APPROVED" ? coordinator.id : null,
        approvedAt: item.status === "APPROVED" ? new Date() : null,
      },
    });
  }

  // Add a few logs for student2 as well
  for (const item of sampleDays.slice(0, 5)) {
    const dateStr = `${ym}-${String(item.day).padStart(2, "0")}`;
    await prisma.attendanceLog.upsert({
      where: {
        studentId_date: {
          studentId: student2.id,
          date: dateStr,
        },
      },
      update: {},
      create: {
        studentId: student2.id,
        date: dateStr,
        amIn: makeDateTime(dateStr, item.amIn),
        amOut: makeDateTime(dateStr, item.amOut),
        pmIn: makeDateTime(dateStr, item.pmIn),
        pmOut: makeDateTime(dateStr, item.pmOut),
        renderedMinutes: item.rendered,
        undertimeMinutes: item.undertime,
        taskNote: "Frontend prototyping and usability testing with design team.",
        status: "APPROVED",
        approvedById: coordinator.id,
        approvedAt: new Date(),
      },
    });
  }

  // 5. Sample Narrative Report file on disk + DB entry
  const uploadDir = path.join(process.cwd(), "uploads", "reports");
  fs.mkdirSync(uploadDir, { recursive: true });
  const sampleReportFile = "sample-week1-narrative.txt";
  const sampleReportPath = path.join(uploadDir, sampleReportFile);
  if (!fs.existsSync(sampleReportPath)) {
    fs.writeFileSync(
      sampleReportPath,
      "OJT Weekly Narrative Report - Week 1\nStudent: Juan Dela Cruz\nCompany: Acme Tech Solutions Inc.\n\nSummary:\nCompleted onboarding, environment setup, Git workflow training, and initial frontend/QA tasks under Engr. Marco Villanueva.\n"
    );
  }

  const existingReport = await prisma.narrativeReport.findFirst({
    where: { studentId: student1.id, title: "Week 1 Narrative & Accomplishment Report" },
  });
  if (!existingReport) {
    await prisma.narrativeReport.create({
      data: {
        studentId: student1.id,
        title: "Week 1 Narrative & Accomplishment Report",
        reportType: "WEEKLY",
        weekNumber: 1,
        fileName: "Week1_Narrative_JuanDelaCruz.txt",
        filePath: `reports/${sampleReportFile}`,
        fileSize: fs.statSync(sampleReportPath).size,
        mimeType: "text/plain",
        summary: "Covered onboarding, repository setup, UI bug fixes, and API documentation.",
        status: "APPROVED",
        feedback: "Well-structured documentation with clear weekly takeaways.",
        grade: 96,
        reviewedById: coordinator.id,
        reviewedAt: new Date(),
      },
    });
  }

  console.log("Seeding sample Classroom Activities & Notifications...");

  let act1 = await prisma.activity.findFirst({
    where: { title: "Week 3 Narrative & Accomplishment Report" },
  });
  if (!act1) {
    const dueNextWeek = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    dueNextWeek.setHours(23, 59, 0, 0);
    act1 = await prisma.activity.create({
      data: {
        title: "Week 3 Narrative & Accomplishment Report",
        instructions:
          "Upload your Week 3 narrative report in PDF or DOCX format. Include your daily tasks, challenges encountered, tools used, and key learnings from your host company.",
        topic: "Weekly Reports",
        reportType: "WEEKLY",
        weekNumber: 3,
        points: 100,
        dueDate: dueNextWeek,
        allowLateSubmissions: true,
        status: "OPEN",
        createdById: coordinator.id,
      },
    });

    await prisma.notification.createMany({
      data: [
        {
          userId: studentUser1.id,
          type: "ACTIVITY_POSTED",
          title: "New Activity: Week 3 Narrative & Accomplishment Report",
          message: `Prof. Elena Reyes posted a new assignment due ${dueNextWeek.toLocaleDateString("en-US", { month: "short", day: "numeric" })}.`,
          link: `/student/activities/${act1.id}`,
        },
        {
          userId: studentUser2.id,
          type: "ACTIVITY_POSTED",
          title: "New Activity: Week 3 Narrative & Accomplishment Report",
          message: `Prof. Elena Reyes posted a new assignment due ${dueNextWeek.toLocaleDateString("en-US", { month: "short", day: "numeric" })}.`,
          link: `/student/activities/${act1.id}`,
        },
      ],
    });
  }

  let act2 = await prisma.activity.findFirst({
    where: { title: "Midterm OJT Reflection & Company Profile" },
  });
  if (!act2) {
    const dueTwoWeeks = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    dueTwoWeeks.setHours(23, 59, 0, 0);
    act2 = await prisma.activity.create({
      data: {
        title: "Midterm OJT Reflection & Company Profile",
        instructions:
          "Submit a 2–3 page midterm reflection covering your host training establishment profile, organizational chart, and technical/soft skills gained so far.",
        topic: "Midterm",
        reportType: "MIDTERM",
        points: 100,
        dueDate: dueTwoWeeks,
        allowLateSubmissions: true,
        status: "OPEN",
        createdById: coordinator.id,
      },
    });

    await prisma.notification.createMany({
      data: [
        {
          userId: studentUser1.id,
          type: "ACTIVITY_POSTED",
          title: "New Activity: Midterm OJT Reflection & Company Profile",
          message: `Prof. Elena Reyes posted a new Midterm assignment.`,
          link: `/student/activities/${act2.id}`,
        },
        {
          userId: studentUser2.id,
          type: "ACTIVITY_POSTED",
          title: "New Activity: Midterm OJT Reflection & Company Profile",
          message: `Prof. Elena Reyes posted a new Midterm assignment.`,
          link: `/student/activities/${act2.id}`,
        },
      ],
    });
  }

  console.log("Seed complete!");
  console.log("Demo Accounts (password: password123):");
  console.log("  Student:     student@ojt.edu");
  console.log("  Coordinator (CCS): coordinator@ojt.edu (Join Code: CCS-2026-VERO)");
  console.log("  Coordinator (COE): ce.coordinator@ojt.edu (Join Code: COE-2026-VERO)");
  console.log("  Coordinator: coordinator@ojt.edu");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser, roleHomePath } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "STUDENT") redirect(roleHomePath(user.role));

  return (
    <AppShell
      user={{ fullName: user.fullName, email: user.email, role: user.role }}
      subtitle={
        user.studentProfile
          ? `${user.studentProfile.course} (${user.studentProfile.section}) • ${user.studentProfile.company?.name || "Unassigned"}`
          : undefined
      }
    >
      {children}
    </AppShell>
  );
}

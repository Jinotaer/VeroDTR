import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser, roleHomePath } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";

export default async function CoordinatorLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "COORDINATOR") redirect(roleHomePath(user.role));

  return (
    <AppShell
      user={{ fullName: user.fullName, email: user.email, role: user.role }}
      subtitle={user.departmentName ? `${user.departmentName} · OJT Coordinator` : "Department OJT Coordinator"}
    >
      {children}
    </AppShell>
  );
}

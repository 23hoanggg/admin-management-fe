import type { ReactNode } from "react";
import { verifySession } from "@/app/lib/dal";
import DashboardShell from "./DashboardShell";

interface DashboardLayoutProps {
  children: ReactNode;
  sidebar: ReactNode;
  activity: ReactNode;
  user: ReactNode;
  admin: ReactNode;
}

export default async function DashboardLayout({
  children,
  sidebar,
  activity,
  user,
  admin,
}: DashboardLayoutProps) {
  await verifySession();

  return (
    <DashboardShell
      sidebar={sidebar}
      activity={activity}
      user={user}
      admin={admin}
    >
      {children}
    </DashboardShell>
  );
}

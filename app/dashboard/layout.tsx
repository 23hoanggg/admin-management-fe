import type { ReactNode } from "react";
import { verifySession } from "@/app/lib/dal";
import DashboardShell from "./DashboardShell";

interface DashboardLayoutProps {
  children: ReactNode;
  sidebar: ReactNode;
  activity: ReactNode;
  user: ReactNode;
  admin: ReactNode;
  modal: ReactNode;
}

export default async function DashboardLayout({
  children,
  sidebar,
  activity,
  user,
  admin,
  modal,
}: DashboardLayoutProps) {
  await verifySession();

  return (
    <DashboardShell
      sidebar={sidebar}
      activity={activity}
      user={user}
      admin={admin}
      modal={modal}
    >
      {children}
    </DashboardShell>
  );
}

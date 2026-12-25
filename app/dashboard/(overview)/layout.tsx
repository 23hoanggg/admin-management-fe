import type { ReactNode } from "react";

interface OverviewLayoutProps {
  children: ReactNode;
  activity: ReactNode;
  user: ReactNode;
  admin: ReactNode;
}

export default function OverviewLayout({
  children,
  activity,
  user,
  admin,
}: OverviewLayoutProps) {
  return (
    <>
      {children}
      <div className="grid h-full min-h-140 grid-cols-[minmax(0,1fr)_minmax(380px,520px)] grid-rows-[minmax(0,1fr)_auto] gap-4">
        <section className="panel min-h-0 overflow-y-auto">{activity}</section>

        <section className="panel row-span-2 min-h-0 overflow-y-auto">
          {user}
        </section>

        <section className="panel">{admin}</section>
      </div>
    </>
  );
}

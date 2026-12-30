"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const groups = [
  {
    title: "",
    links: [{ name: "Dashboard", href: "/dashboard" }],
  },
  {
    title: "Image service",
    links: [
      { name: "Jobs", href: "/dashboard/jobs" },
      { name: "Products", href: "/dashboard/products" },
    ],
  },
  {
    title: "PDF service",
    links: [{ name: "PDF", href: "/dashboard/pdf" }],
  },
];

export default function SidebarSlot() {
  const pathname = usePathname();

  return (
    <>
      <div className="flex h-14 items-center border-b px-5 font-semibold">
        Management
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {groups.map((group) => {
          return (
            <div key={group.title}>
              {group.title && (
                <p className="px-2 pb-1 text-xs text-muted-foreground">
                  {group.title}
                </p>
              )}

              {group.links.map((link) => {
                let isActive = false;
                if (link.href === "/dashboard") {
                  isActive =
                    pathname === "/dashboard" ||
                    pathname.startsWith("/dashboard/preview/");
                } else {
                  isActive = pathname.startsWith(link.href);
                }

                let linkClassName =
                  "block rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:text-foreground";
                if (isActive) {
                  linkClassName =
                    "block rounded-md px-2 py-1.5 text-sm bg-accent font-medium text-foreground";
                }

                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={linkClassName}
                  >
                    {link.name}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>
    </>
  );
}

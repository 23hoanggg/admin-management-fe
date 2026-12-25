import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="panel w-full max-w-md space-y-4 p-6 text-center">
        <h1 className="text-2xl font-semibold">404</h1>
        <p className="text-sm text-muted-foreground">Page not found.</p>
        <Link href="/dashboard" className="btn btn-primary inline-block">
          Back to dashboard
        </Link>
      </div>
    </main>
  );
}

import { redirect } from "next/navigation";
import { getOptionalSession } from "@/lib/dal";
import LoginForm from "@/components/auth/LoginForm";

export default async function LoginPage() {
  // Kiểm tra phiên thật phía server để đẩy thẳng về /dashboard (tránh Redirect Loop khi cookie hết hạn)
  const session = await getOptionalSession();
  if (session !== null) {
    redirect("/dashboard");
  }

  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="panel w-full max-w-sm p-5">
        <LoginForm />
      </div>
    </main>
  );
}

import { redirect } from "next/navigation";
import { getOptionalSession } from "@/lib/dal";
import RegisterForm from "@/components/auth/RegisterForm";

export default async function RegisterPage() {
  // Kiểm tra phiên thật phía server để đẩy thẳng về /dashboard nếu người dùng đã đăng nhập
  const session = await getOptionalSession();
  if (session !== null) {
    redirect("/dashboard");
  }

  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="panel w-full max-w-sm p-5">
        <RegisterForm />
      </div>
    </main>
  );
}

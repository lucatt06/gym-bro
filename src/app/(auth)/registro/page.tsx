import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { AuthForm } from "@/components/auth-form";

export default async function Page() {
  if (await getUser()) redirect("/hoy");
  return <AuthForm mode="registro" />;
}

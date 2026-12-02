import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { ProfileForm } from "@/components/profile-form";

export default async function OnboardingPerfil() {
  const user = await getUser();
  if (!user) redirect("/");
  return (
    <main className="mx-auto min-h-dvh max-w-md px-6 pb-10 pt-[max(env(safe-area-inset-top),1.5rem)]">
      <p className="mb-6 text-muted">
        Hola, <span className="font-semibold text-foreground">{user.name}</span>. Cuéntanos un poco de ti para ajustar la app a lo que
        buscas.
      </p>
      <ProfileForm
        mode="onboarding"
        defaults={{
          name: user.name ?? "",
          birthDate: "",
          sex: "",
          heightCm: "",
          level: "",
          goals: [],
          daysPerWeek: "",
          equipment: [],
          injuries: "",
          unitSystem: "metrico",
        }}
      />
    </main>
  );
}

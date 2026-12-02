import { BottomNav } from "@/components/bottom-nav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="mx-auto min-h-dvh max-w-md px-5 pb-28 pt-[max(env(safe-area-inset-top),1.25rem)]">{children}</div>
      <BottomNav />
    </>
  );
}

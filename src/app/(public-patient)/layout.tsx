export default function PublicPatientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-[100dvh] px-3 py-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1.25rem+env(safe-area-inset-top))] sm:px-4 sm:py-10">
      <div className="mx-auto w-full max-w-lg">{children}</div>
    </div>
  );
}

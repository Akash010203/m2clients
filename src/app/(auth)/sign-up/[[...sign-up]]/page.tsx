import { redirect } from "next/navigation";
import { SignUp } from "@clerk/nextjs";
import { isLocalPreviewMode } from "@/lib/preview";

export default function SignUpPage() {
  if (isLocalPreviewMode()) {
    redirect("/desk");
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <SignUp
        path="/sign-up"
        routing="path"
        signInUrl="/sign-in"
        fallbackRedirectUrl="/desk"
      />
    </main>
  );
}

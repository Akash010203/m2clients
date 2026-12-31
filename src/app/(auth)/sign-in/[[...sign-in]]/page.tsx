import { redirect } from "next/navigation";
import { SignIn } from "@clerk/nextjs";
import { isLocalPreviewMode } from "@/lib/preview";

export default function SignInPage() {
  if (isLocalPreviewMode()) {
    redirect("/desk");
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <SignIn
        path="/sign-in"
        routing="path"
        signUpUrl="/sign-up"
        fallbackRedirectUrl="/desk"
      />
    </main>
  );
}

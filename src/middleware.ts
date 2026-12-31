import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { isLocalPreviewMode } from "@/lib/preview";

const clerkHandler = clerkMiddleware();

export default function middleware(req: NextRequest, evt: NextFetchEvent) {
  if (isLocalPreviewMode()) {
    return NextResponse.next();
  }
  return clerkHandler(req, evt);
}

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes and Clerk proxy paths
    "/(api|trpc)(.*)",
    "/__clerk/(.*)",
  ],
};

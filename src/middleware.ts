import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  const isAuthPage = pathname.startsWith("/signin");
  const isProtectedPage =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/profile") ||
    pathname.startsWith("/sales") ||
    pathname.startsWith("/coworkers") ||
    pathname.startsWith("/products") ||
    pathname.startsWith("/orders") ||
    pathname.startsWith("/invoice");

  // 1. Unauthenticated users -> redirect to /signin
  if (isProtectedPage && !user) {
    return NextResponse.redirect(new URL("/signin", request.url));
  }

  // 2. Authenticated users on /signin -> redirect to /dashboard
  if (isAuthPage && user) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // 3. Determine account type from database profiles
  let accountType: "owner" | "coworker" | null = null;

  if (user) {
    // Check owner_profile first (uses 'role' column)
    const { data: ownerProfile } = await supabase
      .from("owner_profile")
      .select("role")
      .eq("email", user.email)
      .maybeSingle();

    if (ownerProfile) {
      accountType = ownerProfile.role?.toLowerCase() === "owner"
        ? "owner"
        : "coworker";
    } else {
      // If not in owner_profile, check coworkers table
      const { data: coworkerProfile } = await supabase
        .from("coworkers")
        .select("email")
        .eq("email", user.email)
        .maybeSingle();

      if (coworkerProfile) {
        accountType = "coworker";
      }
    }
  }

  // 4. Block co-workers from Sales and Profile routes
  if (accountType === "coworker") {
    const isOwnerOnlyRoute =
      pathname.startsWith("/sales") || pathname.startsWith("/profile");

    if (isOwnerOnlyRoute) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/profile/:path*",
    "/sales/:path*",
    "/coworkers/:path*",
    "/products/:path*",
    "/orders/:path*",
    "/invoice/:path*",
    "/signin",
  ],
};

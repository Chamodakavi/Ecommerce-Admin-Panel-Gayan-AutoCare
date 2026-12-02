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

  // 3. Block co-workers from Sales and Profile routes
  if (user) {
    try {
      const { data: profile } = await supabase
        .from("owner_profile")
        .select("account_type")
        .eq("email", user.email)
        .maybeSingle();

      const isOwner =
        profile?.account_type?.toLowerCase() === "owner";

      const isOwnerOnlyRoute =
        pathname.startsWith("/sales") || pathname.startsWith("/profile");

      if (!isOwner && isOwnerOnlyRoute) {
        return NextResponse.redirect(new URL("/dashboard", request.url));
      }
    } catch (e) {
      console.error("Middleware profile check failed:", e);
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

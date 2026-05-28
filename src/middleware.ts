import { defineMiddleware } from "astro:middleware";
import { createAuth } from "./lib/auth";

const protectedRoutes = ["/admin"];
const authRoutes = ["/dang-nhap", "/dang-ky"];

export const onRequest = defineMiddleware(async (context, next) => {
  const session = context.locals.session;

  // Check protected routes
  const isProtectedRoute = protectedRoutes.some((route) =>
    context.url.pathname.startsWith(route)
  );

  if (isProtectedRoute && !session) {
    return context.redirect("/dang-nhap");
  }

  // Redirect logged-in users away from auth pages
  const isAuthRoute = authRoutes.some((route) =>
    context.url.pathname.startsWith(route)
  );

  if (isAuthRoute && session) {
    return context.redirect("/");
  }

  return next();
});

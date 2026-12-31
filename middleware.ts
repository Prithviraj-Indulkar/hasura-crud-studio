import { NextRequest, NextResponse } from "next/server";

// Uploaded files and the health check are public. Everything else needs the password.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|uploads/|api/healthz).*)"],
};

export function middleware(request: NextRequest) {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) {
    if (process.env.NODE_ENV !== "production") return NextResponse.next();
    return new NextResponse("Set ADMIN_PASSWORD, then restart the app.", { status: 503 });
  }

  // The browser sends the password with every request, so refuse changes that
  // another website asks for.
  const origin = request.headers.get("origin");
  if (origin && request.method !== "GET" && request.method !== "HEAD") {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    if (!URL.canParse(origin) || new URL(origin).host !== host)
      return new NextResponse("Cross-site request refused", { status: 403 });
  }

  if (matches(givenPassword(request), password)) return NextResponse.next();
  return new NextResponse("Sign in with any user name and the admin password.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Hasura CRUD Studio", charset="UTF-8"' },
  });
}

function givenPassword(request: NextRequest) {
  const [scheme, encoded] = (request.headers.get("authorization") ?? "").split(" ");
  if (scheme?.toLowerCase() !== "basic" || !encoded) return "";
  try {
    const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
    const text = new TextDecoder().decode(bytes);
    return text.slice(text.indexOf(":") + 1);
  } catch {
    return "";
  }
}

/** Compares every character, so the time taken doesn't give the password away. */
function matches(given: string, expected: string) {
  let difference = given.length ^ expected.length;
  for (let i = 0; i < expected.length; i++)
    difference |= (given.charCodeAt(i) || 0) ^ expected.charCodeAt(i);
  return difference === 0;
}

export interface SessionData {
  userId?: number;
}

export function getSessionConfig() {
  const password = process.env.SESSION_SECRET;
  if (process.env.NODE_ENV !== "production") {
    console.debug(
      "[session] SESSION_SECRET value loaded:",
      typeof password === "string" && password.length > 0,
      "length:",
      password?.length ?? "undefined",
    );
  }
  if (typeof password !== "string" || !password.trim() || password.length < 32) {
    throw new Error("SESSION_SECRET must be set and at least 32 chars long");
  }
  return {
    password,
    name: "tradex_session",
    maxAge: 60 * 60 * 24 * 30, // 30 days
    cookie: {
      httpOnly: true,
      secure: true,
      sameSite: "lax" as const,
      path: "/",
    },
  };
}

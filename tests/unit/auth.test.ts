import { describe, expect, test, vi } from "vitest";
import {
  formatAuthErrorMessage,
  getGoogleOAuthCredentials,
  getSafeCallbackPath,
  isGoogleAuthConfigured,
  resolveGoogleUser,
  type AuthUserRecord,
  type AuthUserStore,
} from "@/lib/auth-helpers";

function createInMemoryUserStore(initial: AuthUserRecord[] = []): AuthUserStore {
  const rows = [...initial];

  return {
    async findUnique({ where }) {
      const found = rows.find((u) => {
        if (where.id) return u.id === where.id;
        if (where.googleId) return u.googleId === where.googleId;
        if (where.email) return u.email === where.email;
        return false;
      });
      return found ? { ...found } : null;
    },
    async create({ data }) {
      const created: AuthUserRecord = {
        id: `user-${rows.length + 1}`,
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,
        googleId: data.googleId,
        emailVerified: data.emailVerified,
        image: data.image,
        role: "STUDENT",
      };
      rows.push(created);
      return { ...created };
    },
    async update({ where, data }) {
      const target = rows.find((u) => u.id === where.id);
      if (!target) throw new Error("User not found");
      if (data.name !== undefined) target.name = data.name;
      if (data.googleId !== undefined) target.googleId = data.googleId;
      if (data.emailVerified !== undefined) target.emailVerified = data.emailVerified;
      if (data.image !== undefined) target.image = data.image;
      return { ...target };
    },
  };
}

describe("Google OAuth config and redirect helpers", () => {
  test("detects Google credentials from GOOGLE_* and AUTH_GOOGLE_* env keys", () => {
    expect(isGoogleAuthConfigured({})).toBe(false);
    expect(
      isGoogleAuthConfigured({ GOOGLE_CLIENT_ID: "only-id", GOOGLE_CLIENT_SECRET: "  " })
    ).toBe(false);

    expect(
      getGoogleOAuthCredentials({
        GOOGLE_CLIENT_ID: " id-1 ",
        GOOGLE_CLIENT_SECRET: " sec-1 ",
      })
    ).toEqual({ clientId: "id-1", clientSecret: "sec-1" });

    expect(
      isGoogleAuthConfigured({
        AUTH_GOOGLE_ID: "id-2",
        AUTH_GOOGLE_SECRET: "sec-2",
      })
    ).toBe(true);
  });

  test("rejects open redirects and preserves safe internal callback paths", () => {
    expect(getSafeCallbackPath(undefined)).toBe("/dashboard");
    expect(getSafeCallbackPath("https://evil.example/steal")).toBe("/dashboard");
    expect(getSafeCallbackPath("//evil.example")).toBe("/dashboard");
    expect(getSafeCallbackPath("/\\evil.example")).toBe("/dashboard");
    expect(getSafeCallbackPath("/predictor?rank=42000")).toBe(
      "/predictor?rank=42000"
    );
  });

  test("maps Auth.js error query codes to clear user messages", () => {
    expect(formatAuthErrorMessage(null)).toBeNull();
    expect(formatAuthErrorMessage("OAuthAccountNotLinked")).toContain(
      "email and password"
    );
    expect(formatAuthErrorMessage("AccessDenied")).toContain("verified");
    expect(formatAuthErrorMessage("OAuthCallbackError")).toContain(
      "Google sign-in"
    );
  });
});

describe("resolveGoogleUser", () => {
  test("rejects unverified Google email or missing sub/email", async () => {
    const store = createInMemoryUserStore();
    expect(
      await resolveGoogleUser(store, {
        googleId: "sub-1",
        email: "student@example.com",
        emailVerified: false,
      })
    ).toEqual({ ok: false, errorCode: "AccessDenied" });

    expect(
      await resolveGoogleUser(store, {
        googleId: "",
        email: "student@example.com",
        emailVerified: true,
      })
    ).toEqual({ ok: false, errorCode: "AccessDenied" });
  });

  test("creates a passwordless STUDENT user with normalized email on first Google sign-in", async () => {
    const store = createInMemoryUserStore();
    const res = await resolveGoogleUser(store, {
      googleId: "google-sub-101",
      email: "  Aarav.Verma@Gmail.com ",
      emailVerified: true,
      name: "Aarav Verma",
      image: "https://lh3.googleusercontent.com/a/avatar",
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.user.email).toBe("aarav.verma@gmail.com");
    expect(res.user.passwordHash).toBeNull();
    expect(res.user.googleId).toBe("google-sub-101");
    expect(res.user.emailVerified).toBeInstanceOf(Date);
    expect(res.user.role).toBe("STUDENT");
  });

  test("returns existing Google-linked user without changing role on repeat sign-ins", async () => {
    const store = createInMemoryUserStore([
      {
        id: "admin-1",
        name: "Admin User",
        email: "admin@choicepilot.in",
        passwordHash: null,
        googleId: "google-sub-admin",
        emailVerified: new Date("2026-01-01T00:00:00Z"),
        image: null,
        role: "ADMIN",
      },
    ]);

    const res = await resolveGoogleUser(store, {
      googleId: "google-sub-admin",
      email: "admin@choicepilot.in",
      emailVerified: true,
      image: "https://example.com/pic.png",
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.user.id).toBe("admin-1");
    expect(res.user.role).toBe("ADMIN");
    expect(res.user.image).toBe("https://example.com/pic.png");
  });

  test("blocks silent auto-link when an unverified password account owns the email", async () => {
    const store = createInMemoryUserStore([
      {
        id: "pw-user-1",
        name: "Existing Student",
        email: "student@example.com",
        passwordHash: "$2a$10$existingHashValue",
        googleId: null,
        emailVerified: null,
        image: null,
        role: "STUDENT",
      },
    ]);

    const res = await resolveGoogleUser(store, {
      googleId: "google-sub-new",
      email: "student@example.com",
      emailVerified: true,
      name: "Student",
    });

    expect(res).toEqual({ ok: false, errorCode: "OAuthAccountNotLinked" });
  });

  test("links Google ID when matching email is already verified or passwordless", async () => {
    const store = createInMemoryUserStore([
      {
        id: "verified-1",
        name: "Verified Account",
        email: "verified@example.com",
        passwordHash: "$2a$10$existingHashValue",
        googleId: null,
        emailVerified: new Date("2026-02-01T00:00:00Z"),
        image: null,
        role: "STUDENT",
      },
    ]);

    const res = await resolveGoogleUser(store, {
      googleId: "google-sub-verified",
      email: "verified@example.com",
      emailVerified: true,
      image: "https://example.com/v.png",
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.user.id).toBe("verified-1");
    expect(res.user.googleId).toBe("google-sub-verified");
  });

  test("rejects sign-in when email is already bound to a different Google subject ID", async () => {
    const store = createInMemoryUserStore([
      {
        id: "user-g1",
        name: "Student One",
        email: "student@example.com",
        passwordHash: null,
        googleId: "google-sub-original",
        emailVerified: new Date("2026-01-01T00:00:00Z"),
        image: null,
        role: "STUDENT",
      },
    ]);

    const res = await resolveGoogleUser(store, {
      googleId: "google-sub-different",
      email: "student@example.com",
      emailVerified: true,
    });

    expect(res).toEqual({ ok: false, errorCode: "OAuthAccountNotLinked" });
  });

  test("recovers cleanly from P2002 race condition during user creation", async () => {
    const existing: AuthUserRecord = {
      id: "raced-user",
      name: "Raced Student",
      email: "raced@example.com",
      passwordHash: null,
      googleId: "google-sub-raced",
      emailVerified: new Date(),
      image: null,
      role: "STUDENT",
    };

    const findUnique = vi
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(existing);

    const store: AuthUserStore = {
      findUnique,
      async create() {
        const err = new Error("Unique constraint failed") as Error & {
          code?: string;
        };
        err.code = "P2002";
        throw err;
      },
      async update() {
        throw new Error("Should not update");
      },
    };

    const res = await resolveGoogleUser(store, {
      googleId: "google-sub-raced",
      email: "raced@example.com",
      emailVerified: true,
    });

    expect(res).toEqual({ ok: true, user: existing });
  });
});

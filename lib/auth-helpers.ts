import type { UserRole } from "@prisma/client";

export interface AuthUserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string | null;
  googleId: string | null;
  emailVerified: Date | null;
  image: string | null;
  role: UserRole;
}

export interface AuthUserStore {
  findUnique(args: {
    where: { id?: string; email?: string; googleId?: string };
  }): Promise<AuthUserRecord | null>;
  create(args: {
    data: {
      name: string;
      email: string;
      passwordHash: null;
      googleId: string;
      emailVerified: Date;
      image: string | null;
    };
  }): Promise<AuthUserRecord>;
  update(args: {
    where: { id: string };
    data: {
      name?: string;
      googleId?: string;
      emailVerified?: Date | null;
      image?: string | null;
    };
  }): Promise<AuthUserRecord>;
}

export interface GoogleSignInInput {
  email?: string | null;
  emailVerified?: boolean | null;
  googleId?: string | null;
  name?: string | null;
  image?: string | null;
}

export type ResolveGoogleUserResult =
  | { ok: true; user: AuthUserRecord }
  | { ok: false; errorCode: "AccessDenied" | "OAuthAccountNotLinked" };

/** Returns configured Google OAuth credentials, supporting GOOGLE_* and AUTH_GOOGLE_* keys. */
export function getGoogleOAuthCredentials(
  env: Record<string, string | undefined> = process.env
): { clientId: string; clientSecret: string } | null {
  const clientId = (env.GOOGLE_CLIENT_ID || env.AUTH_GOOGLE_ID)?.trim();
  const clientSecret = (
    env.GOOGLE_CLIENT_SECRET || env.AUTH_GOOGLE_SECRET
  )?.trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

/** Returns true when non-empty Google OAuth credentials are configured. */
export function isGoogleAuthConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  return Boolean(getGoogleOAuthCredentials(env));
}

/** Validates and returns a same-origin relative callback path. */
export function getSafeCallbackPath(rawUrl?: string | null): string {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return "/dashboard";
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.startsWith("/\\")) {
    return trimmed;
  }
  return "/dashboard";
}

/** Maps NextAuth / Auth.js error query codes to user-facing login messages. */
export function formatAuthErrorMessage(errorCode?: string | null): string | null {
  switch (errorCode) {
    case "OAuthAccountNotLinked":
      return "An account with this email already exists using email and password. Sign in with your password to verify your email and unlock Google sign-in.";
    case "AccessDenied":
      return "Google sign-in was cancelled or your Google email could not be verified.";
    case "OAuthSignin":
    case "OAuthCallback":
    case "OAuthCallbackError":
      return "Unable to complete Google sign-in right now. Please try again.";
    case "Configuration":
      return "Google sign-in is not configured correctly. Please try email and password or contact support.";
    case "CredentialsSignin":
      return "Invalid email or password.";
    default:
      return errorCode
        ? "Sign-in could not be completed. Please try again."
        : null;
  }
}

/**
 * Resolves or creates a PostgreSQL user for a verified Google OAuth sign-in.
 * Guards against silent pre-hijacking when an unverified password account owns the email.
 */
export async function resolveGoogleUser(
  userStore: AuthUserStore,
  input: GoogleSignInInput
): Promise<ResolveGoogleUserResult> {
  const googleId = input.googleId?.trim();
  const normalizedEmail = input.email?.trim().toLowerCase();

  if (!googleId || !normalizedEmail || input.emailVerified !== true) {
    return { ok: false, errorCode: "AccessDenied" };
  }

  const displayName = (
    input.name?.trim() ||
    normalizedEmail.split("@")[0] ||
    "Student"
  ).slice(0, 100);
  const image = input.image?.trim() || null;

  const existingByGoogle = await userStore.findUnique({
    where: { googleId },
  });

  if (existingByGoogle) {
    const needsProfileSync =
      (image !== null && existingByGoogle.image !== image) ||
      !existingByGoogle.emailVerified;
    if (!needsProfileSync) {
      return { ok: true, user: existingByGoogle };
    }
    const updated = await userStore.update({
      where: { id: existingByGoogle.id },
      data: {
        image,
        emailVerified: existingByGoogle.emailVerified ?? new Date(),
      },
    });
    return { ok: true, user: updated };
  }

  const existingByEmail = await userStore.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingByEmail) {
    // Reject auto-linking against unverified password accounts so a pre-created password
    // cannot unlock a student's newly attached Google session.
    if (existingByEmail.passwordHash && !existingByEmail.emailVerified) {
      return { ok: false, errorCode: "OAuthAccountNotLinked" };
    }

    if (existingByEmail.googleId && existingByEmail.googleId !== googleId) {
      return { ok: false, errorCode: "OAuthAccountNotLinked" };
    }

    const updated = await userStore.update({
      where: { id: existingByEmail.id },
      data: {
        googleId,
        emailVerified: existingByEmail.emailVerified ?? new Date(),
        image: existingByEmail.image ?? image,
      },
    });
    return { ok: true, user: updated };
  }

  try {
    const created = await userStore.create({
      data: {
        name: displayName,
        email: normalizedEmail,
        passwordHash: null,
        googleId,
        emailVerified: new Date(),
        image,
      },
    });
    return { ok: true, user: created };
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    if (code === "P2002") {
      const racedUser = await userStore.findUnique({ where: { googleId } });
      if (racedUser) {
        return { ok: true, user: racedUser };
      }
    }
    throw error;
  }
}

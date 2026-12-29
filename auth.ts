import NextAuth, { CredentialsSignin, type NextAuthConfig } from "next-auth";
import type { DefaultSession } from "next-auth";
import type { Provider } from "next-auth/providers";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";
import {
  getGoogleOAuthCredentials,
  resolveGoogleUser,
} from "@/lib/auth-helpers";
import { isEmailOtpConfigured } from "@/lib/email-otp";
import { checkRateLimit, extractClientIp } from "@/lib/rate-limit";
import bcrypt from "bcryptjs";
import type { UserRole } from "@prisma/client";

class EmailNotVerifiedError extends CredentialsSignin {
  code = "email_not_verified";
}

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      role: UserRole;
    };
  }
}

interface GoogleOAuthProfile {
  email?: string;
  email_verified?: boolean;
  sub?: string;
  name?: string;
  picture?: string;
}

function buildAuthConfig(): NextAuthConfig {
  const providers: Provider[] = [];
  const googleCreds = getGoogleOAuthCredentials();

  if (googleCreds) {
    providers.push(
      Google({
        clientId: googleCreds.clientId,
        clientSecret: googleCreds.clientSecret,
      })
    );
  }

  providers.push(
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const email = String(credentials?.email ?? "")
          .trim()
          .toLowerCase();
        const password = String(credentials?.password ?? "");

        if (!email || !password || password.length > 72) {
          return null;
        }

        const clientIp = extractClientIp(request?.headers);
        const [pairRate, ipRate] = await Promise.all([
          checkRateLimit(`login:${clientIp}:${email}`, 10, 5 * 60 * 1000, {
            db: prisma,
          }),
          checkRateLimit(`login-ip:${clientIp}`, 30, 5 * 60 * 1000, {
            db: prisma,
          }),
        ]);
        if (!pairRate.allowed || !ipRate.allowed) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email },
        });

        if (!user || !user.passwordHash) {
          return null;
        }

        const isMatch = await bcrypt.compare(password, user.passwordHash);
        if (!isMatch) {
          return null;
        }

        if (isEmailOtpConfigured() && !user.emailVerified) {
          throw new EmailNotVerifiedError();
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        };
      },
    })
  );

  return {
    providers,
    session: { strategy: "jwt" },
    trustHost: true,
    callbacks: {
      async signIn({ user, account, profile }) {
        if (account?.provider !== "google") {
          return true;
        }

        const googleProfile = profile as GoogleOAuthProfile | undefined;
        try {
          const resolved = await resolveGoogleUser(prisma.user, {
            email: googleProfile?.email ?? user.email,
            emailVerified: googleProfile?.email_verified ?? null,
            googleId: googleProfile?.sub ?? account.providerAccountId,
            name: googleProfile?.name ?? user.name,
            image: googleProfile?.picture ?? user.image,
          });

          if (!resolved.ok) {
            return `/login?error=${resolved.errorCode}`;
          }

          return true;
        } catch (error) {
          console.error("Google OAuth signIn error:", error);
          return "/login?error=OAuthCallbackError";
        }
      },
      async jwt({ token, user, account, profile }) {
        if (account?.provider === "google") {
          const googleProfile = profile as GoogleOAuthProfile | undefined;
          const resolved = await resolveGoogleUser(prisma.user, {
            email: googleProfile?.email ?? user?.email,
            emailVerified: googleProfile?.email_verified ?? null,
            googleId: googleProfile?.sub ?? account.providerAccountId,
            name: googleProfile?.name ?? user?.name,
            image: googleProfile?.picture ?? user?.image,
          });

          if (!resolved.ok) {
            token.invalid = true;
            return token;
          }

          token.id = resolved.user.id;
          token.name = resolved.user.name;
          token.email = resolved.user.email;
          token.role = resolved.user.role;
          token.invalid = false;
          return token;
        }

        if (user) {
          token.id = user.id;
          token.name = user.name;
          token.email = user.email;
          token.role = (user as { role?: UserRole }).role;
          token.invalid = false;
          return token;
        }

        if (token.id) {
          try {
            const dbUser = await prisma.user.findUnique({
              where: { id: String(token.id) },
              select: { role: true, name: true, email: true },
            });
            if (!dbUser) {
              token.invalid = true;
            } else {
              token.role = dbUser.role;
              token.name = dbUser.name;
              token.email = dbUser.email;
              token.invalid = false;
            }
          } catch (error) {
            console.error("JWT user sync error:", error);
          }
        }

        return token;
      },
      async session({ session, token }) {
        if (token.invalid) {
          session.user.id = "";
          session.user.name = "";
          session.user.email = "";
          session.user.role = "STUDENT" as UserRole;
          return session;
        }

        if (session.user) {
          session.user.id = token.id ? String(token.id) : "";
          session.user.name = token.name ? String(token.name) : "";
          session.user.email = token.email ? String(token.email) : "";
          session.user.role = token.role as UserRole;
        }
        return session;
      },
    },
    pages: {
      signIn: "/login",
      error: "/login",
    },
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth(() =>
  buildAuthConfig()
);

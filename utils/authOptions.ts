import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import prisma from "@/utils/db";
import { nanoid } from "nanoid";

const providers: any[] = [
  CredentialsProvider({
      id: "credentials",
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials: any) {
        try {
          const user = await prisma.user.findFirst({
            where: {
              email: credentials?.email,
            },
          });
          if (user && user.password) {
            const isPasswordCorrect = await bcrypt.compare(
              credentials.password,
              user.password
            );
            if (isPasswordCorrect) {
              const displayName = user.name
                ? (user.lastname ? `${user.lastname} ${user.name}`.trim() : user.name)
                : (user.lastname || user.email.split("@")[0]);

              return {
                id: user.id,
                email: user.email,
                role: user.role,
                name: displayName,
                lastname: user.lastname || null,
                phone: user.phone || null,
                address: user.address || null,
              };
            }
          }
        } catch (err: any) {
          throw new Error(err?.message || "Authentication error");
        }
        return null;
      },
    }),
];

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  providers.push(
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    })
  );
}

export const authOptions: any = {
  // Configure one or more authentication providers
  providers,
  callbacks: {
    async signIn({ user, account }: { user: any; account: any }) {
      if (account?.provider === "credentials") {
        return true;
      }

      // Handle OAuth providers
      if (account?.provider === "github" || account?.provider === "google") {
        try {
          if (!user?.email) return false;
          const normalizedEmail = user.email.trim().toLowerCase();

          // Check if user exists in database
          const existingUser = await prisma.user.findFirst({
            where: {
              email: normalizedEmail,
            },
          });

          if (!existingUser) {
            // Create new user for OAuth providers
            await prisma.user.create({
              data: {
                id: nanoid(),
                email: normalizedEmail,
                name: user.name ? String(user.name).trim().slice(0, 50) : null,
                role: "user",
                password: null,
              },
            });
          }
          return true;
        } catch (error) {
          console.error("Error in signIn callback:", error);
          return false;
        }
      }

      return true;
    },
    async jwt({ token, user, account }: any) {
      if (user) {
        if (account?.provider === "google" || account?.provider === "github") {
          const normalizedEmail = user.email?.trim().toLowerCase();
          const dbUser = normalizedEmail
            ? await prisma.user.findFirst({ where: { email: normalizedEmail } })
            : null;

          if (dbUser) {
            const displayName = dbUser.name
              ? (dbUser.lastname ? `${dbUser.lastname} ${dbUser.name}`.trim() : dbUser.name)
              : (dbUser.lastname || user.name || dbUser.email.split("@")[0]);

            token.id = dbUser.id;
            token.role = dbUser.role || "user";
            token.name = displayName;
            token.lastname = dbUser.lastname || null;
            token.phone = dbUser.phone || null;
            token.address = dbUser.address || null;
          }
        } else {
          token.role = user.role;
          token.id = user.id;
          token.name = user.name;
          token.lastname = user.lastname;
          token.phone = user.phone;
          token.address = user.address;
        }
        token.iat = Math.floor(Date.now() / 1000); // Issued at time
      }

      // Check if token is expired (15 minutes)
      const now = Math.floor(Date.now() / 1000);
      const tokenAge = now - ((token.iat as number) || now);
      const maxAge = 15 * 60; // 15 minutes

      if (tokenAge > maxAge) {
        // Token expired, return empty object to force re-authentication
        return {};
      }

      return token;
    },
    async session({ session, token }: any) {
      if (token && session?.user) {
        session.user.role = token.role as string;
        session.user.id = token.id as string;
        session.user.name = token.name as string;
        session.user.lastname = token.lastname as string;
        session.user.phone = token.phone as string;
        session.user.address = token.address as string;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
    error: "/login", // Redirect to login page on auth errors
  },
  session: {
    strategy: "jwt",
    maxAge: 15 * 60, // 15 minutes in seconds
    updateAge: 5 * 60, // Update session every 5 minutes
  },
  jwt: {
    maxAge: 15 * 60, // 15 minutes in seconds
  },
  secret: process.env.NEXTAUTH_SECRET,
  debug: process.env.NODE_ENV === "development",
};

import NextAuth, { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      rol: "ALUMNO" | "PROFESOR";
    } & DefaultSession["user"];
  }

  interface User {
    rol: "ALUMNO" | "PROFESOR";
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    rol: "ALUMNO" | "PROFESOR";
  }
}

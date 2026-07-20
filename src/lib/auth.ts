import { NextAuthOptions } from "next-auth";
import AzureADProvider from "next-auth/providers/azure-ad";
import GoogleProvider from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";

export const authOptions: NextAuthOptions = {
  providers: [
    AzureADProvider({
      clientId: process.env.AZURE_AD_CLIENT_ID || "",
      clientSecret: process.env.AZURE_AD_CLIENT_SECRET || "",
      tenantId: process.env.AZURE_AD_TENANT_ID || "",
      authorization: {
        params: { scope: "openid profile email" },
      },
    }),
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (!user.email) return false;

      const email = user.email.toLowerCase();
      const domain = email.split("@")[1];
      const provider = account?.provider;

      // 1. Validación estricta de dominios según el proveedor
      if (provider === "azure-ad") {
        if (domain !== "uade.edu.ar") {
          return false; // Microsoft solo permitido para UADE
        }
      } else if (provider === "google") {
        if (domain !== "goethe.edu.ar" && domain !== "goethemail.net") {
          return false; // Google solo permitido para Goethe
        }
      } else {
        return false; // No se permiten otros proveedores
      }

      try {
        // 2. Sincronizar el usuario con la base de datos (Upsert)
        // Buscamos si existe
        const usuarioExistente = await prisma.usuario.findUnique({
          where: { email },
        });

        if (!usuarioExistente) {
          // Si es el primer usuario en el sistema, lo hacemos PROFESOR por conveniencia,
          // de lo contrario todos se registran por defecto como ALUMNO.
          const totalUsuarios = await prisma.usuario.count();
          const rolInicial = totalUsuarios === 0 ? "PROFESOR" : "ALUMNO";

          await prisma.usuario.create({
            data: {
              email,
              nombre: user.name || null,
              rol: rolInicial,
            },
          });
        }
        return true;
      } catch (error) {
        console.error("Error al sincronizar usuario en login:", error);
        // Permitimos el login para evitar bloquear al usuario ante un fallo de escritura de perfil,
        // pero en producción se podría retornar false si se requiere consistencia estricta.
        return true;
      }
    },
    async jwt({ token, user }) {
      // Si el login acaba de suceder, 'user' está disponible
      if (user?.email) {
        try {
          const dbUser = await prisma.usuario.findUnique({
            where: { email: user.email.toLowerCase() },
          });
          if (dbUser) {
            token.id = dbUser.id;
            token.rol = dbUser.rol;
          }
        } catch (error) {
          console.error("Error al obtener rol del usuario en JWT:", error);
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.rol = token.rol as "ALUMNO" | "PROFESOR";
      }
      return session;
    },
  },
  pages: {
    signIn: "/auth/signin", // Página de login personalizada
    error: "/auth/error",   // Página de errores de login
  },
  session: {
    strategy: "jwt",
  },
  secret: process.env.NEXTAUTH_SECRET,
};

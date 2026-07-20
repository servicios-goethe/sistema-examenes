import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  // Validar CRON_SECRET opcionalmente para asegurar el endpoint frente a llamadas externas
  const authHeader = request.headers.get("authorization");
  if (
    process.env.CRON_SECRET &&
    authHeader !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    // Realizamos una consulta ligera a la base de datos para mantenerla activa (warm)
    const userCount = await prisma.usuario.count();
    return NextResponse.json({
      success: true,
      message: "Database pinged successfully",
      timestamp: new Date().toISOString(),
      userCount,
    });
  } catch (error: any) {
    console.error("Database keep-alive error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to ping database",
      },
      { status: 500 }
    );
  }
}

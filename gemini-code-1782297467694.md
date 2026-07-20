# Estado del Proyecto: Sistema de Exámenes Universitarios

**Fecha de actualización:** 16 de Junio de 2026
**Objetivo:** Plataforma web para la toma de exámenes basados en casos de análisis con respuestas de texto plano, corrección asistida por IA y medidas anti-trampas.

---

## 1. Stack Tecnológico (100% Gratuito)

* **Frontend y Backend:** Next.js (App Router, TypeScript, Tailwind CSS).
* **Hosting:** Vercel (Plan Hobby).
* **Base de Datos:** Supabase (PostgreSQL - Plan Gratuito).
* **ORM:** Prisma.
* **Autenticación:** Auth.js (NextAuth) integrado con Microsoft Entra ID (Azure AD).

---

## 2. Definiciones de Lógica Core y Seguridad

### 2.1. Control de Tiempo
* El tiempo no se controla con el reloj del navegador (vulnerable).
* Se registra la `horaInicio` en el servidor (Base de Datos) al comenzar el intento.
* Al entregar, el servidor valida la diferencia entre `horaActual` y `horaInicio`.

### 2.2. Sistema Anti-Trampas (Pérdida de Foco)
* Uso de APIs nativas: `visibilitychange` (cambio de pestaña) y `blur` (clic en otra ventana/app).
* **Sistema de Strikes:** La primera pérdida de foco pausa el examen, oscurece la pantalla y suma una advertencia en la base de datos.
* La segunda pérdida de foco fuerza la entrega automática del examen (Estado: `CERRADO_POR_FALTA`).

### 2.3. Resiliencia de Datos (Autoguardado)
* Se implementará un *polling* en segundo plano.
* Las respuestas escritas en los campos de texto (`textarea`) se enviarán a la base de datos cada 3 minutos mediante un endpoint de *Upsert* para evitar la pérdida de progreso si se cae la conexión o el navegador crashea.

### 2.4. Exportación para Corrección con IA
* El panel de administración compilará las respuestas de cada `IntentoExamen`.
* Se generará un archivo `.md` estructurado que incluirá el contexto del caso, la consigna y la respuesta del alumno.
* **Seguridad:** Se sanitizará el texto del alumno (encapsulándolo en bloques de cita `>`) para prevenir inyecciones de *prompt* (Prompt Injection) que busquen engañar a la IA evaluadora.

### 2.5. Prevención de Suspensión de Base de Datos
* Para evitar que Supabase pause el proyecto gratuito por inactividad tras 7 días, se configurará un *Cron Job* (ping automatizado) que realice una consulta ligera a la base de datos cada 3 días.

---

## 3. Esquema de Base de Datos (Prisma)

```prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}

generator client {
  provider = "prisma-client-js"
}

model Usuario {
  id            String          @id @default(uuid())
  email         String          @unique
  nombre        String?
  rol           Rol             @default(ALUMNO)
  intentos      IntentoExamen[]
}

enum Rol {
  ALUMNO
  PROFESOR
}

model Examen {
  id            String          @id @default(uuid())
  titulo        String
  activo        Boolean         @default(false)
  tiempoMinutos Int
  casos         Caso[]
  intentos      IntentoExamen[]
}

model Caso {
  id            String     @id @default(uuid())
  examenId      String
  examen        Examen     @relation(fields: [examenId], references: [id])
  titulo        String
  contexto      String     @db.Text
  preguntas     Pregunta[]
}

model Pregunta {
  id            String      @id @default(uuid())
  casoId        String
  caso          Caso        @relation(fields: [casoId], references: [id])
  texto         String
  puntosMax     Int         @default(10)
  respuestas    Respuesta[]
}

model IntentoExamen {
  id            String      @id @default(uuid())
  usuarioId     String
  usuario       Usuario     @relation(fields: [usuarioId], references: [id])
  examenId      String
  examen        Examen      @relation(fields: [examenId], references: [id])
  
  horaInicio    DateTime    @default(now())
  horaFin       DateTime?
  advertencias  Int         @default(0)
  estado        EstadoExamen @default(EN_CURSO)
  
  respuestas    Respuesta[]
}

enum EstadoExamen {
  EN_CURSO
  ENTREGADO
  CERRADO_POR_FALTA
}

model Respuesta {
  id             String        @id @default(uuid())
  intentoId      String
  intento        IntentoExamen @relation(fields: [intentoId], references: [id])
  preguntaId     String
  pregunta       Pregunta      @relation(fields: [preguntaId], references: [id])
  textoRespuesta String        @db.Text
  puntajeDado    Int?
}
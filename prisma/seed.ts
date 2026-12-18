import "dotenv/config";
import { hash } from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { UserRole } from "../src/generated/prisma/enums";

/**
 * Seed akun fiktif untuk pengujian lokal (idempoten, aman dijalankan berulang).
 * Spec: Milestone 1 Technical Document §4.6
 *
 * Jalankan: npm run db:seed
 */

const SEED_USERS = [
  {
    name: "Recruiter Fiktif",
    email: "recruiter@proofhire.test",
    password: "Recruiter123!",
    role: UserRole.RECRUITER,
  },
  {
    name: "Kandidat Fiktif",
    email: "candidate@proofhire.test",
    password: "Candidate123!",
    role: UserRole.CANDIDATE,
  },
] as const;

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL belum di-set. Salin .env.example menjadi .env.");
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    for (const user of SEED_USERS) {
      const passwordHash = await hash(user.password, 10);

      await prisma.user.upsert({
        where: { email: user.email },
        update: { name: user.name, role: user.role, passwordHash },
        create: {
          name: user.name,
          email: user.email,
          role: user.role,
          passwordHash,
        },
      });

      console.log(`✓ ${user.role.padEnd(9)} ${user.email}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Seed gagal:", error);
  process.exit(1);
});

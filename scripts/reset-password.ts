import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { randomBytes, scrypt as scryptCb } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb);

function arg(name: string): string {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? (process.argv[index + 1] ?? "") : "";
}

const email = arg("email").trim().toLowerCase();
const password = arg("password");
if (!email.includes("@") || password.length < 10) throw new Error("Usage: --email --password");
const salt = randomBytes(16).toString("hex");
const derived = (await scrypt(password, salt, 64)) as Buffer;
const passwordHash = `scrypt$${salt}$${derived.toString("hex")}`;
const url = process.env.DATABASE_MIGRATE_URL ?? process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_MIGRATE_URL required");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
await prisma.user.update({ where: { email }, data: { passwordHash } });
await prisma.session.updateMany({ where: { user: { email } }, data: { revokedAt: new Date() } });
console.log(`Password updated for ${email}`);
await prisma.$disconnect();

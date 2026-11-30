import bcrypt from "bcryptjs";
import { Prisma } from "@/generated/prisma/client";
import { Role } from "@/generated/prisma/enums";
import { isManager, type Viewer } from "../viewer";
import { ManagerOnlyError } from "./attendance";

export const MIN_PASSWORD_LENGTH = 8;
const HASH_ROUNDS = 10;

export class AccountError extends Error {
  constructor(readonly code: "wrongPassword" | "weakPassword" | "emailTaken" | "lastManager" | "notFound" | "selfDemote") {
    super(code);
  }
}

function checkStrength(password: string) {
  if (password.length < MIN_PASSWORD_LENGTH) throw new AccountError("weakPassword");
}

export async function changeOwnPassword(viewer: Viewer, currentPassword: string, newPassword: string) {
  checkStrength(newPassword);
  const user = await viewer.db.user.findUnique({ where: { id: viewer.id }, select: { passwordHash: true } });
  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) throw new AccountError("wrongPassword");
  const updated = await viewer.db.user.update({
    where: { id: viewer.id },
    data: { passwordHash: await bcrypt.hash(newPassword, HASH_ROUNDS), sessionVersion: { increment: 1 } },
    select: { sessionVersion: true },
  });
  return updated.sessionVersion;
}

export async function resetPassword(viewer: Viewer, userId: string, newPassword: string) {
  if (!isManager(viewer)) throw new ManagerOnlyError("Only managers can reset passwords");
  checkStrength(newPassword);
  const result = await viewer.db.user.updateMany({
    where: { id: userId },
    data: { passwordHash: await bcrypt.hash(newPassword, HASH_ROUNDS), sessionVersion: { increment: 1 } },
  });
  if (result.count === 0) throw new AccountError("notFound");
}

export async function getStaffMember(viewer: Viewer, userId: string) {
  if (!isManager(viewer)) throw new ManagerOnlyError("Only managers can edit staff");
  return viewer.db.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, role: true, active: true, createdAt: true },
  });
}

export async function updateStaffMember(viewer: Viewer, userId: string, input: { name: string; email: string; role: Role }) {
  if (!isManager(viewer)) throw new ManagerOnlyError("Only managers can edit staff");
  const current = await viewer.db.user.findUnique({ where: { id: userId }, select: { role: true, active: true } });
  if (!current) throw new AccountError("notFound");

  const demoting = current.role === Role.MANAGER && input.role === Role.STAFF;
  if (demoting && userId === viewer.id) throw new AccountError("selfDemote");
  if (demoting && current.active) {
    const managers = await viewer.db.user.count({ where: { role: Role.MANAGER, active: true } });
    if (managers <= 1) throw new AccountError("lastManager");
  }

  try {
    await viewer.db.user.update({
      where: { id: userId },
      data: {
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        role: input.role,
        ...(input.role !== current.role ? { sessionVersion: { increment: 1 } } : {}),
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new AccountError("emailTaken");
    throw error;
  }
}

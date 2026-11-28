import bcrypt from 'bcryptjs';
import { User } from '@/models';
import { generatePassword } from './utils';
import type { Role } from '@/types';

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export function studentEmail(admissionNo: string, slug: string) {
  const safe = admissionNo.toLowerCase().replace(/[^a-z0-9]/g, '');
  return `${safe}@${slug}.student`;
}

export function teacherEmail(employeeId: string, slug: string) {
  const safe = employeeId.toLowerCase().replace(/[^a-z0-9]/g, '');
  return `${safe}@${slug}.teacher`;
}

interface CreateAccountInput {
  name: string;
  email: string;
  password?: string;
  role: Role;
  schoolId: string | null;
  studentId?: string | null;
  teacherId?: string | null;
  permissions?: string[];
  createdBy?: string | null;
}

/** Creates a login account and returns the generated credentials exactly once. */
export async function createLoginAccount(input: CreateAccountInput) {
  const password = input.password && input.password.length >= 6 ? input.password : generatePassword(10);
  const passwordHash = await hashPassword(password);
  const user = await User.create({
    name: input.name,
    email: input.email.toLowerCase(),
    passwordHash,
    role: input.role,
    schoolId: input.schoolId,
    studentId: input.studentId ?? null,
    teacherId: input.teacherId ?? null,
    permissions: input.permissions ?? [],
    mustChangePassword: true,
    createdBy: input.createdBy ?? null,
  });
  return { user, password };
}

export async function resetAccountPassword(userId: string) {
  const password = generatePassword(10);
  const passwordHash = await hashPassword(password);
  await User.updateOne({ _id: userId }, { $set: { passwordHash, mustChangePassword: true } });
  return password;
}

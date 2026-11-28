import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { connectDB } from './db';
import { School, User, AuditLog } from '@/models';
import { verifyImpersonationToken } from './impersonation';
import type { Role } from '@/types';

async function loadSchool(schoolId: string | null) {
  if (!schoolId) return null;
  await connectDB();
  return School.findOne({ _id: schoolId, isDeleted: false }).lean();
}

export const authOptions: NextAuthOptions = {
  session: { strategy: 'jwt', maxAge: 60 * 60 * 12 },
  pages: { signIn: '/login' },
  providers: [
    CredentialsProvider({
      id: 'credentials',
      name: 'Email and password',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error('Email and password are required');
        }
        await connectDB();
        const user = await User.findOne({
          email: credentials.email.toLowerCase().trim(),
          isDeleted: false,
        }).select('+passwordHash');

        if (!user) throw new Error('Invalid email or password');
        const valid = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!valid) throw new Error('Invalid email or password');
        if (!user.isActive) throw new Error('This account has been disabled. Contact your administrator.');

        let schoolName: string | null = null;
        if (user.schoolId) {
          const school = await loadSchool(String(user.schoolId));
          if (!school) throw new Error('Your school no longer exists.');
          if (school.isDeleted) throw new Error('Your school has been removed.');
          if (!school.isActive || school.planStatus === 'suspended') {
            throw new Error('Your school account is suspended. Contact the platform administrator.');
          }
          schoolName = school.name;
        }

        await User.updateOne({ _id: user._id }, { $set: { lastLogin: new Date() } });

        return {
          id: String(user._id),
          name: user.name,
          email: user.email,
          role: user.role as Role,
          schoolId: user.schoolId ? String(user.schoolId) : null,
          schoolName,
          studentId: user.studentId ? String(user.studentId) : null,
          teacherId: user.teacherId ? String(user.teacherId) : null,
          permissions: user.permissions ?? [],
          impersonatedBy: null,
        };
      },
    }),
    CredentialsProvider({
      id: 'impersonate',
      name: 'Impersonation',
      credentials: { token: { label: 'Token', type: 'text' } },
      async authorize(credentials) {
        if (!credentials?.token) throw new Error('Impersonation token missing');
        const payload = verifyImpersonationToken(credentials.token);
        if (!payload) throw new Error('This impersonation link is invalid or expired');

        await connectDB();
        const [target, actor] = await Promise.all([
          User.findOne({ _id: payload.targetUserId, isDeleted: false }),
          User.findOne({ _id: payload.adminId, isDeleted: false }),
        ]);
        if (!target || !actor || actor.role !== 'superadmin') {
          throw new Error('Impersonation target not found');
        }

        const school = target.schoolId ? await loadSchool(String(target.schoolId)) : null;

        await AuditLog.create({
          schoolId: target.schoolId ?? null,
          userId: actor._id,
          userEmail: actor.email,
          action: 'IMPERSONATE_LOGIN',
          entity: 'User',
          entityId: String(target._id),
          meta: { targetEmail: target.email, targetRole: target.role },
          impersonatedBy: actor._id,
        });

        return {
          id: String(target._id),
          name: target.name,
          email: target.email,
          role: target.role as Role,
          schoolId: target.schoolId ? String(target.schoolId) : null,
          schoolName: school?.name ?? null,
          studentId: target.studentId ? String(target.studentId) : null,
          teacherId: target.teacherId ? String(target.teacherId) : null,
          permissions: target.permissions ?? [],
          impersonatedBy: String(actor._id),
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.schoolId = user.schoolId ?? null;
        token.schoolName = user.schoolName ?? null;
        token.studentId = user.studentId ?? null;
        token.teacherId = user.teacherId ?? null;
        token.permissions = user.permissions ?? [];
        token.impersonatedBy = user.impersonatedBy ?? null;
      }
      return token;
    },
    async session({ session, token }) {
      session.user = {
        ...session.user,
        id: token.id,
        role: token.role,
        schoolId: token.schoolId ?? null,
        schoolName: token.schoolName ?? null,
        studentId: token.studentId ?? null,
        teacherId: token.teacherId ?? null,
        permissions: token.permissions ?? [],
        impersonatedBy: token.impersonatedBy ?? null,
      };
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
  debug: false,
};

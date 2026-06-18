import db from '../db/database';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, LoginRequest, LoginResponse } from '../../shared/types';

const JWT_SECRET = process.env.JWT_SECRET || 'library-booking-secret-key-2024';

class AuthService {
  async login(credentials: LoginRequest): Promise<{ success: boolean; data?: LoginResponse; message?: string }> {
    const user = db.prepare(`
      SELECT u.*, d.name as department_name
      FROM users u
      INNER JOIN departments d ON u.department_id = d.id
      WHERE u.username = ? AND u.role = ?
    `).get(credentials.username, credentials.role) as any;

    if (!user) {
      return { success: false, message: '用户名或密码错误' };
    }

    const isValidPassword = await bcrypt.compare(credentials.password, user.password_hash);
    if (!isValidPassword) {
      return { success: false, message: '用户名或密码错误' };
    }

    const userData: User = {
      id: user.id,
      name: user.name,
      username: user.username,
      departmentId: user.department_id,
      role: user.role
    };

    const token = jwt.sign(
      { userId: user.id, role: user.role, departmentId: user.department_id },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    return {
      success: true,
      data: {
        token,
        user: userData
      }
    };
  }

  verifyToken(token: string): { userId: string; role: string; departmentId: string } | null {
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as { userId: string; role: string; departmentId: string };
      return decoded;
    } catch (e) {
      return null;
    }
  }

  async getUserById(userId: string): Promise<User | null> {
    const user = db.prepare(`
      SELECT * FROM users WHERE id = ?
    `).get(userId) as any;

    if (!user) return null;

    return {
      id: user.id,
      name: user.name,
      username: user.username,
      departmentId: user.department_id,
      role: user.role
    };
  }
}

export const authService = new AuthService();
export default AuthService;

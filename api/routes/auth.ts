import { Router, Response } from 'express';
import { authService } from '../services/AuthService';
import { LoginRequest } from '../../shared/types';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();

router.post('/login', async (req: AuthRequest, res: Response) => {
  try {
    const credentials: LoginRequest = req.body;
    const result = await authService.login(credentials);
    
    if (!result.success) {
      res.status(401).json({ success: false, error: result.message });
      return;
    }

    res.json({ success: true, data: result.data });
  } catch (e) {
    res.status(500).json({ success: false, error: '登录失败' });
  }
});

router.get('/me', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const user = await authService.getUserById(userId);
    
    if (!user) {
      res.status(404).json({ success: false, error: '用户不存在' });
      return;
    }

    res.json({ success: true, data: { user } });
  } catch (e) {
    res.status(500).json({ success: false, error: '获取用户信息失败' });
  }
});

export default router;

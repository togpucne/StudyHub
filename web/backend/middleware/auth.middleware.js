import jwtReal from 'jsonwebtoken';
import User from '../models/user/user.model.js';

// ─── optionalProtect: Optional JWT auth — attaches req.user if valid token provided ─
export const optionalProtect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.query && req.query.token) {
    token = req.query.token;
  }

  if (token) {
    try {
      const decoded = jwtReal.verify(token, process.env.JWT_SECRET || 'studyhub_jwt_secret_2024!@#$');
      req.user = await User.findById(decoded.id).select('-password');
    } catch (error) {
      // Token is invalid or expired for optional auth route — treat request as guest (req.user = undefined)
      req.user = undefined;
    }
  }
  next();
};

// ─── verifyToken: Strict auth — requires valid JWT, rejects locked accounts ───
export const verifyToken = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.query && req.query.token) {
    token = req.query.token;
  }

  if (token) {
    try {
      const decoded = jwtReal.verify(token, process.env.JWT_SECRET || 'studyhub_jwt_secret_2024!@#$');
      const user = await User.findById(decoded.id).select('-password');

      if (!user) {
        return res.status(401).json({ message: 'Người dùng không tồn tại hoặc đã bị xóa' });
      }

      if (user.status === false) {
        return res.status(403).json({ message: 'Tài khoản của bạn đã bị khóa bởi Quản trị viên.' });
      }

      req.user = user;
      return next();
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        return res.status(401).json({
          code: 'TOKEN_EXPIRED',
          message: 'Token đã hết hạn'
        });
      }
      console.warn('[verifyToken] Invalid token error:', error.message);
      return res.status(401).json({
        code: 'INVALID_TOKEN',
        message: 'Token không hợp lệ'
      });
    }
  }

  return res.status(401).json({
    code: 'NO_TOKEN',
    message: 'Vui lòng đăng nhập để truy cập tài nguyên này'
  });
};

// ─── protect: Strict authentication requirement ──────────────────────────────
export const protect = verifyToken;

// ─── requireAdmin: Checks req.user.role === 'admin', used AFTER verifyToken ──
export const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Truy cập bị từ chối. Chỉ dành cho Quản trị viên.' });
  }
  next();
};

// ─── checkRole: Generic role guard ────────────────────────────────────────────
export const checkRole = (roles = []) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Truy cập bị từ chối. Bạn không có quyền thực hiện thao tác này.' });
    }
    next();
  };
};

export const optionalAuth = optionalProtect;


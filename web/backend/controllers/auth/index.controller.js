import { sendOTPEmail, sendForgotPasswordOTPEmail } from '../../config/mailer.js';
import { google } from 'googleapis';
import {
  generateOTP,
  saveOTP,
  verifyOTP,
  resendOTP,
  saveForgotPasswordOTP,
  verifyForgotPasswordOTP,
  resendForgotPasswordOTP
} from '../../services/otp/otp.service.js';
import User from '../../models/user/user.model.js';
import jwt from 'jsonwebtoken';

// ─── Token Helpers ────────────────────────────────────────────────────────────

const setRefreshTokenCookie = (res, token) => {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/'
  });
};

const generateAccessToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET || 'studyhub_jwt_secret_2024!@#$', {
    expiresIn: process.env.JWT_EXPIRES_IN || '15m'
  });

const generateRefreshToken = (id) =>
  jwt.sign({ id }, process.env.REFRESH_TOKEN_SECRET || 'studyhub_refresh_secret_2024!@#$', {
    expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d'
  });

// ─── Register ─────────────────────────────────────────────────────────────────
export const registerUser = async (req, res) => {
  try {
    const { full_name, email, phone, password, role } = req.body;

    // Validate required fields & password complexity
    if (!full_name || !email || !password) {
      return res.status(400).json({ message: 'Họ tên, email và mật khẩu là bắt buộc' });
    }

    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
    if (!passwordRegex.test(password)) {
      return res.status(400).json({ message: 'Mật khẩu phải có ít nhất 8 ký tự, bao gồm chữ hoa, chữ thường, số và ký tự đặc biệt' });
    }

    // Only allow student or teacher to self-register
    const allowedRoles = ['student', 'teacher'];
    const assignedRole = allowedRoles.includes(role) ? role : 'student';

    // Check duplicate email
    const emailExists = await User.findOne({ email: email.toLowerCase() });
    if (emailExists) {
      return res.status(400).json({ message: 'Email này đã được đăng ký' });
    }

    const cleanPhone = phone && phone.trim() ? phone.trim() : undefined;

    // Check duplicate & format phone (only if phone provided)
    if (cleanPhone) {
      const phoneRegex = /^(0|\+84|84)(3|5|7|8|9)[0-9]{8}$/;
      if (!phoneRegex.test(cleanPhone)) {
        return res.status(400).json({ message: 'Số điện thoại không hợp lệ. Vui lòng nhập số điện thoại Việt Nam hợp lệ (ví dụ: 0989646662)' });
      }
      const phoneExists = await User.findOne({ phone: cleanPhone });
      if (phoneExists) {
        return res.status(400).json({ message: 'Số điện thoại này đã được sử dụng' });
      }
    }

    // Auto avatar (default account_first.svg)
    const avatar = '/account_first.svg';

    const userObj = {
      full_name,
      email: email.toLowerCase(),
      password,
      avatar,
      role: assignedRole,
      status: true
    };
    if (cleanPhone) userObj.phone = cleanPhone;

    const user = await User.create(userObj);

    const accessToken = generateAccessToken(user._id);
    const refreshToken = generateRefreshToken(user._id);

    user.refresh_token = refreshToken;
    user.last_login = new Date();
    await user.save({ validateBeforeSave: false });

    setRefreshTokenCookie(res, refreshToken);

    return res.status(201).json({
      ...user.toPublicJSON(),
      token: accessToken,
      refreshToken: refreshToken
    });
  } catch (error) {
    console.error('Lỗi đăng ký:', error);
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0];
      if (field === 'phone') return res.status(400).json({ message: 'Số điện thoại này đã được sử dụng' });
      return res.status(400).json({ message: 'Email này đã được đăng ký' });
    }
    return res.status(500).json({ message: error.message || 'Lỗi máy chủ' });
  }
};

// ─── Login ────────────────────────────────────────────────────────────────────
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Vui lòng nhập email và mật khẩu' });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password +refresh_token');

    if (!user) {
      return res.status(401).json({ message: 'Email hoặc mật khẩu không đúng' });
    }

    if (user.status === false) {
      return res.status(403).json({ message: 'Tài khoản của bạn đã bị khóa bởi Quản trị viên.' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Email hoặc mật khẩu không đúng' });
    }

    const accessToken = generateAccessToken(user._id);
    const refreshToken = generateRefreshToken(user._id);

    user.refresh_token = refreshToken;
    user.last_login = new Date();
    await user.save({ validateBeforeSave: false });

    setRefreshTokenCookie(res, refreshToken);

    return res.status(200).json({
      ...user.toPublicJSON(),
      token: accessToken,
      refreshToken: refreshToken
    });
  } catch (error) {
    console.error('Lỗi đăng nhập:', error);
    return res.status(500).json({ message: error.message || 'Lỗi máy chủ' });
  }
};

// ─── Refresh Access Token ─────────────────────────────────────────────────────
export const refreshAccessToken = async (req, res) => {
  try {
    const refreshToken = req.cookies?.refreshToken || req.cookies?.refresh_token || req.body?.refresh_token;

    if (!refreshToken) {
      return res.status(401).json({ code: 'TOKEN_EXPIRED', message: 'Không tìm thấy refresh token' });
    }

    let decoded;
    try {
      decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET || 'studyhub_refresh_secret_2024!@#$');
    } catch (err) {
      return res.status(401).json({ code: 'TOKEN_EXPIRED', message: 'Refresh token không hợp lệ hoặc đã hết hạn' });
    }

    const user = await User.findById(decoded.id).select('+refresh_token +status');
    if (!user || user.status === false || user.refresh_token !== refreshToken) {
      return res.status(401).json({ code: 'TOKEN_EXPIRED', message: 'Refresh token không hợp lệ hoặc đã bị thu hồi' });
    }

    const newAccessToken = generateAccessToken(user._id);
    return res.status(200).json({ token: newAccessToken, refreshToken: refreshToken });
  } catch (error) {
    console.error('Lỗi refresh token:', error);
    return res.status(500).json({ message: error.message || 'Lỗi máy chủ' });
  }
};

// ─── Logout ───────────────────────────────────────────────────────────────────
export const logoutUser = async (req, res) => {
  try {
    const now = new Date();
    const userId = req.user?._id;

    if (userId) {
      await User.findByIdAndUpdate(userId, {
        refresh_token: null,
        is_online: false,
        last_active_at: now,
        lastActiveAt: now,
      });
    }

    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      path: '/'
    });

    return res.status(200).json({ message: 'Đăng xuất thành công' });
  } catch (error) {
    console.error('Lỗi đăng xuất:', error);
    return res.status(500).json({ message: error.message || 'Lỗi máy chủ' });
  }
};

// ─── Get Profile ──────────────────────────────────────────────────────────────
export const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'Không tìm thấy người dùng' });
    }
    return res.status(200).json(user.toPublicJSON());
  } catch (error) {
    console.error('Lỗi lấy thông tin:', error);
    return res.status(500).json({ message: error.message || 'Lỗi máy chủ' });
  }
};

// ─── Send Register OTP ─────────────────────────────────────────────────────
export const sendRegisterOtp = async (req, res) => {
  try {
    const { fullName, email, phone, password, role } = req.body;
    const full_name = fullName;

    if (!full_name || !email || !password) {
      return res.status(400).json({ message: 'Họ tên, email và mật khẩu là bắt buộc' });
    }

    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
    if (!passwordRegex.test(password)) {
      return res.status(400).json({ message: 'Mật khẩu phải có ít nhất 8 ký tự, bao gồm chữ hoa, chữ thường, số và ký tự đặc biệt' });
    }

    const allowedRoles = ['student', 'teacher'];
    const assignedRole = allowedRoles.includes(role) ? role : 'student';

    const emailExists = await User.findOne({ email: email.toLowerCase() });
    if (emailExists) {
      return res.status(400).json({ message: 'Email này đã được đăng ký' });
    }

    const cleanPhone = phone && phone.trim() ? phone.trim() : undefined;
    if (cleanPhone) {
      const phoneRegex = /^(0|\+84|84)(3|5|7|8|9)[0-9]{8}$/;
      if (!phoneRegex.test(cleanPhone)) {
        return res.status(400).json({ message: 'Số điện thoại không hợp lệ. Vui lòng nhập số điện thoại Việt Nam hợp lệ (ví dụ: 0989646662)' });
      }
      const phoneExists = await User.findOne({ phone: cleanPhone });
      if (phoneExists) {
        return res.status(400).json({ message: 'Số điện thoại này đã được sử dụng' });
      }
    }

    const otp = generateOTP();
    // Lưu password DẠNG THƯỜNG - schema User của bạn tự hash lúc User.create() ở bước verify
    saveOTP(email.toLowerCase(), otp, {
      full_name,
      email: email.toLowerCase(),
      phone: cleanPhone,
      password,
      role: assignedRole
    });

    await sendOTPEmail(email, otp);

    return res.status(200).json({ message: 'Đã gửi mã OTP về email', email });
  } catch (error) {
    console.error('Lỗi gửi OTP:', error);
    const isNetworkError =
      error?.message?.includes('fetch failed') ||
      error?.code === 'ETIMEDOUT' ||
      error?.cause?.code === 'ETIMEDOUT' ||
      error?.message?.includes('ETIMEDOUT');
    return res.status(500).json({
      message: isNetworkError
        ? 'Không thể kết nối tới dịch vụ gửi email (Brevo). Vui lòng kiểm tra kết nối mạng hoặc thử lại sau.'
        : error.message || 'Lỗi máy chủ'
    });
  }
};

// ─── Verify Register OTP (tạo user thật ở đây) ─────────────────────────────
export const verifyRegisterOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res.status(400).json({ message: 'Vui lòng nhập email và mã OTP' });
    }

    const result = verifyOTP(email.toLowerCase(), otp);
    if (!result.valid) {
      return res.status(400).json({ message: result.message });
    }

    const { full_name, phone, password, role } = result.userData;
    const avatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(full_name)}`;

    const userObj = {
      full_name,
      email: email.toLowerCase(),
      password,
      avatar,
      role,
      status: true
    };
    if (phone) userObj.phone = phone;

    const user = await User.create(userObj);

    const accessToken = generateAccessToken(user._id);
    const refreshToken = generateRefreshToken(user._id);

    user.refresh_token = refreshToken;
    user.last_login = new Date();
    await user.save({ validateBeforeSave: false });

    return res.status(201).json({
      ...user.toPublicJSON(),
      token: accessToken,
      refresh_token: refreshToken
    });
  } catch (error) {
    console.error('Lỗi xác nhận OTP:', error);
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0];
      if (field === 'phone') return res.status(400).json({ message: 'Số điện thoại này đã được sử dụng' });
      return res.status(400).json({ message: 'Email này đã được đăng ký' });
    }
    return res.status(500).json({ message: error.message || 'Lỗi máy chủ' });
  }
};

// ─── Resend Register OTP ────────────────────────────────────────────────────
export const resendRegisterOtp = async (req, res) => {
  try {
    const { email } = req.body;
    const otp = resendOTP(email.toLowerCase());
    if (!otp) {
      return res.status(400).json({ message: 'Không tìm thấy yêu cầu đăng ký, vui lòng đăng ký lại' });
    }
    await sendOTPEmail(email, otp);
    return res.status(200).json({ message: 'Đã gửi lại mã OTP' });
  } catch (error) {
    console.error('Lỗi gửi lại OTP:', error);
    const isNetworkError =
      error?.message?.includes('fetch failed') ||
      error?.code === 'ETIMEDOUT' ||
      error?.cause?.code === 'ETIMEDOUT' ||
      error?.message?.includes('ETIMEDOUT');
    return res.status(500).json({
      message: isNetworkError
        ? 'Không thể kết nối tới dịch vụ gửi email (Brevo). Vui lòng kiểm tra kết nối mạng hoặc thử lại sau.'
        : error.message || 'Lỗi máy chủ'
    });
  }
};

// ─── Send Forgot Password OTP ───────────────────────────────────────────────
export const sendForgotPasswordOtp = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'Vui lòng nhập địa chỉ email' });
    }

    const cleanEmail = email.toLowerCase().trim();

    // Check if user exists
    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(404).json({ message: 'Email này chưa được đăng ký trong hệ thống' });
    }

    if (user.status === false) {
      return res.status(403).json({ message: 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.' });
    }

    const otp = generateOTP();
    saveForgotPasswordOTP(cleanEmail, otp);
    await sendForgotPasswordOTPEmail(cleanEmail, otp);

    return res.status(200).json({ message: 'Đã gửi mã OTP khôi phục mật khẩu về email của bạn', email: cleanEmail });
  } catch (error) {
    console.error('Lỗi gửi OTP quên mật khẩu:', error);
    const isNetworkError =
      error?.message?.includes('fetch failed') ||
      error?.code === 'ETIMEDOUT' ||
      error?.cause?.code === 'ETIMEDOUT' ||
      error?.message?.includes('ETIMEDOUT');
    return res.status(500).json({
      message: isNetworkError
        ? 'Không thể kết nối tới dịch vụ gửi email (Brevo). Vui lòng kiểm tra kết nối mạng hoặc thử lại sau.'
        : error.message || 'Lỗi máy chủ'
    });
  }
};

// ─── Verify Forgot Password OTP & Reset Password ────────────────────────────
export const verifyForgotPasswordOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ message: 'Vui lòng nhập đầy đủ email và mã OTP' });
    }

    const cleanEmail = email.toLowerCase().trim();

    const result = verifyForgotPasswordOTP(cleanEmail, otp);
    if (!result.valid) {
      return res.status(400).json({ message: result.message });
    }

    // Find user and update password to Pass@1234
    const user = await User.findOne({ email: cleanEmail }).select('+password');
    if (!user) {
      return res.status(404).json({ message: 'Không tìm thấy tài khoản người dùng' });
    }

    const newPassword = 'Pass@1234';
    user.password = newPassword;
    await user.save(); // Triggers userSchema.pre('save') to hash password

    return res.status(200).json({
      message: 'Đặt lại mật khẩu thành công!',
      newPassword
    });
  } catch (error) {
    console.error('Lỗi xác nhận OTP quên mật khẩu:', error);
    return res.status(500).json({ message: error.message || 'Lỗi máy chủ' });
  }
};

// ─── Resend Forgot Password OTP ─────────────────────────────────────────────
export const resendForgotPasswordOtp = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Vui lòng nhập địa chỉ email' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(404).json({ message: 'Email này chưa được đăng ký trong hệ thống' });
    }

    const otp = resendForgotPasswordOTP(cleanEmail);
    await sendForgotPasswordOTPEmail(cleanEmail, otp);

    return res.status(200).json({ message: 'Đã gửi lại mã OTP khôi phục mật khẩu' });
  } catch (error) {
    console.error('Lỗi gửi lại OTP quên mật khẩu:', error);
    return res.status(500).json({ message: error.message || 'Lỗi máy chủ' });
  }
};

// ─── Google Login / Register Handler ──────────────────────────────────────────
export const googleAuthUser = async (req, res) => {
  try {
    const { email, full_name, google_id, avatar, phone } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'Email Google là bắt buộc' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const cleanPhone = phone && phone.trim() ? phone.trim() : undefined;

    // 1. Kiểm tra Email tồn tại trong hệ thống
    let user = await User.findOne({ email: cleanEmail });

    if (user) {
      // Bị khóa
      if (user.status === false) {
        return res.status(403).json({ message: 'Tài khoản của bạn đã bị khóa bởi Quản trị viên' });
      }

      // Đảm bảo vai trò đăng nhập Google luôn là student
      user.role = 'student';

      // Cập nhật google_id hoặc avatar nếu chưa có
      if (google_id && !user.google_id) user.google_id = google_id;
      if (avatar && !user.avatar) user.avatar = avatar;
      if (cleanPhone && !user.phone) user.phone = cleanPhone;

      user.last_login = new Date();
      const accessToken = generateAccessToken(user._id);
      const refreshToken = generateRefreshToken(user._id);
      user.refresh_token = refreshToken;
      await user.save({ validateBeforeSave: false });

      return res.status(200).json({
        ...user.toPublicJSON(),
        token: accessToken,
        refresh_token: refreshToken
      });
    }

    // 2. Email chưa tồn tại -> Đăng ký tài khoản Google mới (Role: student, Pass: Pass@1234)
    const newUserData = {
      full_name: full_name || cleanEmail.split('@')[0],
      email: cleanEmail,
      google_id: google_id || `google-${Date.now()}`,
      avatar: avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(cleanEmail)}`,
      role: 'student',
      status: true,
      password: 'Pass@1234'
    };
    if (cleanPhone) newUserData.phone = cleanPhone;

    user = await User.create(newUserData);

    const accessToken = generateAccessToken(user._id);
    const refreshToken = generateRefreshToken(user._id);
    user.refresh_token = refreshToken;
    user.last_login = new Date();
    await user.save({ validateBeforeSave: false });

    return res.status(201).json({
      ...user.toPublicJSON(),
      token: accessToken,
      refresh_token: refreshToken
    });
  } catch (error) {
    console.error('Lỗi Google Auth:', error);
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Email này đã được đăng ký' });
    }
    return res.status(500).json({ message: error.message || 'Lỗi máy chủ Google Auth' });
  }
};

// ─── Redirect to Google OAuth Consent Page (Tương tự Google Drive) ───────────
export const connectGoogleAuth = (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5000/auth/google/callback';

  if (!clientId || !clientSecret) {
    return res.status(500).send('Chưa cấu hình GOOGLE_CLIENT_ID hoặc GOOGLE_CLIENT_SECRET trong file .env');
  }

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  const state = Buffer.from(JSON.stringify({ type: 'user_auth' })).toString('base64');

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'select_account consent', // Hiện trang chọn tài khoản Google thật như ảnh
    scope: [
      'openid',
      'https://www.googleapis.com/auth/userinfo.email',
      'https://www.googleapis.com/auth/userinfo.profile'
    ],
    state
  });

  return res.redirect(authUrl);
};

// ─── Google OAuth Callback Handler ───────────────────────────────────────────
export const googleUserOauthCallback = async (req, res) => {
  const { code, error } = req.query;
  const frontendUrl = process.env.FRONTEND_URL || process.env.CLIENT_URL || 'http://localhost:5173';

  if (error || !code) {
    return res.redirect(`${frontendUrl}/login?google_error=${encodeURIComponent(error || 'Hủy đăng nhập Google')}`);
  }

  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5000/auth/google/callback';

    const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
    const { data: userInfo } = await oauth2.userinfo.get();

    if (!userInfo || !userInfo.email) {
      return res.redirect(`${frontendUrl}/login?google_error=${encodeURIComponent('Không lấy được thông tin Email từ Google')}`);
    }

    const cleanEmail = userInfo.email.toLowerCase().trim();

    // 1. Kiểm tra User tồn tại trong DB
    let user = await User.findOne({ email: cleanEmail });

    if (user) {
      if (user.status === false) {
        return res.redirect(`${frontendUrl}/login?google_error=${encodeURIComponent('Tài khoản của bạn đã bị khóa bởi Quản trị viên')}`);
      }

      user.role = 'student'; // Luôn là student khi đăng nhập bằng Google
      if (userInfo.id && !user.google_id) user.google_id = userInfo.id;
      if (userInfo.picture && !user.avatar) user.avatar = userInfo.picture;
      user.last_login = new Date();
      await user.save({ validateBeforeSave: false });
    } else {
      // 2. Chưa tồn tại -> Đăng ký tài khoản Student mới với pass Pass@1234
      user = await User.create({
        full_name: userInfo.name || cleanEmail.split('@')[0],
        email: cleanEmail,
        google_id: userInfo.id || `google-${Date.now()}`,
        avatar: userInfo.picture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(cleanEmail)}`,
        role: 'student',
        status: true,
        password: 'Pass@1234'
      });
    }

    const accessToken = generateAccessToken(user._id);
    const refreshToken = generateRefreshToken(user._id);
    user.refresh_token = refreshToken;
    await user.save({ validateBeforeSave: false });

    const userObj = encodeURIComponent(JSON.stringify(user.toPublicJSON()));
    return res.redirect(`${frontendUrl}/login?google_sso=success&token=${accessToken}&refresh_token=${refreshToken}&user=${userObj}`);
  } catch (err) {
    console.error('Lỗi Google OAuth Callback:', err);
    return res.redirect(`${frontendUrl}/login?google_error=${encodeURIComponent(err.message || 'Lỗi xác thực Google')}`);
  }
};




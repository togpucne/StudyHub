const otpStore = new Map(); // key: email, value: { otp, userData, expiresAt, attempts }

export function generateOTP() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}

export function saveOTP(email, otp, userData) {
    otpStore.set(email, {
        otp,
        userData,
        expiresAt: Date.now() + 5 * 60 * 1000, // 5 phút
        attempts: 0
    });
}

export function verifyOTP(email, otp) {
    const record = otpStore.get(email);
    if (!record) return { valid: false, message: 'Không tìm thấy yêu cầu OTP, vui lòng đăng ký lại' };
    if (Date.now() > record.expiresAt) {
        otpStore.delete(email);
        return { valid: false, message: 'Mã OTP đã hết hạn' };
    }
    if (record.attempts >= 5) {
        otpStore.delete(email);
        return { valid: false, message: 'Nhập sai quá nhiều lần, vui lòng đăng ký lại' };
    }
    if (record.otp !== otp) {
        record.attempts += 1;
        return { valid: false, message: 'Mã OTP không đúng' };
    }
    const userData = record.userData;
    otpStore.delete(email);
    return { valid: true, userData };
}

export function resendOTP(email) {
    const record = otpStore.get(email);
    if (!record) return null;
    const otp = generateOTP();
    record.otp = otp;
    record.expiresAt = Date.now() + 5 * 60 * 1000;
    record.attempts = 0;
    return otp;
}

// ─── Forgot Password OTP Helpers ──────────────────────────────────────────────

export function saveForgotPasswordOTP(email, otp) {
    otpStore.set(`forgot_${email}`, {
        otp,
        expiresAt: Date.now() + 5 * 60 * 1000, // 5 phút
        attempts: 0
    });
}

export function verifyForgotPasswordOTP(email, otp) {
    const key = `forgot_${email}`;
    const record = otpStore.get(key);
    if (!record) return { valid: false, message: 'Không tìm thấy yêu cầu OTP hoặc mã đã hết hạn. Vui lòng thử lại.' };
    if (Date.now() > record.expiresAt) {
        otpStore.delete(key);
        return { valid: false, message: 'Mã OTP đã hết hạn, vui lòng gửi lại mã mới' };
    }
    if (record.attempts >= 5) {
        otpStore.delete(key);
        return { valid: false, message: 'Nhập sai quá nhiều lần, vui lòng thử lại sau' };
    }
    if (record.otp !== otp) {
        record.attempts += 1;
        return { valid: false, message: 'Mã OTP không đúng' };
    }
    otpStore.delete(key);
    return { valid: true };
}

export function resendForgotPasswordOTP(email) {
    const key = `forgot_${email}`;
    const record = otpStore.get(key);
    const otp = generateOTP();
    if (record) {
        record.otp = otp;
        record.expiresAt = Date.now() + 5 * 60 * 1000;
        record.attempts = 0;
    } else {
        saveForgotPasswordOTP(email, otp);
    }
    return otp;
}
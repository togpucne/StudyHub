import { getAccessToken } from "../apiClient";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const getHeaders = () => {
    const token = getAccessToken() || localStorage.getItem("studyhub_token");
    return {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
};

interface SendOtpPayload {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    role?: "student" | "teacher";
}

async function handleResponse(res: Response) {
    const data = await res.json();
    if (!res.ok) {
        // Ném lỗi có message từ backend để catch ở component đọc được err.message
        throw new Error(data.message || "Có lỗi xảy ra");
    }
    return data;
}

export const sendRegisterOtp = async (payload: SendOtpPayload) => {
    const res = await fetch(`${API_URL}/auth/register/send-otp`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(payload)
    });
    return handleResponse(res);
};

export const verifyRegisterOtp = async (email: string, otp: string) => {
    const res = await fetch(`${API_URL}/auth/register/verify-otp`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ email, otp })
    });
    return handleResponse(res);
};

export const resendRegisterOtp = async (email: string) => {
    const res = await fetch(`${API_URL}/auth/register/resend-otp`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ email })
    });
    return handleResponse(res);
};

export const sendForgotPasswordOtp = async (email: string) => {
    const res = await fetch(`${API_URL}/auth/forgot-password/send-otp`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ email })
    });
    return handleResponse(res);
};

export const verifyForgotPasswordOtp = async (email: string, otp: string) => {
    const res = await fetch(`${API_URL}/auth/forgot-password/verify-otp`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ email, otp })
    });
    return handleResponse(res);
};

export const resendForgotPasswordOtp = async (email: string) => {
    const res = await fetch(`${API_URL}/auth/forgot-password/resend-otp`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ email })
    });
    return handleResponse(res);
};
import { useState, useEffect, type ChangeEvent } from 'react';
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { User, Lock, Save, Loader2, Phone, Mail, Palette, Upload, Check, Sparkles } from "lucide-react";
import { toast } from 'sonner';
import axios from 'axios';

interface ProfileModalProps {
    isOpen: boolean;
    onClose: () => void;
    userData: {
        username: string;
        fullName?: string;
        email?: string;
        phone?: string;
        role: string;
    };
}

type ThemeType = 'default' | 'anime' | 'cyber' | 'pixel' | 'math';

const THEME_OPTIONS: { id: ThemeType; name: string; badge: string; desc: string; previewClass: string }[] = [
    {
        id: 'default',
        name: 'Mặc Định',
        badge: '✨ Glass',
        desc: 'Kính mờ hiện đại, sáng sủa',
        previewClass: 'bg-gradient-to-br from-indigo-500 to-blue-500 text-white'
    },
    {
        id: 'anime',
        name: 'Anime Sakura',
        badge: '🌸 Anime',
        desc: 'Hồng anh đào & tím pastel mộng mơ',
        previewClass: 'bg-gradient-to-br from-pink-400 via-rose-400 to-purple-500 text-white'
    },
    {
        id: 'cyber',
        name: 'Công Nghệ Hóa',
        badge: '⚡ Sci-Fi',
        desc: 'Mạch điện tử & viền Neon phát sáng',
        previewClass: 'bg-gradient-to-br from-slate-900 via-cyan-900 to-blue-950 text-cyan-300 border border-cyan-400'
    },
    {
        id: 'pixel',
        name: 'Pixel 8-Bit',
        badge: '👾 Retro',
        desc: 'Phong cách game 8-bit cổ điển',
        previewClass: 'bg-amber-400 text-slate-900 border-2 border-slate-900 shadow-[3px_3px_0px_#0f172a]'
    },
    {
        id: 'math',
        name: 'Số Học & Logic',
        badge: '📐 π ∑ √x',
        desc: 'Giấy kẻ ô kỹ thuật & ký hiệu toán học',
        previewClass: 'bg-gradient-to-br from-blue-600 to-teal-600 text-white'
    }
];

const PRESET_AVATARS = [
    { label: 'Anime Boy', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Haru&backgroundColor=ffdfbf' },
    { label: 'Anime Girl', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Sakura&backgroundColor=ffd5dc' },
    { label: 'Cyber Bot', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=CyberAI&backgroundColor=b6e3f4' },
    { label: 'Mecha Tech', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Nexus&backgroundColor=c0aede' },
    { label: 'Pixel Hero', url: 'https://api.dicebear.com/7.x/pixel-art/svg?seed=Knight&backgroundColor=ffdfbf' },
    { label: 'Pixel Mage', url: 'https://api.dicebear.com/7.x/pixel-art/svg?seed=Wizard&backgroundColor=d1d4f9' },
    { label: 'Nhà Toán Học', url: 'https://api.dicebear.com/7.x/notionists/svg?seed=Euler&backgroundColor=c0aede' },
    { label: 'Giáo Sư Số', url: 'https://api.dicebear.com/7.x/notionists/svg?seed=Gauss&backgroundColor=b6e3f4' },
];

// Hàm kích hoạt CSS chủ đề (Đã khóa an toàn position cho Modal & Header)
function applyThemeToDocument(theme: ThemeType) {
    const fontId = 'autograder-google-fonts';
    if (!document.getElementById(fontId)) {
        const link = document.createElement('link');
        link.id = fontId;
        link.rel = 'stylesheet';
        link.href = 'https://fonts.googleapis.com/css2?family=Chakra+Petch:ital,wght@0,500;0,600;0,700;1,600&family=JetBrains+Mono:wght@500;700;800&family=Lora:ital,wght@0,500;0,600;0,700;1,600&family=Quicksand:wght@600;700&display=swap';
        document.head.appendChild(link);
    }

    const styleId = 'autograder-custom-theme';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = styleId;
        document.head.appendChild(styleEl);
    }

    document.documentElement.setAttribute('data-ag-theme', theme);

    if (theme === 'default') {
        styleEl.innerHTML = '';
        return;
    }

    if (theme === 'anime') {
        styleEl.innerHTML = `
            body, div.fixed.inset-0.-z-20 {
                background: linear-gradient(135deg, #ffe4e6 0%, #fae8ff 50%, #e0e7ff 100%) !important;
                font-family: 'Quicksand', sans-serif !important;
            }
            body::before {
                content: "🌸  ✨  🎀  🌸  ✨  🎀  🌸";
                position: fixed;
                top: 10px;
                left: 50%;
                transform: translateX(-50%);
                font-size: 15px;
                letter-spacing: 10px;
                opacity: 0.65;
                pointer-events: none;
                z-index: 40;
            }
            div.rounded-\\[2rem\\], div.rounded-3xl, [role="dialog"] {
                background: rgba(255, 250, 252, 0.94) !important;
                border: 2px solid #f9a8d4 !important;
                box-shadow: 0 12px 32px rgba(236, 72, 153, 0.16) !important;
            }
            h1, h2, h3:not(.text-white) {
                color: #9d174d !important;
                font-family: 'Quicksand', sans-serif !important;
            }
            button.bg-indigo-600, button.from-indigo-600 {
                background: linear-gradient(135deg, #ec4899 0%, #a855f7 100%) !important;
                border-color: #f472b6 !important;
                color: #ffffff !important;
            }
        `;
    } else if (theme === 'cyber') {
        styleEl.innerHTML = `
            body, div.fixed.inset-0.-z-20 {
                background-color: #040914 !important;
                background-image: 
                    radial-gradient(circle at 50% 0%, rgba(6, 182, 212, 0.22), transparent 65%),
                    linear-gradient(to right, rgba(6, 182, 212, 0.08) 1px, transparent 1px),
                    linear-gradient(to bottom, rgba(6, 182, 212, 0.08) 1px, transparent 1px) !important;
                background-size: 100% 100%, 36px 36px, 36px 36px !important;
                color: #e2e8f0 !important;
                font-family: 'Chakra Petch', sans-serif !important;
            }
            h1, h2, h3, h4 {
                font-family: 'Chakra Petch', sans-serif !important;
                letter-spacing: 0.02em !important;
                color: #38bdf8 !important;
                text-shadow: 0 0 10px rgba(56, 189, 248, 0.3) !important;
            }
            .text-4xl, .text-3xl, .text-2xl, td span.font-black {
                font-family: 'JetBrains Mono', monospace !important;
            }
            div.rounded-\\[2rem\\], div.rounded-3xl, [role="dialog"] {
                background: rgba(10, 18, 36, 0.95) !important;
                border: 1.5px solid #06b6d4 !important;
                box-shadow: 0 0 24px rgba(6, 182, 212, 0.22), inset 0 0 14px rgba(6, 182, 212, 0.06) !important;
            }
            div.rounded-2xl, div.rounded-xl, table, thead tr, tbody tr, select, input {
                background-color: rgba(15, 23, 42, 0.92) !important;
                border-color: rgba(34, 211, 238, 0.35) !important;
                color: #f8fafc !important;
            }
            .text-slate-900, .text-slate-800, .text-slate-700, label {
                color: #f1f5f9 !important;
            }
            .text-slate-600, .text-slate-500, .text-slate-400 {
                color: #94a3b8 !important;
            }
            .text-indigo-600, .text-indigo-700, td.text-indigo-600 {
                color: #22d3ee !important;
            }
            /* Giữ chữ đậm rõ nét cho các nút/badge nền sáng */
            span.bg-amber-100, span.bg-emerald-100, span.bg-blue-100, span.bg-red-100, span.bg-indigo-100,
            button.bg-slate-100, button.bg-emerald-50, td button {
                color: #0f172a !important;
                font-weight: 700 !important;
            }
            button.bg-indigo-600, button.from-indigo-600, button.bg-slate-900 {
                background: linear-gradient(90deg, #0284c7 0%, #06b6d4 100%) !important;
                border: 1px solid #67e8f9 !important;
                color: #040914 !important;
                font-weight: 800 !important;
                box-shadow: 0 0 15px rgba(34, 211, 238, 0.45) !important;
            }
            .bg-white, .bg-white\\/60, .bg-white\\/70, .bg-white\\/80, .bg-white\\/85, .bg-white\\/90, .bg-slate-50\\/60 {
                background-color: rgba(15, 23, 42, 0.92) !important;
            }
        `;
    } else if (theme === 'pixel') {
        styleEl.innerHTML = `
            body, div.fixed.inset-0.-z-20 {
                background-color: #fef3c7 !important;
                background-image: radial-gradient(#d97706 1.2px, transparent 1.2px) !important;
                background-size: 18px 18px !important;
                font-family: 'Courier New', Courier, monospace !important;
            }
            /* Chỉ đổi màu nền kem cho thẻ div, KHÔNG ghi đè màu nền của button */
            div.rounded-\\[2rem\\], div.rounded-3xl, div.rounded-2xl, div.rounded-xl, [role="dialog"] {
                border-radius: 0.35rem !important;
                border: 2.5px solid #0f172a !important;
                box-shadow: 5px 5px 0px #0f172a !important;
                background-color: #fffbeb !important;
            }
            button, a.rounded-full, select, input {
                border-radius: 0.3rem !important;
                border: 2px solid #0f172a !important;
                box-shadow: 3px 3px 0px #0f172a !important;
            }
            button.bg-slate-900, button.bg-indigo-600 {
                background-color: #4f46e5 !important;
                color: #ffffff !important;
            }
        `;
    } else if (theme === 'math') {
        styleEl.innerHTML = `
            /* 1. Giấy kẻ ô ly Kỹ thuật & Phông chữ Lora chuẩn tiếng Việt */
            body, div.fixed.inset-0.-z-20 {
                background-color: #f4f9fd !important;
                background-image: 
                    linear-gradient(to right, rgba(2, 132, 199, 0.1) 1px, transparent 1px),
                    linear-gradient(to bottom, rgba(2, 132, 199, 0.1) 1px, transparent 1px),
                    linear-gradient(to right, rgba(2, 132, 199, 0.22) 1.5px, transparent 1.5px),
                    linear-gradient(to bottom, rgba(2, 132, 199, 0.22) 1.5px, transparent 1.5px) !important;
                background-size: 20px 20px, 20px 20px, 100px 100px, 100px 100px !important;
                font-family: 'Lora', serif !important;
            }
            h1, h2, h3, h4 {
                font-family: 'Lora', serif !important;
            }
            .text-white, .bg-slate-900 h3, .from-slate-800 h3, [class*="from-slate-"] h3, [class*="bg-slate-9"] h3 {
                color: #ffffff !important;
            }
            .text-4xl, .text-3xl, .text-2xl {
                font-family: 'JetBrains Mono', 'Lora', monospace !important;
            }
            /* 2. TUYỆT ĐỐI KHÔNG GHI ĐÈ position CỦA MODAL & HEADER ĐỂ TRÁNH TỤT KHUNG */
            div.rounded-\\[2rem\\], div.rounded-3xl, [role="dialog"] {
                background: rgba(255, 255, 255, 0.96) !important;
                border: 2px solid #0284c7 !important;
                border-radius: 0.85rem !important;
                box-shadow: 5px 5px 0px rgba(2, 132, 199, 0.2) !important;
            }
            /* 3. Đa dạng hóa công thức Toán học dưới chân các thẻ nội dung (Trừ Modal & Header) */
            div.rounded-\\[2rem\\]:not(.sticky):not([role="dialog"])::after {
                display: block;
                text-align: right;
                margin-top: 8px;
                font-family: 'Lora', serif;
                font-style: italic;
                font-size: 11px;
                font-weight: 700;
                color: #0284c7;
                opacity: 0.65;
                pointer-events: none;
                content: "e^(iπ) + 1 = 0   |   Euler";
            }
            div:nth-of-type(1) > div.rounded-\\[2rem\\]:not(.sticky)::after,
            .grid > div:nth-child(1).rounded-\\[2rem\\]::after {
                content: "∫₀^∞ e^(−x²) dx = √π / 2   (Gauss)";
            }
            div:nth-of-type(2) > div.rounded-\\[2rem\\]:not(.sticky)::after,
            .grid > div:nth-child(2).rounded-\\[2rem\\]::after {
                content: "sin²α + cos²α = 1   |   c² = a² + b²";
            }
            div:nth-of-type(3) > div.rounded-\\[2rem\\]:not(.sticky)::after,
            .grid > div:nth-child(3).rounded-\\[2rem\\]::after {
                content: "Δ = b² − 4ac   |   x = (−b ± √Δ) / 2a";
            }
            div:nth-of-type(4) > div.rounded-\\[2rem\\]:not(.sticky)::after,
            .grid > div:nth-child(4).rounded-\\[2rem\\]::after {
                content: "∑(n=1→∞) 1/n² = π²/6   |   lim(x→0) sin(x)/x = 1";
            }
            .grid > div:nth-child(1) > div:nth-child(1).rounded-\\[2rem\\]::after {
                content: "P(A|B) = P(B|A)·P(A) / P(B)   (Bayes)";
            }
            .grid > div:nth-child(2).rounded-\\[2rem\\]::after {
                content: "f(x) = (1 / σ√2π) · e^(−½((x−μ)/σ)²)";
            }
            body::after {
                content: "📐 Hệ trục Oxy   •   ∇²φ = 0   •   det(A − λI) = 0   •   φ = (1 + √5)/2 ≈ 1.618   •   ∫ u dv = u·v − ∫ v du";
                position: fixed;
                bottom: 8px;
                left: 24px;
                font-family: 'Lora', serif;
                font-style: italic;
                font-weight: 700;
                font-size: 12px;
                color: #0369a1;
                opacity: 0.45;
                pointer-events: none;
                z-index: 40;
            }
            div.rounded-2xl {
                border: 1.5px dashed #38bdf8 !important;
                border-radius: 0.6rem !important;
            }
            button.bg-indigo-600, button.from-indigo-600, button.bg-slate-900 {
                background: linear-gradient(135deg, #0369a1 0%, #0d9488 100%) !important;
                border-radius: 0.5rem !important;
                color: #ffffff !important;
                box-shadow: 3px 3px 0px #0c4a6e !important;
            }
        `;
    }
}

function getUserFromToken() {
    try {
        const token = localStorage.getItem('token');
        if (!token) return null;
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const paddedBase64 = base64.padEnd(base64.length + (4 - (base64.length % 4)) % 4, '=');
        const jsonPayload = decodeURIComponent(
            atob(paddedBase64)
                .split('')
                .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                .join('')
        );
        const payload = JSON.parse(jsonPayload);
        return {
            username: payload.sub || payload.unique_name || payload.name || '',
            fullName: payload.FullName || ''
        };
    } catch {
        return null;
    }
}

export default function ProfileModal({ isOpen, onClose, userData }: ProfileModalProps) {
    const [activeTab, setActiveTab] = useState<'info' | 'appearance' | 'password'>('info');
    const [isSaving, setIsSaving] = useState(false);

    const tokenUser = getUserFromToken();
    const actualUsername =
        tokenUser?.username ||
        localStorage.getItem('username') ||
        (userData.username !== 'User' ? userData.username : 'admin');

    const avatarStorageKey = `userAvatar_${actualUsername}`;
    const themeStorageKey = `appTheme_${actualUsername}`;

    const [profile, setProfile] = useState(() => ({
        fullName: localStorage.getItem('FullName') || tokenUser?.fullName || userData?.fullName || '',
        email: localStorage.getItem('Email') || userData?.email || '',
        phone: localStorage.getItem('Phone') || userData?.phone || ''
    }));

    const [selectedAvatar, setSelectedAvatar] = useState<string>(() =>
        localStorage.getItem(avatarStorageKey) || localStorage.getItem('userAvatar') || ''
    );
    const [selectedTheme, setSelectedTheme] = useState<ThemeType>(() =>
        (localStorage.getItem(themeStorageKey) as ThemeType) ||
        (localStorage.getItem('appTheme') as ThemeType) ||
        'default'
    );

    const [passwords, setPasswords] = useState({
        oldPass: '',
        newPass: '',
        confirmPass: ''
    });

    useEffect(() => {
        applyThemeToDocument(selectedTheme);
    }, [selectedTheme]);

    useEffect(() => {
        if (!isOpen || !actualUsername) return;

        let isMounted = true;
        const fetchLatestProfile = async () => {
            try {
                const res = await axios.get(`/api/Auth/profile/${encodeURIComponent(actualUsername)}`);
                if (isMounted && res.data) {
                    const fallbackFullName = getUserFromToken()?.fullName || '';
                    const loadedFullName = res.data.fullName || localStorage.getItem('FullName') || fallbackFullName;
                    const loadedEmail = res.data.email ?? localStorage.getItem('Email') ?? '';
                    const loadedPhone = res.data.phone ?? localStorage.getItem('Phone') ?? '';

                    setProfile({
                        fullName: loadedFullName,
                        email: loadedEmail,
                        phone: loadedPhone
                    });

                    if (loadedFullName) localStorage.setItem('FullName', loadedFullName);
                    if (loadedEmail) localStorage.setItem('Email', loadedEmail);
                    if (loadedPhone) localStorage.setItem('Phone', loadedPhone);
                }
            } catch {
                // Giữ nguyên dữ liệu bộ nhớ đệm nếu đang offline
            }
        };

        fetchLatestProfile();
        return () => {
            isMounted = false;
        };
    }, [isOpen, actualUsername]);

    const handleOpenChange = (open: boolean) => {
        if (!open) {
            setPasswords({ oldPass: '', newPass: '', confirmPass: '' });
            onClose();
        }
    };

    const handleCustomAvatarUpload = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
            toast.warning("Vui lòng chọn ảnh có dung lượng dưới 2MB!");
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === 'string') {
                setSelectedAvatar(reader.result);
            }
        };
        reader.readAsDataURL(file);
    };

    const handleSaveAppearance = () => {
        localStorage.setItem(avatarStorageKey, selectedAvatar);
        localStorage.setItem('userAvatar', selectedAvatar);
        localStorage.setItem(themeStorageKey, selectedTheme);
        localStorage.setItem('appTheme', selectedTheme);

        applyThemeToDocument(selectedTheme);
        window.dispatchEvent(new Event('autograder-appearance-change'));

        toast.success("✨ Đã áp dụng Avatar và Chủ đề giao diện mới!");
        onClose();
    };

    const handleSaveProfile = async () => {
        if (!profile.fullName.trim()) {
            return toast.warning("Họ và tên không được để trống!");
        }

        setIsSaving(true);
        try {
            const res = await axios.put('/api/Auth/profile', {
                Username: actualUsername,
                FullName: profile.fullName.trim(),
                Email: profile.email.trim(),
                Phone: profile.phone.trim()
            });

            const savedFullName = res.data?.fullName ?? profile.fullName.trim();
            const savedEmail = res.data?.email ?? profile.email.trim();
            const savedPhone = res.data?.phone ?? profile.phone.trim();

            localStorage.setItem('FullName', savedFullName);
            localStorage.setItem('Email', savedEmail);
            localStorage.setItem('Phone', savedPhone);
            setProfile({ fullName: savedFullName, email: savedEmail, phone: savedPhone });

            toast.success("Đã cập nhật thông tin cá nhân thành công!");
            onClose();
        } catch (error) {
            if (axios.isAxiosError(error)) {
                toast.error(error.response?.data?.message || "Lỗi khi lưu thông tin cá nhân!");
            } else {
                toast.error("Đã xảy ra lỗi không xác định!");
            }
        } finally {
            setIsSaving(false);
        }
    };

    const handleChangePassword = async () => {
        if (!passwords.oldPass) return toast.warning("Vui lòng nhập mật khẩu hiện tại!");
        if (passwords.newPass !== passwords.confirmPass) return toast.error("Mật khẩu xác nhận không khớp!");
        if (passwords.newPass.length < 6) return toast.warning("Mật khẩu mới phải có ít nhất 6 ký tự!");

        setIsSaving(true);
        try {
            const res = await axios.post('/api/Auth/change-password', {
                Username: actualUsername,
                OldPassword: passwords.oldPass,
                NewPassword: passwords.newPass
            });

            if (res.data) {
                const keepFullName = res.data.fullName || profile.fullName;
                const keepEmail = res.data.email ?? profile.email;
                const keepPhone = res.data.phone ?? profile.phone;

                setProfile({ fullName: keepFullName, email: keepEmail, phone: keepPhone });
                if (keepFullName) localStorage.setItem('FullName', keepFullName);
                if (keepEmail) localStorage.setItem('Email', keepEmail);
                if (keepPhone) localStorage.setItem('Phone', keepPhone);
            }

            toast.success("Đổi mật khẩu thành công! 🎉");
            setPasswords({ oldPass: '', newPass: '', confirmPass: '' });
            setActiveTab('info');
        } catch (error) {
            if (axios.isAxiosError(error)) {
                toast.error(error.response?.data?.message || "Lỗi server! Không thể đổi mật khẩu.");
            } else {
                toast.error("Đã xảy ra lỗi không xác định!");
            }
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={handleOpenChange}>
            <DialogContent aria-describedby={undefined} className="sm:max-w-[540px] bg-white/95 backdrop-blur-xl p-0 overflow-hidden rounded-[2rem] border-white/60 shadow-2xl">
                <DialogTitle className="sr-only">Hồ sơ cá nhân, Giao diện và Đổi mật khẩu</DialogTitle>

                <div className="flex border-b border-slate-200/70 bg-slate-100/70">
                    <button
                        type="button"
                        onClick={() => setActiveTab('info')}
                        className={`flex-1 py-3.5 text-xs sm:text-sm font-bold flex items-center justify-center transition-colors ${activeTab === 'info'
                                ? 'text-indigo-600 border-b-2 border-indigo-600 bg-white font-black'
                                : 'text-slate-600 hover:bg-slate-200/60'
                            }`}
                    >
                        <User className="w-4 h-4 mr-1.5" /> Hồ Sơ
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('appearance')}
                        className={`flex-1 py-3.5 text-xs sm:text-sm font-bold flex items-center justify-center transition-colors ${activeTab === 'appearance'
                                ? 'text-indigo-600 border-b-2 border-indigo-600 bg-white font-black'
                                : 'text-slate-600 hover:bg-slate-200/60'
                            }`}
                    >
                        <Palette className="w-4 h-4 mr-1.5" /> Avatar & Chủ Đề
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('password')}
                        className={`flex-1 py-3.5 text-xs sm:text-sm font-bold flex items-center justify-center transition-colors ${activeTab === 'password'
                                ? 'text-indigo-600 border-b-2 border-indigo-600 bg-white font-black'
                                : 'text-slate-600 hover:bg-slate-200/60'
                            }`}
                    >
                        <Lock className="w-4 h-4 mr-1.5" /> Mật Khẩu
                    </button>
                </div>

                <div className="p-6 sm:p-7 max-h-[80vh] overflow-y-auto custom-scrollbar">
                    <div className="flex items-center gap-4 mb-6 pb-4 border-b border-slate-100">
                        <div className="relative w-16 h-16 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 text-white font-black text-2xl flex items-center justify-center shadow-lg shrink-0 overflow-hidden border-2 border-white">
                            {selectedAvatar ? (
                                <img src={selectedAvatar} alt="Avatar" className="w-full h-full object-cover" />
                            ) : (
                                (profile.fullName || actualUsername).charAt(0).toUpperCase()
                            )}
                        </div>
                        <div className="min-w-0 flex-1">
                            <h3 className="font-black text-slate-800 text-lg truncate">
                                {profile.fullName || actualUsername}
                            </h3>
                            <div className="flex flex-wrap items-center gap-2 mt-1">
                                <span className="text-xs font-semibold text-slate-400">@{actualUsername}</span>
                                <span className="bg-indigo-50 text-indigo-600 px-2.5 py-0.5 rounded-md text-xs font-bold uppercase">
                                    {userData.role || 'User'}
                                </span>
                                <span className="bg-purple-50 text-purple-600 px-2 py-0.5 rounded-md text-[11px] font-bold">
                                    Chủ đề: {THEME_OPTIONS.find(t => t.id === selectedTheme)?.name}
                                </span>
                            </div>
                        </div>
                    </div>

                    {activeTab === 'info' && (
                        <div className="space-y-4 animate-in fade-in">
                            <div className="space-y-2">
                                <Label className="font-bold text-slate-700 flex items-center gap-1.5">
                                    <User className="w-4 h-4 text-slate-400" /> Họ và Tên
                                </Label>
                                <Input
                                    name="profile_fullname_field"
                                    autoComplete="off"
                                    value={profile.fullName}
                                    onChange={e => setProfile({ ...profile, fullName: e.target.value })}
                                    placeholder="Nguyễn Văn A"
                                    className="h-11 rounded-xl bg-slate-50 border-slate-200 font-medium"
                                />
                            </div>

                            <div className="space-y-2">
                                <Label className="font-bold text-slate-700 flex items-center gap-1.5">
                                    <Mail className="w-4 h-4 text-slate-400" /> Email liên hệ
                                </Label>
                                <Input
                                    type="email"
                                    name="profile_email_field"
                                    autoComplete="off"
                                    value={profile.email}
                                    onChange={e => setProfile({ ...profile, email: e.target.value })}
                                    placeholder="email@truonghoc.edu.vn"
                                    className="h-11 rounded-xl bg-slate-50 border-slate-200 font-medium"
                                />
                            </div>

                            <div className="space-y-2">
                                <Label className="font-bold text-slate-700 flex items-center gap-1.5">
                                    <Phone className="w-4 h-4 text-slate-400" /> Số điện thoại
                                </Label>
                                <Input
                                    type="tel"
                                    name="profile_phone_field"
                                    autoComplete="off"
                                    value={profile.phone}
                                    onChange={e => setProfile({ ...profile, phone: e.target.value })}
                                    placeholder="0901 234 567"
                                    className="h-11 rounded-xl bg-slate-50 border-slate-200 font-medium"
                                />
                            </div>

                            <Button
                                onClick={handleSaveProfile}
                                disabled={isSaving}
                                className="w-full h-12 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold mt-2 shadow-md"
                            >
                                {isSaving ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Save className="w-5 h-5 mr-2" />}
                                Lưu Hồ Sơ
                            </Button>
                        </div>
                    )}

                    {activeTab === 'appearance' && (
                        <div className="space-y-6 animate-in fade-in">
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <Label className="font-black text-slate-800 text-sm">
                                        1. Chọn Ảnh Đại Diện (Avatar)
                                    </Label>
                                    <label className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-xl transition-colors">
                                        <Upload className="w-3.5 h-3.5" /> Tải ảnh từ máy
                                        <input type="file" accept="image/*" className="hidden" onChange={handleCustomAvatarUpload} />
                                    </label>
                                </div>

                                <div className="grid grid-cols-4 gap-2.5">
                                    {PRESET_AVATARS.map((avt, idx) => {
                                        const isSelected = selectedAvatar === avt.url;
                                        return (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() => setSelectedAvatar(avt.url)}
                                                className={`p-2 rounded-2xl border-2 flex flex-col items-center gap-1.5 transition-all ${isSelected
                                                        ? 'border-indigo-600 bg-indigo-50/70 shadow-sm scale-[1.03]'
                                                        : 'border-slate-100 bg-slate-50/60 hover:border-indigo-200'
                                                    }`}
                                            >
                                                <img src={avt.url} alt={avt.label} className="w-12 h-12 rounded-full object-cover" />
                                                <span className="text-[10px] font-bold text-slate-600 truncate w-full text-center">
                                                    {avt.label}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="space-y-3">
                                <Label className="font-black text-slate-800 text-sm block">
                                    2. Chủ Đề Giao Diện Web (Theme)
                                </Label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {THEME_OPTIONS.map((t) => {
                                        const active = selectedTheme === t.id;
                                        return (
                                            <button
                                                key={t.id}
                                                type="button"
                                                onClick={() => {
                                                    setSelectedTheme(t.id);
                                                    applyThemeToDocument(t.id);
                                                }}
                                                className={`p-3 rounded-2xl border-2 text-left transition-all flex items-start justify-between gap-2 ${active
                                                        ? 'border-indigo-600 bg-indigo-50/60 shadow-sm'
                                                        : 'border-slate-100 bg-slate-50/60 hover:border-slate-300'
                                                    }`}
                                            >
                                                <div>
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-black text-slate-800 text-xs">{t.name}</span>
                                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${t.previewClass}`}>
                                                            {t.badge}
                                                        </span>
                                                    </div>
                                                    <p className="text-[11px] text-slate-500 font-medium mt-1 leading-snug">
                                                        {t.desc}
                                                    </p>
                                                </div>
                                                {active && (
                                                    <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
                                                        <Check className="w-3 h-3" />
                                                    </span>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <Button
                                onClick={handleSaveAppearance}
                                className="w-full h-12 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-black shadow-md"
                            >
                                <Sparkles className="w-4 h-4 mr-2" /> Áp Dụng Avatar & Giao Diện
                            </Button>
                        </div>
                    )}

                    {activeTab === 'password' && (
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                handleChangePassword();
                            }}
                            autoComplete="off"
                            className="space-y-4 animate-in fade-in"
                        >
                            {/* 🔥 BẪY CHẶN CHROME/EDGE TỰ ĐIỀN CHỮ "admin" VÀO Ô TÌM KIẾM BÊN DƯỚI TRANG WEB */}
                            <input
                                type="text"
                                name="username"
                                autoComplete="username"
                                value={actualUsername}
                                readOnly
                                tabIndex={-1}
                                aria-hidden="true"
                                className="sr-only"
                            />

                            <div className="space-y-2">
                                <Label className="font-bold text-slate-700">Mật khẩu hiện tại</Label>
                                <Input
                                    type="password"
                                    name="current_pass_trap"
                                    autoComplete="new-password"
                                    placeholder="Nhập mật khẩu đang dùng..."
                                    value={passwords.oldPass}
                                    onChange={e => setPasswords({ ...passwords, oldPass: e.target.value })}
                                    className="h-11 rounded-xl bg-slate-50 border-slate-200"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label className="font-bold text-slate-700">Mật khẩu mới</Label>
                                <Input
                                    type="password"
                                    name="new_pass_trap"
                                    autoComplete="new-password"
                                    placeholder="Ít nhất 6 ký tự..."
                                    value={passwords.newPass}
                                    onChange={e => setPasswords({ ...passwords, newPass: e.target.value })}
                                    className="h-11 rounded-xl bg-slate-50 border-slate-200"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label className="font-bold text-slate-700">Xác nhận mật khẩu mới</Label>
                                <Input
                                    type="password"
                                    name="confirm_pass_trap"
                                    autoComplete="new-password"
                                    placeholder="Nhập lại mật khẩu mới..."
                                    value={passwords.confirmPass}
                                    onChange={e => setPasswords({ ...passwords, confirmPass: e.target.value })}
                                    className="h-11 rounded-xl bg-slate-50 border-slate-200"
                                />
                            </div>
                            <Button
                                type="submit"
                                disabled={isSaving || !passwords.newPass}
                                className="w-full h-12 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold mt-2 shadow-md"
                            >
                                {isSaving ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Lock className="w-5 h-5 mr-2" />}
                                Cập Nhật Mật Khẩu
                            </Button>
                        </form>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
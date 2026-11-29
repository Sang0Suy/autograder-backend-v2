import React, { useState, useEffect, type ChangeEvent } from 'react';
import axios, { AxiosError } from 'axios';
import {
    Loader2, TrendingUp, Award, BookOpen, Target, AlertCircle,
    Palette, Upload, Check, Sparkles, X
} from 'lucide-react';
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import type { TooltipProps } from 'recharts';
import { toast } from 'sonner';
import StudentLeaderboard from '@/components/features/StudentLeaderboard';

interface ProgressItem {
    examName: string;
    score: number;
    date: string;
    shortDate?: string;
    chartLabel?: string;
    studyGuide?: string;
}

interface DashboardData {
    profile: {
        studentCode: string;
        fullName: string;
        className: string;
    };
    stats: {
        totalExamsTaken: number;
        averageScore: number;
        passedExams: number;
        failedExams: number;
    };
    recentProgress: ProgressItem[];
    scoreColumns?: Record<string, number | string>;
}

interface CustomTooltipProps extends TooltipProps<number, string> {
    payload?: {
        value: number;
        payload: {
            examName: string;
            shortDate?: string;
        };
    }[];
    label?: string;
}

type ThemeType = 'default' | 'anime' | 'cyber' | 'pixel' | 'math';

const THEME_OPTIONS: { id: ThemeType; name: string; badge: string; desc: string; bannerClass: string }[] = [
    {
        id: 'default',
        name: 'Mặc Định',
        badge: '✨ Glass',
        desc: 'Kính mờ hiện đại, sáng sủa',
        bannerClass: 'from-emerald-500 to-teal-600'
    },
    {
        id: 'anime',
        name: 'Anime Sakura',
        badge: '🌸 Anime',
        desc: 'Hồng anh đào & tím pastel',
        bannerClass: 'from-pink-500 via-rose-500 to-purple-600'
    },
    {
        id: 'cyber',
        name: 'Công Nghệ Hóa',
        badge: '⚡ Sci-Fi',
        desc: 'Mạch điện tử & Neon Cyan',
        bannerClass: 'from-slate-900 via-cyan-900 to-indigo-950 border border-cyan-400/50'
    },
    {
        id: 'pixel',
        name: 'Pixel 8-Bit',
        badge: '👾 Retro',
        desc: 'Phong cách game 8-bit cổ điển',
        bannerClass: 'from-amber-500 to-orange-600 border-2 border-slate-900'
    },
    {
        id: 'math',
        name: 'Số Học & Logic',
        badge: '📐 π ∑ √x',
        desc: 'Giấy kẻ ô kỹ thuật & toán học',
        bannerClass: 'from-blue-600 via-indigo-600 to-teal-600'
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

// Hàm kích hoạt CSS chủ đề & tự động nạp Google Fonts hỗ trợ 100% tiếng Việt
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

const CustomTooltip = ({ active, payload }: CustomTooltipProps) => {
    if (active && payload && payload.length) {
        return (
            <div className="bg-white/95 backdrop-blur-md p-4 rounded-2xl shadow-xl border border-slate-100">
                <p className="font-bold text-slate-800 mb-1">{payload[0].payload.examName}</p>
                <p className="text-sm text-slate-500 mb-2">Ngày thi: {payload[0].payload.shortDate}</p>
                <div className="flex items-center">
                    <span className="w-3 h-3 rounded-full bg-emerald-500 mr-2"></span>
                    <span className="font-black text-emerald-600 text-lg">{payload[0].value} điểm</span>
                </div>
            </div>
        );
    }
    return null;
};

// Danh sách các từ khóa hệ thống cần loại bỏ khỏi bảng Điểm Tổng Kết
const SYSTEM_FIELD_BLACKLIST = [
    'teacherid', 'id', '_id', 'studentcode', 'fullname',
    'classname', 'role', 'userid', 'xp', 'level', 'avatar', 'allowedclasses'
];

export default function StudentDashboard() {
    const [data, setData] = useState<DashboardData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');

    // State quản lý Avatar & Chủ đề giao diện
    const [isCustomizerOpen, setIsCustomizerOpen] = useState(false);
    const [avatarUrl, setAvatarUrl] = useState<string>(() => localStorage.getItem('userAvatar') || '');
    const [currentTheme, setCurrentTheme] = useState<ThemeType>(() =>
        (localStorage.getItem('appTheme') as ThemeType) || 'default'
    );

    useEffect(() => {
        applyThemeToDocument(currentTheme);
    }, [currentTheme]);

    useEffect(() => {
        const syncAppearance = () => {
            setAvatarUrl(localStorage.getItem('userAvatar') || '');
            const savedTheme = (localStorage.getItem('appTheme') as ThemeType) || 'default';
            setCurrentTheme(savedTheme);
            applyThemeToDocument(savedTheme);
        };
        window.addEventListener('autograder-appearance-change', syncAppearance);
        return () => window.removeEventListener('autograder-appearance-change', syncAppearance);
    }, []);

    useEffect(() => {
        const fetchDashboardData = async () => {
            try {
                setIsLoading(true);
                const response = await axios.get('/api/Students/my-grades');

                const rawProgress: ProgressItem[] = Array.isArray(response.data.recentProgress)
                    ? response.data.recentProgress
                    : [];

                // Đánh dấu nhãn ngày duy nhất để trục X không bị lặp ngày giống nhau
                const dateCountMap: Record<string, number> = {};
                const formattedProgress = rawProgress.map((item: ProgressItem) => {
                    const shortDate = new Date(item.date).toLocaleDateString('vi-VN', {
                        day: '2-digit',
                        month: '2-digit'
                    });
                    dateCountMap[shortDate] = (dateCountMap[shortDate] || 0) + 1;
                    const count = dateCountMap[shortDate];
                    return {
                        ...item,
                        shortDate,
                        chartLabel: count > 1 ? `${shortDate} (${count})` : shortDate
                    };
                });

                setData({
                    ...response.data,
                    recentProgress: formattedProgress
                });
            } catch (err: unknown) {
                console.error("Lỗi tải dashboard:", err);
                if (err instanceof AxiosError) {
                    setError(typeof err.response?.data === 'string' ? err.response.data : "Không thể tải dữ liệu học tập. Vui lòng thử lại sau.");
                } else {
                    setError("Đã xảy ra lỗi không xác định.");
                }
            } finally {
                setIsLoading(false);
            }
        };

        fetchDashboardData();
    }, []);

    const handleUploadAvatar = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
            toast.warning("Vui lòng chọn ảnh dưới 2MB!");
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === 'string') {
                setAvatarUrl(reader.result);
                localStorage.setItem('userAvatar', reader.result);
                window.dispatchEvent(new Event('autograder-appearance-change'));
                toast.success("Đã cập nhật ảnh đại diện mới!");
            }
        };
        reader.readAsDataURL(file);
    };

    const handleSelectAvatar = (url: string) => {
        setAvatarUrl(url);
        localStorage.setItem('userAvatar', url);
        window.dispatchEvent(new Event('autograder-appearance-change'));
        toast.success("Đã đổi nhân vật đại diện!");
    };

    const handleSelectTheme = (theme: ThemeType) => {
        setCurrentTheme(theme);
        localStorage.setItem('appTheme', theme);
        applyThemeToDocument(theme);
        window.dispatchEvent(new Event('autograder-appearance-change'));
        toast.success(`Đã chuyển sang giao diện: ${THEME_OPTIONS.find(t => t.id === theme)?.name}`);
    };

    if (isLoading) {
        return (
            <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-4">
                <Loader2 className="w-12 h-12 animate-spin text-emerald-500" />
                <p className="text-slate-500 font-bold animate-pulse">Đang tổng hợp dữ liệu học tập...</p>
            </div>
        );
    }

    if (error || !data) {
        return (
            <div className="min-h-[50vh] flex items-center justify-center">
                <div className="bg-red-50/80 backdrop-blur-md p-8 rounded-3xl border border-red-200 text-center max-w-lg">
                    <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
                    <h3 className="text-xl font-black text-red-700 mb-2">Úi, có lỗi xảy ra!</h3>
                    <p className="text-red-600 font-medium">{error}</p>
                </div>
            </div>
        );
    }

    const { profile, stats, recentProgress, scoreColumns } = data;

    // 🔥 LỌC SẠCH CÁC TRƯỜNG HỆ THỐNG (NHƯ TeacherId: admin_id) KHỎI BẢNG ĐIỂM TỔNG KẾT
    const validScoreEntries = Object.entries(scoreColumns || {}).filter(([key, val]) => {
        const cleanKey = key.trim().toLowerCase();
        if (SYSTEM_FIELD_BLACKLIST.includes(cleanKey)) return false;
        const numVal = typeof val === 'number' ? val : Number(val);
        return !isNaN(numVal) && typeof val !== 'boolean' && String(val).trim() !== '';
    });

    const activeThemeConfig = THEME_OPTIONS.find(t => t.id === currentTheme) || THEME_OPTIONS[0];

    return (
        <div className="space-y-6 animate-in fade-in duration-700">

            {/* LỜI CHÀO, AVATAR & NÚT ĐỔI GIAO DIỆN */}
            <div className={`bg-gradient-to-r ${activeThemeConfig.bannerClass} rounded-[2rem] p-6 md:p-8 text-white shadow-lg relative overflow-hidden transition-all duration-500`}>
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none"></div>

                <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                    <div className="flex items-center gap-5">
                        {/* VÒNG TRÒN AVATAR (BẤM VÀO ĐỂ ĐỔI) */}
                        <button
                            type="button"
                            onClick={() => setIsCustomizerOpen(prev => !prev)}
                            title="Bấm để đổi Avatar & Giao diện"
                            className="relative group w-20 h-20 rounded-full bg-white/20 backdrop-blur-md border-4 border-white/80 shadow-xl flex items-center justify-center overflow-hidden shrink-0 transition-transform hover:scale-105"
                        >
                            {avatarUrl ? (
                                <img src={avatarUrl} alt={profile.fullName} className="w-full h-full object-cover" />
                            ) : (
                                <span className="text-3xl font-black text-white">
                                    {profile.fullName ? profile.fullName.charAt(0).toUpperCase() : 'H'}
                                </span>
                            )}
                            <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-[11px] font-bold text-white">
                                Đổi ảnh
                            </span>
                        </button>

                        <div>
                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm text-xs font-bold mb-2">
                                <span>{activeThemeConfig.badge}</span>
                                <span>• Chủ đề {activeThemeConfig.name}</span>
                            </div>
                            <h2 className="text-2xl md:text-4xl font-black tracking-tight">
                                Chào mừng, {profile.fullName}! 🎉
                            </h2>
                            <p className="text-white/90 font-medium text-sm md:text-base mt-1.5 flex flex-wrap items-center gap-2">
                                <span>Học sinh lớp</span>
                                <span className="font-bold text-white bg-white/20 px-3 py-0.5 rounded-lg">{profile.className}</span>
                                <span className="opacity-50">|</span>
                                <span>Mã HS: <strong className="text-white">{profile.studentCode}</strong></span>
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => setIsCustomizerOpen(prev => !prev)}
                        className="flex items-center gap-2 bg-white text-slate-900 hover:bg-slate-100 font-black text-sm px-5 py-3 rounded-2xl shadow-md transition-all hover:scale-105 shrink-0"
                    >
                        <Palette className="w-4 h-4 text-indigo-600" />
                        <span>{isCustomizerOpen ? 'Đóng Tùy Chỉnh' : 'Đổi Avatar & Giao Diện'}</span>
                    </button>
                </div>

                {/* KHUNG TÙY CHỈNH AVATAR & CHỦ ĐỀ MỞ RỘNG TRỰC TIẾP */}
                {isCustomizerOpen && (
                    <div className="relative z-10 mt-6 pt-6 border-t border-white/20 bg-white/95 backdrop-blur-xl text-slate-800 rounded-3xl p-6 shadow-2xl animate-in fade-in slide-in-from-top-3">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-black text-slate-800 text-base flex items-center gap-2">
                                <Sparkles className="w-5 h-5 text-indigo-600" />
                                Cá Nhân Hóa Không Gian Học Tập
                            </h3>
                            <button
                                type="button"
                                onClick={() => setIsCustomizerOpen(false)}
                                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                            {/* CỘT 1: CHỌN AVATAR */}
                            <div className="lg:col-span-7 space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-black uppercase tracking-wider text-slate-500">
                                        1. Chọn Nhân Vật Đại Diện (Avatar)
                                    </span>
                                    <label className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-xl transition-colors">
                                        <Upload className="w-3.5 h-3.5" /> Tải ảnh từ máy
                                        <input type="file" accept="image/*" className="hidden" onChange={handleUploadAvatar} />
                                    </label>
                                </div>
                                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
                                    {PRESET_AVATARS.map((avt, idx) => {
                                        const isSelected = avatarUrl === avt.url;
                                        return (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() => handleSelectAvatar(avt.url)}
                                                className={`p-2 rounded-2xl border-2 flex flex-col items-center gap-1 transition-all ${isSelected
                                                        ? 'border-indigo-600 bg-indigo-50 scale-105 shadow-sm'
                                                        : 'border-slate-100 bg-slate-50 hover:border-indigo-200'
                                                    }`}
                                            >
                                                <img src={avt.url} alt={avt.label} className="w-11 h-11 rounded-full object-cover" />
                                                <span className="text-[10px] font-bold text-slate-600 truncate w-full text-center">
                                                    {avt.label}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* CỘT 2: CHỌN CHỦ ĐỀ WEB */}
                            <div className="lg:col-span-5 space-y-3">
                                <span className="text-xs font-black uppercase tracking-wider text-slate-500 block">
                                    2. Chủ Đề Giao Diện (Anime, Công Nghệ, Pixel, Số Học)
                                </span>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {THEME_OPTIONS.map((t) => {
                                        const active = currentTheme === t.id;
                                        return (
                                            <button
                                                key={t.id}
                                                type="button"
                                                onClick={() => handleSelectTheme(t.id)}
                                                className={`p-3 rounded-2xl border-2 text-left transition-all flex items-center justify-between ${active
                                                        ? 'border-indigo-600 bg-indigo-50/70 shadow-sm'
                                                        : 'border-slate-100 bg-slate-50 hover:border-slate-300'
                                                    }`}
                                            >
                                                <div>
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-black text-slate-800 text-xs">{t.name}</span>
                                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700">
                                                            {t.badge}
                                                        </span>
                                                    </div>
                                                    <p className="text-[11px] text-slate-500 mt-0.5">{t.desc}</p>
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
                        </div>
                    </div>
                )}
            </div>

            {/* 4 THẺ THỐNG KÊ TỔNG QUAN */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
                <div className="bg-white/80 backdrop-blur-xl p-6 rounded-[2rem] border border-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:-translate-y-1 transition-transform duration-300">
                    <div className="flex items-center justify-between mb-4">
                        <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center">
                            <BookOpen className="w-6 h-6" />
                        </div>
                    </div>
                    <h3 className="text-slate-500 font-bold text-sm mb-1 uppercase tracking-wider">Tổng Bài Đã Làm</h3>
                    <p className="text-4xl font-black text-slate-800">{stats.totalExamsTaken}</p>
                </div>

                <div className="bg-white/80 backdrop-blur-xl p-6 rounded-[2rem] border border-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:-translate-y-1 transition-transform duration-300">
                    <div className="flex items-center justify-between mb-4">
                        <div className="w-12 h-12 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center">
                            <Award className="w-6 h-6" />
                        </div>
                    </div>
                    <h3 className="text-slate-500 font-bold text-sm mb-1 uppercase tracking-wider">Điểm Trung Bình</h3>
                    <div className="flex items-baseline space-x-1">
                        <p className="text-4xl font-black text-amber-500">{stats.averageScore}</p>
                        <span className="text-slate-400 font-bold">/10</span>
                    </div>
                </div>

                <div className="bg-white/80 backdrop-blur-xl p-6 rounded-[2rem] border border-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:-translate-y-1 transition-transform duration-300">
                    <div className="flex items-center justify-between mb-4">
                        <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center">
                            <Target className="w-6 h-6" />
                        </div>
                        <span className="text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg text-xs font-bold border border-emerald-100">Đạt (≥ 5.0)</span>
                    </div>
                    <h3 className="text-slate-500 font-bold text-sm mb-1 uppercase tracking-wider">Vượt Qua</h3>
                    <p className="text-4xl font-black text-emerald-600">{stats.passedExams}</p>
                </div>

                <div className="bg-white/80 backdrop-blur-xl p-6 rounded-[2rem] border border-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:-translate-y-1 transition-transform duration-300">
                    <div className="flex items-center justify-between mb-4">
                        <div className="w-12 h-12 bg-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center">
                            <TrendingUp className="w-6 h-6" />
                        </div>
                    </div>
                    <h3 className="text-slate-500 font-bold text-sm mb-1 uppercase tracking-wider">Tỷ lệ Hoàn Thành</h3>
                    <p className="text-4xl font-black text-indigo-600">
                        {stats.totalExamsTaken > 0 ? Math.round((stats.passedExams / stats.totalExamsTaken) * 100) : 0}%
                    </p>
                </div>
            </div>

            {/* KHU VỰC BIỂU ĐỒ PHONG ĐỘ */}
            <div className="bg-white/85 backdrop-blur-2xl p-6 md:p-8 rounded-[2rem] shadow-[0_10px_40px_rgb(0,0,0,0.06)] border border-white">
                <div className="mb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center">
                    <div>
                        <h3 className="text-2xl font-black text-slate-800 tracking-tight flex items-center">
                            Biểu Đồ Phong Độ 📈
                        </h3>
                        <p className="text-slate-500 font-medium mt-1">Lịch sử điểm số các bài kiểm tra gần nhất của bạn</p>
                    </div>
                </div>

                {recentProgress.length > 0 ? (
                    <div className="h-[320px] w-full mt-4">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={recentProgress} margin={{ top: 15, right: 20, left: -15, bottom: 5 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                <XAxis
                                    dataKey="chartLabel"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fill: '#64748b', fontWeight: 600, fontSize: 12 }}
                                    dy={10}
                                />
                                <YAxis
                                    domain={[0, 10]}
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fill: '#64748b', fontWeight: 600 }}
                                />
                                <Tooltip content={<CustomTooltip />} />
                                <Line
                                    type="monotone"
                                    dataKey="score"
                                    stroke="#10b981"
                                    strokeWidth={4}
                                    dot={{ r: 6, fill: '#10b981', strokeWidth: 3, stroke: '#fff' }}
                                    activeDot={{ r: 8, strokeWidth: 0, fill: '#059669' }}
                                    animationDuration={1200}
                                />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                ) : (
                    <div className="h-[260px] flex flex-col items-center justify-center bg-slate-50/50 rounded-3xl border border-slate-100 border-dashed">
                        <span className="text-6xl mb-4">🤷‍♂️</span>
                        <p className="text-slate-500 font-bold text-lg">Chưa có đủ dữ liệu để vẽ biểu đồ.</p>
                        <p className="text-slate-400 font-medium">Hãy làm bài kiểm tra đầu tiên để xem phong độ nhé!</p>
                    </div>
                )}
            </div>

            {/* 🔥 BỐ CỤC LƯỚI 3 CỘT ĐÃ ĐƯỢC SỬA CHUẨN XÁC (KHÔNG CÒN BỊ KÉO GIÃN TRỐNG RỖNG) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

                {/* CỘT TRÁI (1/3): GOM GỌN ĐIỂM TỔNG KẾT + BẢNG PHONG THẦN */}
                <div className="lg:col-span-1 space-y-6">
                    {/* KHỐI 1: ĐIỂM TỔNG KẾT (ĐÃ LỌC BỎ TeacherId: admin_id) */}
                    <div className="bg-white/85 backdrop-blur-2xl p-6 rounded-[2rem] shadow-[0_10px_40px_rgb(0,0,0,0.06)] border border-white">
                        <div className="flex items-center justify-between mb-5 pb-3 border-b border-slate-100">
                            <h3 className="text-xl font-black text-slate-800 tracking-tight flex items-center">
                                Điểm Tổng Kết 🎯
                            </h3>
                            <span className="text-xs font-black px-3 py-1 rounded-full bg-indigo-50 text-indigo-600">
                                TB: {stats.averageScore}đ
                            </span>
                        </div>

                        {validScoreEntries.length > 0 ? (
                            <div className="space-y-3">
                                {validScoreEntries.map(([key, val]) => {
                                    const numScore = Number(val);
                                    const percent = Math.min(Math.max((numScore / 10) * 100, 0), 100);
                                    return (
                                        <div key={key} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 hover:shadow-sm transition-shadow space-y-2">
                                            <div className="flex justify-between items-center">
                                                <span className="font-bold text-slate-700 text-sm">{key}</span>
                                                <span className="font-black text-lg text-indigo-600">{numScore} đ</span>
                                            </div>
                                            <div className="w-full bg-slate-200/70 h-2 rounded-full overflow-hidden">
                                                <div
                                                    className="bg-gradient-to-r from-indigo-500 to-emerald-500 h-full rounded-full transition-all duration-500"
                                                    style={{ width: `${percent}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="text-center py-6 px-4 text-slate-500 bg-slate-50/70 rounded-2xl border border-slate-100 border-dashed space-y-2">
                                <span className="text-4xl block">📊</span>
                                <p className="font-bold text-slate-700 text-sm">Điểm trung bình tích lũy: {stats.averageScore} / 10</p>
                                <p className="text-xs text-slate-400 leading-relaxed">
                                    Các cột điểm thành phần của môn học sẽ hiển thị tại đây khi giáo viên cập nhật sổ điểm lớp.
                                </p>
                            </div>
                        )}
                    </div>

                    {/* KHỐI 2: BẢNG PHONG THẦN (XẾP NGAY DƯỚI ĐIỂM TỔNG KẾT) */}
                    <StudentLeaderboard />
                </div>

                {/* CỘT PHẢI (2/3): BẢNG LỊCH SỬ LÀM BÀI & LỜI KHUYÊN AI */}
                <div className="bg-white/85 backdrop-blur-2xl p-6 md:p-8 rounded-[2rem] shadow-[0_10px_40px_rgb(0,0,0,0.06)] border border-white lg:col-span-2">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-xl font-black text-slate-800 tracking-tight">
                            Bảng Điểm Gần Đây & Lộ Trình AI 📝
                        </h3>
                        <span className="text-xs font-bold text-slate-500 bg-slate-100 border border-slate-200 px-3 py-1 rounded-full">
                            Tối đa 5 bài gần nhất
                        </span>
                    </div>

                    <div className="overflow-x-auto rounded-2xl border border-slate-100 bg-white">
                        <table className="w-full text-left border-collapse min-w-[500px]">
                            <thead>
                                <tr className="bg-slate-50/80 border-b border-slate-100">
                                    <th className="py-4 px-5 font-bold text-slate-600 whitespace-nowrap">Ngày Thi</th>
                                    <th className="py-4 px-5 font-bold text-slate-600">Tên Bài Kiểm Tra</th>
                                    <th className="py-4 px-5 font-bold text-slate-600 text-center">Điểm Số</th>
                                    <th className="py-4 px-5 font-bold text-slate-600 text-center">Đánh Giá</th>
                                </tr>
                            </thead>
                            <tbody>
                                {recentProgress.length > 0 ? (
                                    recentProgress.map((item, index) => (
                                        <React.Fragment key={index}>
                                            <tr className="border-b border-slate-50 hover:bg-slate-50/80 transition-colors">
                                                <td className="py-4 px-5 text-slate-500 font-medium whitespace-nowrap">{item.shortDate}</td>
                                                <td className="py-4 px-5 text-slate-800 font-bold max-w-[250px] truncate" title={item.examName}>{item.examName}</td>
                                                <td className="py-4 px-5 text-center">
                                                    <span className={`font-black text-xl ${item.score >= 5 ? 'text-emerald-600' : 'text-red-500'}`}>
                                                        {item.score}
                                                    </span>
                                                </td>
                                                <td className="py-4 px-5 text-center">
                                                    {item.score >= 8 ? (
                                                        <span className="bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full text-xs font-bold border border-emerald-200">Giỏi 🎉</span>
                                                    ) : item.score >= 6.5 ? (
                                                        <span className="bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-xs font-bold border border-blue-200">Khá 👍</span>
                                                    ) : item.score >= 5 ? (
                                                        <span className="bg-amber-100 text-amber-700 px-3 py-1 rounded-full text-xs font-bold border border-amber-200">TB 😐</span>
                                                    ) : (
                                                        <span className="bg-red-100 text-red-700 px-3 py-1 rounded-full text-xs font-bold border border-red-200">Yếu 😢</span>
                                                    )}
                                                </td>
                                            </tr>
                                            {item.studyGuide && (
                                                <tr className="bg-emerald-50/30">
                                                    <td colSpan={4} className="py-3 px-5 border-b border-slate-100">
                                                        <div className="flex items-start bg-white p-3.5 rounded-xl border border-emerald-100 shadow-sm">
                                                            <div className="text-xl mr-3 mt-0.5">🤖</div>
                                                            <div>
                                                                <h4 className="text-emerald-800 font-bold text-xs uppercase tracking-wider mb-1">
                                                                    Trợ giảng AI khuyên:
                                                                </h4>
                                                                <p className="text-slate-600 text-sm leading-relaxed">
                                                                    {item.studyGuide}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </React.Fragment>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={4} className="py-12 text-center text-slate-400 font-medium">
                                            Chưa có dữ liệu bài làm để hiển thị bảng điểm.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

            </div>

        </div>
    );
}
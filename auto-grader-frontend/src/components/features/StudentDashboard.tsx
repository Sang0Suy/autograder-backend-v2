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
import {
    THEME_OPTIONS,
    PRESET_AVATARS,
    applyThemeToDocument,
    applySavedTheme,
    type ThemeType
} from '@/lib/themes';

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

const SYSTEM_FIELD_BLACKLIST = [
    'teacherid', 'id', '_id', 'studentcode', 'fullname', 'classname',
    'role', 'userid', 'xp', 'level', 'avatar', 'allowedclasses'
];

export default function StudentDashboard() {
    const [data, setData] = useState<DashboardData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [isCustomizerOpen, setIsCustomizerOpen] = useState(false);
    const currentUsername = localStorage.getItem('username') || '';
    const avatarStorageKey = currentUsername ? `userAvatar_${currentUsername}` : 'userAvatar';
    const themeStorageKey = currentUsername ? `appTheme_${currentUsername}` : 'appTheme';

    const [avatarUrl, setAvatarUrl] = useState<string>(() =>
        localStorage.getItem(avatarStorageKey) || localStorage.getItem('userAvatar') || ''
    );
    const [currentTheme, setCurrentTheme] = useState<ThemeType>(() => applySavedTheme());

    useEffect(() => {
        applyThemeToDocument(currentTheme);
    }, [currentTheme]);

    useEffect(() => {
        const handleAppearanceSync = () => {
            setAvatarUrl(localStorage.getItem(avatarStorageKey) || localStorage.getItem('userAvatar') || '');
            setCurrentTheme(
                (localStorage.getItem(themeStorageKey) as ThemeType) ||
                (localStorage.getItem('appTheme') as ThemeType) ||
                'default'
            );
        };
        window.addEventListener('autograder-appearance-change', handleAppearanceSync);
        return () => window.removeEventListener('autograder-appearance-change', handleAppearanceSync);
    }, [avatarStorageKey, themeStorageKey]);

    useEffect(() => {
        const fetchDashboardData = async () => {
            try {
                const res = await axios.get<DashboardData>('/api/Students/my-grades');
                const formattedProgress = (res.data.recentProgress || []).map((item: ProgressItem, idx: number) => {
                    const shortDate = item.date
                        ? new Date(item.date).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })
                        : `#${idx + 1}`;
                    return {
                        ...item,
                        shortDate,
                        chartLabel: shortDate
                    };
                });

                const seenDates: Record<string, number> = {};
                formattedProgress.forEach(item => {
                    const base = item.shortDate || '';
                    seenDates[base] = (seenDates[base] || 0) + 1;
                });

                const currentCount: Record<string, number> = {};
                formattedProgress.forEach(item => {
                    const base = item.shortDate || '';
                    if (seenDates[base] > 1) {
                        currentCount[base] = (currentCount[base] || 0) + 1;
                        item.chartLabel = `${base} (${currentCount[base]})`;
                    }
                });

                setData({
                    ...res.data,
                    recentProgress: formattedProgress
                });
            } catch (err) {
                const axiosErr = err as AxiosError<{ message?: string } | string>;
                const msg = typeof axiosErr.response?.data === 'string'
                    ? axiosErr.response.data
                    : axiosErr.response?.data?.message;
                setError(msg || "Không thể tải bảng điểm cá nhân lúc này.");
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
            toast.warning("Vui lòng chọn ảnh có dung lượng nhỏ hơn 2MB!");
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === 'string') {
                setAvatarUrl(reader.result);
                localStorage.setItem(avatarStorageKey, reader.result);
                localStorage.setItem('userAvatar', reader.result);
                window.dispatchEvent(new Event('autograder-appearance-change'));
                toast.success("✨ Đã cập nhật ảnh đại diện cá nhân!");
            }
        };
        reader.readAsDataURL(file);
    };

    const handleSelectAvatar = (url: string) => {
        setAvatarUrl(url);
        localStorage.setItem(avatarStorageKey, url);
        localStorage.setItem('userAvatar', url);
        window.dispatchEvent(new Event('autograder-appearance-change'));
        toast.success("Đã đổi nhân vật đại diện!");
    };

    const handleSelectTheme = (theme: ThemeType) => {
        setCurrentTheme(theme);
        localStorage.setItem(themeStorageKey, theme);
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
            <div
                data-ag-keep-surface="true"
                className={`bg-gradient-to-r ${activeThemeConfig.bannerClass} rounded-[2rem] p-6 md:p-8 text-white shadow-lg relative overflow-hidden transition-all duration-500`}
            >
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none"></div>

                <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                    <div className="flex items-center gap-5">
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
                            <h2 className="text-2xl md:text-4xl font-black tracking-tight text-white">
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
                            <div className="lg:col-span-6 space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-black uppercase tracking-wider text-slate-500">
                                        1. Chọn Nhân Vật Đại Diện (Avatar)
                                    </span>
                                    <label className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-xl transition-colors">
                                        <Upload className="w-3.5 h-3.5" /> Tải ảnh từ máy
                                        <input type="file" accept="image/*" className="hidden" onChange={handleUploadAvatar} />
                                    </label>
                                </div>
                                <div className="grid grid-cols-4 gap-2.5">
                                    {PRESET_AVATARS.map((avt, idx) => {
                                        const isSelected = avatarUrl === avt.url;
                                        return (
                                            <button
                                                key={idx}
                                                type="button"
                                                data-ag-choice-active={isSelected ? 'true' : 'false'}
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

                            <div className="lg:col-span-6 space-y-3">
                                <span className="text-xs font-black uppercase tracking-wider text-slate-500 block">
                                    2. Chủ Đề Giao Diện (8 chủ đề)
                                </span>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {THEME_OPTIONS.map((t) => {
                                        const active = currentTheme === t.id;
                                        return (
                                            <button
                                                key={t.id}
                                                type="button"
                                                data-ag-choice-active={active ? 'true' : 'false'}
                                                onClick={() => handleSelectTheme(t.id)}
                                                className={`p-3 rounded-2xl border-2 text-left transition-all flex items-center justify-between gap-2 ${active
                                                        ? 'border-indigo-600 bg-indigo-50/70 shadow-sm'
                                                        : 'border-slate-100 bg-slate-50 hover:border-slate-300'
                                                    }`}
                                            >
                                                <div className="min-w-0">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className="font-black text-slate-800 text-xs">{t.name}</span>
                                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${t.previewClass}`}>
                                                            {t.badge}
                                                        </span>
                                                        {t.isNew && (
                                                            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">
                                                                Mới
                                                            </span>
                                                        )}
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

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

                <div className="lg:col-span-1 space-y-6">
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

                    <StudentLeaderboard />
                </div>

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

import { useState, useEffect, type ChangeEvent } from 'react';
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { User, Lock, Save, Loader2, Phone, Mail, Palette, Upload, Check, Sparkles } from "lucide-react";
import { toast } from 'sonner';
import axios from 'axios';
import {
    THEME_OPTIONS,
    PRESET_AVATARS,
    applyThemeToDocument,
    type ThemeType
} from '@/lib/themes';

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
            <DialogContent aria-describedby={undefined} className="sm:max-w-[580px] bg-white/95 backdrop-blur-xl p-0 overflow-hidden rounded-[2rem] border-white/60 shadow-2xl">
                <DialogTitle className="sr-only">Hồ sơ cá nhân, Giao diện và Đổi mật khẩu</DialogTitle>

                <div className="flex border-b border-slate-200/70 bg-slate-100/70">
                    <button
                        type="button"
                        data-ag-tab-active={activeTab === 'info' ? 'true' : 'false'}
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
                        data-ag-tab-active={activeTab === 'appearance' ? 'true' : 'false'}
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
                        data-ag-tab-active={activeTab === 'password' ? 'true' : 'false'}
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
                                <span className="bg-indigo-100 text-indigo-700 px-2.5 py-0.5 rounded-md text-xs font-bold uppercase">
                                    {userData.role || 'User'}
                                </span>
                                <span className="bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md text-[11px] font-bold">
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
                                                data-ag-choice-active={isSelected ? 'true' : 'false'}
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
                                                data-ag-choice-active={active ? 'true' : 'false'}
                                                onClick={() => {
                                                    setSelectedTheme(t.id);
                                                    applyThemeToDocument(t.id);
                                                }}
                                                className={`p-3 rounded-2xl border-2 text-left transition-all flex items-start justify-between gap-2 ${active
                                                        ? 'border-indigo-600 bg-indigo-50/60 shadow-sm'
                                                        : 'border-slate-100 bg-slate-50/60 hover:border-slate-300'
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

import { useState, useEffect } from 'react';
import axios from 'axios';
import { Lock, Unlock, Radio, Users, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';

interface ManagedClassSession {
    className: string;
    isOpen: boolean;
    title: string;
    allowedRubricId: string;
    gradingMode: string;
}

interface RubricOption {
    id: string;
    title: string;
}

interface SubmissionControlBannerProps {
    isStudent: boolean;
    rubrics: RubricOption[];
    onStudentStatusChange?: (locked: boolean, info?: {
        message?: string;
        className?: string;
        title?: string;
        allowedRubricId?: string;
        gradingMode?: 'omr' | 'ai';
    }) => void;
}

export default function SubmissionControlBanner({
    isStudent,
    rubrics,
    onStudentStatusChange
}: SubmissionControlBannerProps) {
    const [sessions, setSessions] = useState<ManagedClassSession[]>([]);
    const [selectedClass, setSelectedClass] = useState('');
    const [sessionTitle, setSessionTitle] = useState('');
    const [selectedRubricId, setSelectedRubricId] = useState('');
    const [mode, setMode] = useState<'ai' | 'omr'>('ai');
    const [isLoading, setIsLoading] = useState(true);
    const [isToggling, setIsToggling] = useState(false);
    const [isExpanded, setIsExpanded] = useState(false);

    const [studentStatus, setStudentStatus] = useState<{
        canSubmit: boolean;
        className?: string;
        title?: string;
        message?: string;
    } | null>(null);

    const fetchTeacherSessions = async () => {
        try {
            const res = await axios.get<ManagedClassSession[]>('/api/SubmissionSessions/my-classes');
            const list = Array.isArray(res.data) ? res.data : [];
            setSessions(list);
            if (list.length > 0 && !selectedClass) {
                setSelectedClass(list[0].className);
                setSessionTitle(list[0].title || `Nộp bài lớp ${list[0].className}`);
                setSelectedRubricId(list[0].allowedRubricId || '');
                setMode(list[0].gradingMode === 'omr' ? 'omr' : 'ai');
            }
        } catch {
            // ignore silently
        } finally {
            setIsLoading(false);
        }
    };

    const fetchStudentStatus = async () => {
        try {
            const res = await axios.get('/api/SubmissionSessions/status');
            const data = res.data;
            setStudentStatus(data);
            onStudentStatusChange?.(!data?.canSubmit, {
                message: data?.message,
                className: data?.className,
                title: data?.title,
                allowedRubricId: data?.allowedRubricId,
                gradingMode: data?.gradingMode === 'omr' ? 'omr' : 'ai'
            });
        } catch {
            setStudentStatus({ canSubmit: false, message: 'Không kiểm tra được trạng thái mở trạm nộp bài.' });
            onStudentStatusChange?.(true, { message: 'Không kiểm tra được trạng thái mở trạm nộp bài.' });
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (isStudent) {
            fetchStudentStatus();
        } else {
            fetchTeacherSessions();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isStudent]);

    const handleSelectClass = (cls: string) => {
        setSelectedClass(cls);
        const found = sessions.find(s => s.className === cls);
        if (found) {
            setSessionTitle(found.title || `Nộp bài lớp ${cls}`);
            setSelectedRubricId(found.allowedRubricId || '');
            setMode(found.gradingMode === 'omr' ? 'omr' : 'ai');
        }
    };

    const handleToggle = async (nextOpen: boolean) => {
        if (!selectedClass) {
            toast.warning('Bạn chưa có lớp nào được phân công để mở trạm nộp bài!');
            return;
        }
        setIsToggling(true);
        try {
            const res = await axios.post('/api/SubmissionSessions/toggle', {
                ClassName: selectedClass,
                IsOpen: nextOpen,
                Title: sessionTitle.trim() || `Nộp bài lớp ${selectedClass}`,
                AllowedRubricId: selectedRubricId || null,
                GradingMode: mode
            });
            toast.success(res.data?.message || (nextOpen ? 'Đã mở trạm nộp bài!' : 'Đã đóng trạm nộp bài!'));
            await fetchTeacherSessions();
        } catch (err) {
            if (axios.isAxiosError(err)) {
                toast.error(err.response?.data?.message || 'Không thể cập nhật trạng thái trạm nộp bài.');
            } else {
                toast.error('Lỗi khi cập nhật trạng thái trạm nộp bài.');
            }
        } finally {
            setIsToggling(false);
        }
    };

    if (isLoading) {
        return (
            <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-white p-4 flex items-center gap-2 text-sm text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                Đang kiểm tra trạng thái Trạm Nộp Bài...
            </div>
        );
    }

    if (isStudent) {
        if (!studentStatus?.canSubmit) {
            return (
                <div className="bg-amber-50/95 border-2 border-amber-200 rounded-[2rem] p-6 md:p-8 text-center space-y-3 shadow-sm">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center">
                        <Lock className="w-7 h-7" />
                    </div>
                    <h3 className="text-xl font-black text-slate-800">
                        Trạm Nộp Bài Hiện Đang Đóng
                    </h3>
                    <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                        {studentStatus?.message || 'Giáo viên chưa mở cổng nộp bài cho lớp của bạn. Khi giáo viên mở, bạn có thể tải ảnh/file bài làm tại đây.'}
                    </p>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={fetchStudentStatus}
                        className="rounded-full font-bold px-6 bg-white"
                    >
                        Kiểm tra lại
                    </Button>
                </div>
            );
        }

        return (
            <div className="bg-emerald-50/90 border border-emerald-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
                        <Radio className="w-5 h-5 animate-pulse" />
                    </span>
                    <div>
                        <p className="text-sm font-black text-emerald-900">
                            Đang mở cổng nộp bài — Lớp {studentStatus.className}
                        </p>
                        <p className="text-xs text-emerald-700 font-medium">
                            {studentStatus.title || 'Hãy chọn đúng bài làm của bạn và nhấn nộp.'}
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    const openSessions = sessions.filter(s => s.isOpen);
    const currentSession = sessions.find(s => s.className === selectedClass);

    return (
        <div className="bg-white/85 backdrop-blur-md rounded-3xl border border-white shadow-sm p-4 md:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5" />
                    </div>
                    <div>
                        <h3 className="text-sm md:text-base font-black text-slate-800">
                            Mở Trạm Nộp Bài Cho Học Sinh Theo Lớp
                        </h3>
                        <p className="text-xs text-slate-500">
                            {openSessions.length > 0
                                ? `Đang mở cho: ${openSessions.map(s => s.className).join(', ')}`
                                : 'Hiện chưa mở lớp nào (chỉ giáo viên tự chấm).'}
                        </p>
                    </div>
                </div>

                <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsExpanded(prev => !prev)}
                    className="rounded-full font-bold text-xs px-4 h-9 bg-white"
                >
                    {isExpanded ? 'Thu gọn' : 'Thiết lập mở cho lớp'}
                </Button>
            </div>

            {isExpanded && (
                <div className="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                    <div className="md:col-span-3 space-y-1">
                        <label className="text-xs font-bold text-slate-600">Lớp bạn quản lý</label>
                        <select
                            value={selectedClass}
                            onChange={(e) => handleSelectClass(e.target.value)}
                            className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold"
                        >
                            {sessions.length === 0 && <option value="">Chưa có lớp được gán</option>}
                            {sessions.map(s => (
                                <option key={s.className} value={s.className}>
                                    {s.className} {s.isOpen ? '(Đang mở)' : '(Đang đóng)'}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="md:col-span-3 space-y-1">
                        <label className="text-xs font-bold text-slate-600">Tên buổi nộp</label>
                        <Input
                            value={sessionTitle}
                            onChange={(e) => setSessionTitle(e.target.value)}
                            placeholder="VD: Nộp bài 15p Chương 2"
                            className="h-10 rounded-xl bg-slate-50 border-slate-200 text-sm"
                        />
                    </div>

                    <div className="md:col-span-3 space-y-1">
                        <label className="text-xs font-bold text-slate-600">Đề thi chỉ định (tuỳ chọn)</label>
                        <select
                            value={selectedRubricId}
                            onChange={(e) => setSelectedRubricId(e.target.value)}
                            className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium"
                        >
                            <option value="">Học sinh tự chọn đề</option>
                            {rubrics.map(r => (
                                <option key={r.id} value={r.id}>{r.title}</option>
                            ))}
                        </select>
                    </div>

                    <div className="md:col-span-3 flex gap-2">
                        {currentSession?.isOpen ? (
                            <Button
                                type="button"
                                disabled={isToggling || !selectedClass}
                                onClick={() => handleToggle(false)}
                                className="w-full h-10 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs"
                            >
                                <Lock className="w-3.5 h-3.5 mr-1.5" /> Đóng Trạm
                            </Button>
                        ) : (
                            <Button
                                type="button"
                                disabled={isToggling || !selectedClass}
                                onClick={() => handleToggle(true)}
                                className="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
                            >
                                <Unlock className="w-3.5 h-3.5 mr-1.5" /> Mở Cho Lớp Này
                            </Button>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

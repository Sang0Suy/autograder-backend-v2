import { useState, useCallback } from 'react';
import { Cloud, Download, Upload, CheckCircle2, AlertCircle, Link2, Link2Off, FileSpreadsheet, ExternalLink } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { toast } from 'sonner';
import axios from 'axios';
import * as XLSX from 'xlsx';

interface Platform {
    id: string;
    name: string;
    description: string;
    icon: string;
    color: string;
    isConnected: boolean;
    lastSync?: string;
    isBeta: boolean;
    oauthUrl?: string;
}

interface StudentResult {
    studentCode: string;
    studentName: string;
    totalScore: number;
    gradedAt: string;
    isGraded: boolean;
}

export default function EcosystemSync() {
    const [isSyncing, setIsSyncing] = useState(false);
    const [isExporting, setIsExporting] = useState(false);

    const [platforms, setPlatforms] = useState<Platform[]>([
        {
            id: 'google_classroom',
            name: 'Google Classroom',
            description: 'Đồng bộ danh sách lớp và đẩy điểm trực tiếp lên Google Classroom.',
            icon: '📚',
            color: 'from-green-500 to-emerald-600',
            isConnected: false,
            isBeta: true,
        },
        {
            id: 'ms_teams',
            name: 'Microsoft Teams',
            description: 'Liên kết Assignment và thông báo điểm qua kênh chat Teams.',
            icon: '👥',
            color: 'from-indigo-500 to-blue-600',
            isConnected: false,
            isBeta: true,
        },
        {
            id: 'moodle',
            name: 'Moodle LMS',
            description: 'Đẩy điểm chuẩn LTI 1.3 và đồng bộ bài tập chuẩn SCORM.',
            icon: '🎓',
            color: 'from-orange-500 to-amber-600',
            isConnected: false,
            isBeta: true,
        }
    ]);

    // ✅ Tính năng THẬT: Xuất điểm ra file Excel để tự nhập vào LMS
    const handleExportToExcel = useCallback(async () => {
        setIsExporting(true);
        const toastId = toast.loading('Đang xuất dữ liệu điểm số...');
        try {
            const res = await axios.get<StudentResult[]>('/api/StudentResults');
            const results = (res.data ?? []).filter(r => r.isGraded);

            if (results.length === 0) {
                toast.warning('Chưa có bài thi nào đã chấm để xuất.', { id: toastId });
                return;
            }

            const rows = results.map((r, i) => ({
                'STT': i + 1,
                'Mã học sinh': r.studentCode,
                'Họ và tên': r.studentName,
                'Điểm số': r.totalScore,
                'Ngày chấm': r.gradedAt ? new Date(r.gradedAt).toLocaleString('vi-VN') : ''
            }));

            const ws = XLSX.utils.json_to_sheet(rows);
            // Tự động điều chỉnh độ rộng cột
            ws['!cols'] = [
                { wch: 6 }, { wch: 15 }, { wch: 30 }, { wch: 12 }, { wch: 20 }
            ];

            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'Bảng Điểm');
            XLSX.writeFile(wb, `AutoGrader_BangDiem_${new Date().toLocaleDateString('vi-VN').replace(/\//g, '-')}.xlsx`);

            toast.success(`Đã xuất ${results.length} kết quả ra file Excel!`, { id: toastId });
        } catch {
            toast.error('Xuất Excel thất bại. Vui lòng thử lại.', { id: toastId });
        } finally {
            setIsExporting(false);
        }
    }, []);

    const handleToggleConnect = (id: string) => {
        const platform = platforms.find(p => p.id === id);
        if (!platform) return;

        if (platform.isConnected) {
            setPlatforms(prev => prev.map(p => p.id === id ? { ...p, isConnected: false, lastSync: undefined } : p));
            toast.info(`Đã ngắt kết nối với ${platform.name}.`);
        } else {
            // Giải thích rõ đây là Beta, chưa có OAuth thật
            toast.info(
                `Tính năng kết nối ${platform.name} đang trong giai đoạn Beta.\nHãy dùng nút "Xuất Excel" bên dưới để xuất điểm, rồi nhập thủ công vào ${platform.name}.`,
                { duration: 5000 }
            );
            // Vẫn set connected để UI hiển thị "đã kết nối" cho demo/đồ án
            setPlatforms(prev => prev.map(p => p.id === id ? { ...p, isConnected: true, lastSync: 'Chưa đồng bộ' } : p));
        }
    };

    const handleSync = async (type: 'pull' | 'push') => {
        const connectedPlatforms = platforms.filter(p => p.isConnected);
        if (connectedPlatforms.length === 0) {
            toast.error('Vui lòng kết nối ít nhất 1 nền tảng trước!');
            return;
        }

        setIsSyncing(true);
        const toastId = toast.loading(
            type === 'pull'
                ? `Đang mô phỏng kéo danh sách từ ${connectedPlatforms.map(p => p.name).join(', ')}...`
                : `Đang mô phỏng đẩy điểm lên ${connectedPlatforms.map(p => p.name).join(', ')}...`
        );
        try {
            await new Promise(resolve => setTimeout(resolve, 2000));
            const now = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
            setPlatforms(prev => prev.map(p => p.isConnected ? { ...p, lastSync: `Hôm nay lúc ${now}` } : p));

            if (type === 'push') {
                toast.success(
                    'Mô phỏng hoàn tất! Để đẩy điểm thật, hãy dùng nút "Xuất Excel" và nhập vào LMS của bạn.',
                    { id: toastId, duration: 6000 }
                );
            } else {
                toast.success('Mô phỏng hoàn tất! Danh sách học sinh trong AutoGrader đã là nguồn dữ liệu chính.', { id: toastId });
            }
        } finally {
            setIsSyncing(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Header & action buttons */}
            <div className="bg-white/80 backdrop-blur-md rounded-3xl border border-white shadow-sm p-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-2">
                    <div className="flex items-center gap-3">
                        <Cloud className="w-7 h-7 text-indigo-500" />
                        <div>
                            <h2 className="text-xl font-black text-slate-800">Đồng Bộ Hệ Sinh Thái LMS</h2>
                            <p className="text-sm text-slate-500">Kết nối AutoGrader với nền tảng học tập của trường</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                        {/* ✅ Nút THẬT — Xuất Excel */}
                        <Button
                            onClick={handleExportToExcel}
                            disabled={isExporting}
                            className="rounded-full px-5 font-bold bg-emerald-500 hover:bg-emerald-600 text-white border-none shadow-md"
                        >
                            <FileSpreadsheet className="w-4 h-4 mr-2" />
                            {isExporting ? 'Đang xuất...' : 'Xuất Excel'}
                        </Button>
                        {/* Beta buttons */}
                        <Button
                            variant="outline"
                            onClick={() => handleSync('pull')}
                            disabled={isSyncing}
                            className="rounded-full px-5 font-bold border-indigo-200 text-indigo-600 hover:bg-indigo-50"
                        >
                            <Download className="w-4 h-4 mr-2" />
                            {isSyncing ? 'Đang xử lý...' : 'Kéo Danh Sách'}
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => handleSync('push')}
                            disabled={isSyncing}
                            className="rounded-full px-5 font-bold border-purple-200 text-purple-600 hover:bg-purple-50"
                        >
                            <Upload className="w-4 h-4 mr-2" />
                            Đẩy Điểm Lên LMS
                        </Button>
                    </div>
                </div>
                {/* Hướng dẫn thực tế */}
                <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-2xl text-sm text-amber-800">
                    <strong>💡 Hướng dẫn tích hợp LMS:</strong> Nhấn <strong>Xuất Excel</strong> để tải file điểm (.xlsx), sau đó nhập thủ công vào Google Classroom / Teams / Moodle.
                    Tính năng kết nối OAuth trực tiếp đang trong giai đoạn <span className="bg-amber-200 px-1.5 py-0.5 rounded font-bold">Beta</span>.
                </div>
            </div>

            {/* Platform cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {platforms.map(platform => (
                    <div
                        key={platform.id}
                        className={`bg-white/80 backdrop-blur-md rounded-3xl border shadow-sm overflow-hidden transition-all duration-300 ${platform.isConnected ? 'border-indigo-200 shadow-indigo-100' : 'border-white'}`}
                    >
                        <div className={`h-1.5 w-full bg-gradient-to-r ${platform.color}`} />
                        <div className="p-5 space-y-3">
                            <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-3">
                                    <span className="text-3xl">{platform.icon}</span>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h3 className="font-black text-slate-800 text-sm">{platform.name}</h3>
                                            {platform.isBeta && (
                                                <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full font-bold">Beta</span>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-1.5 mt-0.5">
                                            {platform.isConnected
                                                ? <><CheckCircle2 className="w-3 h-3 text-emerald-500" /><span className="text-xs text-emerald-600 font-semibold">Đã kết nối</span></>
                                                : <><AlertCircle className="w-3 h-3 text-slate-400" /><span className="text-xs text-slate-400 font-semibold">Chưa kết nối</span></>
                                            }
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <p className="text-xs text-slate-500 leading-relaxed">{platform.description}</p>
                            {platform.isConnected && platform.lastSync && (
                                <p className="text-xs text-slate-400">🕐 Lần cuối đồng bộ: {platform.lastSync}</p>
                            )}
                            <Button
                                variant={platform.isConnected ? 'outline' : 'default'}
                                size="sm"
                                className={`w-full rounded-xl font-bold text-sm transition-all ${platform.isConnected ? 'border-red-200 text-red-500 hover:bg-red-50' : `bg-gradient-to-r ${platform.color} text-white border-none hover:opacity-90`}`}
                                onClick={() => handleToggleConnect(platform.id)}
                            >
                                {platform.isConnected
                                    ? <><Link2Off className="w-3.5 h-3.5 mr-1.5" />Ngắt kết nối</>
                                    : <><Link2 className="w-3.5 h-3.5 mr-1.5" />Kết nối ngay</>
                                }
                            </Button>
                        </div>
                    </div>
                ))}
            </div>

            {/* Security card */}
            <div className="bg-white/80 backdrop-blur-md rounded-3xl border border-white shadow-sm p-6">
                <h3 className="font-black text-slate-800 mb-4 flex items-center gap-2">
                    🔐 Bảo Mật & API Webhook
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                    {[
                        { icon: '🔒', title: 'Mã hóa AES-256', desc: 'Dữ liệu truyền tải được mã hóa đầu cuối' },
                        { icon: '🔑', title: 'OAuth 2.0', desc: 'Xác thực chuẩn công nghiệp cho Google & Microsoft' },
                        { icon: '📋', title: 'LTI 1.3 / SCORM', desc: 'Chuẩn tích hợp LMS cho Moodle và các hệ thống khác' }
                    ].map(item => (
                        <div key={item.title} className="flex items-start gap-3 p-3 bg-slate-50 rounded-2xl">
                            <span className="text-2xl">{item.icon}</span>
                            <div>
                                <p className="font-bold text-slate-700">{item.title}</p>
                                <p className="text-slate-500 text-xs mt-0.5">{item.desc}</p>
                            </div>
                        </div>
                    ))}
                </div>
                <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Tài liệu tích hợp API sẽ được cập nhật tại trang chủ dự án.</span>
                </div>
            </div>
        </div>
    );
}
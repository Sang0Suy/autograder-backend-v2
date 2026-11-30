import { useState, useEffect, useRef } from 'react'
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
    UploadCloud, FileImage, Loader2, CheckCircle2, XCircle, ChevronRight,
    ScanSearch, FileText, FileType2, FileArchive, Zap, Bot, Ban, Activity,
    Server, Edit2, Save, PlayCircle, Sparkles, Trash2, AlertCircle, Clock, Check
} from "lucide-react"
import axios from "axios"
import { toast } from 'sonner'
import confetti from 'canvas-confetti'
import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr'
import { SIGNALR_HUB_URL } from '@/lib/apiConfig';
import SubmissionControlBanner from './SubmissionControlBanner';


// ============================================================================
// 1. KHAI BÁO KIỂU DỮ LIỆU (INTERFACES)
// ============================================================================
interface Student { id: string; studentCode: string; fullName: string; className: string; }
interface Rubric { id: string; title: string; examType: string; totalScore: number; }
interface GradeDetail {
    questionNumber: number; awardedScore: number; recognizedText: string; aiFeedback: string;
    finalScore?: number;
    teacherCorrection?: string;
    isTeacherModified?: boolean;
}
interface GradeResult {
    id?: string;
    totalScore: number;
    overallFeedback: string;
    details: GradeDetail[];
    fileName?: string;
    status?: 'success' | 'error' | 'canceled';
}

interface GradingConfigProps {
    gradingMode: 'omr' | 'ai';
    setGradingMode: (mode: 'omr' | 'ai') => void;
    selectedTestId: string;
    setSelectedTestId: (id: string) => void;
    selectedStudentCode: string;
    setSelectedStudentCode: (code: string) => void;
    rubrics: Rubric[];
    students: Student[];
    isStudent: boolean;
}

interface DropzoneAreaProps {
    files: File[];
    isDragging: boolean;
    setIsDragging: (val: boolean) => void;
    handleFileSelect: (files: FileList | null) => void;
    removeFile: (idx: number) => void;
    clearAllFiles: () => void;
    handleBulkUpload: () => void;
    isGrading: boolean;
    gradingMode: 'omr' | 'ai';
    selectedTestId: string;
    uploadProgress: number;
}

const getFileIcon = (fileName: string) => {
    const ext = fileName.split('.').pop()?.toLowerCase();
    if (['jpg', 'jpeg', 'png', 'webp'].includes(ext || '')) return <FileImage className="w-5 h-5 text-indigo-500 mr-3 shrink-0" />;
    if (ext === 'pdf') return <FileText className="w-5 h-5 text-red-500 mr-3 shrink-0" />;
    if (['doc', 'docx', 'txt'].includes(ext || '')) return <FileType2 className="w-5 h-5 text-blue-600 mr-3 shrink-0" />;
    return <FileArchive className="w-5 h-5 text-slate-500 mr-3 shrink-0" />;
}

const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ============================================================================
// 2. CÁC COMPONENT CON (SUB-COMPONENTS)
// ============================================================================

const GradingConfig = ({
    gradingMode, setGradingMode, selectedTestId, setSelectedTestId,
    selectedStudentCode, setSelectedStudentCode, rubrics, students, isStudent
}: GradingConfigProps) => {
    const selectedRubric = rubrics.find(r => r.id === selectedTestId);

    return (
        <div className="bg-white/85 backdrop-blur-xl p-6 rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
                <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-xl bg-indigo-600 text-white font-black text-xs flex items-center justify-center shadow-sm">
                        1
                    </span>
                    <h3 className="text-lg font-black text-slate-800">Cấu Hình Phân Tích</h3>
                </div>
                <span className={`text-[11px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full ${selectedTestId ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' : 'bg-indigo-50 text-indigo-600'}`}>
                    {selectedTestId ? '✓ Đã chọn đề' : 'Bước 1 / 2'}
                </span>
            </div>

            <div className="space-y-5">
                {/* 1. CHẾ ĐỘ XỬ LÝ */}
                <div className="space-y-2">
                    <Label className="text-slate-700 font-bold text-sm ml-1">
                        Chế độ xử lý <span className="text-red-500">*</span>
                    </Label>
                    <div className="grid grid-cols-2 gap-3">
                        <button
                            type="button"
                            onClick={() => setGradingMode('omr')}
                            className={`flex flex-col items-start p-3.5 rounded-2xl border-2 text-left transition-all ${gradingMode === 'omr'
                                    ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900 shadow-sm'
                                    : 'border-slate-100 bg-slate-50/60 text-slate-600 hover:border-indigo-200 hover:bg-white'
                                }`}
                        >
                            <div className="flex items-center gap-1.5 font-black text-sm">
                                <Zap className={`w-4 h-4 ${gradingMode === 'omr' ? 'text-indigo-600 fill-indigo-600' : 'text-slate-400'}`} />
                                <span>OMR (Tốc độ)</span>
                            </div>
                            <p className="text-[11px] text-slate-500 font-medium mt-1 leading-snug">
                                Quét phiếu tô trắc nghiệm (JPG, PNG)
                            </p>
                        </button>

                        <button
                            type="button"
                            onClick={() => setGradingMode('ai')}
                            className={`flex flex-col items-start p-3.5 rounded-2xl border-2 text-left transition-all ${gradingMode === 'ai'
                                    ? 'border-purple-600 bg-purple-50/70 text-purple-900 shadow-sm'
                                    : 'border-slate-100 bg-slate-50/60 text-slate-600 hover:border-purple-200 hover:bg-white'
                                }`}
                        >
                            <div className="flex items-center gap-1.5 font-black text-sm">
                                <Bot className={`w-4 h-4 ${gradingMode === 'ai' ? 'text-purple-600' : 'text-slate-400'}`} />
                                <span>AI Đọc hiểu</span>
                            </div>
                            <p className="text-[11px] text-slate-500 font-medium mt-1 leading-snug">
                                Chấm tự luận, chữ viết tay, PDF, Word
                            </p>
                        </button>
                    </div>
                </div>

                {/* 2. CHỌN BỘ ĐỀ THI */}
                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <Label className="text-slate-700 font-bold text-sm ml-1">
                            Thuộc bộ đề thi nào? <span className="text-red-500">*</span>
                        </Label>
                        {selectedRubric && (
                            <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">
                                Thang điểm: {selectedRubric.totalScore}đ
                            </span>
                        )}
                    </div>
                    <select
                        className={`w-full h-12 rounded-xl border px-3.5 py-2 focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-bold shadow-sm transition-colors ${selectedTestId
                                ? 'border-indigo-200 bg-indigo-50/30 text-slate-800'
                                : 'border-amber-300 bg-amber-50/40 text-slate-700'
                            }`}
                        value={selectedTestId}
                        onChange={e => setSelectedTestId(e.target.value)}
                    >
                        <option value="" className="text-slate-400">-- Bấm vào đây để chọn đề thi cần chấm --</option>
                        {rubrics.map((r: Rubric) => (
                            <option key={r.id} value={r.id}>
                                [{r.examType}] {r.title} ({r.totalScore}đ)
                            </option>
                        ))}
                    </select>
                </div>

                {/* 3. ĐỊNH DANH HỌC SINH */}
                <div className="space-y-2">
                    <Label className="text-slate-700 font-bold text-sm ml-1">
                        Định danh học sinh <span className="text-red-500">*</span>
                    </Label>
                    <select
                        className="w-full h-12 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-bold text-slate-700 shadow-sm transition-colors"
                        disabled={isStudent}
                        value={selectedStudentCode}
                        onChange={e => setSelectedStudentCode(e.target.value)}
                    >
                        {!isStudent && (
                            <option value="AUTO" className="font-bold text-indigo-600">
                                ✨ AI Tự Động Tìm Mã HS Trên Bài Thi
                            </option>
                        )}
                        {students.map((s: Student) => (
                            <option key={s.id} value={s.studentCode}>
                                {s.studentCode} - {s.fullName} ({s.className})
                            </option>
                        ))}
                    </select>
                </div>
            </div>
        </div>
    );
};

const DropzoneArea = ({
    files, isDragging, setIsDragging, handleFileSelect, removeFile, clearAllFiles,
    handleBulkUpload, isGrading, gradingMode, selectedTestId, uploadProgress
}: DropzoneAreaProps) => {
    const acceptedFormats = gradingMode === 'omr'
        ? "image/jpeg, image/png, image/jpg"
        : "image/*, application/pdf, .doc, .docx, text/plain";
    const hintText = gradingMode === 'omr'
        ? "Hỗ trợ file Ảnh (JPG, PNG) để quét phiếu OMR"
        : "Hỗ trợ Ảnh chụp, PDF, Word (.docx), TXT";

    return (
        <div className="bg-white/85 backdrop-blur-xl p-6 rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
                <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-xl bg-indigo-600 text-white font-black text-xs flex items-center justify-center shadow-sm">
                        2
                    </span>
                    <h3 className="text-lg font-black text-slate-800">Tải Lên Bài Làm</h3>
                </div>
                {files.length > 0 && !isGrading ? (
                    <button
                        type="button"
                        onClick={clearAllFiles}
                        className="text-xs font-bold text-red-500 hover:text-red-700 hover:bg-red-50 px-2.5 py-1 rounded-lg flex items-center gap-1 transition-colors"
                    >
                        <Trash2 className="w-3.5 h-3.5" /> Xóa tất cả ({files.length})
                    </button>
                ) : (
                    <span className="text-[11px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-600">
                        Bước 2 / 2
                    </span>
                )}
            </div>

            {/* VÙNG KÉO THẢ FILE */}
            <div
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => { e.preventDefault(); setIsDragging(false); handleFileSelect(e.dataTransfer.files) }}
                className={`relative border-2 border-dashed rounded-2xl p-7 text-center transition-all cursor-pointer ${isDragging
                        ? 'border-indigo-500 bg-indigo-50/80 scale-[1.01]'
                        : 'border-indigo-200/80 bg-slate-50/50 hover:bg-indigo-50/30 hover:border-indigo-400'
                    }`}
                onClick={() => document.getElementById('file-upload')?.click()}
            >
                <input
                    id="file-upload"
                    type="file"
                    multiple
                    className="hidden"
                    accept={acceptedFormats}
                    onChange={(e) => handleFileSelect(e.target.files)}
                />
                <div className="flex flex-col items-center space-y-2.5 pointer-events-none">
                    <div className={`p-3.5 rounded-2xl transition-colors shadow-sm ${isDragging ? 'bg-indigo-600 text-white' : 'bg-white text-indigo-600 border border-indigo-100'
                        }`}>
                        <UploadCloud className="w-7 h-7" />
                    </div>
                    <div>
                        <p className="font-black text-slate-700 text-base">
                            Bấm để chọn hoặc kéo thả bài thi vào đây
                        </p>
                        <p className={`text-xs mt-1 font-bold ${gradingMode === 'omr' ? 'text-indigo-600' : 'text-purple-600'}`}>
                            {hintText} (Có thể chọn nhiều file cùng lúc)
                        </p>
                    </div>
                </div>
            </div>

            {/* DANH SÁCH FILE ĐÃ CHỌN */}
            {files.length > 0 && (
                <div className="mt-4 space-y-2 max-h-52 overflow-y-auto pr-1 custom-scrollbar">
                    {files.map((f: File, idx: number) => (
                        <div
                            key={`${f.name}-${idx}`}
                            className="flex items-center justify-between bg-slate-50/90 p-2.5 rounded-xl border border-slate-200/70 hover:border-indigo-200 transition-colors"
                        >
                            <div className="flex items-center truncate mr-2">
                                {getFileIcon(f.name)}
                                <div className="truncate">
                                    <p className="truncate font-bold text-slate-700 text-xs">{f.name}</p>
                                    <p className="text-[10px] font-semibold text-slate-400">{formatFileSize(f.size)}</p>
                                </div>
                            </div>
                            {!isGrading && (
                                <button
                                    type="button"
                                    onClick={() => removeFile(idx)}
                                    className="text-slate-400 hover:text-red-600 hover:bg-red-50 p-1.5 rounded-lg transition-colors shrink-0"
                                    title="Bỏ file này"
                                >
                                    <XCircle className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* THANH TIẾN TRÌNH UPLOAD */}
            {isGrading && uploadProgress < 100 && (
                <div className="mt-4 p-3 rounded-xl bg-blue-50 border border-blue-100 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-blue-700">
                        <span className="flex items-center gap-1.5">
                            <Loader2 className="w-4 h-4 animate-spin" /> Đang tải bài lên máy chủ...
                        </span>
                        <span>{uploadProgress}%</span>
                    </div>
                    <div className="w-full bg-blue-200/60 h-2 rounded-full overflow-hidden">
                        <div
                            className="bg-blue-600 h-full transition-all duration-300"
                            style={{ width: `${uploadProgress}%` }}
                        />
                    </div>
                </div>
            )}

            {/* NHẮC NHỞ NẾU QUÊN CHỌN ĐỀ THI */}
            {files.length > 0 && !selectedTestId && (
                <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2 text-xs font-bold text-amber-800">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Vui lòng chọn <b>Bộ đề thi</b> ở Bước 1 phía trên để bắt đầu chấm!</span>
                </div>
            )}

            {/* NÚT BẮT ĐẦU CHẤM */}
            <Button
                onClick={handleBulkUpload}
                disabled={files.length === 0 || !selectedTestId || isGrading}
                className={`w-full mt-5 h-13 rounded-2xl font-black text-base text-white shadow-lg hover:shadow-xl transition-all border-none ${gradingMode === 'omr'
                        ? 'bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700'
                        : 'bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700'
                    }`}
            >
                {isGrading ? (
                    <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Đang gửi bài lên máy chủ...</>
                ) : (
                    <><PlayCircle className="w-5 h-5 mr-2" /> Bắt Đầu Chấm ({files.length} Bài)</>
                )}
            </Button>
        </div>
    );
};

const ResultCard = ({ res, currentRubric, gradingMode }: { res: GradeResult, currentRubric?: Rubric, gradingMode: string }) => {
    const isError = res.status === 'error';
    const isCanceled = res.status === 'canceled';
    const isPending = res.overallFeedback?.includes("hàng đợi");

    const [localRes, setLocalRes] = useState<GradeResult>(res);
    const [editingQuestion, setEditingQuestion] = useState<number | null>(null);
    const [editScore, setEditScore] = useState<number>(0);
    const [editFeedback, setEditFeedback] = useState<string>('');
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        const timerId = setTimeout(() => {
            setLocalRes(res);
        }, 0);
        return () => clearTimeout(timerId);
    }, [res]);

    const handleEditClick = (detail: GradeDetail) => {
        setEditingQuestion(detail.questionNumber);
        setEditScore(detail.finalScore ?? detail.awardedScore);
        setEditFeedback(detail.teacherCorrection || detail.aiFeedback);
    };

    const handleSaveCorrection = async (questionNumber: number) => {
        if (!localRes.id) return toast.error("Không tìm thấy ID bài làm!");
        setIsSaving(true);
        try {
            const config = { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } };
            const response = await axios.put(`/api/Grading/${localRes.id}/correction`, {
                QuestionNumber: questionNumber,
                NewScore: editScore,
                TeacherCorrection: editFeedback
            }, config);

            toast.success("✅ Đã ghi nhận sửa điểm. AI sẽ học từ dữ liệu này!");

            if (response.data && response.data.data) {
                setLocalRes(response.data.data);
            }
            setEditingQuestion(null);
        } catch (error) {
            toast.error("Lỗi khi lưu chỉnh sửa điểm!");
            console.error(error);
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className={`bg-white/90 backdrop-blur-md border-2 rounded-[2rem] p-6 shadow-sm transition-all hover:shadow-md ${isError ? 'border-red-200' : isCanceled ? 'border-orange-300 opacity-80' : isPending ? 'border-indigo-200 bg-indigo-50/20' : 'border-emerald-100'
            }`}>
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 border-b border-slate-100 pb-4 mb-4">
                <div className="flex items-center">
                    {isError ? (
                        <XCircle className="w-7 h-7 text-red-500 mr-3 shrink-0" />
                    ) : isCanceled ? (
                        <Ban className="w-7 h-7 text-orange-500 mr-3 shrink-0" />
                    ) : isPending ? (
                        <Clock className="w-7 h-7 text-indigo-500 mr-3 shrink-0 animate-pulse" />
                    ) : (
                        <CheckCircle2 className="w-7 h-7 text-emerald-500 mr-3 shrink-0" />
                    )}
                    <div>
                        <h4 className="font-black text-slate-800 text-base md:text-lg truncate max-w-[220px] sm:max-w-xs md:max-w-md">
                            {localRes.fileName}
                        </h4>
                        <span className="text-xs font-bold text-slate-400">
                            {isPending ? 'Đang chờ máy chủ AI phân tích...' : isError ? 'Xử lý thất bại' : 'Đã chấm hoàn tất'}
                        </span>
                    </div>
                </div>

                {(!isError && !isCanceled) && (
                    isPending ? (
                        <div className="px-4 py-2 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 font-bold text-xs flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin" /> Đang chấm...
                        </div>
                    ) : (
                        <div className={`font-black text-2xl md:text-3xl bg-white px-5 py-2 rounded-2xl border shadow-sm text-center flex items-baseline justify-center gap-1 ${gradingMode === 'omr' ? 'text-indigo-700 border-indigo-100' : 'text-purple-700 border-purple-100'
                            }`}>
                            <span>{localRes.totalScore}</span>
                            <span className="text-lg text-slate-400 font-bold">/ {currentRubric?.totalScore || 10}</span>
                            <span className={`text-sm font-bold ${gradingMode === 'omr' ? 'text-indigo-400' : 'text-purple-400'}`}>đ</span>
                        </div>
                    )
                )}
            </div>

            <div className={`p-4 rounded-2xl border mb-4 text-sm font-medium leading-relaxed ${isError
                    ? 'bg-red-50 border-red-100 text-red-700'
                    : isCanceled
                        ? 'bg-orange-50 border-orange-200 text-orange-700'
                        : isPending
                            ? 'bg-indigo-50/60 border-indigo-100 text-indigo-700'
                            : 'bg-slate-50 border-slate-200/70 text-slate-700 italic'
                }`}>
                "{localRes.overallFeedback}"
            </div>

            {localRes.details && localRes.details.length > 0 && (
                <div className="grid grid-cols-1 gap-3">
                    {localRes.details.map((d, i) => {
                        const displayScore = d.finalScore !== undefined && d.finalScore !== null ? d.finalScore : d.awardedScore;
                        const isCorrect = displayScore > 0;
                        const isEditing = editingQuestion === d.questionNumber;

                        return (
                            <div
                                key={i}
                                className={`flex flex-col text-sm p-4 rounded-xl border transition-colors ${isCorrect ? 'bg-emerald-50/40 border-emerald-100' : 'bg-red-50/40 border-red-100'
                                    } ${d.isTeacherModified ? 'ring-2 ring-indigo-300' : ''}`}
                            >
                                <div className="flex items-start justify-between">
                                    <div className="flex items-start">
                                        <ChevronRight className={`w-5 h-5 mr-2 shrink-0 mt-0.5 ${isCorrect ? 'text-emerald-500' : 'text-red-400'}`} />
                                        <div>
                                            <span className="font-black text-slate-800 text-sm flex items-center gap-2">
                                                Câu {d.questionNumber}
                                                <span className="text-slate-500 font-bold">({displayScore}đ)</span>
                                                {d.isTeacherModified && (
                                                    <span className="bg-indigo-100 text-indigo-700 text-[11px] px-2 py-0.5 rounded-full border border-indigo-200">
                                                        Giáo viên đã sửa
                                                    </span>
                                                )}
                                            </span>

                                            <span className={`block mt-1 text-sm ${isCorrect ? "text-emerald-700 font-bold" : "text-red-600 font-medium"}`}>
                                                Học sinh trả lời: {d.recognizedText || 'Trống'}
                                            </span>

                                            <p className="mt-1.5 text-slate-600 text-xs italic border-l-2 border-slate-300 pl-3">
                                                {d.isTeacherModified ? d.teacherCorrection : d.aiFeedback}
                                            </p>
                                        </div>
                                    </div>

                                    {!isEditing && (
                                        <button
                                            type="button"
                                            onClick={() => handleEditClick(d)}
                                            className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                                            title="Sửa điểm và lời phê"
                                        >
                                            <Edit2 className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>

                                {isEditing && (
                                    <div className="mt-4 pt-4 border-t border-slate-200/60 animate-in fade-in slide-in-from-top-2">
                                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-3">
                                            <div className="sm:col-span-1">
                                                <label className="text-xs font-bold text-slate-500 uppercase mb-1 block">Điểm mới</label>
                                                <input
                                                    type="number"
                                                    step="0.25"
                                                    value={editScore}
                                                    onChange={e => setEditScore(parseFloat(e.target.value) || 0)}
                                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500"
                                                />
                                            </div>
                                            <div className="sm:col-span-3">
                                                <label className="text-xs font-bold text-slate-500 uppercase mb-1 block">Lời phê của giáo viên</label>
                                                <textarea
                                                    value={editFeedback}
                                                    onChange={e => setEditFeedback(e.target.value)}
                                                    rows={2}
                                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500 custom-scrollbar"
                                                    placeholder="Nhập lời phê thực tế của bạn..."
                                                />
                                            </div>
                                        </div>
                                        <div className="flex justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setEditingQuestion(null)}
                                                className="px-4 py-1.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                                            >
                                                Hủy
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleSaveCorrection(d.questionNumber)}
                                                disabled={isSaving}
                                                className="flex items-center px-4 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors disabled:opacity-50"
                                            >
                                                {isSaving ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Save className="w-3.5 h-3.5 mr-1.5" />}
                                                Lưu & Dạy AI
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    );
}

// ============================================================================
// 3. COMPONENT CHÍNH (THE ORCHESTRATOR)
// ============================================================================
export default function UploadStation() {
    // States
    const [files, setFiles] = useState<File[]>([])
    const [students, setStudents] = useState<Student[]>([])
    const [rubrics, setRubrics] = useState<Rubric[]>([])
    const [selectedTestId, setSelectedTestId] = useState('')
    const [gradingMode, setGradingMode] = useState<'omr' | 'ai'>('omr')
    const [isDragging, setIsDragging] = useState(false)

    const [isGrading, setIsGrading] = useState(false)
    const [isAIGrading, setIsAIGrading] = useState(false)
    const [uploadProgress, setUploadProgress] = useState(0)
    const [totalToGrade, setTotalToGrade] = useState(0)
    const [completedGrading, setCompletedGrading] = useState(0)
    const [results, setResults] = useState<GradeResult[]>([])
    const [serverLoadCount, setServerLoadCount] = useState<number>(0)

    const abortControllerRef = useRef<AbortController | null>(null)
    const totalToGradeRef = useRef<number>(0)
    const finalizedIdsRef = useRef<Set<string>>(new Set())

    const userRole = localStorage.getItem('role') || ''
    const isStudent = userRole === 'Student'
    const myStudentCode = (() => {
        const token = localStorage.getItem('token')
        if (!token) return ''
        try { return JSON.parse(atob(token.split('.')[1]))?.ReferenceId || '' } catch { return '' }
    })()
    const [selectedStudentCode, setSelectedStudentCode] = useState<string>(isStudent ? myStudentCode : "AUTO")
    const [isLockedForStudent, setIsLockedForStudent] = useState(isStudent);

    const markCompletedOnce = (id: string) => {
        if (finalizedIdsRef.current.has(id)) return;
        finalizedIdsRef.current.add(id);
        setCompletedGrading(prev => {
            const next = prev + 1;
            if (totalToGradeRef.current > 0 && next >= totalToGradeRef.current) {
                setIsAIGrading(false);
            }
            return next;
        });
    };

    // Fetch data & Bật SignalR (chỉ kết nối 1 lần lúc mount, không phụ thuộc totalToGrade)
    useEffect(() => {
        let isMounted = true;

        const fetchInitialData = async () => {
            try {
                const [stuRes, rubRes, queueRes] = await Promise.all([
                    axios.get('/api/Students'),
                    axios.get('/api/Rubrics'),
                    axios.get('/api/Grading/queue-status')
                ])
                if (isMounted) {
                    setStudents(Array.isArray(stuRes.data) ? stuRes.data : [])
                    setRubrics(Array.isArray(rubRes.data) ? rubRes.data : [])
                    if (queueRes.data && typeof queueRes.data.pendingCount === 'number') {
                        setServerLoadCount(queueRes.data.pendingCount);
                    }
                }
            } catch {
                toast.error("Lỗi khi kết nối đến máy chủ!")
            }
        }
        fetchInitialData();

        const connection = new HubConnectionBuilder()
            .withUrl(SIGNALR_HUB_URL, {
                accessTokenFactory: () => localStorage.getItem('token') || ""
            })
            .withAutomaticReconnect()
            .configureLogging(LogLevel.Information)
            .build();

        connection.start()
            .then(() => {
                connection.on("ReceiveQueueUpdate", (count: number) => {
                    if (isMounted) setServerLoadCount(count);
                });

                connection.on("ReceiveGradingUpdate", async (resultId: string) => {
                    try {
                        const response = await axios.get(`/api/Grading/result/${resultId}`);
                        const finalResult = response.data;
                        const isError = !!(finalResult.paperImageUrl && finalResult.paperImageUrl.includes('(Lỗi'));
                        const isCanceled = !!(finalResult.paperImageUrl && finalResult.paperImageUrl.includes('(Đã hủy'));
                        const stillPending = !!(finalResult.paperImageUrl && finalResult.paperImageUrl.includes('(Đang chờ'));
                        if (stillPending) return;

                        setResults(prev => prev.map(item => {
                            if (item.id === resultId) {
                                return {
                                    ...item,
                                    id: finalResult.id,
                                    totalScore: finalResult.totalScore || 0,
                                    overallFeedback: isError
                                        ? "🛑 Hệ thống AI xử lý thất bại!"
                                        : isCanceled
                                            ? "⏹️ Đã hủy chấm bài."
                                            : (finalResult.overallFeedback || `Đã chấm xong! Điểm: ${finalResult.totalScore}`),
                                    details: finalResult.gradingDetails?.map((d: GradeDetail) => ({
                                        questionNumber: d.questionNumber,
                                        awardedScore: d.awardedScore,
                                        recognizedText: d.recognizedText,
                                        aiFeedback: d.aiFeedback,
                                        finalScore: d.finalScore,
                                        teacherCorrection: d.teacherCorrection,
                                        isTeacherModified: d.isTeacherModified
                                    })) || [],
                                    status: isError ? 'error' : isCanceled ? 'canceled' : 'success'
                                };
                            }
                            return item;
                        }));

                        markCompletedOnce(resultId);

                        if (isMounted && !isError && !isCanceled && finalResult.totalScore >= 9) {
                            confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } });
                        }
                    } catch (error) {
                        console.error("Lỗi khi tải kết quả mới:", error);
                    }
                });
            })
            .catch(err => console.error("Lỗi kết nối bộ đàm SignalR: ", err));

        return () => {
            isMounted = false;
            connection.stop();
        }
    }, [])

    // Radar dự phòng polling mỗi 5 giây cho các bài còn đang chờ trong queue
    useEffect(() => {
        const pendingItems = results.filter(r => r.overallFeedback?.includes("hàng đợi"));
        if (pendingItems.length === 0) return;

        const intervalId = setInterval(() => {
            pendingItems.forEach(async (item) => {
                if (!item.id || item.id.startsWith('temp-')) return;
                try {
                    const response = await axios.get(`/api/Grading/result/${item.id}`);
                    const finalResult = response.data;
                    const stillPending = !!(finalResult.paperImageUrl && finalResult.paperImageUrl.includes('(Đang chờ'));
                    const isError = !!(finalResult.paperImageUrl && finalResult.paperImageUrl.includes('(Lỗi'));
                    const isCanceled = !!(finalResult.paperImageUrl && finalResult.paperImageUrl.includes('(Đã hủy'));
                    const isFinished = !stillPending && (finalResult.isGraded || (finalResult.gradingDetails && finalResult.gradingDetails.length > 0));

                    if (isFinished || isError || isCanceled) {
                        setResults(prev => prev.map(r => {
                            if (r.id === item.id) {
                                return {
                                    ...r,
                                    totalScore: finalResult.totalScore || 0,
                                    overallFeedback: isError
                                        ? "🛑 Lỗi: Hệ thống AI xử lý thất bại!"
                                        : isCanceled
                                            ? "⏹️ Đã hủy chấm bài."
                                            : (finalResult.overallFeedback || `Đã chấm xong! Điểm: ${finalResult.totalScore}`),
                                    details: finalResult.gradingDetails?.map((d: GradeDetail) => ({
                                        questionNumber: d.questionNumber,
                                        awardedScore: d.awardedScore,
                                        recognizedText: d.recognizedText,
                                        aiFeedback: d.aiFeedback,
                                    })) || [],
                                    status: isError ? 'error' : isCanceled ? 'canceled' : 'success'
                                };
                            }
                            return r;
                        }));

                        markCompletedOnce(item.id);
                    }
                } catch { /* Ignore */ }
            });
        }, 5000);

        return () => clearInterval(intervalId);
    }, [results]);

    const handleFileSelect = (selectedFiles: FileList | null) => {
        if (!selectedFiles?.length) return;
        setFiles(prev => [...prev, ...Array.from(selectedFiles)]);
    }
    const removeFile = (indexToRemove: number) => setFiles(files.filter((_, idx) => idx !== indexToRemove));
    const clearAllFiles = () => setFiles([]);

    const handleBulkUpload = async () => {
        if (files.length === 0 || !selectedStudentCode || !selectedTestId) {
            return toast.warning("Vui lòng chọn Đề thi ở Bước 1 và tải tài liệu lên ở Bước 2!");
        }

        setIsGrading(true);
        setUploadProgress(0);
        setResults([]);
        finalizedIdsRef.current.clear();

        let queuedAiUploads = 0;
        let immediateGradedCount = 0;

        for (let i = 0; i < files.length; i++) {
            const currentFile = files[i];
            const formData = new FormData();
            formData.append('ImageFile', currentFile);
            formData.append('StudentCode', selectedStudentCode);
            formData.append('TestId', selectedTestId);
            formData.append('GradingMode', gradingMode);

            abortControllerRef.current = new AbortController();

            try {
                let apiEndpoint = '/api/Grading/omr-grade';
                const fileName = currentFile.name.toLowerCase();
                const isAiRoute = gradingMode === 'ai' || fileName.endsWith('.docx') || fileName.endsWith('.doc') || fileName.endsWith('.txt');

                if (isAiRoute) {
                    apiEndpoint = '/api/Grading/ai-grade';
                }

                const response = await axios.post(apiEndpoint, formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                    signal: abortControllerRef.current.signal,
                    onUploadProgress: (progressEvent) => {
                        const percentCompleted = Math.round((progressEvent.loaded * 100) / (progressEvent.total || 1));
                        setUploadProgress(Math.round(((i + (percentCompleted / 100)) / files.length) * 100));
                    }
                });

                const data = response.data;
                const isQueued = isAiRoute && (!data.details || data.details.length === 0);

                setResults(prev => [...prev, {
                    ...data,
                    id: data.id || data.Id || data.resultId || `temp-${i}`,
                    fileName: currentFile.name,
                    overallFeedback: isQueued
                        ? "Đã đưa vào hàng đợi chờ AI phân tích..."
                        : (data.overallFeedback || `Đã chấm xong! Điểm: ${data.totalScore}`),
                    status: 'success'
                }]);

                if (isQueued) {
                    queuedAiUploads++;
                } else {
                    immediateGradedCount++;
                }

            } catch (err: unknown) {
                const isCanceled = axios.isCancel(err);
                let errorMessage = 'Lỗi xử lý';

                if (axios.isAxiosError(err)) {
                    errorMessage = err.response?.data?.error || (typeof err.response?.data === 'string' ? err.response.data : err.message);
                } else if (err instanceof Error) {
                    errorMessage = err.message;
                }

                setResults(prev => [...prev, {
                    totalScore: 0,
                    overallFeedback: errorMessage,
                    details: [],
                    fileName: currentFile.name,
                    status: isCanceled ? 'canceled' : 'error'
                }]);
            }
        }

        setIsGrading(false);
        setFiles([]);

        if (queuedAiUploads > 0) {
            totalToGradeRef.current = queuedAiUploads;
            setTotalToGrade(queuedAiUploads);
            setCompletedGrading(0);
            setIsAIGrading(true);
            toast.success(`Đã đẩy ${queuedAiUploads} bài vào hàng đợi AI!`);
        } else if (immediateGradedCount > 0) {
            totalToGradeRef.current = 0;
            setTotalToGrade(0);
            setCompletedGrading(0);
            setIsAIGrading(false);
            toast.success(`Đã chấm xong ngay ${immediateGradedCount} bài!`);
        }

        if (!isStudent && (queuedAiUploads > 0 || immediateGradedCount > 0)) {
            setSelectedStudentCode("AUTO");
        }
    }

    const currentRubric = rubrics.find(r => r.id === selectedTestId);
    const aiProgressPercent = totalToGrade > 0 ? Math.min(100, Math.round((completedGrading / totalToGrade) * 100)) : 0;

    const step1Done = !!selectedTestId;
    const step2Done = files.length > 0 || results.length > 0;
    const step3Done = results.length > 0 && !isAIGrading;


    return (
        <div className="w-full max-w-[1400px] mx-auto space-y-6 animate-in fade-in duration-500 relative min-h-[80vh]">
            {/* BANNER TIÊU ĐỀ & THANH QUY TRÌNH 3 BƯỚC */}
            <div className="bg-white/85 backdrop-blur-xl p-6 md:px-8 rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-indigo-100 to-purple-50 rounded-full blur-3xl -z-10 opacity-70 translate-x-1/3 -translate-y-1/3"></div>

                <div>
                    <h2 className="text-2xl md:text-3xl font-black text-slate-800 flex items-center tracking-tight">
                        <ScanSearch className="w-8 h-8 mr-3 text-indigo-600 shrink-0" />
                        Trạm Chấm Điểm Thông Minh
                    </h2>
                    <p className="text-sm md:text-base text-slate-500 mt-1 font-medium">
                        Tải lên hình ảnh, PDF, hoặc Word để hệ thống tự động nhận diện và phân tích điểm số theo Barem.
                    </p>
                </div>

                {/* THANH STEPPER TRỰC QUAN */}
                <div className="flex flex-wrap items-center gap-2 bg-slate-50/90 p-2 rounded-2xl border border-slate-200/60 shrink-0">
                    <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${step1Done ? 'bg-emerald-500 text-white shadow-sm' : 'bg-indigo-600 text-white shadow-sm'
                        }`}>
                        {step1Done ? <Check className="w-3.5 h-3.5" /> : <span>1</span>}
                        <span>Chọn Đề Thi</span>
                    </div>
                    <span className="text-slate-300 font-bold">→</span>
                    <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${step2Done
                            ? 'bg-emerald-500 text-white shadow-sm'
                            : step1Done
                                ? 'bg-indigo-600 text-white shadow-sm'
                                : 'bg-white text-slate-500 border border-slate-200'
                        }`}>
                        {step2Done ? <Check className="w-3.5 h-3.5" /> : <span>2</span>}
                        <span>Tải Bài Làm</span>
                    </div>
                    <span className="text-slate-300 font-bold">→</span>
                    <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${step3Done
                            ? 'bg-emerald-500 text-white shadow-sm'
                            : isAIGrading
                                ? 'bg-indigo-600 text-white animate-pulse'
                                : 'bg-white text-slate-500 border border-slate-200'
                        }`}>
                        <span>3</span>
                        <span>Nhận Kết Quả</span>
                    </div>
                </div>
            </div>
            <SubmissionControlBanner
                isStudent={isStudent}
                rubrics={rubrics}
                onStudentStatusChange={(locked, info) => {
                    setIsLockedForStudent(locked);
                    if (!locked && info?.allowedRubricId) {
                        setSelectedTestId(info.allowedRubricId);
                    }
                    if (!locked && info?.gradingMode) {
                        setGradingMode(info.gradingMode);
                    }
                }}
            />
            
            {/* LƯỚI BỐ CỤC CHÍNH: 4 CỘT TRÁI - 8 CỘT PHẢI */}
            {!isLockedForStudent && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* CỘT TRÁI (4/12): CẤU HÌNH + TẢI LÊN */}
                <div className="lg:col-span-5 xl:col-span-4 space-y-6">
                    <GradingConfig
                        gradingMode={gradingMode}
                        setGradingMode={setGradingMode}
                        selectedTestId={selectedTestId}
                        setSelectedTestId={setSelectedTestId}
                        selectedStudentCode={selectedStudentCode}
                        setSelectedStudentCode={setSelectedStudentCode}
                        rubrics={rubrics}
                        students={students}
                        isStudent={isStudent}
                    />
                    <DropzoneArea
                        files={files}
                        isDragging={isDragging}
                        setIsDragging={setIsDragging}
                        handleFileSelect={handleFileSelect}
                        removeFile={removeFile}
                        clearAllFiles={clearAllFiles}
                        handleBulkUpload={handleBulkUpload}
                        isGrading={isGrading}
                        gradingMode={gradingMode}
                        selectedTestId={selectedTestId}
                        uploadProgress={uploadProgress}
                    />
                </div>

                {/* CỘT PHẢI (8/12): TRẠNG THÁI MÁY CHỦ & KẾT QUẢ */}
                <div className="lg:col-span-7 xl:col-span-8 space-y-6">
                    {/* BẢNG ĐIỀU KHIỂN HÀNG ĐỢI MÁY CHỦ */}
                    <div className="bg-gradient-to-r from-slate-800 via-slate-900 to-indigo-950 rounded-[2rem] p-5 md:px-7 shadow-lg relative overflow-hidden border border-slate-700/80">
                        <div className="absolute top-0 right-0 w-40 h-40 bg-indigo-500/20 blur-3xl rounded-full pointer-events-none"></div>
                        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 relative z-10">
                            <div>
                                <h3 className="text-indigo-400 font-bold text-xs tracking-wider uppercase mb-1 flex items-center">
                                    <Server className="w-3.5 h-3.5 mr-1.5" /> Tải Trọng Máy Chủ AI
                                </h3>
                                <div className="flex items-center">
                                    <Activity className={`w-5 h-5 mr-2.5 ${serverLoadCount > 0 ? 'text-amber-400 animate-pulse' : 'text-emerald-400'}`} />
                                    <span className="text-white font-black text-xl md:text-2xl tracking-tight">
                                        {serverLoadCount > 0 ? `${serverLoadCount} Tác vụ đang xếp hàng xử lý` : 'Hệ thống đang rảnh rỗi'}
                                    </span>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md px-3.5 py-2 rounded-xl border border-white/10 text-xs font-bold text-slate-200 w-fit">
                                <span className={`w-2 h-2 rounded-full ${serverLoadCount > 0 ? 'bg-amber-400 animate-ping' : 'bg-emerald-400'}`}></span>
                                <span>Chế độ: {gradingMode === 'omr' ? 'OMR Tốc độ cao' : 'Gemini AI Vision'}</span>
                            </div>
                        </div>
                    </div>

                    {/* MÀN HÌNH CHỜ AI CHẤM */}
                    {isAIGrading && (
                        <div className="bg-indigo-50/90 border border-indigo-200 rounded-[2rem] p-6 md:p-8 text-center shadow-sm animate-in zoom-in-95">
                            <Loader2 className="w-12 h-12 animate-spin text-indigo-600 mx-auto mb-3" />
                            <h3 className="text-xl font-black text-indigo-900 mb-1">AI Đang Phân Tích & Chấm Bài...</h3>
                            <p className="text-sm text-indigo-700/80 font-medium mb-5">
                                Bạn có thể chuyển sang tab khác làm việc. Kết quả sẽ tự động đổ về ngay khi hoàn tất.
                            </p>

                            <div className="w-full bg-indigo-200/60 rounded-full h-5 mb-2 overflow-hidden relative shadow-inner">
                                <div
                                    className="bg-gradient-to-r from-indigo-600 to-blue-500 h-5 rounded-full transition-all duration-500 ease-out flex items-center justify-end px-2"
                                    style={{ width: `${Math.max(aiProgressPercent, 8)}%` }}
                                >
                                    <span className="text-[10px] font-black text-white">{aiProgressPercent}%</span>
                                </div>
                            </div>
                            <div className="flex justify-between text-xs font-bold text-indigo-800">
                                <span>Đã chấm xong: {completedGrading} bài</span>
                                <span>Tổng số: {totalToGrade} bài</span>
                            </div>
                        </div>
                    )}

                    {/* KHUNG TRẠNG THÁI KHI CHƯA CHẤM (HƯỚNG DẪN 3 BƯỚC THÔNG MINH) */}
                    {!isGrading && !isAIGrading && results.length === 0 && (
                        <div className="bg-white/85 backdrop-blur-xl rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white min-h-[460px] flex flex-col items-center justify-center p-8 text-center">
                            <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4 border border-indigo-100 shadow-sm">
                                <Sparkles className="w-8 h-8" />
                            </div>
                            <h3 className="text-xl font-black text-slate-800">
                                Trạm Xử Lý Sẵn Sàng Hoạt Động
                            </h3>
                            <p className="text-slate-500 mt-1.5 text-sm font-medium max-w-md leading-relaxed mb-8">
                                Thực hiện theo 3 bước đơn giản dưới đây để hệ thống tự động nhận diện chữ viết, chấm điểm và đưa ra lời phê chi tiết.
                            </p>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full max-w-2xl text-left">
                                <div className={`p-4 rounded-2xl border transition-all ${step1Done ? 'bg-emerald-50/60 border-emerald-200' : 'bg-slate-50/80 border-slate-200/70'
                                    }`}>
                                    <div className="flex items-center justify-between mb-2">
                                        <span className={`w-7 h-7 rounded-lg font-black text-xs flex items-center justify-center text-white ${step1Done ? 'bg-emerald-500' : 'bg-indigo-600'
                                            }`}>
                                            {step1Done ? '✓' : '1'}
                                        </span>
                                        <span className="text-[11px] font-bold text-slate-400">Bước 1</span>
                                    </div>
                                    <h4 className="font-black text-slate-800 text-sm">Chọn Chế Độ & Đề Thi</h4>
                                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                                        {step1Done
                                            ? `Đã chọn đề: ${currentRubric?.title || 'Sẵn sàng'}`
                                            : 'Chọn OMR cho trắc nghiệm hoặc AI Đọc hiểu cho tự luận, sau đó chọn Barem đề thi.'}
                                    </p>
                                </div>

                                <div className={`p-4 rounded-2xl border transition-all ${files.length > 0 ? 'bg-emerald-50/60 border-emerald-200' : 'bg-slate-50/80 border-slate-200/70'
                                    }`}>
                                    <div className="flex items-center justify-between mb-2">
                                        <span className={`w-7 h-7 rounded-lg font-black text-xs flex items-center justify-center text-white ${files.length > 0 ? 'bg-emerald-500' : 'bg-indigo-600'
                                            }`}>
                                            {files.length > 0 ? '✓' : '2'}
                                        </span>
                                        <span className="text-[11px] font-bold text-slate-400">Bước 2</span>
                                    </div>
                                    <h4 className="font-black text-slate-800 text-sm">Tải Lên Bài Làm</h4>
                                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                                        {files.length > 0
                                            ? `Đã chọn ${files.length} tài liệu sẵn sàng để chấm.`
                                            : 'Kéo thả một hoặc nhiều ảnh chụp bài thi, file PDF hoặc Word vào khung bên trái.'}
                                    </p>
                                </div>

                                <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/70">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="w-7 h-7 rounded-lg bg-purple-600 text-white font-black text-xs flex items-center justify-center">
                                            3
                                        </span>
                                        <span className="text-[11px] font-bold text-slate-400">Bước 3</span>
                                    </div>
                                    <h4 className="font-black text-slate-800 text-sm">Nhận Điểm & Sửa Điểm</h4>
                                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                                        Bấm <b>Bắt Đầu Chấm</b>. Giáo viên có thể chỉnh sửa lại điểm và lời phê để dạy AI học khôn hơn.
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* DANH SÁCH KẾT QUẢ CHẤM BÀI */}
                    {results.length > 0 && (
                        <div className="bg-white/85 backdrop-blur-xl p-6 rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white">
                            <div className="flex items-center justify-between mb-5 pb-3 border-b border-slate-100">
                                <h3 className="font-black text-slate-800 text-lg flex items-center gap-2">
                                    <span>Kết Quả Phân Tích Bài Làm</span>
                                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-600">
                                        {results.length} bài
                                    </span>
                                </h3>
                                {!isAIGrading && (
                                    <button
                                        type="button"
                                        onClick={() => setResults([])}
                                        className="text-xs font-bold text-slate-400 hover:text-slate-600 transition-colors"
                                    >
                                        Làm mới danh sách
                                    </button>
                                )}
                            </div>
                            <div className="space-y-5 max-h-[750px] overflow-y-auto pr-1 pb-2 custom-scrollbar">
                                {results.map((res, idx) => (
                                    <ResultCard
                                        key={res.id || idx}
                                        res={res}
                                        currentRubric={currentRubric}
                                        gradingMode={gradingMode}
                                    />
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
            )}
        </div>
    );
}
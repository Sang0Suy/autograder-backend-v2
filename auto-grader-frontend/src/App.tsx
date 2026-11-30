import { useState, useEffect, useRef } from 'react'
import { Button } from "@/components/ui/button"
import {
    LogOut, PlayCircle, UserCircle, Star, Cloud, ShieldAlert,
    Database, ChevronDown, BookOpen, Users, FileCheck2, UploadCloud, Camera
} from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import Login from './pages/Login'
import UploadStation from './components/features/UploadStation'
import RubricManager from './components/features/RubricManager'
import QuestionBankManager from './components/features/QuestionBankManager'
import GradingHistory from './components/features/GradingHistory'
import ClassManager from './components/features/ClassManager'
import AccountManager from './components/features/AccountManager'
import OnlineExam from './components/features/OnlineExam'
import StudentDashboard from './components/features/StudentDashboard'
import Home from './pages/Home'
import ProfileModal from './components/features/ProfileModal'
import FeedbackModal from './components/features/FeedbackModal'
import { Toaster, toast } from 'sonner'
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import PlagiarismDashboard from './components/features/PlagiarismDashboard'
import NotificationBell from './components/features/NotificationBell';
import OfflineScanner from './components/features/OfflineScanner';
import EcosystemSync from './components/features/EcosystemSync';
import SupportChatbot from './components/features/SupportChatbot';
import { applySavedTheme } from './lib/themes';
import axios from 'axios';

// Gom gọn thành 5 nhóm chức năng rõ ràng
type TabType = 'upload' | 'examHub' | 'class' | 'resultsHub' | 'account' | 'scanner' | 'sync';

const STAFF_ONLY_TABS: TabType[] = ['examHub', 'account', 'scanner', 'sync'];

function getSafeUsername(): string {
    const stored = localStorage.getItem('username');
    if (stored) return stored;

    const token = localStorage.getItem('token');
    if (token) {
        try {
            const payload = JSON.parse(atob(token.split('.')[1]));
            return payload.sub || payload.unique_name || payload.name || '';
        } catch {
            // ignore
        }
    }
    return localStorage.getItem('ReferenceId') || '';
}

function MainApp() {
    const navigate = useNavigate();
    const location = useLocation();
    const { id: routeExamId } = useParams<{ id: string }>();

    const [isAuthenticated, setIsAuthenticated] = useState(!!localStorage.getItem('token'))
    const [userRole, setUserRole] = useState(localStorage.getItem('role') || '')
    const isStaff = userRole === 'Admin' || userRole === 'Teacher';
    const isStudent = userRole === 'Student';

    const [activeTab, setActiveTab] = useState<TabType>(() => {
        const saved = (localStorage.getItem('currentTab') as TabType) || (isStudent ? 'class' : 'upload');
        if (isStudent && STAFF_ONLY_TABS.includes(saved)) {
            return 'class';
        }
        if (!['upload', 'examHub', 'class', 'resultsHub', 'account', 'scanner', 'sync'].includes(saved)) {
            return isStudent ? 'class' : 'upload';
        }
        return saved;
    })

    // Sub-tab bên trong nhóm Đề Thi & Kết Quả
    const [examSubTab, setExamSubTab] = useState<'rubric' | 'questionBank'>('rubric');
    const [resultsSubTab, setResultsSubTab] = useState<'history' | 'plagiarism'>('history');
    const [isToolsOpen, setIsToolsOpen] = useState(false);
    const toolsMenuRef = useRef<HTMLDivElement>(null);

    // Hiển thị badge "Đang mở" cho Học sinh nếu giáo viên đang mở Trạm Nộp Bài của lớp
    const [studentStationOpen, setStudentStationOpen] = useState(false);

    const isOnlineExamMode = location.pathname.startsWith('/thi-truc-tuyen/') && !!routeExamId;
    const examTestId = routeExamId || '';

    const [isExamModalOpen, setIsExamModalOpen] = useState(false);
    const [examCode, setExamCode] = useState('');
    const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
    const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);

    useEffect(() => {
        if (isAuthenticated) {
            applySavedTheme();
        }
    }, [isAuthenticated]);

    useEffect(() => {
        if (!isAuthenticated || !isStudent) return;
        axios.get('/api/SubmissionSessions/status')
            .then(res => setStudentStationOpen(!!res.data?.canSubmit))
            .catch(() => setStudentStationOpen(false));
    }, [isAuthenticated, isStudent]);

    useEffect(() => {
        const onClickOutside = (e: MouseEvent) => {
            if (toolsMenuRef.current && !toolsMenuRef.current.contains(e.target as Node)) {
                setIsToolsOpen(false);
            }
        };
        document.addEventListener('mousedown', onClickOutside);
        return () => document.removeEventListener('mousedown', onClickOutside);
    }, []);

    const switchTab = (tab: TabType) => {
        setActiveTab(tab);
        setIsToolsOpen(false);
        localStorage.setItem('currentTab', tab);
    }

    const handleJoinExam = () => {
        if (!examCode.trim()) {
            toast.error("🚪 Cửa phòng thi đang khóa! Bạn phải nhập Mã phòng vào đã chứ! 😆");
            return;
        }
        setIsExamModalOpen(false);
        navigate(`/thi-truc-tuyen/${examCode.trim()}`);
    }

    const handleLogout = () => {
        localStorage.removeItem('token')
        localStorage.removeItem('role')
        localStorage.removeItem('username')
        localStorage.removeItem('FullName')
        localStorage.removeItem('ReferenceId')
        localStorage.removeItem('currentTab')
        setIsAuthenticated(false)
        setUserRole('')
        setActiveTab('upload')
        navigate('/');
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    if (isOnlineExamMode) {
        const currentStudentCode = localStorage.getItem('ReferenceId') || "HS_TEST_001";
        return (
            <div className="min-h-screen relative overflow-hidden">
                <div className="fixed inset-0 -z-20 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-50 via-slate-50 to-blue-50/50 pointer-events-none"></div>

                <div className="relative z-10 p-4 md:p-8">
                    <div className="max-w-7xl mx-auto mb-6 flex justify-between items-center bg-white/60 backdrop-blur-md p-4 rounded-3xl border border-white shadow-sm">
                        <div className="font-black text-indigo-900 text-lg tracking-tight px-2">AutoGrader <span className="text-indigo-500">Online Exam</span></div>
                        <Button variant="outline" className="rounded-full border-red-200 text-red-600 hover:bg-red-50 hover:border-red-300 font-bold px-6 shadow-sm" onClick={() => navigate('/app')}>
                            Thoát khỏi phòng thi
                        </Button>
                    </div>
                    <OnlineExam testId={examTestId} studentCode={currentStudentCode} />
                    <Toaster richColors position="top-right" />
                </div>
            </div>
        )
    }

    const resolvedUsername = getSafeUsername();
    const resolvedFullName = localStorage.getItem('FullName') || '';
    const isToolTabActive = activeTab === 'account' || activeTab === 'scanner' || activeTab === 'sync';

    return (
        <div className="min-h-screen relative text-slate-900 p-4 md:p-8 print:p-0 print:bg-white">

            <div className="fixed inset-0 -z-20 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-50 via-slate-50 to-blue-50/50 pointer-events-none print:hidden"></div>
            <div className="fixed top-[-10%] right-[-5%] w-[600px] h-[600px] bg-indigo-300/20 rounded-full blur-[120px] -z-10 pointer-events-none animate-pulse print:hidden"></div>
            <div className="fixed bottom-[-10%] left-[-5%] w-[500px] h-[500px] bg-blue-400/20 rounded-full blur-[120px] -z-10 pointer-events-none animate-pulse delay-1000 print:hidden"></div>

            <div className="max-w-[1400px] mx-auto space-y-6 print:space-y-0 relative z-10">

                {/* HEADER TINH GỌN */}
                <div className="sticky top-2 md:top-4 z-50 flex flex-col lg:flex-row items-center justify-between bg-white/85 backdrop-blur-2xl p-4 md:px-6 md:py-4 rounded-[2rem] shadow-[0_10px_40px_rgb(0,0,0,0.08)] border border-white print:hidden relative gap-3 transition-all">

                    <div className="flex items-center justify-between w-full lg:w-auto">
                        <div className="cursor-pointer" onClick={() => navigate('/')}>
                            <h1 className="text-xl md:text-2xl font-black text-slate-800 tracking-tight">
                                AutoGrader <span className="inline-block ml-0.5">🤖</span>
                            </h1>
                            <div className="flex items-center gap-2 mt-0.5">
                                <span className="px-2.5 py-0.5 bg-indigo-100/80 text-indigo-700 text-[11px] font-bold rounded-md border border-indigo-200/60">
                                    {userRole || 'User'}
                                </span>
                                <span className="text-slate-400 text-xs font-medium hidden sm:inline">Chấm điểm AI thông minh</span>
                            </div>
                        </div>

                        <div className="flex lg:hidden items-center gap-1">
                            <NotificationBell />
                            <Button variant="ghost" size="icon" onClick={() => setIsProfileModalOpen(true)} className="text-indigo-600 rounded-full">
                                <UserCircle className="w-5 h-5" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={handleLogout} className="text-slate-500 hover:text-red-600 rounded-full">
                                <LogOut className="w-5 h-5" />
                            </Button>
                        </div>
                    </div>

                    {/* MENU CHÍNH ĐÃ RÚT GỌN */}
                    <div className="flex flex-wrap items-center justify-center gap-2 w-full lg:w-auto">

                        {isStudent && (
                            <Button
                                onClick={() => setIsExamModalOpen(true)}
                                className="rounded-full px-5 font-bold shadow-md bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white border-none"
                            >
                                <PlayCircle className="w-4 h-4 mr-1.5" /> Vào Phòng Thi
                            </Button>
                        )}

                        {isStudent && (
                            <Button
                                onClick={() => switchTab('class')}
                                className={`rounded-full px-5 font-bold shadow-sm transition-all ${activeTab === 'class' ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white border-none' : 'bg-white/70 text-slate-600 hover:bg-white border-white'}`}
                                variant={activeTab === 'class' ? 'default' : 'outline'}
                            >
                                Bảng Điểm Của Tôi
                            </Button>
                        )}

                        <Button
                            onClick={() => switchTab('upload')}
                            className={`rounded-full px-5 font-bold shadow-sm transition-all ${activeTab === 'upload' ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white border-none' : 'bg-white/70 text-slate-600 hover:bg-white border-white'}`}
                            variant={activeTab === 'upload' ? 'default' : 'outline'}
                        >
                            <UploadCloud className="w-4 h-4 mr-1.5" />
                            Trạm Nộp Bài
                            {isStudent && studentStationOpen && (
                                <span className="ml-2 w-2 h-2 rounded-full bg-emerald-400 animate-pulse" title="Giáo viên đang mở" />
                            )}
                        </Button>

                        {isStaff && (
                            <Button
                                onClick={() => switchTab('examHub')}
                                className={`rounded-full px-5 font-bold shadow-sm transition-all ${activeTab === 'examHub' ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white border-none' : 'bg-white/70 text-slate-600 hover:bg-white border-white'}`}
                                variant={activeTab === 'examHub' ? 'default' : 'outline'}
                            >
                                <BookOpen className="w-4 h-4 mr-1.5" /> Đề Thi &amp; Barem
                            </Button>
                        )}

                        {isStaff && (
                            <Button
                                onClick={() => switchTab('class')}
                                className={`rounded-full px-5 font-bold shadow-sm transition-all ${activeTab === 'class' ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white border-none' : 'bg-white/70 text-slate-600 hover:bg-white border-white'}`}
                                variant={activeTab === 'class' ? 'default' : 'outline'}
                            >
                                <Users className="w-4 h-4 mr-1.5" /> Lớp Học
                            </Button>
                        )}

                        <Button
                            onClick={() => switchTab('resultsHub')}
                            className={`rounded-full px-5 font-bold shadow-sm transition-all ${activeTab === 'resultsHub' ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white border-none' : 'bg-white/70 text-slate-600 hover:bg-white border-white'}`}
                            variant={activeTab === 'resultsHub' ? 'default' : 'outline'}
                        >
                            <FileCheck2 className="w-4 h-4 mr-1.5" />
                            {isStudent ? 'Lịch Sử Của Tôi' : 'Kết Quả & Duyệt'}
                        </Button>

                        {/* DROPDOWN CÔNG CỤ MỞ RỘNG CHO GIÁO VIÊN / ADMIN */}
                        {isStaff && (
                            <div className="relative" ref={toolsMenuRef}>
                                <Button
                                    type="button"
                                    onClick={() => setIsToolsOpen(prev => !prev)}
                                    className={`rounded-full px-5 font-bold shadow-sm transition-all ${isToolTabActive ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white border-none' : 'bg-white/70 text-slate-600 hover:bg-white border-white'}`}
                                    variant={isToolTabActive ? 'default' : 'outline'}
                                >
                                    Công Cụ <ChevronDown className="w-4 h-4 ml-1" />
                                </Button>

                                {isToolsOpen && (
                                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-100 py-2 z-50">
                                        <button
                                            type="button"
                                            onClick={() => switchTab('account')}
                                            className="w-full px-4 py-2.5 text-left text-sm font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 flex items-center gap-2.5"
                                        >
                                            <Users className="w-4 h-4" /> Quản Lý Tài Khoản
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => switchTab('scanner')}
                                            className="w-full px-4 py-2.5 text-left text-sm font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 flex items-center gap-2.5"
                                        >
                                            <Camera className="w-4 h-4" /> Máy Quét Offline
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => switchTab('sync')}
                                            className="w-full px-4 py-2.5 text-left text-sm font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 flex items-center gap-2.5"
                                        >
                                            <Cloud className="w-4 h-4" /> Đồng Bộ LMS (Beta)
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* TIỆN ÍCH GÓC PHẢI */}
                    <div className="hidden lg:flex items-center pl-3 border-l border-slate-200/60 gap-1.5 relative z-50 shrink-0">
                        <Button variant="ghost" onClick={() => setIsFeedbackModalOpen(true)} className="text-amber-600 hover:text-amber-700 hover:bg-amber-50 rounded-full font-bold px-3 text-xs">
                            <Star className="w-4 h-4 mr-1" /> Đánh giá
                        </Button>
                        <NotificationBell />
                        <Button variant="ghost" onClick={() => setIsProfileModalOpen(true)} className="text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-full font-bold px-3 text-xs">
                            <UserCircle className="w-4 h-4 mr-1" /> Hồ sơ
                        </Button>
                        <Button variant="ghost" onClick={handleLogout} className="text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-full font-bold px-3 text-xs">
                            <LogOut className="w-4 h-4 mr-1" /> Thoát
                        </Button>
                    </div>
                </div>

                {/* NỘI DUNG TỪNG TAB */}
                <div className="min-h-[600px] print:p-0 print:border-none print:shadow-none print:bg-white animate-in slide-in-from-bottom-4 duration-500 fade-in">
                    {activeTab === 'upload' && <UploadStation />}

                    {activeTab === 'examHub' && isStaff && (
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 bg-white/80 backdrop-blur-md p-1.5 rounded-full w-fit border border-white shadow-sm">
                                <button
                                    type="button"
                                    onClick={() => setExamSubTab('rubric')}
                                    className={`px-5 py-2 rounded-full text-sm font-bold transition-all ${examSubTab === 'rubric' ? 'bg-indigo-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'}`}
                                >
                                    Quản Lý Barem &amp; Tạo Đề
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setExamSubTab('questionBank')}
                                    className={`px-5 py-2 rounded-full text-sm font-bold transition-all flex items-center gap-1.5 ${examSubTab === 'questionBank' ? 'bg-indigo-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'}`}
                                >
                                    <Database className="w-4 h-4" /> Ngân Hàng Đề
                                </button>
                            </div>
                            {examSubTab === 'rubric' ? <RubricManager /> : <QuestionBankManager />}
                        </div>
                    )}

                    {activeTab === 'class' && isStudent && <StudentDashboard />}
                    {activeTab === 'class' && isStaff && <ClassManager />}

                    {activeTab === 'resultsHub' && (
                        <div className="space-y-4">
                            {isStaff && (
                                <div className="flex items-center gap-2 bg-white/80 backdrop-blur-md p-1.5 rounded-full w-fit border border-white shadow-sm">
                                    <button
                                        type="button"
                                        onClick={() => setResultsSubTab('history')}
                                        className={`px-5 py-2 rounded-full text-sm font-bold transition-all ${resultsSubTab === 'history' ? 'bg-indigo-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'}`}
                                    >
                                        Lịch Sử Chấm Bài
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setResultsSubTab('plagiarism')}
                                        className={`px-5 py-2 rounded-full text-sm font-bold transition-all flex items-center gap-1.5 ${resultsSubTab === 'plagiarism' ? 'bg-rose-600 text-white shadow' : 'text-slate-600 hover:bg-rose-50 hover:text-rose-600'}`}
                                    >
                                        <ShieldAlert className="w-4 h-4" /> Duyệt Vi Phạm
                                    </button>
                                </div>
                            )}
                            {(!isStaff || resultsSubTab === 'history') ? <GradingHistory /> : <PlagiarismDashboard />}
                        </div>
                    )}

                    {activeTab === 'account' && isStaff && <AccountManager />}
                    {activeTab === 'scanner' && isStaff && <OfflineScanner />}
                    {activeTab === 'sync' && isStaff && <EcosystemSync />}
                </div>
            </div>

            <Dialog open={isExamModalOpen} onOpenChange={setIsExamModalOpen}>
                <DialogContent className="sm:max-w-[420px] bg-white/95 backdrop-blur-xl rounded-[2rem] p-0 border-white shadow-2xl overflow-hidden">
                    <div className="h-2 bg-gradient-to-r from-emerald-400 to-teal-500 w-full absolute top-0 left-0"></div>
                    <DialogHeader className="p-6 pb-2 bg-slate-50/50 border-b border-slate-100">
                        <DialogTitle className="text-2xl font-black text-slate-800 flex items-center">
                            <PlayCircle className="w-7 h-7 mr-3 text-emerald-500" /> Vào Phòng Thi
                        </DialogTitle>
                    </DialogHeader>
                    <div className="p-6 space-y-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-slate-700 ml-1">Nhập mã phòng thi / Mã đề</label>
                            <Input
                                placeholder="VD: 6abc232..."
                                className="bg-slate-50 border-slate-200 focus-visible:ring-emerald-500 rounded-xl h-14 font-medium text-base shadow-inner"
                                value={examCode}
                                onChange={(e) => setExamCode(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleJoinExam()}
                                autoFocus
                            />
                        </div>
                    </div>
                    <DialogFooter className="p-5 bg-slate-50/80 border-t border-slate-100 flex justify-end gap-2">
                        <Button variant="ghost" onClick={() => setIsExamModalOpen(false)} className="rounded-full font-bold hover:bg-slate-200 h-11 px-6">Hủy</Button>
                        <Button onClick={handleJoinExam} className="bg-emerald-500 hover:bg-emerald-600 text-white rounded-full font-bold px-8 shadow-md border-none h-11 transition-all transform hover:scale-105">
                            Bắt đầu thi
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Toaster richColors position="top-right" />

            <ProfileModal
                isOpen={isProfileModalOpen}
                onClose={() => setIsProfileModalOpen(false)}
                userData={{
                    username: resolvedUsername || 'User',
                    fullName: resolvedFullName,
                    role: userRole
                }}
            />

            <FeedbackModal
                isOpen={isFeedbackModalOpen}
                onClose={() => setIsFeedbackModalOpen(false)}
                userData={{
                    username: resolvedUsername || 'User',
                    fullName: resolvedFullName,
                    role: userRole
                }}
            />
            <SupportChatbot />
        </div>
    )
}

function App() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/login" element={<Login onLoginSuccess={() => { window.location.href = '/app'; }} />} />
                <Route path="/app" element={<MainApp />} />
                <Route path="/thi-truc-tuyen/:id" element={<MainApp />} />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </BrowserRouter>
    );
}

export default App

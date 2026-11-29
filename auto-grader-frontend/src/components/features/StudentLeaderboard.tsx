import { useState, useEffect } from 'react';
import { Trophy, Medal, Crown, Star, Flame, Swords } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';

interface StudentResult {
    studentCode: string;
    totalScore: number;
    isGraded: boolean;
}

interface Student {
    studentCode: string;
    fullName: string;
    className: string;
}

interface LeaderboardEntry {
    studentCode: string;
    fullName: string;
    className: string;
    totalXP: number;
    level: number;
    currentRank: string;
    highestScoreCount: number;
    averageScore: number;
}

function computeXP(results: StudentResult[]): number {
    return results.reduce((xp, r) => {
        const score = r.totalScore ?? 0;
        if (score >= 9) return xp + 150;
        if (score >= 7) return xp + 100;
        if (score >= 5) return xp + 60;
        return xp + 20;
    }, 0);
}

function computeLevel(xp: number): number {
    return Math.max(1, Math.floor(xp / 500) + 1);
}

function computeRank(level: number): string {
    if (level >= 8) return 'Thách Đấu 💎';
    if (level >= 6) return 'Kim Cương 💠';
    if (level >= 4) return 'Bạch Kim 👑';
    if (level >= 2) return 'Vàng ⭐';
    return 'Bạc 🥈';
}

function getRankStyle(rank: string) {
    if (rank.includes('Thách Đấu')) return { color: 'text-rose-500', bg: 'bg-rose-50', border: 'border-rose-200', icon: <Crown className="w-4 h-4 text-rose-500" /> };
    if (rank.includes('Kim Cương')) return { color: 'text-cyan-500', bg: 'bg-cyan-50', border: 'border-cyan-200', icon: <Star className="w-4 h-4 text-cyan-500" /> };
    if (rank.includes('Bạch Kim')) return { color: 'text-emerald-500', bg: 'bg-emerald-50', border: 'border-emerald-200', icon: <Flame className="w-4 h-4 text-emerald-500" /> };
    if (rank.includes('Vàng')) return { color: 'text-amber-500', bg: 'bg-amber-50', border: 'border-amber-200', icon: <Medal className="w-4 h-4 text-amber-500" /> };
    return { color: 'text-slate-500', bg: 'bg-slate-50', border: 'border-slate-200', icon: <Swords className="w-4 h-4 text-slate-400" /> };
}

export default function StudentLeaderboard() {
    const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [filterClass, setFilterClass] = useState('');
    const currentUserCode = localStorage.getItem('ReferenceId') || '';

    useEffect(() => {
        const fetchLeaderboard = async () => {
            setIsLoading(true);
            try {
                const [studentsRes, resultsRes] = await Promise.all([
                    axios.get<Student[]>('/api/Students'),
                    axios.get<StudentResult[]>('/api/StudentResults')
                ]);

                const students = studentsRes.data ?? [];
                const results = resultsRes.data ?? [];

                const gradedResults = results.filter(r => r.isGraded);

                const entries: LeaderboardEntry[] = students.map(student => {
                    const myResults = gradedResults.filter(r => r.studentCode === student.studentCode);
                    const xp = computeXP(myResults);
                    const level = computeLevel(xp);
                    const rank = computeRank(level);
                    const avg = myResults.length > 0
                        ? myResults.reduce((s, r) => s + (r.totalScore ?? 0), 0) / myResults.length
                        : 0;
                    const highestScoreCount = myResults.filter(r => (r.totalScore ?? 0) >= 9).length;

                    return {
                        studentCode: student.studentCode,
                        fullName: student.fullName,
                        className: student.className,
                        totalXP: xp,
                        level,
                        currentRank: rank,
                        highestScoreCount,
                        averageScore: Math.round(avg * 100) / 100
                    };
                });

                // Sắp xếp theo XP giảm dần
                entries.sort((a, b) => b.totalXP - a.totalXP);
                setLeaderboard(entries);
            } catch {
                toast.error('Không thể tải bảng xếp hạng.');
            } finally {
                setIsLoading(false);
            }
        };

        fetchLeaderboard();
    }, []);

    const classes = [...new Set(leaderboard.map(e => e.className).filter(Boolean))].sort();
    const filtered = filterClass ? leaderboard.filter(e => e.className === filterClass) : leaderboard;
    const currentUser = leaderboard.find(e => e.studentCode === currentUserCode);
    const myRank = leaderboard.findIndex(e => e.studentCode === currentUserCode) + 1;

    const xpInCurrentLevel = currentUser ? currentUser.totalXP % 500 : 0;
    const progressPct = Math.min(100, (xpInCurrentLevel / 500) * 100);

    if (isLoading) return (
        <div className="flex items-center justify-center py-20 text-slate-400">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500 mr-3" />
            Đang tính điểm kinh nghiệm...
        </div>
    );

    return (
        <div className="space-y-6">
            {/* Card XP của bản thân (chỉ hiện khi là Student) */}
            {currentUser && (
                <div className="bg-gradient-to-r from-indigo-500 to-purple-600 rounded-3xl p-6 text-white shadow-lg">
                    <div className="flex items-center justify-between mb-3">
                        <div>
                            <p className="text-indigo-200 text-sm font-medium">Hồ sơ của bạn</p>
                            <h3 className="text-2xl font-black">{currentUser.fullName}</h3>
                            <p className="text-indigo-200 text-sm">{currentUser.className}</p>
                        </div>
                        <div className="text-center bg-white/20 rounded-2xl px-5 py-3">
                            <div className="text-3xl font-black">LV.{currentUser.level}</div>
                            <div className="text-xs text-indigo-200">{currentUser.currentRank}</div>
                        </div>
                    </div>

                    <div className="mb-1 flex justify-between text-sm">
                        <span>⚡ {currentUser.totalXP} XP</span>
                        <span className="text-indigo-200">#{myRank} / {leaderboard.length}</span>
                    </div>
                    <div className="w-full bg-white/20 rounded-full h-3">
                        <div
                            className="bg-white rounded-full h-3 transition-all duration-700"
                            style={{ width: `${progressPct}%` }}
                        />
                    </div>
                    <p className="text-indigo-200 text-xs mt-1">
                        Cần thêm {500 - xpInCurrentLevel} XP để lên Cấp {currentUser.level + 1}
                    </p>
                </div>
            )}

            {/* Lọc theo lớp */}
            <div className="flex items-center gap-3 flex-wrap">
                <span className="text-sm font-bold text-slate-600">Lọc theo lớp:</span>
                <button
                    onClick={() => setFilterClass('')}
                    className={`px-4 py-1.5 rounded-full text-sm font-semibold border transition-all ${!filterClass ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'}`}
                >
                    Tất cả
                </button>
                {classes.map(cls => (
                    <button
                        key={cls}
                        onClick={() => setFilterClass(cls)}
                        className={`px-4 py-1.5 rounded-full text-sm font-semibold border transition-all ${filterClass === cls ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'}`}
                    >
                        {cls}
                    </button>
                ))}
            </div>

            {/* Bảng xếp hạng */}
            <div className="bg-white/80 backdrop-blur-md rounded-3xl border border-white shadow-sm overflow-hidden">
                <div className="p-5 border-b border-slate-100 flex items-center gap-3">
                    <Trophy className="w-6 h-6 text-amber-500" />
                    <h2 className="text-lg font-black text-slate-800">Bảng Phong Thần</h2>
                    <span className="text-xs bg-slate-100 text-slate-500 px-2 py-1 rounded-full font-semibold ml-auto">
                        {filtered.length} học sinh
                    </span>
                </div>

                {filtered.length === 0 ? (
                    <div className="text-center py-16 text-slate-400">Chưa có dữ liệu xếp hạng.</div>
                ) : (
                    <div className="divide-y divide-slate-50">
                        {filtered.map((student, index) => {
                            const rankGlobal = leaderboard.findIndex(e => e.studentCode === student.studentCode) + 1;
                            const style = getRankStyle(student.currentRank);
                            const isMe = student.studentCode === currentUserCode;

                            return (
                                <div
                                    key={student.studentCode}
                                    className={`flex items-center gap-4 px-5 py-4 transition-colors ${isMe ? 'bg-indigo-50 border-l-4 border-l-indigo-500' : 'hover:bg-slate-50/50'}`}
                                >
                                    {/* Hạng */}
                                    <div className={`w-10 text-center font-black text-lg ${rankGlobal === 1 ? 'text-amber-500' : rankGlobal === 2 ? 'text-slate-400' : rankGlobal === 3 ? 'text-amber-700' : 'text-slate-400'}`}>
                                        {rankGlobal === 1 ? '🥇' : rankGlobal === 2 ? '🥈' : rankGlobal === 3 ? '🥉' : `#${rankGlobal}`}
                                    </div>

                                    {/* Avatar */}
                                    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-black text-lg ${style.bg} ${style.border} border`}>
                                        {student.fullName.charAt(0)}
                                    </div>

                                    {/* Thông tin */}
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="font-bold text-slate-800 truncate">{student.fullName}</span>
                                            {isMe && <span className="text-xs bg-indigo-100 text-indigo-600 px-2 py-0.5 rounded-full font-bold">Bạn</span>}
                                        </div>
                                        <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500">
                                            <span>{student.className}</span>
                                            <span>•</span>
                                            <span>Điểm TB: {student.averageScore}</span>
                                            {student.highestScoreCount > 0 && (
                                                <>
                                                    <span>•</span>
                                                    <span className="text-amber-600">🔥 {student.highestScoreCount} điểm 9+</span>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {/* XP & Level */}
                                    <div className="text-right hidden sm:block">
                                        <div className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold ${style.bg} ${style.color} ${style.border} border mb-1`}>
                                            {style.icon} {student.currentRank}
                                        </div>
                                        <div className="text-xs text-slate-500">⚡ {student.totalXP} XP · LV.{student.level}</div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
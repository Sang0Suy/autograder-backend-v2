import { useState, useEffect } from 'react';
import { Trophy, Medal, Crown, Star, Flame, Swords } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';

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

function getRankStyle(rank: string) {
    if (rank.includes('Thách Đấu')) return { color: 'text-rose-500', bg: 'bg-rose-50', border: 'border-rose-200', icon: <Crown className="w-3.5 h-3.5 text-rose-500" /> };
    if (rank.includes('Kim Cương')) return { color: 'text-cyan-500', bg: 'bg-cyan-50', border: 'border-cyan-200', icon: <Star className="w-3.5 h-3.5 text-cyan-500" /> };
    if (rank.includes('Bạch Kim')) return { color: 'text-emerald-500', bg: 'bg-emerald-50', border: 'border-emerald-200', icon: <Flame className="w-3.5 h-3.5 text-emerald-500" /> };
    if (rank.includes('Vàng')) return { color: 'text-amber-500', bg: 'bg-amber-50', border: 'border-amber-200', icon: <Medal className="w-3.5 h-3.5 text-amber-500" /> };
    return { color: 'text-slate-600', bg: 'bg-slate-100', border: 'border-slate-200', icon: <Swords className="w-3.5 h-3.5 text-slate-500" /> };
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
                const res = await axios.get<LeaderboardEntry[]>('/api/Students/leaderboard');
                setLeaderboard(Array.isArray(res.data) ? res.data : []);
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
    const currentUser = leaderboard.find(
        e => currentUserCode && e.studentCode.toLowerCase() === currentUserCode.toLowerCase()
    );
    const myRank = currentUser
        ? leaderboard.findIndex(e => e.studentCode.toLowerCase() === currentUserCode.toLowerCase()) + 1
        : 0;

    const xpInCurrentLevel = currentUser ? currentUser.totalXP % 500 : 0;
    const progressPct = Math.min(100, (xpInCurrentLevel / 500) * 100);

    if (isLoading) return (
        <div className="flex items-center justify-center py-20 text-slate-400">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500 mr-3" />
            Đang tải bảng xếp hạng...
        </div>
    );

    return (
        <div className="space-y-4">
            {currentUser && (
                <div
                    data-ag-keep-surface="true"
                    className="bg-gradient-to-r from-indigo-500 to-purple-600 rounded-3xl p-5 text-white shadow-lg"
                >
                    <div className="flex items-center justify-between gap-3 mb-3">
                        <div className="min-w-0">
                            <p className="text-indigo-100 text-xs font-semibold uppercase tracking-wider">Hồ sơ của bạn</p>
                            <h3 className="text-xl font-black text-white truncate">{currentUser.fullName}</h3>
                            <p className="text-indigo-100 text-xs mt-0.5">{currentUser.className}</p>
                        </div>
                        <div
                            data-ag-keep-surface="true"
                            className="text-center bg-white/20 rounded-2xl px-4 py-2.5 shrink-0"
                        >
                            <div className="text-2xl font-black text-white leading-none">LV.{currentUser.level}</div>
                            <div className="text-[11px] font-bold text-indigo-100 mt-1 whitespace-nowrap">{currentUser.currentRank}</div>
                        </div>
                    </div>

                    <div className="mb-1.5 flex justify-between text-xs font-bold text-white">
                        <span>⚡ {currentUser.totalXP} XP</span>
                        <span className="text-indigo-100">Hạng #{myRank} / {leaderboard.length}</span>
                    </div>
                    <div className="w-full bg-white/20 rounded-full h-2.5 overflow-hidden">
                        <div
                            className="bg-white rounded-full h-2.5 transition-all duration-700"
                            style={{ width: `${progressPct}%` }}
                        />
                    </div>
                    <p className="text-indigo-100 text-[11px] mt-1.5 font-medium">
                        Cần thêm {500 - xpInCurrentLevel} XP để lên Cấp {currentUser.level + 1}
                    </p>
                </div>
            )}

            <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-600 mr-1">Lọc theo lớp:</span>
                <button
                    onClick={() => setFilterClass('')}
                    className={`px-3 py-1 rounded-full text-xs font-bold border transition-all ${!filterClass ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'}`}
                >
                    Tất cả
                </button>
                {classes.map(cls => (
                    <button
                        key={cls}
                        onClick={() => setFilterClass(cls)}
                        className={`px-3 py-1 rounded-full text-xs font-bold border transition-all ${filterClass === cls ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'}`}
                    >
                        {cls}
                    </button>
                ))}
            </div>

            <div className="bg-white/85 backdrop-blur-md rounded-3xl border border-white shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-100 flex items-center gap-2.5">
                    <Trophy className="w-5 h-5 text-amber-500 shrink-0" />
                    <h2 className="text-base font-black text-slate-800">Bảng Phong Thần</h2>
                    <span className="text-[11px] bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-full font-bold ml-auto whitespace-nowrap">
                        {filtered.length} học sinh
                    </span>
                </div>

                {filtered.length === 0 ? (
                    <div className="text-center py-12 text-slate-400 text-sm">Chưa có dữ liệu xếp hạng.</div>
                ) : (
                    <div className="divide-y divide-slate-100/80">
                        {filtered.map((student) => {
                            const rankGlobal = leaderboard.findIndex(e => e.studentCode === student.studentCode) + 1;
                            const style = getRankStyle(student.currentRank);
                            const isMe = !!currentUserCode && student.studentCode.toLowerCase() === currentUserCode.toLowerCase();

                            return (
                                <div
                                    key={student.studentCode}
                                    className={`flex items-center gap-3 px-4 py-3 transition-colors ${isMe ? 'bg-indigo-50/70 border-l-4 border-l-indigo-500' : 'hover:bg-slate-50/50'}`}
                                >
                                    <div className={`w-7 text-center font-black text-sm shrink-0 ${rankGlobal === 1 ? 'text-amber-500' : rankGlobal === 2 ? 'text-slate-400' : rankGlobal === 3 ? 'text-amber-700' : 'text-slate-400'}`}>
                                        {rankGlobal === 1 ? '🥇' : rankGlobal === 2 ? '🥈' : rankGlobal === 3 ? '🥉' : `#${rankGlobal}`}
                                    </div>

                                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm shrink-0 ${style.bg} ${style.border} border`}>
                                        {student.fullName.charAt(0)}
                                    </div>

                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-1.5">
                                            <span className="font-bold text-slate-800 text-sm truncate">{student.fullName}</span>
                                            {isMe && (
                                                <span className="text-[10px] bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded-full font-black shrink-0">
                                                    Bạn
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[11px] text-slate-500">
                                            <span className="font-semibold">{student.className}</span>
                                            <span>•</span>
                                            <span>TB: {student.averageScore}</span>
                                            {student.highestScoreCount > 0 && (
                                                <>
                                                    <span>•</span>
                                                    <span className="text-amber-600 font-semibold whitespace-nowrap">🔥 {student.highestScoreCount} điểm 9+</span>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    <div className="text-right shrink-0">
                                        <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${style.bg} ${style.color} ${style.border} border whitespace-nowrap`}>
                                            {style.icon} {student.currentRank}
                                        </div>
                                        <div className="text-[11px] text-slate-500 font-semibold mt-0.5 whitespace-nowrap">
                                            ⚡ {student.totalXP} XP · LV.{student.level}
                                        </div>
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

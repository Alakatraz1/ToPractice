"use client";

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
    getProgress,
    getWeakConcepts,
    isLevelUnlocked,
    getGlobalLanguage,
    setGlobalLanguage,
    resetProgress,
    restoreProgressFromServer
} from '@/lib/progress';
import { getLevels, getAllProblems } from '@/data/levels';
import { getAmazonPrepProblems } from '@/data/interviewPrep';
import { UserProgress } from '@/data/types';
import {
    calculatePlayerStats,
    CAMPAIGN_ACTS,
    getActForLevelNumber,
    getProblemXP
} from '@/lib/gamification';
import {
    Trophy,
    Brain,
    Target,
    Lock,
    Play,
    ArrowRight,
    Activity,
    BookOpen,
    AlertCircle,
    CheckCircle2,
    ShieldAlert,
    Zap,
    Terminal,
    Award,
    Layers,
    Flame,
    Sparkles,
    ChevronLeft,
    ChevronRight,
    ChevronDown,
    ChevronUp,
    Search,
    Swords,
    Compass,
    Crown,
    Star,
    Cpu,
    RotateCcw
} from 'lucide-react';
import { ActivityHeatmap } from '@/components/ActivityHeatmap';
import { ProgressSafeguardModal } from '@/components/ProgressSafeguardModal';

const LEVELS_PER_PAGE = 5;

export default function Home() {
    const router = useRouter();
    const [progress, setProgress] = useState<UserProgress | null>(null);
    const [isClient, setIsClient] = useState(false);
    const [language, setLanguage] = useState<'cpp' | 'python'>('cpp');

    // Gamified Command Center UI states
    const [activeDashboardTab, setActiveDashboardTab] = useState<'campaign' | 'achievements' | 'telemetry'>('campaign');
    const [selectedActId, setSelectedActId] = useState<string>('all');
    const [statusFilter, setStatusFilter] = useState<'all' | 'unlocked' | 'completed' | 'locked'>('all');
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [expandedLevelId, setExpandedLevelId] = useState<string | null>(null);
    const [hasAutoPositionedPage, setHasAutoPositionedPage] = useState<boolean>(false);

    useEffect(() => {
        setIsClient(true);
        const currentLang = getGlobalLanguage();
        setLanguage(currentLang);
        const initialProg = getProgress(currentLang);
        setProgress(initialProg);

        // Always perform background restore and merge from server/disk on mount
        restoreProgressFromServer().then(() => {
            const updatedLang = getGlobalLanguage();
            setLanguage(updatedLang);
            setProgress(getProgress(updatedLang));
        });

        const handleUpdate = () => {
            const updatedLang = getGlobalLanguage();
            setLanguage(updatedLang);
            setProgress(getProgress(updatedLang));
        };

        window.addEventListener('languageChange', handleUpdate);
        window.addEventListener('progressUpdated', handleUpdate);
        window.addEventListener('storage', handleUpdate);
        window.addEventListener('focus', handleUpdate);

        return () => {
            window.removeEventListener('languageChange', handleUpdate);
            window.removeEventListener('progressUpdated', handleUpdate);
            window.removeEventListener('storage', handleUpdate);
            window.removeEventListener('focus', handleUpdate);
        };
    }, []);

    const handleLanguageSwitch = (newLang: 'cpp' | 'python') => {
        setLanguage(newLang);
        setGlobalLanguage(newLang);
        setProgress(getProgress(newLang));
        setHasAutoPositionedPage(false);
    };

    const activeLevels = useMemo(() => getLevels(language), [language]);
    const activeProblems = useMemo(() => getAllProblems(language), [language]);

    // Filter levels based on Act, Status, and Search query
    const filteredLevels = useMemo(() => {
        if (!progress) return activeLevels;
        return activeLevels.filter((level) => {
            // 1. Act Filter
            if (selectedActId !== 'all') {
                const act = CAMPAIGN_ACTS.find(a => a.id === selectedActId);
                if (act && (level.number < act.minLevel || level.number > act.maxLevel)) {
                    return false;
                }
            }

            const unlocked = isLevelUnlocked(level.id);
            const levelProblems = activeProblems.filter(p => p.levelId === level.id);
            const completedInLevel = levelProblems.filter(p => progress.completedProblems.includes(p.id)).length;
            const isCompleted = levelProblems.length > 0 && completedInLevel === levelProblems.length;

            // 2. Status Filter
            if (statusFilter === 'unlocked' && (!unlocked || isCompleted)) return false;
            if (statusFilter === 'completed' && !isCompleted) return false;
            if (statusFilter === 'locked' && unlocked) return false;

            // 3. Search Query
            if (searchQuery.trim() !== '') {
                const q = searchQuery.toLowerCase();
                const matchesLevel =
                    level.title.toLowerCase().includes(q) ||
                    level.description.toLowerCase().includes(q) ||
                    `level ${level.number}`.includes(q) ||
                    level.concepts.some(c => c.toLowerCase().includes(q));
                const matchesProblem = levelProblems.some(p =>
                    p.title.toLowerCase().includes(q) ||
                    p.concepts.some(c => c.toLowerCase().includes(q))
                );
                if (!matchesLevel && !matchesProblem) return false;
            }

            return true;
        });
    }, [activeLevels, activeProblems, progress, selectedActId, statusFilter, searchQuery]);

    const totalPages = Math.max(1, Math.ceil(filteredLevels.length / LEVELS_PER_PAGE));

    // Automatically position pagination to the player's current active level on first load
    useEffect(() => {
        if (!progress || hasAutoPositionedPage || activeLevels.length === 0) return;

        // Find first incomplete unlocked level
        let targetLevelIndex = 0;
        for (let i = 0; i < activeLevels.length; i++) {
            const lvl = activeLevels[i];
            const lvlProbs = activeProblems.filter(p => p.levelId === lvl.id);
            const doneCount = lvlProbs.filter(p => progress.completedProblems.includes(p.id)).length;
            if (doneCount < lvlProbs.length) {
                targetLevelIndex = i;
                break;
            }
        }

        const initialPage = Math.floor(targetLevelIndex / LEVELS_PER_PAGE) + 1;
        setCurrentPage(initialPage);
        setExpandedLevelId(activeLevels[targetLevelIndex]?.id || null);
        setHasAutoPositionedPage(true);
    }, [progress, activeLevels, activeProblems, hasAutoPositionedPage]);

    // Keep currentPage in bounds when filters change
    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(1);
        }
    }, [totalPages, currentPage]);

    if (!isClient || !progress) {
        return (
            <div className="min-h-screen bg-cyber-grid text-white flex items-center justify-center p-8">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center animate-pulse">
                        <Terminal className="w-6 h-6 text-cyan-400" />
                    </div>
                    <div className="text-sm font-mono uppercase tracking-widest text-cyan-300">
                        Initializing Tactical Command Center...
                    </div>
                </div>
            </div>
        );
    }

    const playerStats = calculatePlayerStats(language);

    const totalProblems = activeProblems.length;
    const currentCompleted = progress.completedProblems.filter(id =>
        language === 'python' ? id.startsWith('py-') : !id.startsWith('py-')
    );
    // Curriculum-only solved count
    const curriculumCompletedCount = activeProblems.filter(p => progress.completedProblems.includes(p.id)).length;
    const completionPercentage = totalProblems > 0 ? Math.round((curriculumCompletedCount / totalProblems) * 100) : 0;

    // Find next problem to solve in the active curriculum
    let nextProblemId = progress.currentProblem;
    const isProblemInCurrentLang = activeProblems.some(p => p.id === nextProblemId);
    if (!isProblemInCurrentLang) {
        nextProblemId = activeProblems[0]?.id || (language === 'python' ? 'py-prob-01-01' : 'prob-01-01');
    }
    if (progress.completedProblems.includes(nextProblemId)) {
        const next = activeProblems.find(p => !progress.completedProblems.includes(p.id));
        if (next) {
            nextProblemId = next.id;
        }
    }
    const nextProblemObj = activeProblems.find(p => p.id === nextProblemId) || activeProblems[0];
    const nextLevelObj = nextProblemObj ? activeLevels.find(l => l.id === nextProblemObj.levelId) : activeLevels[0];
    const nextLevelAct = nextLevelObj ? getActForLevelNumber(nextLevelObj.number) : CAMPAIGN_ACTS[0];
    const nextLevelProblems = nextLevelObj ? activeProblems.filter(p => p.levelId === nextLevelObj.id) : [];
    const nextLevelSolvedCount = nextLevelProblems.filter(p => progress.completedProblems.includes(p.id)).length;

    const weakConcepts = getWeakConcepts(language).slice(0, 4);
    const allMasteredConcepts = Object.entries(progress.mastery).sort((a, b) => b[1] - a[1]);

    // Amazon SDE 1 Intern Interview Preparation stats
    const amzBasics = getAmazonPrepProblems(language, 'basics');
    const amzChallenges = getAmazonPrepProblems(language, 'challenges');
    const amzBasicsDone = amzBasics.filter(p => progress.completedProblems.includes(p.id)).length;
    const amzChallengesDone = amzChallenges.filter(p => progress.completedProblems.includes(p.id)).length;
    const nextAmzBasic = amzBasics.find(p => !progress.completedProblems.includes(p.id)) || amzBasics[0];
    const nextAmzChallenge = amzChallenges.find(p => !progress.completedProblems.includes(p.id)) || amzChallenges[0];

    // Paginated slice of filtered levels
    const startIndex = (currentPage - 1) * LEVELS_PER_PAGE;
    const paginatedLevels = filteredLevels.slice(startIndex, startIndex + LEVELS_PER_PAGE);

    const jumpToActiveLevel = () => {
        setSelectedActId('all');
        setStatusFilter('all');
        setSearchQuery('');
        if (nextLevelObj) {
            const idx = activeLevels.findIndex(l => l.id === nextLevelObj.id);
            if (idx !== -1) {
                const page = Math.floor(idx / LEVELS_PER_PAGE) + 1;
                setCurrentPage(page);
                setExpandedLevelId(nextLevelObj.id);
            }
        }
    };

    return (
        <div className="min-h-screen bg-cyber-grid text-slate-100 font-sans selection:bg-cyan-500/30 selection:text-cyan-200">
            {/* Ambient Top Glow */}
            <div className="pointer-events-none fixed top-0 left-1/2 -translate-x-1/2 w-[900px] h-[280px] bg-gradient-to-b from-cyan-500/10 via-emerald-500/5 to-transparent blur-3xl -z-10" />

            {/* Sticky Top Tactical Command HUD */}
            <header className="sticky top-0 z-40 backdrop-blur-xl bg-[#060a14]/85 border-b border-slate-800/80 shadow-[0_8px_32px_rgba(0,0,0,0.4)]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
                    {/* Brand Identity */}
                    <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-500 via-blue-600 to-emerald-500 p-[1px] shadow-[0_0_25px_rgba(6,182,212,0.35)]">
                            <div className="w-full h-full bg-[#070b14] rounded-[11px] flex items-center justify-center">
                                <Swords className="w-5 h-5 text-cyan-400" />
                            </div>
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-xl sm:text-2xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-white via-cyan-200 to-emerald-300">
                                    INTERVIEW LAB
                                </span>
                                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-widest px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                                    v2.5 ARENA
                                </span>
                            </div>
                            <p className="text-xs text-slate-400 hidden md:block">
                                Gamified Zero-to-Hero Coding RPG &amp; FAANG Assessment Simulator
                            </p>
                        </div>
                    </div>

                    {/* Right HUD Controls: Class Switcher, Level/XP Pill, Streak, Safeguard */}
                    <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap justify-end">
                        {/* Segmented Class Switcher */}
                        <div className="flex items-center bg-[#0b101e] border border-slate-800 rounded-xl p-1 shadow-inner">
                            <button
                                onClick={() => handleLanguageSwitch('cpp')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold tracking-wide transition-all flex items-center gap-1.5 cursor-pointer ${
                                    language === 'cpp'
                                        ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-[0_0_15px_rgba(6,182,212,0.4)]'
                                        : 'text-slate-400 hover:text-slate-200'
                                }`}
                            >
                                <Cpu className="w-3.5 h-3.5" />
                                <span>C++17</span>
                            </button>
                            <button
                                onClick={() => handleLanguageSwitch('python')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold tracking-wide transition-all flex items-center gap-1.5 cursor-pointer ${
                                    language === 'python'
                                        ? 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-[0_0_15px_rgba(16,185,129,0.4)]'
                                        : 'text-slate-400 hover:text-slate-200'
                                }`}
                            >
                                <Terminal className="w-3.5 h-3.5" />
                                <span>Python 3</span>
                            </button>
                        </div>

                        {/* Player Level & XP HUD Pill */}
                        <div
                            onClick={() => setActiveDashboardTab('achievements')}
                            className={`hidden lg:flex items-center gap-3 px-3.5 py-1.5 rounded-xl border cursor-pointer transition-all hover:scale-[1.02] ${playerStats.rank.badgeBg} ${playerStats.rank.badgeBorder} ${playerStats.rank.glowShadow}`}
                            title="Click to view Rank & Achievements"
                        >
                            <div className="flex items-center gap-2">
                                <div className="w-7 h-7 rounded-lg bg-black/40 border border-white/10 flex items-center justify-center font-black text-xs text-amber-300">
                                    {playerStats.playerLevel}
                                </div>
                                <div>
                                    <div className={`text-xs font-extrabold leading-none ${playerStats.rank.accentColor}`}>
                                        {playerStats.rank.title}
                                    </div>
                                    <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                                        {playerStats.trackXP.toLocaleString()} XP • {currentCompleted.length} Quests
                                    </div>
                                </div>
                            </div>
                            <div className="w-16 bg-slate-900/90 h-1.5 rounded-full overflow-hidden border border-white/10">
                                <div
                                    className="bg-gradient-to-r from-amber-400 to-emerald-400 h-full rounded-full transition-all duration-700"
                                    style={{ width: `${Math.max(playerStats.levelProgressPct, 6)}%` }}
                                />
                            </div>
                        </div>

                        {/* Daily Streak Badge */}
                        <div
                            onClick={() => setActiveDashboardTab('telemetry')}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-orange-950/40 border border-orange-500/30 text-orange-300 text-xs font-extrabold cursor-pointer hover:bg-orange-950/60 transition-colors"
                            title="Daily Coding Streak — Click for Telemetry"
                        >
                            <Flame className="w-4 h-4 text-orange-400 fill-orange-400" />
                            <span>{playerStats.currentStreak}d</span>
                        </div>

                        {/* Cloud/Disk Backup Safeguard */}
                        <ProgressSafeguardModal />

                        {/* Tucked Reset Option */}
                        <button
                            onClick={() => {
                                if (
                                    confirm(
                                        `This will permanently reset your ${
                                            language === 'cpp' ? 'C++' : 'Python'
                                        } progress.\n\nAre you sure you want to proceed?`
                                    )
                                ) {
                                    resetProgress(language);
                                }
                            }}
                            title={`Reset ${language === 'cpp' ? 'C++' : 'Python'} Track`}
                            className="p-2 bg-red-950/25 text-red-400/80 hover:text-red-300 hover:bg-red-900/40 border border-red-900/40 rounded-xl transition-colors cursor-pointer"
                        >
                            <RotateCcw className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
                {/* TOP HERO DECK: Active Main Quest (7 cols) + Operative Rank & Game Modes HUD (5 cols) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* HERO CARD: CURRENT ACTIVE QUEST */}
                    <div className="lg:col-span-7 relative rounded-3xl bg-gradient-to-br from-[#0c1428] via-[#091020] to-[#081a1c] border border-cyan-500/35 p-6 sm:p-8 shadow-[0_0_50px_rgba(6,182,212,0.12)] overflow-hidden flex flex-col justify-between">
                        <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 bg-cyan-500/15 rounded-full blur-3xl" />
                        <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl" />

                        <div className="space-y-4 relative z-10">
                            {/* Top Status Strip */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest bg-cyan-500/20 text-cyan-300 border border-cyan-400/40">
                                        <Compass className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '10s' }} />
                                        Active Main Quest
                                    </span>
                                    {nextLevelObj && (
                                        <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-900/90 text-slate-300 border border-slate-700/80">
                                            {nextLevelAct.codeName}: {nextLevelAct.title} • Level {nextLevelObj.number}
                                        </span>
                                    )}
                                </div>
                                {nextProblemObj && (
                                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-mono font-extrabold bg-amber-500/20 text-amber-300 border border-amber-400/40 shadow-[0_0_15px_rgba(245,158,11,0.2)]">
                                        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                                        +{getProblemXP(nextProblemObj)} XP BOUNTY
                                    </span>
                                )}
                            </div>

                            {/* Quest Title & Details */}
                            {nextProblemObj && nextLevelObj ? (
                                <div className="space-y-3 pt-1">
                                    <div className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                                        Sector {nextLevelObj.number}: {nextLevelObj.title}
                                    </div>
                                    <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight leading-tight">
                                        {nextProblemObj.title}
                                    </h1>
                                    <p className="text-sm text-slate-300/90 line-clamp-2 max-w-2xl">
                                        {nextLevelObj.description}
                                    </p>

                                    {/* Concept Chips & Difficulty */}
                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                        <span
                                            className={`text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-md border ${
                                                nextProblemObj.difficulty === 'beginner' || nextProblemObj.difficulty === 'easy'
                                                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                                    : nextProblemObj.difficulty === 'medium'
                                                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                                    : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                                            }`}
                                        >
                                            {nextProblemObj.difficulty}
                                        </span>
                                        {nextProblemObj.concepts.slice(0, 4).map(c => (
                                            <span
                                                key={c}
                                                className="text-xs bg-slate-900/90 text-slate-300 px-2.5 py-0.5 rounded-md border border-slate-700/80 font-medium"
                                            >
                                                #{c}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <div className="py-6">
                                    <h2 className="text-2xl font-black text-emerald-400">
                                        All 270 Campaign Quests Conquered!
                                    </h2>
                                    <p className="text-sm text-slate-300 mt-1">
                                        You have completed every problem in this language track. Replay any sector or enter the Amazon OA Raid Hub!
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Bottom Action & 10-Node Sector Progress */}
                        {nextProblemObj && nextLevelObj && (
                            <div className="pt-6 mt-6 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
                                <div className="space-y-2 flex-1">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="text-slate-400 font-semibold">
                                            Level {nextLevelObj.number} Quest Chain
                                        </span>
                                        <span className="font-mono font-bold text-cyan-300">
                                            {nextLevelSolvedCount} / {nextLevelProblems.length} Cleared
                                        </span>
                                    </div>
                                    {/* 10-Node Visual Quest Chain */}
                                    <div className="grid grid-cols-10 gap-1.5 max-w-md">
                                        {nextLevelProblems.map((prob, idx) => {
                                            const isDone = progress.completedProblems.includes(prob.id);
                                            const isCurrent = prob.id === nextProblemObj.id;
                                            return (
                                                <button
                                                    key={prob.id}
                                                    onClick={() => router.push(`/problems/${prob.id}`)}
                                                    title={`Q${idx + 1}: ${prob.title} (${isDone ? 'Solved' : 'Unsolved'})`}
                                                    className={`h-2.5 rounded-sm transition-all cursor-pointer ${
                                                        isDone
                                                            ? 'bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.6)]'
                                                            : isCurrent
                                                            ? 'bg-cyan-400 animate-pulse shadow-[0_0_10px_rgba(6,182,212,0.8)]'
                                                            : 'bg-slate-800 hover:bg-slate-700'
                                                    }`}
                                                />
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="flex items-center gap-3">
                                    <button
                                        onClick={() => router.push(`/problems/${nextProblemObj.id}`)}
                                        className="w-full sm:w-auto px-6 py-3.5 bg-gradient-to-r from-cyan-500 via-blue-600 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-black rounded-2xl transition-all shadow-[0_0_30px_rgba(6,182,212,0.4)] hover:shadow-[0_0_40px_rgba(16,185,129,0.6)] flex items-center justify-center gap-2 text-sm cursor-pointer"
                                    >
                                        <Play className="w-4 h-4 fill-current" />
                                        DEPLOY TO QUEST
                                        <ArrowRight className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* RIGHT CARD: OPERATIVE CHARACTER HUD & QUICK-LAUNCH ARENAS */}
                    <div className="lg:col-span-5 rounded-3xl bg-[#090e1c]/90 border border-slate-800/90 p-6 flex flex-col justify-between gap-5 shadow-2xl relative overflow-hidden">
                        {/* Top Character Card */}
                        <div className="space-y-4">
                            <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3.5">
                                    <div
                                        className={`w-14 h-14 rounded-2xl border-2 flex flex-col items-center justify-center ${playerStats.rank.badgeBg} ${playerStats.rank.badgeBorder} ${playerStats.rank.glowShadow}`}
                                    >
                                        <span className="text-[10px] font-mono uppercase tracking-tighter text-slate-400 leading-none">
                                            LVL
                                        </span>
                                        <span className="text-xl font-black text-white leading-tight">
                                            {playerStats.playerLevel}
                                        </span>
                                    </div>
                                    <div>
                                        <div className="text-[11px] font-mono uppercase tracking-widest text-slate-400">
                                            {playerStats.rank.tierName}
                                        </div>
                                        <h2 className={`text-xl font-black ${playerStats.rank.accentColor} flex items-center gap-2`}>
                                            <Crown className="w-5 h-5 text-amber-400" />
                                            {playerStats.rank.title}
                                        </h2>
                                        <div className="text-xs text-slate-400">
                                            Class:{' '}
                                            <strong className="text-slate-200">
                                                {language === 'cpp' ? 'C++17 Systems Vanguard' : 'Python 3 Core Operative'}
                                            </strong>
                                        </div>
                                    </div>
                                </div>

                                <div className="text-right">
                                    <div className="text-xs font-mono text-amber-400 font-bold">
                                        {playerStats.trackXP.toLocaleString()} XP
                                    </div>
                                    <div className="text-[11px] text-slate-400">
                                        {playerStats.unlockedAchievementsCount}/{playerStats.achievements.length} Trophies
                                    </div>
                                </div>
                            </div>

                            {/* XP Bar to Next Player Level */}
                            <div className="bg-slate-950/80 border border-slate-800/80 rounded-2xl p-3.5 space-y-2">
                                <div className="flex justify-between text-xs font-semibold">
                                    <span className="text-slate-400 flex items-center gap-1.5">
                                        <Star className="w-3.5 h-3.5 text-amber-400" />
                                        Next Rank Level ({playerStats.playerLevel + 1})
                                    </span>
                                    <span className="font-mono text-amber-300">
                                        {playerStats.currentLevelXP} / {playerStats.nextLevelXP} XP ({playerStats.levelProgressPct}%)
                                    </span>
                                </div>
                                <div className="w-full bg-slate-900 h-2.5 rounded-full overflow-hidden border border-slate-800">
                                    <div
                                        className="bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400 h-full rounded-full transition-all duration-700 shadow-[0_0_12px_rgba(245,158,11,0.5)]"
                                        style={{ width: `${Math.max(playerStats.levelProgressPct, 4)}%` }}
                                    />
                                </div>
                                <div className="flex justify-between text-[11px] text-slate-400 pt-0.5">
                                    <span>
                                        Campaign: <strong className="text-emerald-400">{curriculumCompletedCount}/{totalProblems}</strong> ({completionPercentage}%)
                                    </span>
                                    <span>
                                        Sectors Cleared: <strong className="text-cyan-400">{playerStats.completedLevelsCount}/{playerStats.totalLevelsCount}</strong>
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* 3 Quick-Launch Game Mode Tiles */}
                        <div className="space-y-2">
                            <div className="text-[11px] font-mono uppercase tracking-widest text-slate-400">
                                Tactical Arenas &amp; Training Modes
                            </div>
                            <div className="grid grid-cols-3 gap-2.5">
                                <button
                                    onClick={() => router.push('/interview')}
                                    className="group p-3 rounded-2xl bg-gradient-to-b from-rose-950/40 to-slate-950 border border-rose-500/30 hover:border-rose-400/70 transition-all text-left flex flex-col justify-between gap-2 cursor-pointer"
                                >
                                    <div className="w-8 h-8 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 group-hover:scale-110 transition-transform">
                                        <ShieldAlert className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <div className="text-xs font-extrabold text-white group-hover:text-rose-300">
                                            Boss Arena
                                        </div>
                                        <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
                                            30m Timed Mock OA
                                        </div>
                                    </div>
                                </button>

                                <button
                                    onClick={() => router.push('/last-minute')}
                                    className="group p-3 rounded-2xl bg-gradient-to-b from-amber-950/40 to-slate-950 border border-amber-500/30 hover:border-amber-400/70 transition-all text-left flex flex-col justify-between gap-2 cursor-pointer"
                                >
                                    <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 group-hover:scale-110 transition-transform">
                                        <Zap className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <div className="text-xs font-extrabold text-white group-hover:text-amber-300">
                                            Codex Vault
                                        </div>
                                        <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
                                            Cheat Sheets &amp; Big-O
                                        </div>
                                    </div>
                                </button>

                                <button
                                    onClick={() => router.push('/review')}
                                    className="group p-3 rounded-2xl bg-gradient-to-b from-violet-950/40 to-slate-950 border border-violet-500/30 hover:border-violet-400/70 transition-all text-left flex flex-col justify-between gap-2 cursor-pointer"
                                >
                                    <div className="w-8 h-8 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-400 group-hover:scale-110 transition-transform">
                                        <Brain className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <div className="text-xs font-extrabold text-white group-hover:text-violet-300">
                                            Skill Dojo
                                        </div>
                                        <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
                                            Weak-Concept Drills
                                        </div>
                                    </div>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* SPECIAL OPERATIONS RAID BANNER: AMAZON SDE 1 INTERN OA PREP */}
                <section className="rounded-3xl bg-gradient-to-r from-amber-950/40 via-[#0b1120] to-emerald-950/35 border border-amber-500/40 p-6 sm:p-7 shadow-[0_0_45px_rgba(245,158,11,0.1)] relative overflow-hidden">
                    <div className="pointer-events-none absolute top-0 right-0 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl -mr-28 -mt-28" />

                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                        <div className="space-y-2 max-w-2xl">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[11px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40 flex items-center gap-1.5">
                                    <Award className="w-3.5 h-3.5" /> Special Operations Campaign
                                </span>
                                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                    Amazon SDE 1 Intern • Virtual Assessment
                                </span>
                            </div>
                            <h2 className="text-xl sm:text-2xl font-black text-white">
                                Amazon SDE 1 Intern OA Raid Hub (C++17 &amp; Python 3)
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-300/90 leading-relaxed">
                                Conquer the <strong>56 Zero-to-Hero Basics</strong> (7 progressive stages with built-in Mini-Lessons), then defeat <strong>12 Authentic Amazon OA Boss Problems</strong>.
                            </p>
                        </div>

                        {/* Compact Dual Raid Modules */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 shrink-0">
                            {/* Phase 1 Module */}
                            <div className="bg-slate-950/85 border border-emerald-500/35 rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 min-w-[185px]">
                                <div>
                                    <div className="flex items-center justify-between text-[11px] font-bold text-emerald-400 mb-1">
                                        <span className="flex items-center gap-1">
                                            <Layers className="w-3.5 h-3.5" /> Phase 1: Basics
                                        </span>
                                        <span className="font-mono">{amzBasicsDone}/{amzBasics.length}</span>
                                    </div>
                                    <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                                        <div
                                            className="bg-emerald-400 h-full rounded-full"
                                            style={{ width: `${Math.max((amzBasicsDone / Math.max(amzBasics.length, 1)) * 100, 3)}%` }}
                                        />
                                    </div>
                                </div>
                                <button
                                    onClick={() => nextAmzBasic && router.push(`/problems/${nextAmzBasic.id}`)}
                                    className="w-full py-2 bg-emerald-600/90 hover:bg-emerald-500 text-white rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                >
                                    <Play className="w-3 h-3 fill-current" /> Practice Basics
                                </button>
                            </div>

                            {/* Phase 2 Module */}
                            <div className="bg-slate-950/85 border border-amber-500/35 rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 min-w-[185px]">
                                <div>
                                    <div className="flex items-center justify-between text-[11px] font-bold text-amber-400 mb-1">
                                        <span className="flex items-center gap-1">
                                            <Flame className="w-3.5 h-3.5" /> Phase 2: OA Bosses
                                        </span>
                                        <span className="font-mono">{amzChallengesDone}/{amzChallenges.length}</span>
                                    </div>
                                    <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                                        <div
                                            className="bg-amber-400 h-full rounded-full"
                                            style={{ width: `${Math.max((amzChallengesDone / Math.max(amzChallenges.length, 1)) * 100, 3)}%` }}
                                        />
                                    </div>
                                </div>
                                <button
                                    onClick={() => nextAmzChallenge && router.push(`/problems/${nextAmzChallenge.id}`)}
                                    className="w-full py-2 bg-amber-600/90 hover:bg-amber-500 text-white rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                >
                                    <Zap className="w-3 h-3" /> Fight OA Boss
                                </button>
                            </div>

                            {/* Full Raid Hub Button */}
                            <button
                                onClick={() => router.push('/interview-prep')}
                                className="px-5 py-3.5 bg-gradient-to-br from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black rounded-2xl transition-all shadow-[0_0_25px_rgba(245,158,11,0.3)] flex flex-col items-center justify-center gap-1 text-xs cursor-pointer"
                            >
                                <span className="uppercase tracking-wider text-[10px] opacity-80">Full Briefing</span>
                                <span className="flex items-center gap-1 text-sm">
                                    Open Raid Hub <ArrowRight className="w-4 h-4" />
                                </span>
                            </button>
                        </div>
                    </div>
                </section>

                {/* COMMAND DECK VIEW SWITCHER TABS */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/90 pb-4">
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            onClick={() => setActiveDashboardTab('campaign')}
                            className={`px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold transition-all flex items-center gap-2 cursor-pointer ${
                                activeDashboardTab === 'campaign'
                                    ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-[0_0_20px_rgba(6,182,212,0.35)]'
                                    : 'bg-slate-900/80 text-slate-400 hover:text-white border border-slate-800'
                            }`}
                        >
                            <Compass className="w-4 h-4" />
                            <span>Campaign World Map</span>
                            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-black/30">
                                27 Levels
                            </span>
                        </button>

                        <button
                            onClick={() => setActiveDashboardTab('achievements')}
                            className={`px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold transition-all flex items-center gap-2 cursor-pointer ${
                                activeDashboardTab === 'achievements'
                                    ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow-[0_0_20px_rgba(245,158,11,0.35)]'
                                    : 'bg-slate-900/80 text-slate-400 hover:text-white border border-slate-800'
                            }`}
                        >
                            <Trophy className="w-4 h-4" />
                            <span>Trophies &amp; Skill Tree</span>
                            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-black/20">
                                {playerStats.unlockedAchievementsCount}/{playerStats.achievements.length}
                            </span>
                        </button>

                        <button
                            onClick={() => setActiveDashboardTab('telemetry')}
                            className={`px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold transition-all flex items-center gap-2 cursor-pointer ${
                                activeDashboardTab === 'telemetry'
                                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.35)]'
                                    : 'bg-slate-900/80 text-slate-400 hover:text-white border border-slate-800'
                            }`}
                        >
                            <Activity className="w-4 h-4" />
                            <span>Daily Activity Matrix</span>
                        </button>
                    </div>

                    {activeDashboardTab === 'campaign' && (
                        <button
                            onClick={jumpToActiveLevel}
                            className="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-cyan-950/60 hover:bg-cyan-900/70 text-cyan-300 border border-cyan-500/30 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                            <Target className="w-3.5 h-3.5" />
                            Jump to Active Level ({nextLevelObj ? `Lv ${nextLevelObj.number}` : 'Lv 1'})
                        </button>
                    )}
                </div>

                {/* ===================================================================== */}
                {/* TAB 1: PAGINATED CAMPAIGN WORLD MAP (5 ACTS • 27 LEVELS)              */}
                {/* ===================================================================== */}
                {activeDashboardTab === 'campaign' && (
                    <div className="space-y-6">
                        {/* World Act Selector Bar (5 Acts + All) */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                            <button
                                onClick={() => {
                                    setSelectedActId('all');
                                    setCurrentPage(1);
                                }}
                                className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                                    selectedActId === 'all'
                                        ? 'bg-gradient-to-br from-cyan-500/20 to-blue-600/10 border-cyan-400 text-white shadow-[0_0_20px_rgba(6,182,212,0.2)]'
                                        : 'bg-[#090e1c]/80 border-slate-800/90 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                                }`}
                            >
                                <div className="text-[10px] font-mono uppercase tracking-widest text-cyan-400 font-bold">
                                    FULL CAMPAIGN
                                </div>
                                <div className="text-sm font-black text-white mt-0.5">All 5 Acts</div>
                                <div className="text-[11px] text-slate-400 mt-1">Levels 1–27</div>
                            </button>

                            {CAMPAIGN_ACTS.map((act) => {
                                const actLevels = activeLevels.filter(
                                    l => l.number >= act.minLevel && l.number <= act.maxLevel
                                );
                                const actProblems = activeProblems.filter(p =>
                                    actLevels.some(l => l.id === p.levelId)
                                );
                                const actSolved = actProblems.filter(p =>
                                    progress.completedProblems.includes(p.id)
                                ).length;
                                const isSelected = selectedActId === act.id;

                                return (
                                    <button
                                        key={act.id}
                                        onClick={() => {
                                            setSelectedActId(act.id);
                                            setCurrentPage(1);
                                        }}
                                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                                            isSelected
                                                ? `bg-gradient-to-br ${act.bgAccent} ${act.borderAccent} text-white shadow-lg`
                                                : 'bg-[#090e1c]/80 border-slate-800/90 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className={`text-[10px] font-mono uppercase tracking-widest font-bold ${act.accent}`}>
                                                {act.codeName}
                                            </span>
                                            <span className="text-[10px] font-mono text-slate-400">
                                                Lv {act.minLevel}–{act.maxLevel}
                                            </span>
                                        </div>
                                        <div className="text-sm font-black text-white mt-0.5 truncate">
                                            {act.title}
                                        </div>
                                        <div className="w-full bg-slate-900 h-1 rounded-full overflow-hidden mt-2">
                                            <div
                                                className="bg-emerald-400 h-full rounded-full"
                                                style={{
                                                    width: `${(actSolved / Math.max(actProblems.length, 1)) * 100}%`
                                                }}
                                            />
                                        </div>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Search, Status Filter & Top Pagination Bar */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#090e1c]/90 border border-slate-800/90 rounded-2xl p-4">
                            {/* Search Input + Status Filter Pills */}
                            <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
                                <div className="relative flex-1 max-w-sm">
                                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => {
                                            setSearchQuery(e.target.value);
                                            setCurrentPage(1);
                                        }}
                                        placeholder="Search levels, quests, or concepts..."
                                        className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-500/60 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none transition-colors"
                                    />
                                </div>

                                <div className="flex items-center gap-1.5 flex-wrap">
                                    {(['all', 'unlocked', 'completed', 'locked'] as const).map((st) => (
                                        <button
                                            key={st}
                                            onClick={() => {
                                                setStatusFilter(st);
                                                setCurrentPage(1);
                                            }}
                                            className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-colors cursor-pointer ${
                                                statusFilter === st
                                                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                                                    : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                                            }`}
                                        >
                                            {st === 'unlocked' ? 'In Progress' : st}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Top Pagination Controls */}
                            <div className="flex items-center justify-between sm:justify-end gap-3">
                                <span className="text-xs font-mono text-slate-400">
                                    Page <strong className="text-white">{currentPage}</strong> of{' '}
                                    <strong className="text-white">{totalPages}</strong> ({filteredLevels.length} Levels)
                                </span>
                                <div className="flex items-center gap-1">
                                    <button
                                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                        disabled={currentPage <= 1}
                                        className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                                        title="Previous Page"
                                    >
                                        <ChevronLeft className="w-4 h-4" />
                                    </button>
                                    {Array.from({ length: totalPages }, (_, i) => i + 1).map(pageNum => (
                                        <button
                                            key={pageNum}
                                            onClick={() => setCurrentPage(pageNum)}
                                            className={`w-8 h-8 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer ${
                                                currentPage === pageNum
                                                    ? 'bg-cyan-500 text-slate-950 shadow-[0_0_12px_rgba(6,182,212,0.4)]'
                                                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                                            }`}
                                        >
                                            {pageNum}
                                        </button>
                                    ))}
                                    <button
                                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                        disabled={currentPage >= totalPages}
                                        className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                                        title="Next Page"
                                    >
                                        <ChevronRight className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* PAGINATED LEVEL CARDS (5 PER PAGE) */}
                        {paginatedLevels.length === 0 ? (
                            <div className="rounded-3xl bg-[#090e1c]/80 border border-slate-800 p-12 text-center space-y-3">
                                <Compass className="w-10 h-10 text-slate-500 mx-auto" />
                                <h3 className="text-lg font-bold text-slate-300">
                                    No Campaign Sectors Match Your Filter
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Try clearing your search query or switching the Act / Status filter back to All.
                                </p>
                                <button
                                    onClick={() => {
                                        setSelectedActId('all');
                                        setStatusFilter('all');
                                        setSearchQuery('');
                                        setCurrentPage(1);
                                    }}
                                    className="px-4 py-2 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-xs font-bold cursor-pointer"
                                >
                                    Reset Filters
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {paginatedLevels.map((level) => {
                                    const unlocked = isLevelUnlocked(level.id);
                                    const levelProblems = activeProblems.filter(p => p.levelId === level.id);
                                    const completedInLevel = levelProblems.filter(p =>
                                        progress.completedProblems.includes(p.id)
                                    ).length;
                                    const isCompleted =
                                        levelProblems.length > 0 && completedInLevel === levelProblems.length;
                                    const isExpanded = expandedLevelId === level.id;
                                    const act = getActForLevelNumber(level.number);
                                    const levelTotalXP = levelProblems.reduce((sum, p) => sum + getProblemXP(p), 0);

                                    return (
                                        <div
                                            key={level.id}
                                            className={`rounded-3xl border transition-all overflow-hidden ${
                                                !unlocked
                                                    ? 'bg-[#070b14]/60 border-slate-800/70 opacity-65'
                                                    : isCompleted
                                                    ? 'bg-gradient-to-r from-emerald-950/25 via-[#09121e] to-emerald-950/15 border-emerald-500/40 shadow-[0_0_25px_rgba(16,185,129,0.08)]'
                                                    : 'bg-[#090f1e]/95 border-slate-800 hover:border-cyan-500/40 shadow-xl'
                                            }`}
                                        >
                                            <div className="p-6">
                                                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                                                    {/* Left Sector Info */}
                                                    <div className="flex items-start gap-4 flex-1">
                                                        {/* Sector Number Emblem */}
                                                        <div
                                                            className={`w-14 h-14 rounded-2xl border flex flex-col items-center justify-center shrink-0 ${
                                                                !unlocked
                                                                    ? 'bg-slate-900 border-slate-800 text-slate-500'
                                                                    : isCompleted
                                                                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.25)]'
                                                                    : 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300 shadow-[0_0_15px_rgba(6,182,212,0.2)]'
                                                            }`}
                                                        >
                                                            <span className="text-[10px] font-mono uppercase tracking-tighter opacity-75">
                                                                SECTOR
                                                            </span>
                                                            <span className="text-xl font-black leading-none mt-0.5">
                                                                {String(level.number).padStart(2, '0')}
                                                            </span>
                                                        </div>

                                                        <div className="space-y-2 flex-1">
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <span className={`text-[10px] font-mono uppercase tracking-widest font-extrabold px-2.5 py-0.5 rounded-md bg-slate-900 border border-slate-800 ${act.accent}`}>
                                                                    {act.codeName} • {act.title}
                                                                </span>
                                                                <span className="text-[11px] font-mono text-amber-300 bg-amber-500/10 px-2.5 py-0.5 rounded-md border border-amber-500/20">
                                                                    +{levelTotalXP} XP Pool
                                                                </span>
                                                                {isCompleted && (
                                                                    <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-md border border-emerald-500/30">
                                                                        <CheckCircle2 className="w-3.5 h-3.5" /> SECTOR CONQUERED
                                                                    </span>
                                                                )}
                                                                {!unlocked && (
                                                                    <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 bg-slate-900 px-2.5 py-0.5 rounded-md border border-slate-800">
                                                                        <Lock className="w-3.5 h-3.5" /> Locked (Clear 70% of Lv {level.number - 1})
                                                                    </span>
                                                                )}
                                                            </div>

                                                            <h3 className="text-xl font-black text-white">
                                                                {level.title}
                                                            </h3>
                                                            <p className="text-xs sm:text-sm text-slate-400 max-w-2xl">
                                                                {level.description}
                                                            </p>

                                                            {/* Concept Pills */}
                                                            <div className="flex flex-wrap gap-1.5 pt-1">
                                                                {level.whatYouWillLearn.slice(0, 5).map(skill => (
                                                                    <span
                                                                        key={skill}
                                                                        className="text-[11px] bg-slate-950/90 text-slate-300 px-2.5 py-0.5 rounded-md border border-slate-800/90"
                                                                    >
                                                                        {skill}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Right Progress Nodes & Actions */}
                                                    <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end justify-between gap-4 shrink-0">
                                                        {/* 10-Quest Mini Segment Bar */}
                                                        <div className="space-y-1.5 min-w-[200px]">
                                                            <div className="flex items-center justify-between text-xs">
                                                                <span className="text-slate-400 font-medium">Quest Completion</span>
                                                                <span className="font-mono font-bold text-emerald-400">
                                                                    {completedInLevel} / {levelProblems.length}
                                                                </span>
                                                            </div>
                                                            <div className="grid grid-cols-10 gap-1">
                                                                {levelProblems.map((prob, idx) => {
                                                                    const done = progress.completedProblems.includes(prob.id);
                                                                    return (
                                                                        <div
                                                                            key={prob.id}
                                                                            title={`Q${idx + 1}: ${prob.title}`}
                                                                            className={`h-2 rounded-xs ${
                                                                                done
                                                                                    ? 'bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.5)]'
                                                                                    : unlocked
                                                                                    ? 'bg-slate-800'
                                                                                    : 'bg-slate-900'
                                                                            }`}
                                                                        />
                                                                    );
                                                                })}
                                                            </div>
                                                        </div>

                                                        {/* Action Buttons */}
                                                        {unlocked && (
                                                            <div className="flex items-center gap-2.5">
                                                                <button
                                                                    onClick={() =>
                                                                        setExpandedLevelId(isExpanded ? null : level.id)
                                                                    }
                                                                    className="px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700/80 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                                                                >
                                                                    <span>
                                                                        {isExpanded ? 'Hide Quests' : `Inspect ${levelProblems.length} Quests`}
                                                                    </span>
                                                                    {isExpanded ? (
                                                                        <ChevronUp className="w-3.5 h-3.5" />
                                                                    ) : (
                                                                        <ChevronDown className="w-3.5 h-3.5" />
                                                                    )}
                                                                </button>

                                                                <button
                                                                    onClick={() => {
                                                                        const firstUncompleted = levelProblems.find(
                                                                            p => !progress.completedProblems.includes(p.id)
                                                                        );
                                                                        const target = firstUncompleted || levelProblems[0];
                                                                        if (target) router.push(`/problems/${target.id}`);
                                                                    }}
                                                                    className={`px-5 py-2.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer ${
                                                                        isCompleted
                                                                            ? 'bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40'
                                                                            : 'bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 shadow-[0_0_20px_rgba(6,182,212,0.3)]'
                                                                    }`}
                                                                >
                                                                    <Play className="w-3.5 h-3.5 fill-current" />
                                                                    <span>{isCompleted ? 'Replay Sector' : completedInLevel > 0 ? 'Continue' : 'Start Sector'}</span>
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* EXPANDABLE 10-QUEST DRAWER */}
                                            {unlocked && isExpanded && (
                                                <div className="bg-[#060913]/95 border-t border-slate-800/90 p-5 sm:p-6">
                                                    <div className="flex items-center justify-between mb-4">
                                                        <span className="text-xs font-mono uppercase tracking-widest text-cyan-400 font-bold">
                                                            Sector {level.number} Mission Nodes ({completedInLevel}/{levelProblems.length} Cleared)
                                                        </span>
                                                        <span className="text-xs text-slate-400">
                                                            Click any quest node to deploy directly into the battle arena
                                                        </span>
                                                    </div>
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                                                        {levelProblems.map((prob, idx) => {
                                                            const isProbSolved = progress.completedProblems.includes(prob.id);
                                                            const xp = getProblemXP(prob);
                                                            return (
                                                                <button
                                                                    key={prob.id}
                                                                    onClick={() => router.push(`/problems/${prob.id}`)}
                                                                    className={`group p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between gap-3 cursor-pointer ${
                                                                        isProbSolved
                                                                            ? 'bg-emerald-950/20 border-emerald-500/35 hover:border-emerald-400'
                                                                            : 'bg-slate-900/70 border-slate-800 hover:border-cyan-500/50 hover:bg-slate-900'
                                                                    }`}
                                                                >
                                                                    <div>
                                                                        <div className="flex items-center justify-between gap-1 mb-1.5">
                                                                            <span className="text-[10px] font-mono font-bold text-slate-400">
                                                                                QUEST {idx + 1}
                                                                            </span>
                                                                            {isProbSolved ? (
                                                                                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                                                            ) : (
                                                                                <span className="text-[10px] font-mono text-amber-300">
                                                                                    +{xp} XP
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                        <div className="text-xs font-extrabold text-white group-hover:text-cyan-300 line-clamp-2 leading-snug">
                                                                            {prob.title}
                                                                        </div>
                                                                    </div>

                                                                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                                                                        <span
                                                                            className={`text-[10px] font-bold uppercase ${
                                                                                prob.difficulty === 'beginner' || prob.difficulty === 'easy'
                                                                                    ? 'text-emerald-400'
                                                                                    : prob.difficulty === 'medium'
                                                                                    ? 'text-amber-400'
                                                                                    : 'text-rose-400'
                                                                            }`}
                                                                        >
                                                                            {prob.difficulty}
                                                                        </span>
                                                                        <span className="text-[10px] font-bold text-cyan-400 group-hover:translate-x-0.5 transition-transform flex items-center gap-0.5">
                                                                            {isProbSolved ? 'Review' : 'Deploy'}
                                                                            <ArrowRight className="w-3 h-3" />
                                                                        </span>
                                                                    </div>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {/* Bottom Pagination Footer */}
                        {totalPages > 1 && (
                            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-[#090e1c]/90 border border-slate-800/90 rounded-2xl p-4">
                                <div className="text-xs text-slate-400">
                                    Showing Sectors{' '}
                                    <strong className="text-white">{startIndex + 1}</strong>–
                                    <strong className="text-white">
                                        {Math.min(startIndex + LEVELS_PER_PAGE, filteredLevels.length)}
                                    </strong>{' '}
                                    of <strong className="text-white">{filteredLevels.length}</strong>
                                </div>

                                <div className="flex items-center gap-1.5">
                                    <button
                                        onClick={() => {
                                            setCurrentPage(p => Math.max(1, p - 1));
                                            window.scrollTo({ top: 420, behavior: 'smooth' });
                                        }}
                                        disabled={currentPage <= 1}
                                        className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-300 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
                                    >
                                        <ChevronLeft className="w-4 h-4" /> Prev Page
                                    </button>

                                    {Array.from({ length: totalPages }, (_, i) => i + 1).map(pageNum => (
                                        <button
                                            key={pageNum}
                                            onClick={() => {
                                                setCurrentPage(pageNum);
                                                window.scrollTo({ top: 420, behavior: 'smooth' });
                                            }}
                                            className={`w-9 h-9 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer ${
                                                currentPage === pageNum
                                                    ? 'bg-cyan-500 text-slate-950 shadow-[0_0_15px_rgba(6,182,212,0.4)]'
                                                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                                            }`}
                                        >
                                            {pageNum}
                                        </button>
                                    ))}

                                    <button
                                        onClick={() => {
                                            setCurrentPage(p => Math.min(totalPages, p + 1));
                                            window.scrollTo({ top: 420, behavior: 'smooth' });
                                        }}
                                        disabled={currentPage >= totalPages}
                                        className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-300 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
                                    >
                                        Next Page <ChevronRight className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* ===================================================================== */}
                {/* TAB 2: TROPHIES & SKILL MATRIX                                        */}
                {/* ===================================================================== */}
                {activeDashboardTab === 'achievements' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        {/* Left 7 Cols: RPG Achievements / Trophies Grid */}
                        <div className="lg:col-span-7 bg-[#090e1c]/90 border border-slate-800 rounded-3xl p-6 space-y-6">
                            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                                <div>
                                    <div className="text-xs font-mono uppercase tracking-widest text-amber-400 font-bold">
                                        HALL OF HONORS
                                    </div>
                                    <h2 className="text-2xl font-black text-white flex items-center gap-2 mt-0.5">
                                        <Trophy className="w-6 h-6 text-amber-400" />
                                        Operative Achievements
                                    </h2>
                                </div>
                                <span className="text-xs font-mono bg-amber-500/15 text-amber-300 px-3 py-1.5 rounded-xl border border-amber-500/30 font-bold">
                                    {playerStats.unlockedAchievementsCount} / {playerStats.achievements.length} Unlocked
                                </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {playerStats.achievements.map((ach) => (
                                    <div
                                        key={ach.id}
                                        className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                                            ach.unlocked
                                                ? 'bg-gradient-to-br from-amber-950/30 via-slate-900 to-emerald-950/20 border-amber-500/40 shadow-[0_0_20px_rgba(245,158,11,0.1)]'
                                                : 'bg-slate-950/60 border-slate-800/80 opacity-65'
                                        }`}
                                    >
                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between">
                                                <span
                                                    className={`text-[10px] font-mono uppercase tracking-widest px-2 py-0.5 rounded font-bold ${
                                                        ach.rarity === 'legendary'
                                                            ? 'bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30'
                                                            : ach.rarity === 'epic'
                                                            ? 'bg-violet-500/20 text-violet-300 border border-violet-500/30'
                                                            : ach.rarity === 'rare'
                                                            ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                                                            : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                                    }`}
                                                >
                                                    {ach.rarity}
                                                </span>
                                                <span className="text-xs font-mono font-bold text-amber-400">
                                                    +{ach.xpReward} XP
                                                </span>
                                            </div>
                                            <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                                                {ach.unlocked ? (
                                                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                                                ) : (
                                                    <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                                                )}
                                                <span>{ach.title}</span>
                                            </h3>
                                            <p className="text-xs text-slate-400 leading-relaxed">
                                                {ach.description}
                                            </p>
                                        </div>

                                        <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
                                            <div className="flex justify-between text-[11px] font-mono">
                                                <span className="text-slate-400">{ach.progressLabel}</span>
                                                <span className={ach.unlocked ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                                                    {ach.progressPct}%
                                                </span>
                                            </div>
                                            <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full ${
                                                        ach.unlocked ? 'bg-amber-400' : 'bg-cyan-500'
                                                    }`}
                                                    style={{ width: `${Math.max(ach.progressPct, 4)}%` }}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Right 5 Cols: Concept Mastery Radar & Weak Concept Alerts */}
                        <div className="lg:col-span-5 space-y-6">
                            {/* Concept Mastery */}
                            <div className="bg-[#090e1c]/90 border border-slate-800 rounded-3xl p-6 space-y-5">
                                <div className="border-b border-slate-800 pb-4">
                                    <div className="text-xs font-mono uppercase tracking-widest text-violet-400 font-bold">
                                        NEURAL TELEMETRY
                                    </div>
                                    <h2 className="text-2xl font-black text-white flex items-center gap-2 mt-0.5">
                                        <Brain className="w-6 h-6 text-violet-400" />
                                        Concept Mastery ({language === 'cpp' ? 'C++' : 'Python'})
                                    </h2>
                                </div>

                                {allMasteredConcepts.length === 0 ? (
                                    <div className="text-slate-500 text-sm italic py-6 text-center">
                                        Complete quests in this language track to populate your Neural Concept Matrix.
                                    </div>
                                ) : (
                                    <div className="space-y-3.5 max-h-[360px] overflow-y-auto pr-1">
                                        {allMasteredConcepts.slice(0, 12).map(([concept, score]) => (
                                            <div key={concept} className="bg-slate-950/70 p-3 rounded-xl border border-slate-800/80">
                                                <div className="flex justify-between text-xs font-bold mb-1.5">
                                                    <span className="text-slate-200 capitalize">#{concept}</span>
                                                    <span
                                                        className={`font-mono ${
                                                            score >= 80
                                                                ? 'text-emerald-400'
                                                                : score >= 50
                                                                ? 'text-amber-400'
                                                                : 'text-rose-400'
                                                        }`}
                                                    >
                                                        {score}% Mastery
                                                    </span>
                                                </div>
                                                <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden">
                                                    <div
                                                        className={`h-full rounded-full ${
                                                            score >= 80
                                                                ? 'bg-emerald-500'
                                                                : score >= 50
                                                                ? 'bg-amber-500'
                                                                : 'bg-rose-500'
                                                        }`}
                                                        style={{ width: `${Math.max(score, 5)}%` }}
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Recommended Review Alert */}
                            {weakConcepts.length > 0 && (
                                <div className="bg-amber-950/25 border border-amber-500/40 rounded-3xl p-6 space-y-4">
                                    <h3 className="text-lg font-black flex items-center gap-2 text-amber-400">
                                        <AlertCircle className="w-5 h-5" />
                                        Recommended Skill Calibration
                                    </h3>
                                    <p className="text-xs text-amber-200/80 leading-relaxed">
                                        Our telemetry detected lower mastery in these concepts. Enter the Skill Dojo for targeted reinforcement:
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                        {weakConcepts.map(c => (
                                            <span
                                                key={c}
                                                className="bg-amber-900/40 text-amber-300 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border border-amber-700/50"
                                            >
                                                {c}
                                            </span>
                                        ))}
                                    </div>
                                    <button
                                        onClick={() => router.push('/review')}
                                        className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl font-black text-xs transition-colors cursor-pointer"
                                    >
                                        Launch Targeted Dojo Session
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* ===================================================================== */}
                {/* TAB 3: DAILY ACTIVITY MATRIX (GITHUB HEATMAP)                         */}
                {/* ===================================================================== */}
                {activeDashboardTab === 'telemetry' && (
                    <div className="space-y-6">
                        <ActivityHeatmap currentLanguage={language} />
                    </div>
                )}
            </main>
        </div>
    );
}

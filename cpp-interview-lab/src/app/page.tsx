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
    Clock,
    Zap,
    Terminal,
    Award,
    Layers,
    Flame,
    ChevronLeft,
    ChevronRight,
    ChevronDown,
    ChevronUp,
    Search,
    Compass,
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

    // Zen Navigation & Pagination States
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

    const filteredLevels = useMemo(() => {
        if (!progress) return activeLevels;
        return activeLevels.filter((level) => {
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

            if (statusFilter === 'unlocked' && (!unlocked || isCompleted)) return false;
            if (statusFilter === 'completed' && !isCompleted) return false;
            if (statusFilter === 'locked' && unlocked) return false;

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

    // Automatically open the page containing the user's current active level
    useEffect(() => {
        if (!progress || hasAutoPositionedPage || activeLevels.length === 0) return;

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

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(1);
        }
    }, [totalPages, currentPage]);

    if (!isClient || !progress) {
        return (
            <div className="min-h-screen bg-zen-canvas text-zinc-300 flex items-center justify-center p-8">
                <div className="text-sm font-mono tracking-wider text-zinc-400">
                    Loading path...
                </div>
            </div>
        );
    }

    const playerStats = calculatePlayerStats(language);

    const totalProblems = activeProblems.length;
    const curriculumCompletedCount = activeProblems.filter(p => progress.completedProblems.includes(p.id)).length;
    const completionPercentage = totalProblems > 0 ? Math.round((curriculumCompletedCount / totalProblems) * 100) : 0;

    // Find exact next problem in the path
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
    const nextStepIndexInLevel = nextProblemObj
        ? nextLevelProblems.findIndex(p => p.id === nextProblemObj.id) + 1
        : 1;

    const weakConcepts = getWeakConcepts(language).slice(0, 4);
    const allMasteredConcepts = Object.entries(progress.mastery).sort((a, b) => b[1] - a[1]);

    // Amazon SDE 1 Intern Prep stats
    const amzBasics = getAmazonPrepProblems(language, 'basics');
    const amzChallenges = getAmazonPrepProblems(language, 'challenges');
    const amzBasicsDone = amzBasics.filter(p => progress.completedProblems.includes(p.id)).length;
    const amzChallengesDone = amzChallenges.filter(p => progress.completedProblems.includes(p.id)).length;
    const nextAmzBasic = amzBasics.find(p => !progress.completedProblems.includes(p.id)) || amzBasics[0];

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
        <div className="min-h-screen bg-zen-canvas text-zinc-100 font-sans selection:bg-emerald-500/20 selection:text-emerald-200">
            {/* Single-Row Zen Header — Strictly No Button Wrapping or Overflow */}
            <header className="sticky top-0 z-40 backdrop-blur-md bg-[#090a0d]/85 border-b border-zinc-800/80">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 flex-nowrap">
                    {/* Left: Brand & Primary Section Links */}
                    <div className="flex items-center gap-6 min-w-0">
                        <div
                            onClick={() => setActiveDashboardTab('campaign')}
                            className="flex items-center gap-2.5 cursor-pointer shrink-0"
                        >
                            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
                                <Compass className="w-4 h-4 text-emerald-400" />
                            </div>
                            <span className="text-base font-semibold tracking-tight text-zinc-100">
                                Interview Lab
                            </span>
                        </div>

                        {/* Quiet In-Header Navigation Tabs */}
                        <nav className="hidden md:flex items-center gap-1">
                            <button
                                onClick={() => setActiveDashboardTab('campaign')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                                    activeDashboardTab === 'campaign'
                                        ? 'bg-zinc-800/90 text-zinc-100'
                                        : 'text-zinc-400 hover:text-zinc-200'
                                }`}
                            >
                                Curriculum Path
                            </button>
                            <button
                                onClick={() => router.push('/interview-prep')}
                                className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer flex items-center gap-1.5"
                            >
                                <span>Amazon Prep</span>
                                <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.2 rounded">
                                    {amzBasicsDone + amzChallengesDone}/68
                                </span>
                            </button>
                            <button
                                onClick={() => setActiveDashboardTab('achievements')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                                    activeDashboardTab === 'achievements'
                                        ? 'bg-zinc-800/90 text-zinc-100'
                                        : 'text-zinc-400 hover:text-zinc-200'
                                }`}
                            >
                                Mastery &amp; Milestones
                            </button>
                            <button
                                onClick={() => setActiveDashboardTab('telemetry')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                                    activeDashboardTab === 'telemetry'
                                        ? 'bg-zinc-800/90 text-zinc-100'
                                        : 'text-zinc-400 hover:text-zinc-200'
                                }`}
                            >
                                Activity
                            </button>
                        </nav>
                    </div>

                    {/* Right: Compact, Non-Wrapping Status & Controls */}
                    <div className="flex items-center gap-2.5 shrink-0 flex-nowrap">
                        {/* Language Toggle */}
                        <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-0.5">
                            <button
                                onClick={() => handleLanguageSwitch('cpp')}
                                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                                    language === 'cpp'
                                        ? 'bg-zinc-800 text-zinc-100 shadow-xs'
                                        : 'text-zinc-400 hover:text-zinc-200'
                                }`}
                            >
                                C++
                            </button>
                            <button
                                onClick={() => handleLanguageSwitch('python')}
                                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                                    language === 'python'
                                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                        : 'text-zinc-400 hover:text-zinc-200'
                                }`}
                            >
                                Python
                            </button>
                        </div>

                        {/* Compact Level & XP Pill */}
                        <button
                            onClick={() => setActiveDashboardTab('achievements')}
                            className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-900/90 border border-zinc-800 hover:border-zinc-700 text-xs transition-colors cursor-pointer shrink-0"
                            title="View Mastery & Milestones"
                        >
                            <span className="font-mono font-semibold text-emerald-400">
                                Lv.{playerStats.playerLevel}
                            </span>
                            <span className="text-zinc-600">•</span>
                            <span className="text-zinc-300 font-medium">{playerStats.rank.title}</span>
                            <span className="text-zinc-500 font-mono text-[11px] hidden lg:inline">
                                ({curriculumCompletedCount}/{totalProblems})
                            </span>
                        </button>

                        {/* Streak Indicator */}
                        <button
                            onClick={() => setActiveDashboardTab('telemetry')}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900/90 border border-zinc-800 hover:border-zinc-700 text-xs font-medium text-zinc-300 cursor-pointer shrink-0"
                            title="Daily Coding Streak"
                        >
                            <Flame className={`w-3.5 h-3.5 ${playerStats.currentStreak > 0 ? 'text-amber-400 fill-amber-400' : 'text-zinc-500'}`} />
                            <span className="font-mono">{playerStats.currentStreak}d</span>
                        </button>

                        {/* Compact Safeguard Modal Button */}
                        <ProgressSafeguardModal variant="badge" />
                    </div>
                </div>
            </header>

            <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
                {/* ===================================================================== */}
                {/* HERO FOCUS SECTION: DESIGNED FOR CALM FORWARD MOMENTUM                */}
                {/* ===================================================================== */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* Primary Focus Card: Current Step on Your Path (8 cols) */}
                    <div className="lg:col-span-8 rounded-2xl bg-[#101218] border border-zinc-800/90 p-6 sm:p-8 flex flex-col justify-between gap-6 relative overflow-hidden">
                        <div className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
                                    <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                                    <span>Current Focus</span>
                                    {nextLevelObj && (
                                        <>
                                            <span className="text-zinc-600">•</span>
                                            <span className="text-zinc-400">
                                                {nextLevelAct.codeName}: {nextLevelAct.title}
                                            </span>
                                            <span className="text-zinc-600">•</span>
                                            <span className="text-zinc-400">
                                                Level {nextLevelObj.number} (Step {nextStepIndexInLevel} of {nextLevelProblems.length})
                                            </span>
                                        </>
                                    )}
                                </div>
                                {nextProblemObj && (
                                    <span className="text-xs font-mono text-zinc-400 bg-zinc-900 px-2.5 py-0.5 rounded-md border border-zinc-800">
                                        +{getProblemXP(nextProblemObj)} XP
                                    </span>
                                )}
                            </div>

                            {nextProblemObj && nextLevelObj ? (
                                <div className="space-y-2.5">
                                    <h1 className="text-2xl sm:text-3xl font-bold text-zinc-100 tracking-tight">
                                        {nextProblemObj.title}
                                    </h1>
                                    <p className="text-sm text-zinc-400 leading-relaxed max-w-2xl line-clamp-2">
                                        {nextLevelObj.title} — {nextLevelObj.description}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                        <span className="text-[11px] font-medium uppercase tracking-wider px-2 py-0.5 rounded bg-zinc-800/90 text-zinc-300 border border-zinc-700/60">
                                            {nextProblemObj.difficulty}
                                        </span>
                                        {nextProblemObj.concepts.slice(0, 4).map(c => (
                                            <span
                                                key={c}
                                                className="text-xs text-zinc-400 bg-zinc-900/80 px-2.5 py-0.5 rounded border border-zinc-800/80"
                                            >
                                                {c}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <div className="py-4">
                                    <h2 className="text-xl font-bold text-emerald-400">
                                        Path Complete
                                    </h2>
                                    <p className="text-sm text-zinc-400 mt-1">
                                        You have solved all 270 problems in this track.
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* 10-Stone Stepping Path & Forward Action */}
                        {nextProblemObj && nextLevelObj && (
                            <div className="pt-5 border-t border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                                <div className="space-y-2 flex-1 max-w-md">
                                    <div className="flex items-center justify-between text-xs text-zinc-400">
                                        <span>Level {nextLevelObj.number} Progress</span>
                                        <span className="font-mono text-zinc-300">
                                            {nextLevelSolvedCount} / {nextLevelProblems.length} completed
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-10 gap-1.5">
                                        {nextLevelProblems.map((prob, idx) => {
                                            const isDone = progress.completedProblems.includes(prob.id);
                                            const isCurrent = prob.id === nextProblemObj.id;
                                            return (
                                                <button
                                                    key={prob.id}
                                                    onClick={() => router.push(`/problems/${prob.id}`)}
                                                    title={`Step ${idx + 1}: ${prob.title}`}
                                                    className={`h-2 rounded-full transition-all cursor-pointer ${
                                                        isDone
                                                            ? 'bg-emerald-500/80 hover:bg-emerald-400'
                                                            : isCurrent
                                                            ? 'bg-zinc-100 ring-2 ring-emerald-500/40'
                                                            : 'bg-zinc-800 hover:bg-zinc-700'
                                                    }`}
                                                />
                                            );
                                        })}
                                    </div>
                                </div>

                                <button
                                    onClick={() => router.push(`/problems/${nextProblemObj.id}`)}
                                    className="px-6 py-3 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold rounded-xl transition-all flex items-center justify-center gap-2 text-sm cursor-pointer shrink-0"
                                >
                                    <span>Continue Path</span>
                                    <ArrowRight className="w-4 h-4" />
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Right Companion Card: Quiet Mastery & Focused Modes (4 cols) */}
                    <div className="lg:col-span-4 rounded-2xl bg-[#101218] border border-zinc-800/90 p-6 flex flex-col justify-between gap-5">
                        {/* Player Rank & Thin XP Bar */}
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <div>
                                    <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                                        {playerStats.rank.tierName}
                                    </div>
                                    <div className="text-lg font-bold text-zinc-100 flex items-center gap-2 mt-0.5">
                                        <span>Level {playerStats.playerLevel}</span>
                                        <span className="text-zinc-600">•</span>
                                        <span className="text-emerald-400">{playerStats.rank.title}</span>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="text-xs font-mono font-semibold text-zinc-200">
                                        {playerStats.trackXP.toLocaleString()} XP
                                    </div>
                                    <div className="text-[11px] text-zinc-500">
                                        {completionPercentage}% of track
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <div className="w-full bg-zinc-900 h-1.5 rounded-full overflow-hidden">
                                    <div
                                        className="bg-emerald-500/80 h-full rounded-full transition-all duration-500"
                                        style={{ width: `${Math.max(playerStats.levelProgressPct, 4)}%` }}
                                    />
                                </div>
                                <div className="flex justify-between text-[11px] text-zinc-500 font-mono">
                                    <span>{curriculumCompletedCount} / {totalProblems} solved</span>
                                    <span>{playerStats.nextLevelXP - playerStats.currentLevelXP} XP to Lv.{playerStats.playerLevel + 1}</span>
                                </div>
                            </div>
                        </div>

                        {/* Cohesive Monochrome Practice Modes List */}
                        <div className="space-y-1.5 pt-3 border-t border-zinc-800/80">
                            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 mb-2">
                                Focused Modes
                            </div>

                            <button
                                onClick={() => router.push('/interview-prep')}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900/70 hover:bg-zinc-800/80 border border-zinc-800/80 flex items-center justify-between text-left transition-colors cursor-pointer group"
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <Award className="w-4 h-4 text-emerald-400 shrink-0" />
                                    <div className="truncate">
                                        <div className="text-xs font-semibold text-zinc-200 group-hover:text-white">
                                            Amazon SDE 1 Intern Prep
                                        </div>
                                        <div className="text-[11px] text-zinc-500">
                                            56 Basics &amp; 12 OA Challenges ({amzBasicsDone + amzChallengesDone}/68)
                                        </div>
                                    </div>
                                </div>
                                <ArrowRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-zinc-300 shrink-0" />
                            </button>

                            <div className="grid grid-cols-3 gap-1.5 pt-1">
                                <button
                                    onClick={() => router.push('/interview')}
                                    className="p-2.5 rounded-xl bg-zinc-900/50 hover:bg-zinc-800/80 border border-zinc-800/70 text-left transition-colors cursor-pointer group"
                                >
                                    <Clock className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-400 mb-1" />
                                    <div className="text-xs font-medium text-zinc-200">Mock OA</div>
                                    <div className="text-[10px] text-zinc-500">30m Timer</div>
                                </button>

                                <button
                                    onClick={() => router.push('/last-minute')}
                                    className="p-2.5 rounded-xl bg-zinc-900/50 hover:bg-zinc-800/80 border border-zinc-800/70 text-left transition-colors cursor-pointer group"
                                >
                                    <BookOpen className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-400 mb-1" />
                                    <div className="text-xs font-medium text-zinc-200">Notes</div>
                                    <div className="text-[10px] text-zinc-500">Cheat Sheet</div>
                                </button>

                                <button
                                    onClick={() => router.push('/review')}
                                    className="p-2.5 rounded-xl bg-zinc-900/50 hover:bg-zinc-800/80 border border-zinc-800/70 text-left transition-colors cursor-pointer group"
                                >
                                    <Brain className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-400 mb-1" />
                                    <div className="text-xs font-medium text-zinc-200">Review</div>
                                    <div className="text-[10px] text-zinc-500">Weak Areas</div>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Mobile Navigation Tabs (shown on small screens) */}
                <div className="flex md:hidden items-center gap-2 border-b border-zinc-800 pb-3 overflow-x-auto">
                    <button
                        onClick={() => setActiveDashboardTab('campaign')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-medium shrink-0 ${
                            activeDashboardTab === 'campaign' ? 'bg-zinc-800 text-white' : 'text-zinc-400'
                        }`}
                    >
                        Curriculum Path
                    </button>
                    <button
                        onClick={() => router.push('/interview-prep')}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-zinc-400 shrink-0"
                    >
                        Amazon Prep
                    </button>
                    <button
                        onClick={() => setActiveDashboardTab('achievements')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-medium shrink-0 ${
                            activeDashboardTab === 'achievements' ? 'bg-zinc-800 text-white' : 'text-zinc-400'
                        }`}
                    >
                        Milestones
                    </button>
                    <button
                        onClick={() => setActiveDashboardTab('telemetry')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-medium shrink-0 ${
                            activeDashboardTab === 'telemetry' ? 'bg-zinc-800 text-white' : 'text-zinc-400'
                        }`}
                    >
                        Activity
                    </button>
                </div>

                {/* ===================================================================== */}
                {/* TAB 1: PAGINATED CURRICULUM PATH (5 LEVELS PER PAGE)                  */}
                {/* ===================================================================== */}
                {activeDashboardTab === 'campaign' && (
                    <section className="space-y-5">
                        {/* Section Header + Chapter Filter Pills */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800/80 pb-4">
                            <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                    onClick={() => {
                                        setSelectedActId('all');
                                        setCurrentPage(1);
                                    }}
                                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                                        selectedActId === 'all'
                                            ? 'bg-zinc-100 text-zinc-950 font-semibold'
                                            : 'bg-zinc-900/80 text-zinc-400 hover:text-zinc-200 border border-zinc-800/80'
                                    }`}
                                >
                                    All Chapters (27)
                                </button>

                                {CAMPAIGN_ACTS.map((act) => {
                                    const isSelected = selectedActId === act.id;
                                    return (
                                        <button
                                            key={act.id}
                                            onClick={() => {
                                                setSelectedActId(act.id);
                                                setCurrentPage(1);
                                            }}
                                            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                                                isSelected
                                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold'
                                                    : 'bg-zinc-900/80 text-zinc-400 hover:text-zinc-200 border border-zinc-800/80'
                                            }`}
                                        >
                                            {act.codeName}: {act.title}
                                        </button>
                                    );
                                })}
                            </div>

                            <button
                                onClick={jumpToActiveLevel}
                                className="self-start md:self-auto text-xs text-emerald-400 hover:text-emerald-300 font-medium flex items-center gap-1.5 cursor-pointer shrink-0"
                            >
                                <Target className="w-3.5 h-3.5" />
                                <span>Jump to Current Level (Lv.{nextLevelObj ? nextLevelObj.number : 1})</span>
                            </button>
                        </div>

                        {/* Search, Status Filter & Top Page Controls */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2 flex-1">
                                <div className="relative w-full sm:w-64">
                                    <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => {
                                            setSearchQuery(e.target.value);
                                            setCurrentPage(1);
                                        }}
                                        placeholder="Filter levels or concepts..."
                                        className="w-full bg-[#101218] border border-zinc-800 focus:border-zinc-600 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-200 placeholder-zinc-500 outline-none"
                                    />
                                </div>

                                <div className="flex items-center gap-1">
                                    {(['all', 'unlocked', 'completed', 'locked'] as const).map((st) => (
                                        <button
                                            key={st}
                                            onClick={() => {
                                                setStatusFilter(st);
                                                setCurrentPage(1);
                                            }}
                                            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                                                statusFilter === st
                                                    ? 'bg-zinc-800 text-zinc-100'
                                                    : 'text-zinc-500 hover:text-zinc-300'
                                            }`}
                                        >
                                            {st === 'unlocked' ? 'In Progress' : st}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Compact Page Switcher */}
                            <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-xs text-zinc-500 mr-1 font-mono">
                                    Page {currentPage} of {totalPages}
                                </span>
                                <button
                                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                    disabled={currentPage <= 1}
                                    className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                                >
                                    <ChevronLeft className="w-3.5 h-3.5" />
                                </button>
                                {Array.from({ length: totalPages }, (_, i) => i + 1).map(pageNum => (
                                    <button
                                        key={pageNum}
                                        onClick={() => setCurrentPage(pageNum)}
                                        className={`w-7 h-7 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                                            currentPage === pageNum
                                                ? 'bg-zinc-100 text-zinc-950 font-semibold'
                                                : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                                        }`}
                                    >
                                        {pageNum}
                                    </button>
                                ))}
                                <button
                                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                    disabled={currentPage >= totalPages}
                                    className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                                >
                                    <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>

                        {/* Paginated 5 Level Rows */}
                        {paginatedLevels.length === 0 ? (
                            <div className="rounded-2xl bg-[#101218] border border-zinc-800/80 p-12 text-center space-y-2">
                                <div className="text-sm font-medium text-zinc-300">No levels match your filter</div>
                                <button
                                    onClick={() => {
                                        setSelectedActId('all');
                                        setStatusFilter('all');
                                        setSearchQuery('');
                                        setCurrentPage(1);
                                    }}
                                    className="text-xs text-emerald-400 hover:underline cursor-pointer"
                                >
                                    Reset filters
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {paginatedLevels.map((level) => {
                                    const unlocked = isLevelUnlocked(level.id);
                                    const levelProblems = activeProblems.filter(p => p.levelId === level.id);
                                    const completedInLevel = levelProblems.filter(p =>
                                        progress.completedProblems.includes(p.id)
                                    ).length;
                                    const isCompleted =
                                        levelProblems.length > 0 && completedInLevel === levelProblems.length;
                                    const isCurrentLevel = nextLevelObj?.id === level.id;
                                    const isExpanded = expandedLevelId === level.id;
                                    const act = getActForLevelNumber(level.number);

                                    return (
                                        <div
                                            key={level.id}
                                            className={`rounded-2xl border transition-all overflow-hidden ${
                                                !unlocked
                                                    ? 'bg-[#0c0d12]/50 border-zinc-900 opacity-55'
                                                    : isCurrentLevel
                                                    ? 'bg-[#11141c] border-emerald-500/35'
                                                    : 'bg-[#101218] border-zinc-800/85 hover:border-zinc-700'
                                            }`}
                                        >
                                            <div className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
                                                {/* Left Level Details */}
                                                <div className="flex items-start gap-4 flex-1 min-w-0">
                                                    <div
                                                        className={`w-11 h-11 rounded-xl border flex items-center justify-center font-mono text-sm font-semibold shrink-0 ${
                                                            !unlocked
                                                                ? 'bg-zinc-900/60 border-zinc-800 text-zinc-600'
                                                                : isCompleted
                                                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                                                                : isCurrentLevel
                                                                ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                                                                : 'bg-zinc-900 border-zinc-800 text-zinc-300'
                                                        }`}
                                                    >
                                                        {isCompleted ? (
                                                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                                        ) : !unlocked ? (
                                                            <Lock className="w-3.5 h-3.5 text-zinc-600" />
                                                        ) : (
                                                            String(level.number).padStart(2, '0')
                                                        )}
                                                    </div>

                                                    <div className="space-y-1.5 flex-1 min-w-0">
                                                        <div className="flex flex-wrap items-center gap-2 text-xs">
                                                            <span className="font-mono text-zinc-500">
                                                                Level {level.number} • {act.codeName}: {act.title}
                                                            </span>
                                                            {isCurrentLevel && !isCompleted && (
                                                                <span className="text-[11px] font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.2 rounded border border-emerald-500/20">
                                                                    Current
                                                                </span>
                                                            )}
                                                        </div>

                                                        <h3 className="text-base sm:text-lg font-semibold text-zinc-100 truncate">
                                                            {level.title}
                                                        </h3>
                                                        <p className="text-xs text-zinc-400 line-clamp-1">
                                                            {level.description}
                                                        </p>
                                                    </div>
                                                </div>

                                                {/* Right 10-Stone Mini Bar & Action Buttons */}
                                                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between md:justify-end gap-4 shrink-0">
                                                    <div className="w-36 space-y-1.5">
                                                        <div className="flex justify-between text-[11px] font-mono">
                                                            <span className="text-zinc-500">Steps</span>
                                                            <span className={completedInLevel > 0 ? 'text-emerald-400' : 'text-zinc-500'}>
                                                                {completedInLevel}/{levelProblems.length}
                                                            </span>
                                                        </div>
                                                        <div className="grid grid-cols-10 gap-1">
                                                            {levelProblems.map((prob) => {
                                                                const done = progress.completedProblems.includes(prob.id);
                                                                return (
                                                                    <div
                                                                        key={prob.id}
                                                                        className={`h-1.5 rounded-full ${
                                                                            done
                                                                                ? 'bg-emerald-500/80'
                                                                                : 'bg-zinc-800'
                                                                        }`}
                                                                    />
                                                                );
                                                            })}
                                                        </div>
                                                    </div>

                                                    {unlocked ? (
                                                        <div className="flex items-center gap-2">
                                                            <button
                                                                onClick={() =>
                                                                    setExpandedLevelId(isExpanded ? null : level.id)
                                                                }
                                                                className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer"
                                                            >
                                                                <span>{isExpanded ? 'Hide' : 'Steps'}</span>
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
                                                                className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                                                                    isCompleted
                                                                        ? 'bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800'
                                                                        : isCurrentLevel
                                                                        ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
                                                                        : 'bg-zinc-100 hover:bg-white text-zinc-950'
                                                                }`}
                                                            >
                                                                <span>
                                                                    {isCompleted
                                                                        ? 'Review'
                                                                        : completedInLevel > 0
                                                                        ? 'Continue'
                                                                        : 'Start'}
                                                                </span>
                                                                <ArrowRight className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs text-zinc-600 font-mono px-2">
                                                            Locked
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Expandable 10-Step Drawer */}
                                            {unlocked && isExpanded && (
                                                <div className="bg-[#0b0d12] border-t border-zinc-800/80 p-5">
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                                                        {levelProblems.map((prob, idx) => {
                                                            const isProbSolved = progress.completedProblems.includes(prob.id);
                                                            const isNextUp = prob.id === nextProblemObj?.id;
                                                            return (
                                                                <button
                                                                    key={prob.id}
                                                                    onClick={() => router.push(`/problems/${prob.id}`)}
                                                                    className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between gap-2.5 cursor-pointer group ${
                                                                        isProbSolved
                                                                            ? 'bg-emerald-950/15 border-emerald-500/25 hover:border-emerald-500/40'
                                                                            : isNextUp
                                                                            ? 'bg-zinc-900 border-zinc-600'
                                                                            : 'bg-zinc-900/40 border-zinc-800/80 hover:border-zinc-700'
                                                                    }`}
                                                                >
                                                                    <div>
                                                                        <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500 mb-1">
                                                                            <span>Step {idx + 1}</span>
                                                                            {isProbSolved ? (
                                                                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                                                                            ) : (
                                                                                <span>+{getProblemXP(prob)} XP</span>
                                                                            )}
                                                                        </div>
                                                                        <div className="text-xs font-medium text-zinc-200 group-hover:text-white line-clamp-2">
                                                                            {prob.title}
                                                                        </div>
                                                                    </div>
                                                                    <div className="flex items-center justify-between text-[10px] text-zinc-500 pt-1.5 border-t border-zinc-800/60">
                                                                        <span className="capitalize">{prob.difficulty}</span>
                                                                        <span className="text-zinc-400 group-hover:text-emerald-400">
                                                                            {isProbSolved ? 'Solved' : 'Open →'}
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
                            <div className="flex items-center justify-between pt-2">
                                <span className="text-xs text-zinc-500">
                                    Showing Levels {startIndex + 1}–{Math.min(startIndex + LEVELS_PER_PAGE, filteredLevels.length)} of {filteredLevels.length}
                                </span>
                                <div className="flex items-center gap-1.5">
                                    <button
                                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                        disabled={currentPage <= 1}
                                        className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 hover:text-white disabled:opacity-30 cursor-pointer"
                                    >
                                        Previous
                                    </button>
                                    <button
                                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                        disabled={currentPage >= totalPages}
                                        className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 hover:text-white disabled:opacity-30 cursor-pointer"
                                    >
                                        Next
                                    </button>
                                </div>
                            </div>
                        )}
                    </section>
                )}

                {/* ===================================================================== */}
                {/* TAB 2: MASTERY & MILESTONES                                           */}
                {/* ===================================================================== */}
                {activeDashboardTab === 'achievements' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        <div className="lg:col-span-7 bg-[#101218] border border-zinc-800/90 rounded-2xl p-6 space-y-5">
                            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                                <div>
                                    <h2 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
                                        <Trophy className="w-4 h-4 text-emerald-400" />
                                        Milestones
                                    </h2>
                                    <p className="text-xs text-zinc-500 mt-0.5">
                                        Earned through consistent practice and chapter completion
                                    </p>
                                </div>
                                <span className="text-xs font-mono text-zinc-400">
                                    {playerStats.unlockedAchievementsCount} / {playerStats.achievements.length} Unlocked
                                </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {playerStats.achievements.map((ach) => (
                                    <div
                                        key={ach.id}
                                        className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                                            ach.unlocked
                                                ? 'bg-emerald-950/15 border-emerald-500/30'
                                                : 'bg-zinc-900/40 border-zinc-800/80 opacity-60'
                                        }`}
                                    >
                                        <div>
                                            <div className="flex items-center justify-between text-xs mb-1">
                                                <span className="font-semibold text-zinc-200 flex items-center gap-1.5">
                                                    {ach.unlocked ? (
                                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                                                    ) : (
                                                        <Lock className="w-3.5 h-3.5 text-zinc-600" />
                                                    )}
                                                    {ach.title}
                                                </span>
                                                <span className="font-mono text-[11px] text-zinc-400">
                                                    +{ach.xpReward} XP
                                                </span>
                                            </div>
                                            <p className="text-xs text-zinc-400 leading-relaxed">
                                                {ach.description}
                                            </p>
                                        </div>
                                        <div className="space-y-1">
                                            <div className="flex justify-between text-[10px] font-mono text-zinc-500">
                                                <span>{ach.progressLabel}</span>
                                                <span>{ach.progressPct}%</span>
                                            </div>
                                            <div className="w-full bg-zinc-900 h-1 rounded-full overflow-hidden">
                                                <div
                                                    className="bg-emerald-500/80 h-full rounded-full"
                                                    style={{ width: `${Math.max(ach.progressPct, 4)}%` }}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="lg:col-span-5 space-y-5">
                            <div className="bg-[#101218] border border-zinc-800/90 rounded-2xl p-6 space-y-4">
                                <h2 className="text-lg font-bold text-zinc-100 flex items-center gap-2 border-b border-zinc-800 pb-3">
                                    <Brain className="w-4 h-4 text-emerald-400" />
                                    Concept Mastery
                                </h2>

                                {allMasteredConcepts.length === 0 ? (
                                    <div className="text-zinc-500 text-xs py-6 text-center">
                                        Solve problems to build your concept mastery profile.
                                    </div>
                                ) : (
                                    <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
                                        {allMasteredConcepts.slice(0, 10).map(([concept, score]) => (
                                            <div key={concept} className="space-y-1">
                                                <div className="flex justify-between text-xs">
                                                    <span className="text-zinc-300 capitalize">{concept}</span>
                                                    <span className="font-mono text-zinc-400">{score}%</span>
                                                </div>
                                                <div className="w-full bg-zinc-900 rounded-full h-1.5 overflow-hidden">
                                                    <div
                                                        className="bg-emerald-500/80 h-full rounded-full"
                                                        style={{ width: `${Math.max(score, 5)}%` }}
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {weakConcepts.length > 0 && (
                                <div className="bg-[#101218] border border-zinc-800/90 rounded-2xl p-6 space-y-3">
                                    <h3 className="text-sm font-semibold text-zinc-200 flex items-center gap-2">
                                        <AlertCircle className="w-4 h-4 text-amber-400" />
                                        Recommended Practice
                                    </h3>
                                    <div className="flex flex-wrap gap-1.5">
                                        {weakConcepts.map(c => (
                                            <span
                                                key={c}
                                                className="bg-zinc-900 text-zinc-300 px-2.5 py-1 rounded-md text-xs border border-zinc-800"
                                            >
                                                {c}
                                            </span>
                                        ))}
                                    </div>
                                    <button
                                        onClick={() => router.push('/review')}
                                        className="w-full py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 rounded-xl font-medium text-xs transition-colors cursor-pointer"
                                    >
                                        Start Review Session
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* ===================================================================== */}
                {/* TAB 3: DAILY ACTIVITY & SAFE TRACK RESET                              */}
                {/* ===================================================================== */}
                {activeDashboardTab === 'telemetry' && (
                    <div className="space-y-6">
                        <ActivityHeatmap currentLanguage={language} />

                        <div className="rounded-2xl bg-[#101218] border border-zinc-800/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                                <div className="text-xs font-semibold text-zinc-300">
                                    Track Management ({language === 'cpp' ? 'C++' : 'Python 3'})
                                </div>
                                <p className="text-xs text-zinc-500 mt-0.5">
                                    Your progress is automatically backed up to disk. Use Backup &amp; Restore in the top bar to export JSON snapshots.
                                </p>
                            </div>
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
                                className="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-red-950/40 text-zinc-400 hover:text-red-300 border border-zinc-800 hover:border-red-900/50 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                            >
                                <RotateCcw className="w-3.5 h-3.5" />
                                Reset {language === 'cpp' ? 'C++' : 'Python'} Track
                            </button>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}

"use client";

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
    getProgress,
    getGlobalLanguage,
    setGlobalLanguage,
    restoreProgressFromServer
} from '@/lib/progress';
import {
    getAmazonPrepProblems,
    amazonPatternPrimers,
    amazonBasicsSpecs,
    amazonBasicsStages,
    amazonChallengesSpecs
} from '@/data/interviewPrep';
import { UserProgress } from '@/data/types';
import { calculatePlayerStats, getProblemXP } from '@/lib/gamification';
import { ProgressSafeguardModal } from '@/components/ProgressSafeguardModal';
import {
    ArrowLeft,
    ArrowRight,
    Award,
    BookOpen,
    BrainCircuit,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock,
    Code2,
    Cpu,
    Crown,
    Flame,
    Layers,
    Play,
    Search,
    ShieldAlert,
    Sparkles,
    Swords,
    Target,
    Terminal,
    Trophy,
    Zap
} from 'lucide-react';

type ActiveSection = 'basics' | 'challenges' | 'primers' | 'blueprint';

export default function InterviewPreparationPage() {
    const router = useRouter();
    const [language, setLanguage] = useState<'cpp' | 'python'>('cpp');
    const [progress, setProgress] = useState<UserProgress | null>(null);
    const [isClient, setIsClient] = useState(false);

    // Focused tabbed navigation + Stage Pagination for the 56 Basics (8 quests per stage page)
    const [activeSection, setActiveSection] = useState<ActiveSection>('basics');
    const [currentStagePage, setCurrentStagePage] = useState<number>(1); // 1..7 (7 stages, 8 problems each)
    const [statusFilter, setStatusFilter] = useState<'all' | 'unsolved' | 'solved'>('all');
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [hasAutoPositionedStage, setHasAutoPositionedStage] = useState<boolean>(false);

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
            const lang = getGlobalLanguage();
            setLanguage(lang);
            setProgress(getProgress(lang));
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
        setHasAutoPositionedStage(false);
    };

    const basicsProblems = useMemo(() => getAmazonPrepProblems(language, 'basics'), [language]);
    const challengeProblems = useMemo(() => getAmazonPrepProblems(language, 'challenges'), [language]);

    // Auto-select the first incomplete stage page on initial load
    useEffect(() => {
        if (!progress || hasAutoPositionedStage || basicsProblems.length === 0) return;
        let firstIncompleteStage = 1;
        for (const stage of amazonBasicsStages) {
            const stageProbs = basicsProblems.filter((_, idx) => amazonBasicsSpecs[idx]?.stageNum === stage.stageNum);
            const allDone = stageProbs.every(p => progress.completedProblems.includes(p.id));
            if (!allDone) {
                firstIncompleteStage = stage.stageNum;
                break;
            }
        }
        setCurrentStagePage(firstIncompleteStage);
        setHasAutoPositionedStage(true);
    }, [progress, basicsProblems, hasAutoPositionedStage]);

    if (!isClient || !progress) {
        return (
            <div className="min-h-screen bg-cyber-grid text-white flex items-center justify-center p-8">
                <div className="text-sm font-mono uppercase tracking-widest text-amber-400 animate-pulse">
                    Loading Special Operations Raid Hub...
                </div>
            </div>
        );
    }

    const playerStats = calculatePlayerStats(language);
    const allAmzProblems = [...basicsProblems, ...challengeProblems];

    const completedBasics = basicsProblems.filter(p => progress.completedProblems.includes(p.id)).length;
    const completedChallenges = challengeProblems.filter(p => progress.completedProblems.includes(p.id)).length;
    const totalCompleted = completedBasics + completedChallenges;
    const totalProblems = allAmzProblems.length;
    const completionPct = totalProblems > 0 ? Math.round((totalCompleted / totalProblems) * 100) : 0;

    const nextBasic = basicsProblems.find(p => !progress.completedProblems.includes(p.id)) || basicsProblems[0];
    const nextChallenge = challengeProblems.find(p => !progress.completedProblems.includes(p.id)) || challengeProblems[0];

    const startRandomAmazonMock = () => {
        const idx = Math.floor(Math.random() * challengeProblems.length);
        const target = challengeProblems[idx];
        if (target) {
            router.push(`/interview/workspace?problemId=${target.id}`);
        }
    };

    const currentStageMeta =
        amazonBasicsStages.find(s => s.stageNum === currentStagePage) || amazonBasicsStages[0];

    const currentStageItems = basicsProblems
        .map((prob, index) => ({ prob, spec: amazonBasicsSpecs[index], stepNumber: index + 1 }))
        .filter(item => {
            if (searchQuery.trim() === '') {
                if (item.spec?.stageNum !== currentStagePage) return false;
            } else {
                const q = searchQuery.toLowerCase();
                const match =
                    item.prob.title.toLowerCase().includes(q) ||
                    (item.spec?.pattern || '').toLowerCase().includes(q) ||
                    (item.spec?.amazonContext || '').toLowerCase().includes(q) ||
                    item.prob.concepts.some(c => c.toLowerCase().includes(q));
                if (!match) return false;
            }

            const isSolved = progress.completedProblems.includes(item.prob.id);
            if (statusFilter === 'solved' && !isSolved) return false;
            if (statusFilter === 'unsolved' && isSolved) return false;
            return true;
        });

    const stageTotalProblems = basicsProblems.filter(
        (_, idx) => amazonBasicsSpecs[idx]?.stageNum === currentStagePage
    );
    const stageSolvedCount = stageTotalProblems.filter(p =>
        progress.completedProblems.includes(p.id)
    ).length;

    return (
        <div className="min-h-screen bg-cyber-grid text-slate-100 font-sans">
            {/* Sticky Tactical Raid Header */}
            <header className="sticky top-0 z-40 backdrop-blur-xl bg-[#060a14]/85 border-b border-slate-800/80 shadow-[0_8px_32px_rgba(0,0,0,0.4)]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                        <button
                            onClick={() => router.push('/')}
                            className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 transition-colors cursor-pointer"
                            title="Return to Main Command Center"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </button>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-lg sm:text-2xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-orange-400 to-emerald-300">
                                    AMAZON SDE 1 INTERN RAID HUB
                                </span>
                                <span className="hidden md:inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                    <Award className="w-3 h-3" /> VIRTUAL ASSESSMENT
                                </span>
                            </div>
                            <p className="text-xs text-slate-400 hidden sm:block">
                                56 Paginated Zero-to-Hero Basics (7 Stages) + 12 Real Amazon OA Boss Challenges
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2.5 sm:gap-3">
                        {/* Segmented Class Switcher */}
                        <div className="flex items-center bg-[#0b101e] border border-slate-800 rounded-xl p-1">
                            <button
                                onClick={() => handleLanguageSwitch('cpp')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer ${
                                    language === 'cpp'
                                        ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-[0_0_12px_rgba(6,182,212,0.4)]'
                                        : 'text-slate-400 hover:text-white'
                                }`}
                            >
                                <Cpu className="w-3.5 h-3.5" /> C++17
                            </button>
                            <button
                                onClick={() => handleLanguageSwitch('python')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer ${
                                    language === 'python'
                                        ? 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-[0_0_12px_rgba(16,185,129,0.4)]'
                                        : 'text-slate-400 hover:text-white'
                                }`}
                            >
                                <Terminal className="w-3.5 h-3.5" /> Python 3
                            </button>
                        </div>

                        {/* Player Level & Raid Progress Pill */}
                        <div className="hidden lg:flex items-center gap-2.5 bg-amber-950/30 border border-amber-500/30 text-amber-300 px-3.5 py-1.5 rounded-xl text-xs font-bold">
                            <Crown className="w-4 h-4 text-amber-400" />
                            <span>LVL {playerStats.playerLevel}</span>
                            <span className="text-slate-600">•</span>
                            <span className="font-mono">{totalCompleted}/{totalProblems} Raid Quests ({completionPct}%)</span>
                        </div>

                        <ProgressSafeguardModal />
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
                {/* 3 Tactical Raid Campaign Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    {/* Phase 1 Card */}
                    <div
                        onClick={() => setActiveSection('basics')}
                        className={`rounded-3xl p-6 border transition-all flex flex-col justify-between gap-4 cursor-pointer ${
                            activeSection === 'basics'
                                ? 'bg-gradient-to-br from-emerald-950/50 via-[#0a1322] to-slate-950 border-emerald-400/60 shadow-[0_0_30px_rgba(16,185,129,0.15)]'
                                : 'bg-[#090e1c]/85 border-slate-800 hover:border-emerald-500/40'
                        }`}
                    >
                        <div>
                            <div className="flex items-center justify-between mb-3">
                                <span className="text-[11px] font-black uppercase tracking-wider text-emerald-300 bg-emerald-500/15 px-2.5 py-1 rounded-lg border border-emerald-500/30">
                                    Phase 1 • 7 Stages
                                </span>
                                <span className="text-xs font-mono font-bold text-emerald-400">
                                    {completedBasics} / {basicsProblems.length} Cleared
                                </span>
                            </div>
                            <h2 className="text-xl font-black text-white mb-1.5 flex items-center gap-2">
                                <Layers className="w-5 h-5 text-emerald-400" />
                                56 Zero-to-Hero Basics
                            </h2>
                            <p className="text-xs text-slate-400 leading-relaxed">
                                Paginated into 7 progressive stages (8 quests per stage) with side-by-side C++17 &amp; Python 3 Mini-Lessons.
                            </p>
                        </div>
                        <div className="space-y-3">
                            <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden border border-slate-800">
                                <div
                                    className="bg-emerald-400 h-full rounded-full transition-all"
                                    style={{ width: `${Math.max((completedBasics / Math.max(basicsProblems.length, 1)) * 100, 3)}%` }}
                                />
                            </div>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    if (nextBasic) router.push(`/problems/${nextBasic.id}`);
                                }}
                                className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition-all shadow-[0_0_15px_rgba(16,185,129,0.3)] cursor-pointer"
                            >
                                <Play className="w-3.5 h-3.5 fill-current" />
                                {completedBasics === 0
                                    ? 'Deploy Phase 1 (Step 1)'
                                    : completedBasics === basicsProblems.length
                                    ? 'Replay 56 Basics'
                                    : `Resume: ${nextBasic.title.split(':')[0]}`}
                            </button>
                        </div>
                    </div>

                    {/* Phase 2 Card */}
                    <div
                        onClick={() => setActiveSection('challenges')}
                        className={`rounded-3xl p-6 border transition-all flex flex-col justify-between gap-4 cursor-pointer ${
                            activeSection === 'challenges'
                                ? 'bg-gradient-to-br from-amber-950/50 via-[#0a1322] to-slate-950 border-amber-400/60 shadow-[0_0_30px_rgba(245,158,11,0.15)]'
                                : 'bg-[#090e1c]/85 border-slate-800 hover:border-amber-500/40'
                        }`}
                    >
                        <div>
                            <div className="flex items-center justify-between mb-3">
                                <span className="text-[11px] font-black uppercase tracking-wider text-amber-300 bg-amber-500/15 px-2.5 py-1 rounded-lg border border-amber-500/30">
                                    Phase 2 • 12 Bosses
                                </span>
                                <span className="text-xs font-mono font-bold text-amber-400">
                                    {completedChallenges} / {challengeProblems.length} Defeated
                                </span>
                            </div>
                            <h2 className="text-xl font-black text-white mb-1.5 flex items-center gap-2">
                                <Flame className="w-5 h-5 text-amber-400" />
                                Challenging Amazon OA
                            </h2>
                            <p className="text-xs text-slate-400 leading-relaxed">
                                12 authentic Medium &amp; Hard Amazon SDE 1 Intern OA Boss problems (+600 XP each).
                            </p>
                        </div>
                        <div className="space-y-3">
                            <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden border border-slate-800">
                                <div
                                    className="bg-amber-400 h-full rounded-full transition-all"
                                    style={{ width: `${Math.max((completedChallenges / Math.max(challengeProblems.length, 1)) * 100, 3)}%` }}
                                />
                            </div>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    if (nextChallenge) router.push(`/problems/${nextChallenge.id}`);
                                }}
                                className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition-all shadow-[0_0_15px_rgba(245,158,11,0.3)] cursor-pointer"
                            >
                                <Swords className="w-3.5 h-3.5" />
                                {completedChallenges === 0
                                    ? 'Fight First OA Boss'
                                    : completedChallenges === challengeProblems.length
                                    ? 'Replay OA Bosses'
                                    : `Fight: ${nextChallenge.title.split(':')[0]}`}
                            </button>
                        </div>
                    </div>

                    {/* Phase 3 Timed OA Simulator */}
                    <div className="rounded-3xl p-6 bg-gradient-to-br from-rose-950/40 via-[#0a1322] to-slate-950 border border-rose-500/35 flex flex-col justify-between gap-4">
                        <div>
                            <div className="flex items-center justify-between mb-3">
                                <span className="text-[11px] font-black uppercase tracking-wider text-rose-300 bg-rose-500/15 px-2.5 py-1 rounded-lg border border-rose-500/30">
                                    Strict Combat Sim
                                </span>
                                <span className="text-xs font-mono text-rose-300 flex items-center gap-1 font-bold">
                                    <Clock className="w-3.5 h-3.5" /> 30:00 Timer
                                </span>
                            </div>
                            <h2 className="text-xl font-black text-white mb-1.5 flex items-center gap-2">
                                <ShieldAlert className="w-5 h-5 text-rose-400" />
                                Virtual OA Combat Mode
                            </h2>
                            <p className="text-xs text-slate-400 leading-relaxed">
                                Deploy into a random Amazon OA Boss Challenge under a strict 30-minute timer with hidden test cases masked and hints locked.
                            </p>
                        </div>
                        <button
                            onClick={startRandomAmazonMock}
                            className="w-full py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition-all shadow-[0_0_20px_rgba(244,63,94,0.3)] cursor-pointer"
                        >
                            <ShieldAlert className="w-3.5 h-3.5" />
                            Launch Random Timed OA ({language === 'python' ? 'Python 3' : 'C++17'})
                        </button>
                    </div>
                </div>

                {/* Focused Mode Switcher Tabs (No more giant 750-line wall of everything at once!) */}
                <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-4">
                    <button
                        onClick={() => setActiveSection('basics')}
                        className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold transition-all flex items-center gap-2 cursor-pointer ${
                            activeSection === 'basics'
                                ? 'bg-emerald-500 text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.35)]'
                                : 'bg-slate-900/90 text-slate-400 hover:text-white border border-slate-800'
                        }`}
                    >
                        <Layers className="w-4 h-4" />
                        <span>Phase 1: 56 Zero-to-Hero Basics</span>
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-black/20">
                            {completedBasics}/{basicsProblems.length}
                        </span>
                    </button>

                    <button
                        onClick={() => setActiveSection('challenges')}
                        className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold transition-all flex items-center gap-2 cursor-pointer ${
                            activeSection === 'challenges'
                                ? 'bg-amber-500 text-slate-950 shadow-[0_0_20px_rgba(245,158,11,0.35)]'
                                : 'bg-slate-900/90 text-slate-400 hover:text-white border border-slate-800'
                        }`}
                    >
                        <Flame className="w-4 h-4" />
                        <span>Phase 2: 12 OA Boss Challenges</span>
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-black/20">
                            {completedChallenges}/{challengeProblems.length}
                        </span>
                    </button>

                    <button
                        onClick={() => setActiveSection('primers')}
                        className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold transition-all flex items-center gap-2 cursor-pointer ${
                            activeSection === 'primers'
                                ? 'bg-cyan-500 text-slate-950 shadow-[0_0_20px_rgba(6,182,212,0.35)]'
                                : 'bg-slate-900/90 text-slate-400 hover:text-white border border-slate-800'
                        }`}
                    >
                        <Code2 className="w-4 h-4" />
                        <span>C++ &amp; Python Pattern Primers</span>
                    </button>

                    <button
                        onClick={() => setActiveSection('blueprint')}
                        className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold transition-all flex items-center gap-2 cursor-pointer ${
                            activeSection === 'blueprint'
                                ? 'bg-violet-500 text-white shadow-[0_0_20px_rgba(139,92,246,0.35)]'
                                : 'bg-slate-900/90 text-slate-400 hover:text-white border border-slate-800'
                        }`}
                    >
                        <BookOpen className="w-4 h-4" />
                        <span>OA Strategy &amp; Leadership Principles</span>
                    </button>
                </div>

                {/* ===================================================================== */}
                {/* TAB 1: PHASE 1 — PAGINATED 56 ZERO-TO-HERO BASICS (8 PER STAGE PAGE)  */}
                {/* ===================================================================== */}
                {activeSection === 'basics' && (
                    <section className="space-y-6">
                        {/* Stage Paginator Cards (7 Stages = Pages 1..7) */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                            {amazonBasicsStages.map((stage) => {
                                const stProbs = basicsProblems.filter(
                                    (_, idx) => amazonBasicsSpecs[idx]?.stageNum === stage.stageNum
                                );
                                const stSolved = stProbs.filter(p =>
                                    progress.completedProblems.includes(p.id)
                                ).length;
                                const isComplete = stProbs.length > 0 && stSolved === stProbs.length;
                                const isSelected = currentStagePage === stage.stageNum && searchQuery.trim() === '';

                                return (
                                    <button
                                        key={stage.stageNum}
                                        onClick={() => {
                                            setSearchQuery('');
                                            setCurrentStagePage(stage.stageNum);
                                        }}
                                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                                            isSelected
                                                ? 'bg-gradient-to-br from-emerald-500/25 to-teal-600/10 border-emerald-400 text-white shadow-[0_0_20px_rgba(16,185,129,0.2)]'
                                                : isComplete
                                                ? 'bg-emerald-950/20 border-emerald-500/30 text-slate-200 hover:border-emerald-400/50'
                                                : 'bg-[#090e1c]/90 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                                        }`}
                                    >
                                        <div>
                                            <div className="flex items-center justify-between">
                                                <span className="text-[10px] font-mono uppercase tracking-widest font-black text-emerald-400">
                                                    STAGE {stage.stageNum}
                                                </span>
                                                <span className="text-[10px] font-mono text-slate-400">
                                                    {stSolved}/{stage.count}
                                                </span>
                                            </div>
                                            <div className="text-xs font-extrabold text-white mt-1 line-clamp-1">
                                                {stage.title.replace(/^Stage \d+:\s*/, '')}
                                            </div>
                                        </div>
                                        <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden">
                                            <div
                                                className="bg-emerald-400 h-full rounded-full transition-all"
                                                style={{ width: `${(stSolved / Math.max(stage.count, 1)) * 100}%` }}
                                            />
                                        </div>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Search, Status Filter & Stage Page Navigation Bar */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#090e1c]/90 border border-slate-800 rounded-2xl p-4">
                            <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
                                <div className="relative flex-1 max-w-sm">
                                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Search all 56 basics by pattern or title..."
                                        className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500/60 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none"
                                    />
                                </div>

                                <div className="flex items-center gap-1.5">
                                    {(['all', 'unsolved', 'solved'] as const).map((st) => (
                                        <button
                                            key={st}
                                            onClick={() => setStatusFilter(st)}
                                            className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-colors cursor-pointer ${
                                                statusFilter === st
                                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                                    : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                                            }`}
                                        >
                                            {st}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Stage Page Prev/Next Controls */}
                            {searchQuery.trim() === '' && (
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-mono text-slate-400">
                                        Stage <strong className="text-white">{currentStagePage}</strong> of <strong className="text-white">7</strong>
                                    </span>
                                    <button
                                        onClick={() => setCurrentStagePage(p => Math.max(1, p - 1))}
                                        disabled={currentStagePage <= 1}
                                        className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-35 cursor-pointer"
                                    >
                                        <ChevronLeft className="w-4 h-4" />
                                    </button>
                                    <button
                                        onClick={() => setCurrentStagePage(p => Math.min(7, p + 1))}
                                        disabled={currentStagePage >= 7}
                                        className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-35 cursor-pointer"
                                    >
                                        <ChevronRight className="w-4 h-4" />
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Active Stage Banner */}
                        {searchQuery.trim() === '' && (
                            <div className="bg-gradient-to-r from-emerald-950/35 via-[#09121e] to-slate-950 border border-emerald-500/35 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div>
                                    <div className="text-xs font-mono uppercase tracking-widest text-emerald-400 font-bold">
                                        {currentStageMeta.range} • Progressive Building Blocks (+200 XP Each)
                                    </div>
                                    <h3 className="text-xl font-black text-white mt-0.5">
                                        {currentStageMeta.title}
                                    </h3>
                                </div>
                                <div className="flex items-center gap-3">
                                    <div className="w-32 bg-slate-900 h-2.5 rounded-full overflow-hidden border border-slate-800">
                                        <div
                                            className="bg-emerald-400 h-full rounded-full transition-all"
                                            style={{ width: `${(stageSolvedCount / Math.max(currentStageMeta.count, 1)) * 100}%` }}
                                        />
                                    </div>
                                    <span className="text-xs font-mono font-bold text-emerald-300">
                                        {stageSolvedCount} / {currentStageMeta.count} Cleared
                                    </span>
                                </div>
                            </div>
                        )}

                        {/* Paginated 8 Quest Cards Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {currentStageItems.map(({ prob, spec, stepNumber }) => {
                                const isSolved = progress.completedProblems.includes(prob.id);
                                const xp = getProblemXP(prob);

                                return (
                                    <div
                                        key={prob.id}
                                        className={`p-5 rounded-2xl border transition-all flex flex-col justify-between gap-4 ${
                                            isSolved
                                                ? 'bg-emerald-950/20 border-emerald-500/40'
                                                : 'bg-[#090e1c]/90 border-slate-800 hover:border-emerald-500/50'
                                        }`}
                                    >
                                        <div>
                                            <div className="flex items-center justify-between gap-2 mb-2.5">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[11px] font-mono font-black px-2 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-700">
                                                        STEP {stepNumber}
                                                    </span>
                                                    <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                                        {spec?.pattern || 'Core Pattern'}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-mono font-bold text-amber-300">
                                                        +{xp} XP
                                                    </span>
                                                    {isSolved && (
                                                        <span className="flex items-center gap-1 text-xs font-extrabold text-emerald-400">
                                                            <CheckCircle2 className="w-4 h-4" /> Cleared
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <h4 className="text-base font-black text-white mb-1">
                                                {prob.title}
                                            </h4>
                                            <p className="text-xs text-slate-400 mb-3 leading-relaxed">
                                                {spec?.amazonContext}
                                            </p>

                                            <div className="flex flex-wrap gap-1.5">
                                                {prob.concepts.map((c) => (
                                                    <span
                                                        key={c}
                                                        className="text-[11px] bg-slate-950 text-slate-400 px-2 py-0.5 rounded border border-slate-800"
                                                    >
                                                        #{c}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between pt-3 border-t border-slate-800/80">
                                            <span className="text-[11px] text-emerald-400/90 font-mono flex items-center gap-1">
                                                <Sparkles className="w-3 h-3" /> Includes C++ &amp; Python Mini-Lesson
                                            </span>
                                            <button
                                                onClick={() => router.push(`/problems/${prob.id}`)}
                                                className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer ${
                                                    isSolved
                                                        ? 'bg-slate-800 hover:bg-slate-700 text-emerald-300'
                                                        : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-[0_0_15px_rgba(16,185,129,0.25)]'
                                                }`}
                                            >
                                                {isSolved ? 'Review Quest' : `Deploy (${language === 'python' ? 'Python' : 'C++'})`}
                                                <ArrowRight className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Stage Bottom Pagination Bar */}
                        {searchQuery.trim() === '' && (
                            <div className="flex items-center justify-between bg-[#090e1c]/90 border border-slate-800 rounded-2xl p-4">
                                <button
                                    onClick={() => setCurrentStagePage(p => Math.max(1, p - 1))}
                                    disabled={currentStagePage <= 1}
                                    className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-300 hover:text-white disabled:opacity-35 flex items-center gap-1.5 cursor-pointer"
                                >
                                    <ChevronLeft className="w-4 h-4" /> Previous Stage
                                </button>

                                <div className="flex items-center gap-1.5">
                                    {amazonBasicsStages.map((s) => (
                                        <button
                                            key={s.stageNum}
                                            onClick={() => setCurrentStagePage(s.stageNum)}
                                            className={`w-8 h-8 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer ${
                                                currentStagePage === s.stageNum
                                                    ? 'bg-emerald-500 text-slate-950 shadow-[0_0_12px_rgba(16,185,129,0.4)]'
                                                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                                            }`}
                                        >
                                            {s.stageNum}
                                        </button>
                                    ))}
                                </div>

                                <button
                                    onClick={() => setCurrentStagePage(p => Math.min(7, p + 1))}
                                    disabled={currentStagePage >= 7}
                                    className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-300 hover:text-white disabled:opacity-35 flex items-center gap-1.5 cursor-pointer"
                                >
                                    Next Stage <ChevronRight className="w-4 h-4" />
                                </button>
                            </div>
                        )}
                    </section>
                )}

                {/* ===================================================================== */}
                {/* TAB 2: PHASE 2 — 12 CHALLENGING AMAZON OA BOSS PROBLEMS               */}
                {/* ===================================================================== */}
                {activeSection === 'challenges' && (
                    <section className="space-y-6">
                        <div className="bg-gradient-to-r from-amber-950/35 via-[#09121e] to-slate-950 border border-amber-500/40 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                                <div className="text-xs font-mono uppercase tracking-widest text-amber-400 font-bold">
                                    PHASE 2 • HIGH-FREQUENCY VIRTUAL ASSESSMENT BOSSES (+600 XP EACH)
                                </div>
                                <h2 className="text-2xl font-black text-white mt-0.5 flex items-center gap-2">
                                    <Flame className="w-6 h-6 text-amber-400" />
                                    12 Authentic Amazon SDE 1 Intern OA Challenges
                                </h2>
                            </div>
                            <span className="text-xs font-mono bg-amber-950/80 text-amber-300 px-3.5 py-2 rounded-xl border border-amber-500/40 font-bold">
                                {completedChallenges} / {challengeProblems.length} Bosses Defeated
                            </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {challengeProblems.map((prob, index) => {
                                const spec = amazonChallengesSpecs[index];
                                const isSolved = progress.completedProblems.includes(prob.id);
                                const xp = getProblemXP(prob);

                                return (
                                    <div
                                        key={prob.id}
                                        className={`p-5 rounded-2xl border transition-all flex flex-col justify-between gap-4 ${
                                            isSolved
                                                ? 'bg-emerald-950/20 border-emerald-500/40'
                                                : 'bg-[#090e1c]/90 border-slate-800 hover:border-amber-500/50'
                                        }`}
                                    >
                                        <div>
                                            <div className="flex items-center justify-between gap-2 mb-2.5">
                                                <div className="flex items-center gap-2">
                                                    <span
                                                        className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-md ${
                                                            prob.difficulty === 'hard'
                                                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                                                : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                                        }`}
                                                    >
                                                        {prob.difficulty} BOSS
                                                    </span>
                                                    <span className="text-[11px] font-bold text-cyan-300 bg-cyan-950/60 px-2.5 py-0.5 rounded-md border border-cyan-500/30">
                                                        {spec?.pattern}
                                                    </span>
                                                </div>

                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-mono font-bold text-amber-300">
                                                        +{xp} XP
                                                    </span>
                                                    {isSolved && (
                                                        <span className="flex items-center gap-1 text-xs font-extrabold text-emerald-400">
                                                            <CheckCircle2 className="w-4 h-4" /> Defeated
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <h3 className="text-base font-black text-white mb-1">
                                                {prob.title}
                                            </h3>
                                            <p className="text-xs text-slate-400 mb-3 leading-relaxed">
                                                {spec?.amazonContext}
                                            </p>

                                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 font-mono">
                                                <span className="bg-slate-950 px-2.5 py-0.5 rounded border border-slate-800">
                                                    Time: {prob.timeComplexity}
                                                </span>
                                                <span className="bg-slate-950 px-2.5 py-0.5 rounded border border-slate-800">
                                                    Space: {prob.spaceComplexity}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-800/80">
                                            <button
                                                onClick={() => router.push(`/interview/workspace?problemId=${prob.id}`)}
                                                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-950/50 hover:bg-rose-900/60 text-rose-300 border border-rose-500/30 transition-colors flex items-center gap-1.5 cursor-pointer"
                                            >
                                                <Clock className="w-3.5 h-3.5" /> 30m Timed Combat
                                            </button>

                                            <button
                                                onClick={() => router.push(`/problems/${prob.id}`)}
                                                className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer ${
                                                    isSolved
                                                        ? 'bg-slate-800 hover:bg-slate-700 text-emerald-300'
                                                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-[0_0_15px_rgba(245,158,11,0.3)]'
                                                }`}
                                            >
                                                {isSolved ? 'Review Boss' : `Fight Boss (${language === 'python' ? 'Python' : 'C++'})`}
                                                <ArrowRight className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* ===================================================================== */}
                {/* TAB 3: C++17 & PYTHON 3 CORE PATTERN PRIMERS                          */}
                {/* ===================================================================== */}
                {activeSection === 'primers' && (
                    <section className="space-y-6">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {amazonPatternPrimers.map((primer) => {
                                const basicProbId =
                                    language === 'python' ? `py-${primer.relatedBasicId}` : primer.relatedBasicId;
                                return (
                                    <div
                                        key={primer.id}
                                        className="bg-[#090e1c]/90 border border-slate-800 rounded-3xl p-6 flex flex-col justify-between space-y-4"
                                    >
                                        <div className="space-y-3">
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <h3 className="text-lg font-black text-white">{primer.title}</h3>
                                                    <p className="text-xs text-cyan-400 font-bold">{primer.subtitle}</p>
                                                </div>
                                                <button
                                                    onClick={() => router.push(`/problems/${basicProbId}`)}
                                                    className="shrink-0 px-3.5 py-1.5 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 rounded-xl text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                                                >
                                                    Practice Basic <ArrowRight className="w-3.5 h-3.5" />
                                                </button>
                                            </div>

                                            <p className="text-xs text-slate-300 bg-slate-950 p-3 rounded-xl border border-slate-800">
                                                <strong className="text-amber-400">When to deploy in Amazon OA:</strong>{' '}
                                                {primer.whenToUse}
                                            </p>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                                                    <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-400 mb-1.5">
                                                        C++17 STL Idiom
                                                    </div>
                                                    <pre className="text-[11px] font-mono text-slate-300 overflow-x-auto whitespace-pre">
                                                        {primer.cppSnippet}
                                                    </pre>
                                                </div>
                                                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                                                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 mb-1.5">
                                                        Python 3 Idiom
                                                    </div>
                                                    <pre className="text-[11px] font-mono text-slate-300 overflow-x-auto whitespace-pre">
                                                        {primer.pythonSnippet}
                                                    </pre>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="pt-3 border-t border-slate-800 text-xs text-slate-400">
                                            💡 {primer.keyTakeaway}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* ===================================================================== */}
                {/* TAB 4: OA STRATEGY & AMAZON LEADERSHIP PRINCIPLES BLUEPRINT           */}
                {/* ===================================================================== */}
                {activeSection === 'blueprint' && (
                    <section className="bg-[#090e1c]/90 border border-slate-800 rounded-3xl p-6 md:p-8 space-y-6">
                        <div>
                            <div className="text-xs font-mono uppercase tracking-widest text-violet-400 font-bold">
                                TACTICAL BRIEFING
                            </div>
                            <h2 className="text-2xl font-black text-white flex items-center gap-2 mt-1">
                                <Target className="w-6 h-6 text-violet-400" />
                                Amazon SDE 1 Intern Virtual Assessment Blueprint
                            </h2>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800 space-y-3">
                                <div className="text-xs font-black uppercase text-amber-400">
                                    Part 1 • 70 Minutes
                                </div>
                                <h3 className="text-lg font-bold text-white">2 DSA Coding Questions</h3>
                                <p className="text-xs text-slate-400 leading-relaxed">
                                    Question 1 is typically a Medium greedy/hash-map/sliding-window problem (20–25 mins). Question 2 is a Medium-Hard subarray, monotonic stack/deque, or BFS/heap optimization problem (40–45 mins).
                                </p>
                            </div>

                            <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800 space-y-3">
                                <div className="text-xs font-black uppercase text-cyan-400">
                                    Part 2 • Practical Codebase Task
                                </div>
                                <h3 className="text-lg font-bold text-white">Debugging &amp; Feature Simulation</h3>
                                <p className="text-xs text-slate-400 leading-relaxed">
                                    Read failing unit test assertions first to pinpoint expected behavior. Watch for off-by-one boundaries and 64-bit integer overflow.
                                </p>
                            </div>

                            <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800 space-y-3">
                                <div className="text-xs font-black uppercase text-emerald-400">
                                    Part 3 • Work Simulation
                                </div>
                                <h3 className="text-lg font-bold text-white">Amazon Leadership Principles</h3>
                                <p className="text-xs text-slate-400 leading-relaxed">
                                    Prioritize Customer Obsession, Ownership, Dive Deep, and Bias for Action. Never pass the buck; fix root causes with data.
                                </p>
                            </div>
                        </div>
                    </section>
                )}
            </main>
        </div>
    );
}

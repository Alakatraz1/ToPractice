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
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock,
    Code2,
    Flame,
    Layers,
    Play,
    Search,
    Target
} from 'lucide-react';

type ActiveSection = 'basics' | 'challenges' | 'primers' | 'blueprint';

export default function InterviewPreparationPage() {
    const router = useRouter();
    const [language, setLanguage] = useState<'cpp' | 'python'>('cpp');
    const [progress, setProgress] = useState<UserProgress | null>(null);
    const [isClient, setIsClient] = useState(false);

    const [activeSection, setActiveSection] = useState<ActiveSection>('basics');
    const [currentStagePage, setCurrentStagePage] = useState<number>(1);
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
            <div className="min-h-screen bg-zen-canvas text-zinc-400 flex items-center justify-center p-8 text-sm font-mono">
                Loading Amazon Prep Track...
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
        <div className="min-h-screen bg-zen-canvas text-zinc-100 font-sans">
            {/* Single-Row Zen Header */}
            <header className="sticky top-0 z-40 backdrop-blur-md bg-[#090a0d]/85 border-b border-zinc-800/80">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 flex-nowrap">
                    <div className="flex items-center gap-3 min-w-0">
                        <button
                            onClick={() => router.push('/')}
                            className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 border border-zinc-800 transition-colors cursor-pointer shrink-0"
                            title="Back to Path"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </button>
                        <div className="truncate">
                            <span className="text-base font-semibold text-zinc-100">
                                Amazon SDE 1 Intern Prep
                            </span>
                            <span className="hidden sm:inline text-xs text-zinc-500 ml-2.5">
                                Virtual Assessment Path
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0 flex-nowrap">
                        <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-0.5">
                            <button
                                onClick={() => handleLanguageSwitch('cpp')}
                                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                                    language === 'cpp'
                                        ? 'bg-zinc-800 text-zinc-100'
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

                        <div className="hidden md:flex items-center gap-2 bg-zinc-900/90 border border-zinc-800 px-3 py-1.5 rounded-lg text-xs text-zinc-300 font-mono">
                            <span className="text-emerald-400 font-semibold">Lv.{playerStats.playerLevel}</span>
                            <span className="text-zinc-600">•</span>
                            <span>{totalCompleted}/{totalProblems} ({completionPct}%)</span>
                        </div>

                        <ProgressSafeguardModal variant="badge" />
                    </div>
                </div>
            </header>

            <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
                {/* 3 Calm Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div
                        onClick={() => setActiveSection('basics')}
                        className={`rounded-2xl p-6 border transition-all flex flex-col justify-between gap-4 cursor-pointer ${
                            activeSection === 'basics'
                                ? 'bg-[#11141c] border-emerald-500/40'
                                : 'bg-[#101218] border-zinc-800/90 hover:border-zinc-700'
                        }`}
                    >
                        <div>
                            <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
                                <span className="font-medium text-emerald-400">Part 1 • 7 Stages</span>
                                <span className="font-mono">{completedBasics}/{basicsProblems.length}</span>
                            </div>
                            <h2 className="text-lg font-bold text-zinc-100 mb-1">
                                56 Foundation Steps
                            </h2>
                            <p className="text-xs text-zinc-400 leading-relaxed">
                                Paginated into 7 progressive stages (8 steps per stage) with built-in C++17 &amp; Python 3 Mini-Lessons.
                            </p>
                        </div>
                        <div className="space-y-3">
                            <div className="w-full bg-zinc-900 h-1.5 rounded-full overflow-hidden">
                                <div
                                    className="bg-emerald-500/80 h-full rounded-full transition-all"
                                    style={{ width: `${Math.max((completedBasics / Math.max(basicsProblems.length, 1)) * 100, 3)}%` }}
                                />
                            </div>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    if (nextBasic) router.push(`/problems/${nextBasic.id}`);
                                }}
                                className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                            >
                                <span>{completedBasics === 0 ? 'Start Foundations' : 'Continue Foundations'}</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>

                    <div
                        onClick={() => setActiveSection('challenges')}
                        className={`rounded-2xl p-6 border transition-all flex flex-col justify-between gap-4 cursor-pointer ${
                            activeSection === 'challenges'
                                ? 'bg-[#11141c] border-emerald-500/40'
                                : 'bg-[#101218] border-zinc-800/90 hover:border-zinc-700'
                        }`}
                    >
                        <div>
                            <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
                                <span className="font-medium text-zinc-300">Part 2 • Assessment</span>
                                <span className="font-mono">{completedChallenges}/{challengeProblems.length}</span>
                            </div>
                            <h2 className="text-lg font-bold text-zinc-100 mb-1">
                                12 Amazon OA Problems
                            </h2>
                            <p className="text-xs text-zinc-400 leading-relaxed">
                                Authentic Medium &amp; Hard Amazon SDE 1 Intern assessment questions.
                            </p>
                        </div>
                        <div className="space-y-3">
                            <div className="w-full bg-zinc-900 h-1.5 rounded-full overflow-hidden">
                                <div
                                    className="bg-emerald-500/80 h-full rounded-full transition-all"
                                    style={{ width: `${Math.max((completedChallenges / Math.max(challengeProblems.length, 1)) * 100, 3)}%` }}
                                />
                            </div>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    if (nextChallenge) router.push(`/problems/${nextChallenge.id}`);
                                }}
                                className="w-full py-2.5 bg-zinc-100 hover:bg-white text-zinc-950 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                            >
                                <span>{completedChallenges === 0 ? 'Start OA Problems' : 'Continue OA Problems'}</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>

                    <div className="rounded-2xl p-6 bg-[#101218] border border-zinc-800/90 flex flex-col justify-between gap-4">
                        <div>
                            <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
                                <span className="font-medium text-zinc-300">Part 3 • Simulation</span>
                                <span className="font-mono flex items-center gap-1">
                                    <Clock className="w-3.5 h-3.5" /> 30m
                                </span>
                            </div>
                            <h2 className="text-lg font-bold text-zinc-100 mb-1">
                                Timed Mock Assessment
                            </h2>
                            <p className="text-xs text-zinc-400 leading-relaxed">
                                Launch a random Amazon OA question under a 30-minute timer with hidden test evaluation.
                            </p>
                        </div>
                        <button
                            onClick={startRandomAmazonMock}
                            className="w-full py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                            <span>Start Timed Simulation</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>

                {/* Focused Section Tabs */}
                <div className="flex flex-wrap items-center gap-1.5 border-b border-zinc-800/80 pb-4">
                    <button
                        onClick={() => setActiveSection('basics')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            activeSection === 'basics'
                                ? 'bg-zinc-100 text-zinc-950 font-semibold'
                                : 'bg-zinc-900/80 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                        }`}
                    >
                        1. Foundation Steps ({completedBasics}/{basicsProblems.length})
                    </button>
                    <button
                        onClick={() => setActiveSection('challenges')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            activeSection === 'challenges'
                                ? 'bg-zinc-100 text-zinc-950 font-semibold'
                                : 'bg-zinc-900/80 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                        }`}
                    >
                        2. OA Challenges ({completedChallenges}/{challengeProblems.length})
                    </button>
                    <button
                        onClick={() => setActiveSection('primers')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            activeSection === 'primers'
                                ? 'bg-zinc-100 text-zinc-950 font-semibold'
                                : 'bg-zinc-900/80 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                        }`}
                    >
                        3. Pattern Templates
                    </button>
                    <button
                        onClick={() => setActiveSection('blueprint')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            activeSection === 'blueprint'
                                ? 'bg-zinc-100 text-zinc-950 font-semibold'
                                : 'bg-zinc-900/80 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                        }`}
                    >
                        4. Assessment Guide
                    </button>
                </div>

                {/* ===================================================================== */}
                {/* TAB 1: PAGINATED 56 BASICS (7 STAGES, 8 STEPS PER PAGE)               */}
                {/* ===================================================================== */}
                {activeSection === 'basics' && (
                    <section className="space-y-5">
                        {/* 7 Stage Pills */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                            {amazonBasicsStages.map((stage) => {
                                const stProbs = basicsProblems.filter(
                                    (_, idx) => amazonBasicsSpecs[idx]?.stageNum === stage.stageNum
                                );
                                const stSolved = stProbs.filter(p =>
                                    progress.completedProblems.includes(p.id)
                                ).length;
                                const isSelected = currentStagePage === stage.stageNum && searchQuery.trim() === '';

                                return (
                                    <button
                                        key={stage.stageNum}
                                        onClick={() => {
                                            setSearchQuery('');
                                            setCurrentStagePage(stage.stageNum);
                                        }}
                                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                                            isSelected
                                                ? 'bg-[#11141c] border-emerald-500/40 text-zinc-100'
                                                : 'bg-[#101218] border-zinc-800/80 text-zinc-400 hover:border-zinc-700'
                                        }`}
                                    >
                                        <div>
                                            <div className="flex items-center justify-between text-[11px] font-mono">
                                                <span className={isSelected ? 'text-emerald-400 font-semibold' : 'text-zinc-500'}>
                                                    Stage {stage.stageNum}
                                                </span>
                                                <span className="text-zinc-500">{stSolved}/{stage.count}</span>
                                            </div>
                                            <div className="text-xs font-medium text-zinc-200 mt-1 truncate">
                                                {stage.title.replace(/^Stage \d+:\s*/, '')}
                                            </div>
                                        </div>
                                        <div className="w-full bg-zinc-900 h-1 rounded-full overflow-hidden">
                                            <div
                                                className="bg-emerald-500/80 h-full rounded-full"
                                                style={{ width: `${(stSolved / Math.max(stage.count, 1)) * 100}%` }}
                                            />
                                        </div>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Search, Filter & Stage Pagination Controls */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2 flex-1">
                                <div className="relative w-full sm:w-64">
                                    <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Filter steps or patterns..."
                                        className="w-full bg-[#101218] border border-zinc-800 focus:border-zinc-600 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-200 placeholder-zinc-500 outline-none"
                                    />
                                </div>

                                <div className="flex items-center gap-1">
                                    {(['all', 'unsolved', 'solved'] as const).map((st) => (
                                        <button
                                            key={st}
                                            onClick={() => setStatusFilter(st)}
                                            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                                                statusFilter === st
                                                    ? 'bg-zinc-800 text-zinc-100'
                                                    : 'text-zinc-500 hover:text-zinc-300'
                                            }`}
                                        >
                                            {st}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {searchQuery.trim() === '' && (
                                <div className="flex items-center gap-1.5 shrink-0">
                                    <span className="text-xs font-mono text-zinc-500 mr-1">
                                        Stage {currentStagePage} of 7 ({stageSolvedCount}/{currentStageMeta.count})
                                    </span>
                                    <button
                                        onClick={() => setCurrentStagePage(p => Math.max(1, p - 1))}
                                        disabled={currentStagePage <= 1}
                                        className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                                    >
                                        <ChevronLeft className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        onClick={() => setCurrentStagePage(p => Math.min(7, p + 1))}
                                        disabled={currentStagePage >= 7}
                                        className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                                    >
                                        <ChevronRight className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Paginated 8 Cards Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            {currentStageItems.map(({ prob, spec, stepNumber }) => {
                                const isSolved = progress.completedProblems.includes(prob.id);
                                const xp = getProblemXP(prob);

                                return (
                                    <div
                                        key={prob.id}
                                        className={`p-5 rounded-2xl border transition-all flex flex-col justify-between gap-4 ${
                                            isSolved
                                                ? 'bg-emerald-950/10 border-emerald-500/25'
                                                : 'bg-[#101218] border-zinc-800/85 hover:border-zinc-700'
                                        }`}
                                    >
                                        <div>
                                            <div className="flex items-center justify-between gap-2 mb-2">
                                                <div className="flex items-center gap-2 text-xs">
                                                    <span className="font-mono text-zinc-500">Step {stepNumber}</span>
                                                    <span className="text-zinc-700">•</span>
                                                    <span className="text-emerald-400 font-medium">
                                                        {spec?.pattern || 'Core Pattern'}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2 text-xs font-mono text-zinc-500">
                                                    <span>+{xp} XP</span>
                                                    {isSolved && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                                                </div>
                                            </div>

                                            <h4 className="text-base font-semibold text-zinc-100 mb-1">
                                                {prob.title}
                                            </h4>
                                            <p className="text-xs text-zinc-400 leading-relaxed">
                                                {spec?.amazonContext}
                                            </p>
                                        </div>

                                        <div className="flex items-center justify-between pt-3 border-t border-zinc-800/70">
                                            <span className="text-[11px] text-zinc-500">
                                                Includes Mini-Lesson
                                            </span>
                                            <button
                                                onClick={() => router.push(`/problems/${prob.id}`)}
                                                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                                                    isSolved
                                                        ? 'bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800'
                                                        : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
                                                }`}
                                            >
                                                <span>{isSolved ? 'Review' : 'Practice'}</span>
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
                {/* TAB 2: 12 OA CHALLENGES                                               */}
                {/* ===================================================================== */}
                {activeSection === 'challenges' && (
                    <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        {challengeProblems.map((prob, index) => {
                            const spec = amazonChallengesSpecs[index];
                            const isSolved = progress.completedProblems.includes(prob.id);
                            const xp = getProblemXP(prob);

                            return (
                                <div
                                    key={prob.id}
                                    className={`p-5 rounded-2xl border transition-all flex flex-col justify-between gap-4 ${
                                        isSolved
                                            ? 'bg-emerald-950/10 border-emerald-500/25'
                                            : 'bg-[#101218] border-zinc-800/85 hover:border-zinc-700'
                                    }`}
                                >
                                    <div>
                                        <div className="flex items-center justify-between gap-2 mb-2 text-xs">
                                            <div className="flex items-center gap-2">
                                                <span className="uppercase font-mono text-zinc-400 bg-zinc-900 px-2 py-0.5 rounded border border-zinc-800">
                                                    {prob.difficulty}
                                                </span>
                                                <span className="text-emerald-400 font-medium">
                                                    {spec?.pattern}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-2 font-mono text-zinc-500">
                                                <span>+{xp} XP</span>
                                                {isSolved && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                                            </div>
                                        </div>

                                        <h3 className="text-base font-semibold text-zinc-100 mb-1">
                                            {prob.title}
                                        </h3>
                                        <p className="text-xs text-zinc-400 mb-3 leading-relaxed">
                                            {spec?.amazonContext}
                                        </p>

                                        <div className="flex items-center gap-2 text-[11px] text-zinc-500 font-mono">
                                            <span>Time: {prob.timeComplexity}</span>
                                            <span>•</span>
                                            <span>Space: {prob.spaceComplexity}</span>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-zinc-800/70">
                                        <button
                                            onClick={() => router.push(`/interview/workspace?problemId=${prob.id}`)}
                                            className="px-3 py-1.5 rounded-xl text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 transition-colors flex items-center gap-1.5 cursor-pointer"
                                        >
                                            <Clock className="w-3.5 h-3.5" /> 30m Timed Mode
                                        </button>

                                        <button
                                            onClick={() => router.push(`/problems/${prob.id}`)}
                                            className={`px-4 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                                                isSolved
                                                    ? 'bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800'
                                                    : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
                                            }`}
                                        >
                                            <span>{isSolved ? 'Review' : 'Solve'}</span>
                                            <ArrowRight className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </section>
                )}

                {/* ===================================================================== */}
                {/* TAB 3: PATTERN TEMPLATES                                              */}
                {/* ===================================================================== */}
                {activeSection === 'primers' && (
                    <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {amazonPatternPrimers.map((primer) => {
                            const basicProbId =
                                language === 'python' ? `py-${primer.relatedBasicId}` : primer.relatedBasicId;
                            return (
                                <div
                                    key={primer.id}
                                    className="bg-[#101218] border border-zinc-800/90 rounded-2xl p-6 flex flex-col justify-between space-y-4"
                                >
                                    <div className="space-y-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <h3 className="text-base font-bold text-zinc-100">{primer.title}</h3>
                                                <p className="text-xs text-emerald-400">{primer.subtitle}</p>
                                            </div>
                                            <button
                                                onClick={() => router.push(`/problems/${basicProbId}`)}
                                                className="shrink-0 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 rounded-lg text-xs font-medium transition-colors flex items-center gap-1 cursor-pointer"
                                            >
                                                Practice <ArrowRight className="w-3 h-3" />
                                            </button>
                                        </div>

                                        <p className="text-xs text-zinc-400 bg-zinc-950/70 p-3 rounded-xl border border-zinc-800/80">
                                            <strong className="text-zinc-200">When to use:</strong> {primer.whenToUse}
                                        </p>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800/80">
                                                <div className="text-[11px] font-mono text-zinc-400 mb-1.5">C++17</div>
                                                <pre className="text-[11px] font-mono text-zinc-300 overflow-x-auto whitespace-pre">
                                                    {primer.cppSnippet}
                                                </pre>
                                            </div>
                                            <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800/80">
                                                <div className="text-[11px] font-mono text-emerald-400 mb-1.5">Python 3</div>
                                                <pre className="text-[11px] font-mono text-zinc-300 overflow-x-auto whitespace-pre">
                                                    {primer.pythonSnippet}
                                                </pre>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="pt-3 border-t border-zinc-800/80 text-xs text-zinc-400">
                                        {primer.keyTakeaway}
                                    </div>
                                </div>
                            );
                        })}
                    </section>
                )}

                {/* ===================================================================== */}
                {/* TAB 4: ASSESSMENT GUIDE                                               */}
                {/* ===================================================================== */}
                {activeSection === 'blueprint' && (
                    <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="bg-[#101218] p-6 rounded-2xl border border-zinc-800/90 space-y-2">
                            <div className="text-xs font-mono text-emerald-400">Part 1 • 70 Minutes</div>
                            <h3 className="text-base font-bold text-zinc-100">2 DSA Coding Problems</h3>
                            <p className="text-xs text-zinc-400 leading-relaxed">
                                Question 1 is typically a Medium greedy/hash-map/sliding-window problem (20–25 mins). Question 2 is a Medium-Hard subarray, monotonic stack/deque, or BFS/heap optimization problem (40–45 mins).
                            </p>
                        </div>
                        <div className="bg-[#101218] p-6 rounded-2xl border border-zinc-800/90 space-y-2">
                            <div className="text-xs font-mono text-emerald-400">Part 2 • Codebase Task</div>
                            <h3 className="text-base font-bold text-zinc-100">Debugging &amp; Feature Simulation</h3>
                            <p className="text-xs text-zinc-400 leading-relaxed">
                                Read failing unit test assertions first to pinpoint expected behavior. Watch for off-by-one boundaries and 64-bit integer overflow in C++.
                            </p>
                        </div>
                        <div className="bg-[#101218] p-6 rounded-2xl border border-zinc-800/90 space-y-2">
                            <div className="text-xs font-mono text-emerald-400">Part 3 • Work Style</div>
                            <h3 className="text-base font-bold text-zinc-100">Amazon Leadership Principles</h3>
                            <p className="text-xs text-zinc-400 leading-relaxed">
                                Prioritize Customer Obsession, Ownership, Dive Deep, and Bias for Action. Fix root causes with data rather than temporary workarounds.
                            </p>
                        </div>
                    </section>
                )}
            </main>
        </div>
    );
}

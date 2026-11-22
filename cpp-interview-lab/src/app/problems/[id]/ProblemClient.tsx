"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getProblem, getLevelForProblem, getNavigationInfo } from '@/data/levels';
import { CodeEditor } from '@/components/CodeEditor';
import {
    getProgress,
    saveCode,
    markProblemComplete,
    updateProgress,
    recordAttempt,
    recordSolutionView,
    recordHint,
    setGlobalLanguage,
    restoreProgressFromServer
} from '@/lib/progress';
import { calculatePlayerStats, getProblemXP } from '@/lib/gamification';
import {
    Play,
    Check,
    ChevronLeft,
    ChevronRight,
    Lightbulb,
    CheckCircle2,
    XCircle,
    AlertCircle,
    RotateCcw,
    BrainCircuit,
    ArrowRight,
    Sparkles,
    Swords,
    Trophy,
    Crown,
    Terminal
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { CompileAndRunResult } from '@/lib/compiler';

export default function ProblemClient({ problemId }: { problemId: string }) {
    const router = useRouter();
    const problem = getProblem(problemId);
    const isPyProblem = problemId.startsWith('py-');
    const [language, setLanguage] = useState<'cpp' | 'python'>(isPyProblem ? 'python' : 'cpp');
    const level = problem ? getLevelForProblem(problemId) : null;
    const nav = getNavigationInfo(problemId, language);

    const [code, setCode] = useState('');
    const [isClient, setIsClient] = useState(false);
    const [isRunning, setIsRunning] = useState(false);
    const [runResult, setRunResult] = useState<CompileAndRunResult | null>(null);
    const [activeTab, setActiveTab] = useState<'problem' | 'hints' | 'solution'>('problem');
    const [hintIndex, setHintIndex] = useState(-1);
    const [howToThinkExpanded, setHowToThinkExpanded] = useState(false);
    const [solutionUnlocked, setSolutionUnlocked] = useState(false);
    const [completedProblems, setCompletedProblems] = useState<string[]>([]);

    useEffect(() => {
        setIsClient(true);
        const initialLang = isPyProblem ? 'python' : 'cpp';
        setLanguage(initialLang);
        setGlobalLanguage(initialLang);

        const syncAndLoad = (lang: 'cpp' | 'python') => {
            if (!problem) return;
            const progress = getProgress(lang);
            setCompletedProblems(progress.completedProblems);

            const stored = progress.savedCode[problem.id];
            if (stored) {
                setCode(stored);
            } else {
                setCode(
                    lang === 'python'
                        ? problem.pythonStarterCode || problem.starterCode
                        : problem.starterCode
                );
            }

            updateProgress({ currentProblem: problem.id }, lang);

            if (progress.solutionsViewed.includes(problem.id)) {
                setSolutionUnlocked(true);
            }
            if (progress.hintsUsed[problem.id] !== undefined) {
                setHintIndex(progress.hintsUsed[problem.id] - 1);
            }
        };

        syncAndLoad(initialLang);

        restoreProgressFromServer().then((restored) => {
            if (restored && problem) {
                const refreshedProg = getProgress(initialLang);
                setCompletedProblems(refreshedProg.completedProblems);
                const refreshedCode = refreshedProg.savedCode[problem.id];
                if (refreshedCode) {
                    setCode(refreshedCode);
                }
                if (refreshedProg.solutionsViewed.includes(problem.id)) {
                    setSolutionUnlocked(true);
                }
                if (refreshedProg.hintsUsed[problem.id] !== undefined) {
                    setHintIndex(refreshedProg.hintsUsed[problem.id] - 1);
                }
            }
        });

        const handleProgressUpdated = () => {
            if (problem) {
                const updatedProg = getProgress(initialLang);
                setCompletedProblems(updatedProg.completedProblems);
                if (updatedProg.solutionsViewed.includes(problem.id)) {
                    setSolutionUnlocked(true);
                }
            }
        };
        window.addEventListener('progressUpdated', handleProgressUpdated);
        return () => window.removeEventListener('progressUpdated', handleProgressUpdated);
    }, [problemId, isPyProblem]);

    const handleLanguageChange = (newLang: 'cpp' | 'python') => {
        setLanguage(newLang);
        setGlobalLanguage(newLang);

        if (newLang === 'python' && (problemId.startsWith('prob-') || problemId.startsWith('amz-'))) {
            const pyId = 'py-' + problemId;
            if (getProblem(pyId)) {
                router.push(`/problems/${pyId}`);
                return;
            }
        } else if (newLang === 'cpp' && (problemId.startsWith('py-prob-') || problemId.startsWith('py-amz-'))) {
            const cppId = problemId.replace('py-', '');
            if (getProblem(cppId)) {
                router.push(`/problems/${cppId}`);
                return;
            }
        }

        if (problem) {
            const progress = getProgress(newLang);
            setCompletedProblems(progress.completedProblems);
            const stored = progress.savedCode[problem.id];
            if (stored) {
                setCode(stored);
            } else {
                setCode(
                    newLang === 'python'
                        ? problem.pythonStarterCode || problem.starterCode
                        : problem.starterCode
                );
            }
        }
    };

    const handleCodeChange = (newCode: string) => {
        setCode(newCode);
        if (problem) {
            saveCode(problem.id, newCode, language);
        }
    };

    const handleRun = async () => {
        if (!problem || isRunning) return;

        setIsRunning(true);
        setRunResult(null);

        try {
            const testCasesToRun = problem.testCases;

            const res = await fetch('/api/run', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    code,
                    language,
                    testCases: testCasesToRun,
                    timeoutMs: 2000
                })
            });

            const data: CompileAndRunResult = await res.json();
            setRunResult(data);

            const allPassed = data.status === 'success' && data.results?.every(r => r.passed);
            recordAttempt(problemId, !allPassed, language);
            if (allPassed) {
                markProblemComplete(problemId, language);
                setCompletedProblems(getProgress(language).completedProblems);
            }
        } catch (e) {
            console.error('Run error', e);
            setRunResult({ status: 'system_error', message: 'Failed to connect to execution engine' });
        } finally {
            setIsRunning(false);
        }
    };

    const revealHint = (index: number) => {
        setHintIndex(index);
        recordHint(problemId, index, language);
    };

    const unlockSolution = () => {
        setSolutionUnlocked(true);
        recordSolutionView(problemId, language);
    };

    const resetCode = () => {
        if (problem && confirm('Reset your code to the starter template?')) {
            const starter =
                language === 'python'
                    ? problem.pythonStarterCode || problem.starterCode
                    : problem.starterCode;
            setCode(starter);
            saveCode(problem.id, starter, language);
        }
    };

    if (!isClient) {
        return <div className="min-h-screen bg-[#04070e] text-white p-8 font-mono">Initializing Battle Arena...</div>;
    }
    if (!problem) {
        return <div className="min-h-screen bg-[#04070e] text-white p-8">Problem not found.</div>;
    }

    const allPassed = runResult?.status === 'success' && runResult.results?.every(r => r.passed);
    const isAlreadySolved = completedProblems.includes(problemId);
    const questXP = getProblemXP(problem);
    const playerStats = calculatePlayerStats(language);
    const isAmz = problemId.startsWith('amz-') || problemId.startsWith('py-amz-');

    return (
        <div className="flex flex-col h-screen bg-[#04070e] text-slate-200 overflow-hidden font-sans">
            {/* AAA Tactical Battle Header */}
            <header className="h-16 border-b border-slate-800/90 bg-[#070c18]/95 backdrop-blur-xl flex items-center justify-between px-4 shrink-0 shadow-[0_4px_20px_rgba(0,0,0,0.4)]">
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => router.push(isAmz ? '/interview-prep' : '/')}
                        className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white flex items-center gap-1.5 text-xs font-bold transition-colors cursor-pointer"
                        title={isAmz ? 'Back to Raid Hub' : 'Back to Command Center'}
                    >
                        <ChevronLeft className="w-4 h-4" />
                        <span>{isAmz ? 'Raid Hub' : 'Command Center'}</span>
                    </button>

                    {/* Quest Step Navigator */}
                    <div className="flex items-center gap-1 bg-slate-950 px-2.5 py-1 rounded-xl border border-slate-800 text-xs font-bold">
                        <button
                            onClick={() => nav.prevProblem && router.push(`/problems/${nav.prevProblem.id}`)}
                            disabled={!nav.prevProblem}
                            className="p-1 text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors rounded cursor-pointer"
                            title={nav.prevProblem ? `Previous: ${nav.prevProblem.title}` : 'No previous quest'}
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="text-cyan-300 px-1.5 font-mono">
                            QUEST {nav.currentIndexInLevel + 1} / {nav.totalInLevel}
                        </span>
                        <button
                            onClick={() => nav.nextProblem && router.push(`/problems/${nav.nextProblem.id}`)}
                            disabled={!nav.nextProblem}
                            className="p-1 text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors rounded cursor-pointer"
                            title={
                                nav.nextProblem
                                    ? nav.isLastInLevel
                                        ? `Next Sector: ${nav.nextProblem.title}`
                                        : `Next: ${nav.nextProblem.title}`
                                    : 'No next quest'
                            }
                        >
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>

                    {/* Title & Difficulty */}
                    <div className="hidden lg:flex items-center gap-2.5">
                        <span className="text-xs text-slate-400 font-medium truncate max-w-[260px]">
                            <span className="text-slate-500 mr-1.5">{level?.title} •</span>
                            <span className="font-extrabold text-white">{problem.title}</span>
                        </span>
                    </div>

                    <span
                        className={`text-[10px] px-2.5 py-0.5 rounded-md uppercase tracking-widest font-black border ${
                            problem.difficulty === 'beginner' || problem.difficulty === 'easy'
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : problem.difficulty === 'medium'
                                ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                        }`}
                    >
                        {problem.difficulty}
                    </span>

                    {/* XP Bounty / Solved Badge */}
                    <span
                        className={`hidden sm:inline-flex items-center gap-1 text-xs font-mono font-extrabold px-2.5 py-0.5 rounded-md border ${
                            isAlreadySolved
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        }`}
                    >
                        {isAlreadySolved ? (
                            <>
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                                CLEARED (+{questXP} XP)
                            </>
                        ) : (
                            <>
                                <Sparkles className="w-3.5 h-3.5 text-amber-400" />+{questXP} XP
                            </>
                        )}
                    </span>
                </div>

                {/* Right Combat Controls */}
                <div className="flex items-center gap-2.5">
                    {/* Player Level Mini Badge */}
                    <div className="hidden xl:flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-amber-300">
                        <Crown className="w-3.5 h-3.5 text-amber-400" />
                        <span>LVL {playerStats.playerLevel}</span>
                        <span className="text-slate-600">•</span>
                        <span className="font-mono text-slate-300">{playerStats.trackXP} XP</span>
                    </div>

                    {nav.nextProblem && !nav.isLastInLevel && (
                        <button
                            onClick={() => router.push(`/problems/${nav.nextProblem!.id}`)}
                            className="hidden md:flex items-center gap-1 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                            title={`Next: ${nav.nextProblem.title}`}
                        >
                            Next Quest <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                    )}

                    <select
                        value={language}
                        onChange={(e) => handleLanguageChange(e.target.value as 'cpp' | 'python')}
                        className="bg-slate-900 text-slate-100 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-extrabold outline-none focus:border-cyan-500 cursor-pointer"
                    >
                        <option value="cpp">C++17</option>
                        <option value="python">Python 3</option>
                    </select>

                    <button
                        onClick={() => handleRun()}
                        disabled={isRunning}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 rounded-xl font-bold text-xs transition-colors disabled:opacity-50 cursor-pointer"
                    >
                        <Play className="w-3.5 h-3.5 text-cyan-400" />
                        {isRunning ? 'Executing...' : 'Run Code'}
                    </button>

                    <button
                        onClick={() => handleRun()}
                        disabled={isRunning}
                        className="flex items-center gap-1.5 px-4 py-1.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 rounded-xl font-black text-xs transition-all disabled:opacity-50 shadow-[0_0_20px_rgba(16,185,129,0.35)] cursor-pointer"
                    >
                        <Swords className="w-3.5 h-3.5" /> Submit
                    </button>
                </div>
            </header>

            {/* Main Split Arena */}
            <div className="flex flex-1 overflow-hidden">
                {/* Left Panel - Mission Briefing & Telemetry Results */}
                <div className="w-1/2 flex flex-col border-r border-slate-800/90 bg-[#070b16]/90 min-w-[320px]">
                    {/* Tactical Briefing Tabs */}
                    <div className="flex border-b border-slate-800/90 px-3 pt-2 bg-[#080d1a] shrink-0 gap-1">
                        <button
                            className={`px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
                                activeTab === 'problem'
                                    ? 'border-cyan-400 text-cyan-300 bg-cyan-500/5 rounded-t-lg'
                                    : 'border-transparent text-slate-400 hover:text-slate-200'
                            }`}
                            onClick={() => setActiveTab('problem')}
                        >
                            Mission Briefing
                        </button>
                        <button
                            className={`px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
                                activeTab === 'hints'
                                    ? 'border-amber-400 text-amber-300 bg-amber-500/5 rounded-t-lg'
                                    : 'border-transparent text-slate-400 hover:text-slate-200'
                            }`}
                            onClick={() => setActiveTab('hints')}
                        >
                            Tactical Intel {problem.hints.length > 0 && `(${problem.hints.length})`}
                        </button>
                        <button
                            className={`px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
                                activeTab === 'solution'
                                    ? 'border-emerald-400 text-emerald-300 bg-emerald-500/5 rounded-t-lg'
                                    : 'border-transparent text-slate-400 hover:text-slate-200'
                            }`}
                            onClick={() => setActiveTab('solution')}
                        >
                            Classified Blueprint
                        </button>
                    </div>

                    {/* Scrollable Briefing Content */}
                    <div className="flex-1 overflow-y-auto p-6 max-w-none">
                        {activeTab === 'problem' && (
                            <div className="space-y-7">
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <div className="text-xs uppercase tracking-widest font-black text-cyan-400">
                                            Sector {level?.number || 1} • {level?.title}
                                        </div>
                                        <div className="text-xs text-slate-400 font-mono">
                                            Quest {nav.currentIndexInLevel + 1} of {nav.totalInLevel}
                                        </div>
                                    </div>
                                    <h1 className="text-2xl font-black text-white mb-4 tracking-tight">
                                        {problem.title}
                                    </h1>

                                    <div className="flex gap-2 mb-6 flex-wrap">
                                        {problem.concepts.map((c) => (
                                            <span
                                                key={c}
                                                className="text-xs bg-slate-900 text-cyan-200/90 px-2.5 py-1 rounded-lg border border-slate-800 font-medium"
                                            >
                                                #{c}
                                            </span>
                                        ))}
                                    </div>

                                    <div className="prose prose-invert prose-sm max-w-none text-slate-300 leading-relaxed text-base">
                                        <ReactMarkdown>{problem.description}</ReactMarkdown>
                                    </div>
                                </div>

                                {problem.howToThink && problem.howToThink.length > 0 && (
                                    <div className="border border-violet-500/30 bg-violet-950/15 rounded-2xl overflow-hidden">
                                        <button
                                            onClick={() => setHowToThinkExpanded(!howToThinkExpanded)}
                                            className="w-full flex items-center justify-between p-4 bg-violet-950/30 hover:bg-violet-950/50 transition-colors cursor-pointer"
                                        >
                                            <div className="font-extrabold text-sm flex items-center gap-2 text-violet-300">
                                                <BrainCircuit className="w-5 h-5 text-violet-400" />
                                                Neural Strategy: How to Think About It
                                            </div>
                                            <ChevronRight
                                                className={`w-5 h-5 text-violet-400 transition-transform ${
                                                    howToThinkExpanded ? 'rotate-90' : ''
                                                }`}
                                            />
                                        </button>
                                        {howToThinkExpanded && (
                                            <div className="p-4 text-sm text-slate-300 space-y-2">
                                                <p className="text-[11px] text-violet-400 mb-3 uppercase tracking-widest font-bold">
                                                    Guided Algorithmic Breakdown
                                                </p>
                                                <ol className="list-decimal pl-4 space-y-2">
                                                    {problem.howToThink.map((step, i) => (
                                                        <li key={i}>{step}</li>
                                                    ))}
                                                </ol>
                                            </div>
                                        )}
                                    </div>
                                )}

                                <div>
                                    {problem.examples.map((ex, i) => (
                                        <div key={i} className="mb-5">
                                            <h3 className="font-extrabold text-xs uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                                                <Terminal className="w-3.5 h-3.5 text-cyan-400" />
                                                Simulation Case {i + 1}
                                            </h3>
                                            <div className="bg-[#04070e] p-4 rounded-2xl border border-slate-800/90 font-mono text-sm space-y-3">
                                                {ex.input && (
                                                    <div>
                                                        <span className="text-slate-500 select-none text-xs uppercase">
                                                            Input:{' '}
                                                        </span>
                                                        <br />
                                                        <span className="text-cyan-300">{ex.input}</span>
                                                    </div>
                                                )}
                                                <div>
                                                    <span className="text-slate-500 select-none text-xs uppercase">
                                                        Expected Output:{' '}
                                                    </span>
                                                    <br />
                                                    <span className="text-emerald-300">{ex.output}</span>
                                                </div>
                                                {ex.explanation && (
                                                    <div className="text-slate-400 font-sans text-xs pt-2 border-t border-slate-800/80">
                                                        {ex.explanation}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {problem.whyThisMatters && (
                                    <div className="bg-cyan-950/20 border border-cyan-500/30 rounded-2xl p-4">
                                        <h3 className="font-extrabold text-cyan-400 mb-1.5 text-xs uppercase tracking-widest">
                                            Field Application: Why This Matters
                                        </h3>
                                        <p className="text-slate-300 text-sm leading-relaxed">
                                            {problem.whyThisMatters}
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'hints' && (
                            <div className="space-y-4">
                                <h2 className="text-xl font-black mb-4 flex items-center gap-2 text-white">
                                    <Lightbulb className="w-5 h-5 text-amber-400" /> Tactical Intel &amp; Clues
                                </h2>
                                {problem.hints.length === 0 ? (
                                    <div className="text-slate-400 text-sm italic">
                                        No external intel needed for this quest. Inspect the simulation examples!
                                    </div>
                                ) : (
                                    problem.hints.map((hint, i) => (
                                        <div
                                            key={i}
                                            className="border border-slate-800 rounded-2xl p-4 bg-slate-900/60"
                                        >
                                            {i <= hintIndex ? (
                                                <div>
                                                    <div className="font-extrabold text-amber-400 mb-2 text-xs uppercase tracking-wider">
                                                        Intel Transmission {i + 1}
                                                    </div>
                                                    <div className="text-slate-200 prose prose-invert prose-sm">
                                                        <ReactMarkdown>{hint}</ReactMarkdown>
                                                    </div>
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={() => revealHint(i)}
                                                    disabled={i > hintIndex + 1}
                                                    className={`px-4 py-2 rounded-xl font-bold text-xs transition-colors cursor-pointer ${
                                                        i === hintIndex + 1
                                                            ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40'
                                                            : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                                                    }`}
                                                >
                                                    Decrypt Intel {i + 1}
                                                </button>
                                            )}
                                        </div>
                                    ))
                                )}
                            </div>
                        )}

                        {activeTab === 'solution' && (
                            <div className="space-y-6">
                                {!solutionUnlocked ? (
                                    <div className="text-center py-12 px-4 border border-slate-800 rounded-3xl bg-slate-900/50">
                                        <div className="w-16 h-16 bg-amber-500/10 text-amber-400 rounded-2xl border border-amber-500/30 flex items-center justify-center mx-auto mb-4">
                                            <Lightbulb className="w-8 h-8" />
                                        </div>
                                        <h3 className="text-xl font-black text-white mb-2">
                                            Decrypt Classified Solution Blueprint?
                                        </h3>
                                        <p className="text-slate-400 mb-8 max-w-sm mx-auto text-sm">
                                            Try decrypting Tactical Intel first! Viewing the blueprint directly lowers concept mastery gain slightly, though learning always comes first.
                                        </p>
                                        <div className="flex gap-4 justify-center">
                                            <button
                                                onClick={() => setActiveTab('hints')}
                                                className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 rounded-xl font-bold text-xs transition-colors cursor-pointer"
                                            >
                                                Use Tactical Intel Instead
                                            </button>
                                            <button
                                                onClick={unlockSolution}
                                                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs transition-colors cursor-pointer"
                                            >
                                                Unlock Blueprint
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-6">
                                        {problem.approach && (
                                            <div className="bg-emerald-950/20 border border-emerald-500/30 rounded-2xl p-5">
                                                <h3 className="text-sm font-black uppercase tracking-wider text-emerald-400 mb-2">
                                                    Tactical Approach
                                                </h3>
                                                <div className="text-slate-300 prose prose-invert prose-sm">
                                                    <ReactMarkdown>{problem.approach}</ReactMarkdown>
                                                </div>
                                            </div>
                                        )}

                                        {problem.pseudocode && (
                                            <div>
                                                <h3 className="text-sm font-black uppercase tracking-wider text-slate-300 mb-2">
                                                    Pseudocode
                                                </h3>
                                                <pre className="bg-[#04070e] p-4 rounded-2xl border border-slate-800 text-sm font-mono text-slate-400 whitespace-pre-wrap">
                                                    {problem.pseudocode}
                                                </pre>
                                            </div>
                                        )}

                                        <div>
                                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-300 mb-2">
                                                {language === 'python' ? 'Python 3 Reference Solution' : 'C++17 Reference Solution'}
                                            </h3>
                                            <pre className="bg-[#04070e] p-4 rounded-2xl border border-slate-800 overflow-x-auto text-sm font-mono text-emerald-300">
                                                <code>
                                                    {language === 'python'
                                                        ? problem.pythonSolution || problem.solution
                                                        : problem.solution}
                                                </code>
                                            </pre>

                                            <div className="mt-4 flex justify-between items-center bg-slate-900/90 p-4 rounded-2xl border border-slate-800">
                                                <span className="text-xs text-slate-400">
                                                    Now implement it yourself in the arena editor!
                                                </span>
                                                <button
                                                    onClick={resetCode}
                                                    className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                                                >
                                                    <RotateCcw className="w-3.5 h-3.5" /> Reset Editor
                                                </button>
                                            </div>
                                        </div>

                                        {problem.explanation && (
                                            <div>
                                                <h3 className="text-sm font-black uppercase tracking-wider text-slate-300 mb-2">
                                                    Why This Works
                                                </h3>
                                                <div className="text-slate-300 prose prose-invert prose-sm">
                                                    <ReactMarkdown>{problem.explanation}</ReactMarkdown>
                                                </div>
                                            </div>
                                        )}

                                        {(problem.timeComplexity || problem.spaceComplexity) && (
                                            <div className="flex gap-4">
                                                {problem.timeComplexity && (
                                                    <div className="flex-1 bg-slate-900 border border-slate-800 p-4 rounded-2xl">
                                                        <div className="text-[10px] uppercase tracking-widest font-bold text-slate-500 mb-1">
                                                            Time Complexity
                                                        </div>
                                                        <div className="font-mono font-bold text-cyan-400">
                                                            {problem.timeComplexity}
                                                        </div>
                                                    </div>
                                                )}
                                                {problem.spaceComplexity && (
                                                    <div className="flex-1 bg-slate-900 border border-slate-800 p-4 rounded-2xl">
                                                        <div className="text-[10px] uppercase tracking-widest font-bold text-slate-500 mb-1">
                                                            Space Complexity
                                                        </div>
                                                        <div className="font-mono font-bold text-violet-400">
                                                            {problem.spaceComplexity}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Execution Results & Victory Console */}
                    {runResult && (
                        <div className="h-[40%] min-h-[265px] border-t border-slate-800 bg-[#04070e] flex flex-col shadow-[0_-10px_30px_rgba(0,0,0,0.6)] z-10 shrink-0">
                            <div className="sticky top-0 bg-[#080d1a] px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider border-b border-slate-800 flex justify-between items-center z-20">
                                <span
                                    className={
                                        runResult.status === 'success' && allPassed
                                            ? 'text-emerald-400 flex items-center gap-2'
                                            : runResult.status === 'success'
                                            ? 'text-rose-400 flex items-center gap-2'
                                            : 'text-amber-400 flex items-center gap-2'
                                    }
                                >
                                    {runResult.status === 'success' && allPassed && (
                                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                    )}
                                    {runResult.status === 'success' && !allPassed && (
                                        <XCircle className="w-4 h-4 text-rose-400" />
                                    )}
                                    {runResult.status !== 'success' && (
                                        <AlertCircle className="w-4 h-4 text-amber-400" />
                                    )}

                                    {runResult.status === 'success' && allPassed
                                        ? 'QUEST CLEARED // ALL TESTS PASSED'
                                        : runResult.status === 'success'
                                        ? 'SIMULATION FAILED // WRONG OUTPUT'
                                        : runResult.status === 'compile_error'
                                        ? 'COMPILATION / SYNTAX ERROR'
                                        : 'SYSTEM EXECUTION ERROR'}
                                </span>

                                {runResult.status === 'success' && (
                                    <span className="text-slate-300 text-xs font-mono">
                                        {runResult.results?.filter(r => r.passed).length} / {runResult.results?.length}{' '}
                                        Tests Passed
                                    </span>
                                )}
                            </div>

                            <div className="p-4 text-sm font-mono flex-1 overflow-y-auto">
                                {runResult.status === 'compile_error' && (
                                    <div>
                                        <div className="bg-rose-950/30 border border-rose-500/40 p-4 rounded-2xl mb-4 font-sans text-rose-200">
                                            <h4 className="font-bold flex items-center gap-2 mb-1">
                                                <AlertCircle className="w-4 h-4" /> Compiler / Interpreter Diagnostic
                                            </h4>
                                            <p className="text-xs opacity-90">
                                                {language === 'python'
                                                    ? 'Python encountered a syntax or runtime error. Check indentation, colons, or variable names.'
                                                    : 'C++ compilation failed. Check for missing semicolons, unmatched braces, or types.'}
                                            </p>
                                        </div>
                                        <div className="text-rose-400 whitespace-pre-wrap bg-slate-900/90 p-3 rounded-xl text-xs">
                                            {runResult.compilerOutput}
                                        </div>
                                    </div>
                                )}

                                {runResult.status === 'success' && allPassed && (
                                    <div className="mb-5 bg-gradient-to-br from-emerald-950/40 via-[#081520] to-cyan-950/30 border border-emerald-500/50 p-5 rounded-2xl font-sans shadow-[0_0_30px_rgba(16,185,129,0.15)]">
                                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                            <div className="flex items-center gap-2.5">
                                                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center text-emerald-300">
                                                    <Trophy className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <h3 className="text-base font-black text-emerald-300">
                                                        VICTORY! QUEST CLEARED
                                                    </h3>
                                                    <div className="text-xs text-slate-400">
                                                        Quest {nav.currentIndexInLevel + 1} of {nav.totalInLevel} conquered
                                                    </div>
                                                </div>
                                            </div>
                                            <span className="text-xs text-amber-300 font-mono font-black bg-amber-500/20 px-3 py-1 rounded-full border border-amber-400/40">
                                                +{questXP} XP EARNED
                                            </span>
                                        </div>

                                        {problem.learningObjectives && problem.learningObjectives.length > 0 && (
                                            <ul className="space-y-1 mb-4">
                                                {problem.learningObjectives.map((obj, i) => (
                                                    <li
                                                        key={i}
                                                        className="flex items-start gap-2 text-emerald-200/90 text-xs"
                                                    >
                                                        <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                                                        <span>{obj}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        )}

                                        <div className="pt-3 border-t border-emerald-900/60 flex flex-wrap items-center justify-between gap-3">
                                            <button
                                                onClick={() => router.push(isAmz ? '/interview-prep' : '/')}
                                                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 font-bold rounded-xl text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                                            >
                                                <ChevronLeft className="w-4 h-4" />
                                                {isAmz ? 'Raid Hub' : 'Command Center'}
                                            </button>

                                            <div className="flex items-center gap-3">
                                                {nav.nextProblem && !nav.isLastInLevel && (
                                                    <button
                                                        onClick={() => router.push(`/problems/${nav.nextProblem!.id}`)}
                                                        className="px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-black rounded-xl text-xs transition-all shadow-[0_0_20px_rgba(16,185,129,0.4)] flex items-center gap-2 cursor-pointer"
                                                    >
                                                        Deploy Next Quest <ArrowRight className="w-4 h-4" />
                                                    </button>
                                                )}

                                                {nav.isLastInLevel && nav.nextLevel && nav.nextLevelFirstProblem && (
                                                    <button
                                                        onClick={() =>
                                                            router.push(`/problems/${nav.nextLevelFirstProblem!.id}`)
                                                        }
                                                        className="px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-black rounded-xl text-xs transition-all shadow-[0_0_25px_rgba(6,182,212,0.4)] flex items-center gap-2 cursor-pointer"
                                                    >
                                                        <Sparkles className="w-4 h-4" />
                                                        Sector Cleared! Enter Level {nav.nextLevel.number}{' '}
                                                        <ArrowRight className="w-4 h-4" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {runResult.status === 'success' &&
                                    runResult.results?.map((tc, idx) => (
                                        <div
                                            key={tc.id}
                                            className="mb-3 last:mb-0 bg-slate-900/60 p-3 rounded-xl border border-slate-800/80"
                                        >
                                            <div
                                                className={`font-bold text-xs mb-1.5 flex items-center gap-2 ${
                                                    tc.passed ? 'text-emerald-400' : 'text-rose-400'
                                                }`}
                                            >
                                                {tc.hidden ? 'Classified Test Case' : `Test Case ${idx + 1}`}{' '}
                                                {tc.passed ? '✓ Passed' : '✕ Failed'}
                                            </div>

                                            {!tc.passed && !tc.hidden && (
                                                <div className="space-y-2.5 mt-2 text-xs">
                                                    {tc.input && (
                                                        <div>
                                                            <div className="text-slate-500 text-[10px] uppercase mb-1 font-sans font-bold">
                                                                Input
                                                            </div>
                                                            <div className="bg-slate-950 p-2 rounded-lg text-slate-300">
                                                                {tc.input}
                                                            </div>
                                                        </div>
                                                    )}

                                                    <div className="flex gap-3">
                                                        <div className="flex-1">
                                                            <div className="text-slate-500 text-[10px] uppercase mb-1 font-sans font-bold">
                                                                Expected
                                                            </div>
                                                            <div className="bg-emerald-950/30 p-2 rounded-lg text-emerald-400 border border-emerald-900/40 whitespace-pre-wrap">
                                                                {tc.expectedOutput}
                                                            </div>
                                                        </div>
                                                        <div className="flex-1">
                                                            <div className="text-slate-500 text-[10px] uppercase mb-1 font-sans font-bold">
                                                                Actual Output
                                                            </div>
                                                            <div className="bg-rose-950/30 p-2 rounded-lg text-rose-400 border border-rose-900/40 whitespace-pre-wrap">
                                                                {tc.actualOutput || '<empty>'}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Right Panel - Code Editor */}
                <div className="w-1/2 flex flex-col bg-[#04070e] relative min-w-[320px]">
                    <CodeEditor
                        key={`editor-${problemId}-${language}`}
                        problemId={problemId}
                        code={code}
                        language={language}
                        onChange={handleCodeChange}
                        onRun={() => handleRun()}
                    />
                </div>
            </div>
        </div>
    );
}

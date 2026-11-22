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
    Sparkles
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
        return <div className="min-h-screen bg-[#090a0d] text-zinc-400 p-8 font-mono text-sm">Loading workspace...</div>;
    }
    if (!problem) {
        return <div className="min-h-screen bg-[#090a0d] text-zinc-300 p-8">Problem not found.</div>;
    }

    const allPassed = runResult?.status === 'success' && runResult.results?.every(r => r.passed);
    const isAlreadySolved = completedProblems.includes(problemId);
    const questXP = getProblemXP(problem);
    const playerStats = calculatePlayerStats(language);
    const isAmz = problemId.startsWith('amz-') || problemId.startsWith('py-amz-');

    return (
        <div className="flex flex-col h-screen bg-[#090a0d] text-zinc-200 overflow-hidden font-sans">
            {/* Single-Row Zen Workspace Header — No Overflow */}
            <header className="h-14 border-b border-zinc-800/90 bg-[#0c0e13] flex items-center justify-between px-4 shrink-0 flex-nowrap gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                    <button
                        onClick={() => router.push(isAmz ? '/interview-prep' : '/')}
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white flex items-center gap-1 text-xs font-medium transition-colors cursor-pointer shrink-0"
                        title={isAmz ? 'Back to Amazon Prep' : 'Back to Curriculum Path'}
                    >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>{isAmz ? 'Amazon Prep' : 'Path'}</span>
                    </button>

                    {/* Step Navigator */}
                    <div className="flex items-center gap-1 bg-zinc-900/90 px-2 py-1 rounded-lg border border-zinc-800 text-xs shrink-0">
                        <button
                            onClick={() => nav.prevProblem && router.push(`/problems/${nav.prevProblem.id}`)}
                            disabled={!nav.prevProblem}
                            className="p-0.5 text-zinc-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                            title={nav.prevProblem ? `Previous: ${nav.prevProblem.title}` : 'No previous step'}
                        >
                            <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-zinc-300 px-1.5 font-mono">
                            {nav.currentIndexInLevel + 1} / {nav.totalInLevel}
                        </span>
                        <button
                            onClick={() => nav.nextProblem && router.push(`/problems/${nav.nextProblem.id}`)}
                            disabled={!nav.nextProblem}
                            className="p-0.5 text-zinc-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                            title={nav.nextProblem ? `Next: ${nav.nextProblem.title}` : 'No next step'}
                        >
                            <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                    </div>

                    <div className="hidden md:flex items-center gap-2 truncate">
                        <span className="text-xs text-zinc-400 truncate">
                            <span className="text-zinc-500 mr-1.5">{level?.title} •</span>
                            <span className="font-semibold text-zinc-100">{problem.title}</span>
                        </span>
                    </div>

                    <span className="text-[10px] px-2 py-0.5 rounded uppercase tracking-wider font-mono bg-zinc-900 text-zinc-300 border border-zinc-800 shrink-0">
                        {problem.difficulty}
                    </span>

                    <span
                        className={`hidden sm:inline-flex items-center gap-1 text-xs font-mono px-2 py-0.5 rounded border shrink-0 ${
                            isAlreadySolved
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : 'bg-zinc-900 text-zinc-400 border-zinc-800'
                        }`}
                    >
                        {isAlreadySolved ? (
                            <>
                                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                                Solved
                            </>
                        ) : (
                            <span>+{questXP} XP</span>
                        )}
                    </span>
                </div>

                {/* Right Controls */}
                <div className="flex items-center gap-2 shrink-0 flex-nowrap">
                    <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-400">
                        <span className="text-emerald-400 font-semibold">Lv.{playerStats.playerLevel}</span>
                        <span>•</span>
                        <span>{playerStats.trackXP} XP</span>
                    </div>

                    {nav.nextProblem && !nav.isLastInLevel && (
                        <button
                            onClick={() => router.push(`/problems/${nav.nextProblem!.id}`)}
                            className="hidden md:flex items-center gap-1 px-2.5 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                            title={`Next: ${nav.nextProblem.title}`}
                        >
                            Next <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                    )}

                    <select
                        value={language}
                        onChange={(e) => handleLanguageChange(e.target.value as 'cpp' | 'python')}
                        className="bg-zinc-900 text-zinc-200 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-medium outline-none focus:border-zinc-600 cursor-pointer"
                    >
                        <option value="cpp">C++</option>
                        <option value="python">Python 3</option>
                    </select>

                    <button
                        onClick={() => handleRun()}
                        disabled={isRunning}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg font-medium text-xs transition-colors disabled:opacity-50 cursor-pointer"
                    >
                        <Play className="w-3.5 h-3.5" />
                        {isRunning ? 'Running...' : 'Run'}
                    </button>

                    <button
                        onClick={() => handleRun()}
                        disabled={isRunning}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 rounded-lg font-semibold text-xs transition-colors disabled:opacity-50 cursor-pointer"
                    >
                        <Check className="w-3.5 h-3.5" /> Submit
                    </button>
                </div>
            </header>

            {/* Main Split Workspace */}
            <div className="flex flex-1 overflow-hidden">
                {/* Left Panel */}
                <div className="w-1/2 flex flex-col border-r border-zinc-800/90 bg-[#0c0e13] min-w-[300px]">
                    {/* Tabs */}
                    <div className="flex border-b border-zinc-800/90 px-3 pt-2 bg-[#0a0c10] shrink-0 gap-1">
                        <button
                            className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                                activeTab === 'problem'
                                    ? 'border-emerald-400 text-zinc-100'
                                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                            }`}
                            onClick={() => setActiveTab('problem')}
                        >
                            Problem
                        </button>
                        <button
                            className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                                activeTab === 'hints'
                                    ? 'border-emerald-400 text-zinc-100'
                                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                            }`}
                            onClick={() => setActiveTab('hints')}
                        >
                            Hints {problem.hints.length > 0 && `(${problem.hints.length})`}
                        </button>
                        <button
                            className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                                activeTab === 'solution'
                                    ? 'border-emerald-400 text-zinc-100'
                                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                            }`}
                            onClick={() => setActiveTab('solution')}
                        >
                            Solution
                        </button>
                    </div>

                    {/* Scrollable Problem Content */}
                    <div className="flex-1 overflow-y-auto p-6 max-w-none">
                        {activeTab === 'problem' && (
                            <div className="space-y-7">
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <div className="text-xs font-medium text-emerald-400">
                                            Level {level?.number || 1} • {level?.title}
                                        </div>
                                        <div className="text-xs text-zinc-500 font-mono">
                                            Step {nav.currentIndexInLevel + 1} of {nav.totalInLevel}
                                        </div>
                                    </div>
                                    <h1 className="text-2xl font-bold text-zinc-100 mb-4">{problem.title}</h1>

                                    <div className="flex gap-1.5 mb-6 flex-wrap">
                                        {problem.concepts.map((c) => (
                                            <span
                                                key={c}
                                                className="text-xs bg-zinc-900 text-zinc-300 px-2.5 py-0.5 rounded border border-zinc-800"
                                            >
                                                {c}
                                            </span>
                                        ))}
                                    </div>

                                    <div className="prose prose-invert prose-sm max-w-none text-zinc-300 leading-relaxed text-base">
                                        <ReactMarkdown>{problem.description}</ReactMarkdown>
                                    </div>
                                </div>

                                {problem.howToThink && problem.howToThink.length > 0 && (
                                    <div className="border border-zinc-800 bg-zinc-900/40 rounded-xl overflow-hidden">
                                        <button
                                            onClick={() => setHowToThinkExpanded(!howToThinkExpanded)}
                                            className="w-full flex items-center justify-between p-4 bg-zinc-900/80 hover:bg-zinc-800/80 transition-colors cursor-pointer"
                                        >
                                            <div className="font-semibold text-sm flex items-center gap-2 text-zinc-200">
                                                <BrainCircuit className="w-4 h-4 text-emerald-400" />
                                                How to Think About It
                                            </div>
                                            <ChevronRight
                                                className={`w-4 h-4 text-zinc-400 transition-transform ${
                                                    howToThinkExpanded ? 'rotate-90' : ''
                                                }`}
                                            />
                                        </button>
                                        {howToThinkExpanded && (
                                            <div className="p-4 text-sm text-zinc-300 space-y-2">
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
                                            <h3 className="font-semibold text-xs uppercase tracking-wider text-zinc-400 mb-2">
                                                Example {i + 1}
                                            </h3>
                                            <div className="bg-[#090a0d] p-4 rounded-xl border border-zinc-800/90 font-mono text-sm space-y-3">
                                                {ex.input && (
                                                    <div>
                                                        <span className="text-zinc-500 select-none text-xs">Input:</span>
                                                        <br />
                                                        <span className="text-zinc-200">{ex.input}</span>
                                                    </div>
                                                )}
                                                <div>
                                                    <span className="text-zinc-500 select-none text-xs">Output:</span>
                                                    <br />
                                                    <span className="text-emerald-300">{ex.output}</span>
                                                </div>
                                                {ex.explanation && (
                                                    <div className="text-zinc-400 font-sans text-xs pt-2 border-t border-zinc-800/80">
                                                        {ex.explanation}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {problem.whyThisMatters && (
                                    <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-4">
                                        <h3 className="font-semibold text-zinc-300 mb-1 text-xs uppercase tracking-wider">
                                            Why this matters
                                        </h3>
                                        <p className="text-zinc-400 text-sm leading-relaxed">
                                            {problem.whyThisMatters}
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'hints' && (
                            <div className="space-y-4">
                                <h2 className="text-lg font-bold mb-4 flex items-center gap-2 text-zinc-100">
                                    <Lightbulb className="w-4 h-4 text-amber-400" /> Hints
                                </h2>
                                {problem.hints.length === 0 ? (
                                    <div className="text-zinc-500 text-sm italic">
                                        No hints needed for this problem. Review the examples!
                                    </div>
                                ) : (
                                    problem.hints.map((hint, i) => (
                                        <div key={i} className="border border-zinc-800 rounded-xl p-4 bg-zinc-900/40">
                                            {i <= hintIndex ? (
                                                <div>
                                                    <div className="font-semibold text-emerald-400 mb-1.5 text-xs">
                                                        Hint {i + 1}
                                                    </div>
                                                    <div className="text-zinc-300 prose prose-invert prose-sm">
                                                        <ReactMarkdown>{hint}</ReactMarkdown>
                                                    </div>
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={() => revealHint(i)}
                                                    disabled={i > hintIndex + 1}
                                                    className={`px-3.5 py-1.5 rounded-lg font-medium text-xs transition-colors cursor-pointer ${
                                                        i === hintIndex + 1
                                                            ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200'
                                                            : 'bg-zinc-900 text-zinc-600 cursor-not-allowed'
                                                    }`}
                                                >
                                                    Reveal Hint {i + 1}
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
                                    <div className="text-center py-12 px-4 border border-zinc-800 rounded-2xl bg-zinc-900/30">
                                        <h3 className="text-lg font-bold text-zinc-100 mb-2">View Solution?</h3>
                                        <p className="text-zinc-400 mb-6 max-w-sm mx-auto text-xs leading-relaxed">
                                            Try using hints first. Viewing the solution is always available whenever you feel stuck.
                                        </p>
                                        <div className="flex gap-3 justify-center">
                                            <button
                                                onClick={() => setActiveTab('hints')}
                                                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-xl font-medium text-xs transition-colors cursor-pointer"
                                            >
                                                Use Hints Instead
                                            </button>
                                            <button
                                                onClick={unlockSolution}
                                                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 rounded-xl font-semibold text-xs transition-colors cursor-pointer"
                                            >
                                                Show Solution
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-6">
                                        {problem.approach && (
                                            <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-5">
                                                <h3 className="text-sm font-semibold text-emerald-400 mb-2">
                                                    Approach
                                                </h3>
                                                <div className="text-zinc-300 prose prose-invert prose-sm">
                                                    <ReactMarkdown>{problem.approach}</ReactMarkdown>
                                                </div>
                                            </div>
                                        )}

                                        {problem.pseudocode && (
                                            <div>
                                                <h3 className="text-sm font-semibold text-zinc-300 mb-2">
                                                    Pseudocode
                                                </h3>
                                                <pre className="bg-[#090a0d] p-4 rounded-xl border border-zinc-800 text-sm font-mono text-zinc-400 whitespace-pre-wrap">
                                                    {problem.pseudocode}
                                                </pre>
                                            </div>
                                        )}

                                        <div>
                                            <h3 className="text-sm font-semibold text-zinc-300 mb-2">
                                                {language === 'python' ? 'Python Solution' : 'C++ Solution'}
                                            </h3>
                                            <pre className="bg-[#090a0d] p-4 rounded-xl border border-zinc-800 overflow-x-auto text-sm font-mono text-zinc-200">
                                                <code>
                                                    {language === 'python'
                                                        ? problem.pythonSolution || problem.solution
                                                        : problem.solution}
                                                </code>
                                            </pre>

                                            <div className="mt-4 flex justify-between items-center bg-zinc-900/70 p-3.5 rounded-xl border border-zinc-800">
                                                <span className="text-xs text-zinc-400">
                                                    Now try writing it yourself in the editor.
                                                </span>
                                                <button
                                                    onClick={resetCode}
                                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                                                >
                                                    <RotateCcw className="w-3.5 h-3.5" /> Reset Editor
                                                </button>
                                            </div>
                                        </div>

                                        {problem.explanation && (
                                            <div>
                                                <h3 className="text-sm font-semibold text-zinc-300 mb-2">
                                                    Why this works
                                                </h3>
                                                <div className="text-zinc-300 prose prose-invert prose-sm">
                                                    <ReactMarkdown>{problem.explanation}</ReactMarkdown>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Execution Results Panel */}
                    {runResult && (
                        <div className="h-[38%] min-h-[250px] border-t border-zinc-800 bg-[#090a0d] flex flex-col z-10 shrink-0">
                            <div className="sticky top-0 bg-[#0c0e13] px-4 py-2.5 text-xs font-semibold border-b border-zinc-800 flex justify-between items-center z-20">
                                <span
                                    className={
                                        runResult.status === 'success' && allPassed
                                            ? 'text-emerald-400 flex items-center gap-2'
                                            : runResult.status === 'success'
                                            ? 'text-red-400 flex items-center gap-2'
                                            : 'text-amber-400 flex items-center gap-2'
                                    }
                                >
                                    {runResult.status === 'success' && allPassed && (
                                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                    )}
                                    {runResult.status === 'success' && !allPassed && (
                                        <XCircle className="w-4 h-4 text-red-400" />
                                    )}
                                    {runResult.status !== 'success' && (
                                        <AlertCircle className="w-4 h-4 text-amber-400" />
                                    )}

                                    {runResult.status === 'success' && allPassed
                                        ? 'Step Complete'
                                        : runResult.status === 'success'
                                        ? 'Incorrect Output'
                                        : runResult.status === 'compile_error'
                                        ? 'Compilation / Syntax Error'
                                        : 'System Error'}
                                </span>

                                {runResult.status === 'success' && (
                                    <span className="text-zinc-400 text-xs font-mono">
                                        {runResult.results?.filter(r => r.passed).length} / {runResult.results?.length}{' '}
                                        tests passed
                                    </span>
                                )}
                            </div>

                            <div className="p-4 text-sm font-mono flex-1 overflow-y-auto">
                                {runResult.status === 'compile_error' && (
                                    <div className="text-red-400 whitespace-pre-wrap bg-zinc-900 p-3 rounded-xl text-xs">
                                        {runResult.compilerOutput}
                                    </div>
                                )}

                                {runResult.status === 'success' && allPassed && (
                                    <div className="mb-4 bg-emerald-950/15 border border-emerald-500/30 p-5 rounded-xl font-sans">
                                        <div className="flex items-center justify-between mb-3">
                                            <h3 className="text-base font-bold text-emerald-400 flex items-center gap-2">
                                                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                                Step Completed (+{questXP} XP)
                                            </h3>
                                            <span className="text-xs text-zinc-400 font-mono">
                                                Step {nav.currentIndexInLevel + 1} of {nav.totalInLevel}
                                            </span>
                                        </div>

                                        <div className="pt-3 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-3">
                                            <button
                                                onClick={() => router.push(isAmz ? '/interview-prep' : '/')}
                                                className="px-3.5 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 font-medium rounded-lg text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                                            >
                                                <ChevronLeft className="w-3.5 h-3.5" />
                                                {isAmz ? 'Amazon Prep' : 'Path'}
                                            </button>

                                            <div className="flex items-center gap-2">
                                                {nav.nextProblem && !nav.isLastInLevel && (
                                                    <button
                                                        onClick={() => router.push(`/problems/${nav.nextProblem!.id}`)}
                                                        className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold rounded-lg text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                                                    >
                                                        <span>Continue to Next Step</span>
                                                        <ArrowRight className="w-3.5 h-3.5" />
                                                    </button>
                                                )}

                                                {nav.isLastInLevel && nav.nextLevel && nav.nextLevelFirstProblem && (
                                                    <button
                                                        onClick={() =>
                                                            router.push(`/problems/${nav.nextLevelFirstProblem!.id}`)
                                                        }
                                                        className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold rounded-lg text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                                                    >
                                                        <Sparkles className="w-3.5 h-3.5" />
                                                        <span>Start Level {nav.nextLevel.number}: {nav.nextLevel.title}</span>
                                                        <ArrowRight className="w-3.5 h-3.5" />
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
                                            className="mb-3 last:mb-0 bg-zinc-900/50 p-3 rounded-xl border border-zinc-800/80"
                                        >
                                            <div
                                                className={`font-semibold text-xs mb-1.5 flex items-center gap-2 ${
                                                    tc.passed ? 'text-emerald-400' : 'text-red-400'
                                                }`}
                                            >
                                                {tc.hidden ? 'Hidden Test Case' : `Test Case ${idx + 1}`}{' '}
                                                {tc.passed ? 'Passed' : 'Failed'}
                                            </div>

                                            {!tc.passed && !tc.hidden && (
                                                <div className="space-y-2 mt-2 text-xs">
                                                    {tc.input && (
                                                        <div>
                                                            <div className="text-zinc-500 text-[10px] uppercase mb-1 font-sans">
                                                                Input
                                                            </div>
                                                            <div className="bg-zinc-950 p-2 rounded text-zinc-300">
                                                                {tc.input}
                                                            </div>
                                                        </div>
                                                    )}

                                                    <div className="flex gap-3">
                                                        <div className="flex-1">
                                                            <div className="text-zinc-500 text-[10px] uppercase mb-1 font-sans">
                                                                Expected
                                                            </div>
                                                            <div className="bg-zinc-950 p-2 rounded text-emerald-400 border border-zinc-800 whitespace-pre-wrap">
                                                                {tc.expectedOutput}
                                                            </div>
                                                        </div>
                                                        <div className="flex-1">
                                                            <div className="text-zinc-500 text-[10px] uppercase mb-1 font-sans">
                                                                Actual
                                                            </div>
                                                            <div className="bg-zinc-950 p-2 rounded text-red-400 border border-zinc-800 whitespace-pre-wrap">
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
                <div className="w-1/2 flex flex-col bg-[#090a0d] relative min-w-[300px]">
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

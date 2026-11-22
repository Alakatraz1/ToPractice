"use client";

import React, { useRef, useEffect, useState, useCallback } from 'react';
import Editor, { loader } from '@monaco-editor/react';
import { EditorErrorBoundary } from './EditorErrorBoundary';
import { Lock } from 'lucide-react';

// Pin Monaco Editor to stable 0.52.2 to prevent the 0.55.1 view-line renderText/disposal race condition
loader.config({
    paths: {
        vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs',
    },
});

interface CodeEditorProps {
    code: string;
    language?: string;
    problemId?: string;
    onChange: (value: string) => void;
    onRun?: () => void;
    readOnly?: boolean;
}

export function CodeEditor({ 
    code, 
    language = 'cpp', 
    problemId = 'default',
    onChange, 
    onRun, 
    readOnly = false 
}: CodeEditorProps) {
    const editorRef = useRef<any>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const onRunRef = useRef(onRun);
    const [clipboardNotice, setClipboardNotice] = useState<string | null>(null);
    const noticeTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    const triggerClipboardNotice = useCallback((action: string) => {
        setClipboardNotice(`${action} is disabled — type the code yourself to build muscle memory.`);
        if (noticeTimeoutRef.current) {
            clearTimeout(noticeTimeoutRef.current);
        }
        noticeTimeoutRef.current = setTimeout(() => {
            setClipboardNotice(null);
        }, 2600);
    }, []);

    useEffect(() => {
        onRunRef.current = onRun;
    }, [onRun]);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const blockPaste = (e: Event) => {
            e.preventDefault();
            e.stopPropagation();
            triggerClipboardNotice('Pasting');
        };

        const blockCopy = (e: Event) => {
            e.preventDefault();
            e.stopPropagation();
            triggerClipboardNotice('Copying');
        };

        const blockCut = (e: Event) => {
            e.preventDefault();
            e.stopPropagation();
            triggerClipboardNotice('Cutting');
        };

        const blockDrop = (e: Event) => {
            e.preventDefault();
            e.stopPropagation();
            triggerClipboardNotice('Drag & drop');
        };

        // Capture phase ensures events are intercepted before Monaco's internal hidden textarea receives them
        container.addEventListener('paste', blockPaste, true);
        container.addEventListener('copy', blockCopy, true);
        container.addEventListener('cut', blockCut, true);
        container.addEventListener('drop', blockDrop, true);

        return () => {
            container.removeEventListener('paste', blockPaste, true);
            container.removeEventListener('copy', blockCopy, true);
            container.removeEventListener('cut', blockCut, true);
            container.removeEventListener('drop', blockDrop, true);
        };
    }, [triggerClipboardNotice]);

    useEffect(() => {
        return () => {
            if (noticeTimeoutRef.current) {
                clearTimeout(noticeTimeoutRef.current);
            }
            if (editorRef.current) {
                try {
                    editorRef.current = null;
                } catch {}
            }
        };
    }, []);

    function handleEditorDidMount(editor: any, monaco: any) {
        editorRef.current = editor;
        
        try {
            // Add keyboard shortcut for running code (Cmd/Ctrl + Enter)
            editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
                if (onRunRef.current) {
                    onRunRef.current();
                }
            });

            // Override & block Copy / Cut / Paste shortcuts inside Monaco Editor
            editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyV, () => {
                triggerClipboardNotice('Pasting');
            });
            editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyC, () => {
                triggerClipboardNotice('Copying');
            });
            editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyX, () => {
                triggerClipboardNotice('Cutting');
            });
            editor.addCommand(monaco.KeyMod.Shift | monaco.KeyCode.Insert, () => {
                triggerClipboardNotice('Pasting');
            });
            editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Insert, () => {
                triggerClipboardNotice('Copying');
            });

            // Intercept raw keydown on the editor for any Ctrl/Cmd + C/V/X or Shift + Insert combinations
            editor.onKeyDown((e: any) => {
                const isCtrlOrCmd = e.ctrlKey || e.metaKey;
                const key = e.keyCode;
                if (
                    (isCtrlOrCmd && (key === monaco.KeyCode.KeyV || key === monaco.KeyCode.KeyC || key === monaco.KeyCode.KeyX || key === monaco.KeyCode.Insert)) ||
                    (e.shiftKey && key === monaco.KeyCode.Insert)
                ) {
                    e.preventDefault();
                    e.stopPropagation();
                    triggerClipboardNotice('Copy & Paste');
                }
            });
        } catch {}

        editor.onDidDispose(() => {
            if (editorRef.current === editor) {
                editorRef.current = null;
            }
        });
    }

    const safeProblemId = (problemId || 'current').replace(/[^a-zA-Z0-9_-]/g, '_');
    const modelPath = `problem_${safeProblemId}.${language === 'python' ? 'py' : 'cpp'}`;

    return (
        <EditorErrorBoundary fallbackCode={code}>
            <div
                ref={containerRef}
                onContextMenu={(e) => {
                    e.preventDefault();
                    triggerClipboardNotice('Right-click menu');
                }}
                className="w-full h-full border border-zinc-800/90 rounded-md overflow-hidden bg-[#090a0d] relative"
            >
                {/* Subtle Zen Notification Toast when student tries to Copy/Paste */}
                {clipboardNotice && (
                    <div className="absolute top-3 right-4 z-50 flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-900/95 border border-emerald-500/40 text-zinc-200 text-xs font-medium shadow-xl pointer-events-none animate-in fade-in duration-150">
                        <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{clipboardNotice}</span>
                    </div>
                )}

                <Editor
                    key={`editor-${safeProblemId}-${language}`}
                    path={modelPath}
                    height="100%"
                    language={language}
                    defaultLanguage={language}
                    theme="vs-dark"
                    value={code}
                    onChange={(value) => onChange(value || '')}
                    onMount={handleEditorDidMount}
                    options={{
                        minimap: { enabled: false },
                        fontSize: 14,
                        fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
                        scrollBeyondLastLine: false,
                        smoothScrolling: true,
                        padding: { top: 16, bottom: 16 },
                        readOnly: readOnly,
                        automaticLayout: true,
                        contextmenu: false,
                        dropIntoEditor: { enabled: false },
                    }}
                />
            </div>
        </EditorErrorBoundary>
    );
}

"use client";

import { useEffect } from 'react';
import { restoreProgressFromServer } from '@/lib/progress';

export function ProgressSyncProvider() {
    useEffect(() => {
        // 1. Initial background restore & bidirectional merge on app load
        restoreProgressFromServer();

        // 2. Automatically sync when the browser tab gains focus
        const handleFocus = () => {
            restoreProgressFromServer();
        };

        // 3. Global application-wide copy/cut/paste/drop blocker so students write code themselves
        const blockClipboardEvent = (e: Event) => {
            e.preventDefault();
            e.stopPropagation();
        };

        const blockGlobalShortcut = (e: KeyboardEvent) => {
            const isCtrlOrCmd = e.ctrlKey || e.metaKey;
            const key = e.key?.toLowerCase();
            if (
                (isCtrlOrCmd && (key === 'c' || key === 'v' || key === 'x' || key === 'insert')) ||
                (e.shiftKey && key === 'insert')
            ) {
                e.preventDefault();
                e.stopPropagation();
            }
        };

        window.addEventListener('focus', handleFocus);
        document.addEventListener('copy', blockClipboardEvent, true);
        document.addEventListener('cut', blockClipboardEvent, true);
        document.addEventListener('paste', blockClipboardEvent, true);
        document.addEventListener('drop', blockClipboardEvent, true);
        document.addEventListener('dragstart', blockClipboardEvent, true);
        document.addEventListener('keydown', blockGlobalShortcut, true);

        return () => {
            window.removeEventListener('focus', handleFocus);
            document.removeEventListener('copy', blockClipboardEvent, true);
            document.removeEventListener('cut', blockClipboardEvent, true);
            document.removeEventListener('paste', blockClipboardEvent, true);
            document.removeEventListener('drop', blockClipboardEvent, true);
            document.removeEventListener('dragstart', blockClipboardEvent, true);
            document.removeEventListener('keydown', blockGlobalShortcut, true);
        };
    }, []);

    return null;
}

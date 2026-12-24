import { useState, useEffect, useRef, useCallback } from "react";

import { stripExpanded, normalize, validateAutomation } from "@/Components/Automation/automationSchemas";
import { requestSuggestion } from "@/Components/Automation/llmStream";

// When a suggestion is asked for. Deterministic, and deliberately rare:
export const IDLE_MS = 4000;       // the caregiver stopped editing for this long
export const MIN_GAP_MS = 60000;   // and the last request (or answer) was at least this long ago
export const EDITS_EVERY = 3;      // and either this many manual edits happened since the last request
//                                    or the shape changed (a trigger, condition or action was added/removed)

const KEY = "automation-suggestions";

const shape = a =>
    [
        (a.trigger || []).map(x => x.trigger || x.platform).join(","),
        (a.condition || []).length,
        (a.action || []).length
    ].join("|");

function readEnabled() {
    try {
        return window.localStorage.getItem(KEY) !== "off";
    } catch {
        return true;
    }
}

/**
 * One suggestion at a time for the automation being edited.
 *
 *  - `edits`: a number that goes up on every manual edit (not on changes the
 *    assistant makes in the chat).
 *  - `busy`: the assistant is answering in the chat; no request is made then.
 *
 * Returns { suggestion, accept(), dismiss(), enabled, setEnabled }.
 * `accept()` returns the suggested automation (the caller applies it).
 */
export function useSuggestion({ automation, ctx, edits, busy, language }) {
    const [suggestion, setSuggestion] = useState(null);
    const [lookingForSuggestion,setLookingForSuggestion]=useState(false)
    const [enabled, setEnabledState] = useState(readEnabled);

    const last = useRef({ at: 0, edits: 0, shape: shape(automation), dismissed: [] });
    const controller = useRef(null);

    const hash = JSON.stringify(stripExpanded(normalize(automation)));

    const cancel = useCallback(() => {
        controller.current?.abort();
        controller.current = null;
    }, []);

    // Any change makes a shown suggestion stale and cancels a pending request.
    useEffect(() => {
        setSuggestion(null);
        cancel();
    }, [hash, cancel]);

    // The chat is working: stay out of its way.
    useEffect(() => {
        if (busy) cancel();
    }, [busy, cancel]);

    useEffect(() => cancel, [cancel]);

    useEffect(() => {
        if (!enabled || busy || suggestion || edits === 0) return undefined;

        const l = last.current;
        const due = edits - l.edits >= EDITS_EVERY || shape(automation) !== l.shape;
        if (!due) return undefined;

        // only a complete, valid automation is worth a suggestion
        if (!automation.trigger?.length || !automation.action?.length) return undefined;
        if (validateAutomation(automation, ctx).length > 0) return undefined;

        const wait = Math.max(IDLE_MS, l.at + MIN_GAP_MS - Date.now());
        const timer = setTimeout(async () => {
            const request = new AbortController();
            controller.current = request;
            last.current = { ...l, at: Date.now(), edits, shape: shape(automation) };

            const { meta, ...toSend } = automation;
            try {
                setLookingForSuggestion(true)
                const result = await requestSuggestion(toSend, {
                    language,
                    dismissed: last.current.dismissed,
                    signal: request.signal
                });
                setLookingForSuggestion(false)
                if (!request.signal.aborted && result) setSuggestion(result);
            } catch (error) {
                setLookingForSuggestion(false)
                if (error.name !== "AbortError") console.error("Suggestion failed:", error);
            }
        }, wait);

        

        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [hash, edits, enabled, busy, suggestion]);

    const dismiss = useCallback(() => {
        if (suggestion) {
            last.current.dismissed = [...last.current.dismissed, suggestion.reason].slice(-5);
        }
        last.current.at = Date.now();
        setSuggestion(null);
    }, [suggestion]);

    const accept = useCallback(() => {
        last.current.at = Date.now();
        const accepted = suggestion?.automation ?? null;
        setSuggestion(null);
        return accepted;
    }, [suggestion]);

    const setEnabled = useCallback(value => {
        setEnabledState(value);
        try {
            window.localStorage.setItem(KEY, value ? "on" : "off");
        } catch {
            /* a preference, not essential */
        }
        if (!value) {
            cancel();
            setSuggestion(null);
        }
    }, [cancel]);

    return { suggestion,lookingForSuggestion, accept, dismiss, enabled, setEnabled };
}
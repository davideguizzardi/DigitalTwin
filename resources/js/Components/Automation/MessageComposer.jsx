
import { useState, useRef, useLayoutEffect } from "react";

export function MessageComposer({
    value,
    onChange,
    onSend,
    disabled,
    leftActions,
    rightActions
}) {
    const [multiline, setMultiline] = useState(false);

    const inputRef = useRef(null);
    const textareaRef = useRef(null);
    const mirrorRef = useRef(null);
    const containerRef = useRef(null);

    const measureText = () => {
        const mirror = mirrorRef.current;
        const container = containerRef.current;

        if (!mirror || !container) return;

        const leftWidth =
            container.querySelector("[data-left-actions]")?.offsetWidth || 0;

        const rightWidth =
            container.querySelector("[data-right-actions]")?.offsetWidth || 0;

        const availableWidth =
            container.clientWidth - leftWidth - rightWidth;

        // Measure the actual rendered text width
        const textWidth = mirror.getBoundingClientRect().width;

        // Small threshold to avoid switching too early
        setMultiline(textWidth > availableWidth - 4);
    };

    const handleChange = (e) => {
        onChange(e.target.value);
    };

    useLayoutEffect(() => {
        measureText();
    }, [value]);

    // Recalculate when the composer changes width
    useLayoutEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const observer = new ResizeObserver(measureText);
        observer.observe(container);

        return () => observer.disconnect();
    }, []);

    // Focus and resize textarea when switching to multiline
    useLayoutEffect(() => {
        if (multiline && textareaRef.current) {
            const textarea = textareaRef.current;

            textarea.style.height = "auto";
            textarea.style.height = `${textarea.scrollHeight}px`;

            textarea.focus();
            textarea.setSelectionRange(value.length, value.length);
        } else if (!multiline && inputRef.current) {
            const input = inputRef.current;

            input.focus();
            input.setSelectionRange(value.length, value.length);
        }
    }, [multiline]);

    const handleKeyDown = (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            if (value.trim()) onSend();
        }
    };

    return (
        <div
            ref={containerRef}
            className="relative flex flex-col w-full border border-gray-300 rounded-lg dark:border-gray-600 dark:bg-gray-800"
        >
            {/* Hidden text measurement element */}
            <span
                ref={mirrorRef}
                className="absolute invisible whitespace-pre pointer-events-none p-0 border-0"
                style={{
                    font: "inherit",
                    letterSpacing: "inherit"
                }}
                aria-hidden="true"
            >
                {value || " "}
            </span>

            {/* Expanded textarea */}
            {multiline && (
                <textarea
                    ref={textareaRef}
                    value={value}
                    onChange={handleChange}
                    onKeyDown={handleKeyDown}
                    disabled={disabled}
                    rows={1}
                    className="w-full resize-none overflow-hidden bg-transparent rounded-t-lg p-2 outline-none focus:ring-0 focus:outline-none border-0"
                />
            )}

            {/* Bottom action row */}
            <div className="flex items-center w-full">

                {leftActions && (
                    <div
                        data-left-actions
                        className="flex items-center shrink-0"
                    >
                        {leftActions}
                    </div>
                )}

                {!multiline ? (
                    <input
                        ref={inputRef}
                        value={value}
                        onChange={handleChange}
                        onKeyDown={handleKeyDown}
                        disabled={disabled}
                        className="flex-1 min-w-0 bg-transparent outline-none focus:ring-0 focus:outline-none border-0 p-2"
                    />
                ) : (
                    <div className="flex-1 min-w-0" />
                )}

                <div
                    data-right-actions
                    className="flex items-center shrink-0"
                >
                    {rightActions}
                </div>

            </div>
        </div>
    );
}

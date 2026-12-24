// Components/Automation/llmStream.js
//
// POST /llm/chat/stream and read its server-sent events.
//
//   await streamChat("turn the plug on at six", event => { ... });
//
// Events (all JSON, with a `type`):
//   started
//   tool_call          { name }                     the model is submitting an automation
//   validation_failed  { attempt, count }           it was refused, the model is fixing it
//   saved              { automation, diff }         the automation was saved
//   message            { message, refs, saved, automation, diff }   the final answer
//   error              { code: "busy" | "failed", detail }
// The returned promise resolves when the stream ends and rejects if the request
// itself fails. The history (llmService.getMessages) stays the source of truth.

import { backend } from "@/Components/Commons/Constants";

export async function streamChat(message, onEvent, { signal } = {}) {
    const response = await fetch(`${backend}/llm/chat/stream`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
            // TODO: add whatever your api layer adds to every request (token, ...)
        },
        // credentials: "include",   // TODO: if you authenticate with cookies
        body: JSON.stringify({ message }),
        signal
    });

    if (!response.ok || !response.body) {
        const detail = await response.text().catch(() => "");
        throw new Error(`Chat request failed (${response.status}) ${detail}`.trim());
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");

        // events are separated by a blank line
        let end;
        while ((end = buffer.indexOf("\n\n")) >= 0) {
            const raw = buffer.slice(0, end);
            buffer = buffer.slice(end + 2);

            const data = raw
                .split("\n")
                .filter(line => line.startsWith("data:"))     // ": keep-alive" lines have none
                .map(line => line.slice(5).trimStart())
                .join("\n");
            if (!data) continue;

            let event;
            try {
                event = JSON.parse(data);
            } catch {
                console.error("Unreadable chat event:", data);
                continue;
            }
            onEvent(event);
        }
    }
}

// ---- the person the caregiver is working for ----
// The backend looks the user up by username, keeps the selection and tells the model
// about it on every turn. Changing the person resets the conversation
// (the answer has reset: true, and the caller should clear its chat messages).

export async function setChatContext(user) {
    const response = await fetch(`${backend}/llm/context`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json"
            // TODO: same auth as streamChat
        },
        // `therapy` is only used if the backend's user row has none
        body: JSON.stringify({ username: user?.username ?? null, therapy: user?.therapy ?? null })
    });
    if (!response.ok) throw new Error(`Could not set the chat context (${response.status})`);
    return response.json();      // { user_id, reset }
}

export async function getChatContext() {
    const response = await fetch(`${backend}/llm/context`);
    if (!response.ok) throw new Error(`Could not read the chat context (${response.status})`);
    return response.json();      // { user_id }
}

// ---- proactive suggestion ----
// Asks the backend for one suggested improvement of the automation. Resolves to
// { reason, automation, diff } or null. `signal` (AbortController) cancels it.
export async function requestSuggestion(automation, { language, dismissed, signal } = {}) {
    const response = await fetch(`${backend}/llm/suggest`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
            // TODO: same auth as streamChat
        },
        body: JSON.stringify({ automation, language: language ?? null, dismissed: dismissed ?? [] }),
        signal
    });
    if (!response.ok) throw new Error(`Could not get a suggestion (${response.status})`);
    return (await response.json()).suggestion ?? null;
}
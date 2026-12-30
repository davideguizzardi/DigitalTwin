import { useState, useEffect, useMemo, useRef, useCallback } from "react";

import { Avatar, Label, Modal, TextInput, Textarea } from "flowbite-react";
import AutomationView from "@/Components/Automation/AutomationView";
import AutomationStart from "@/Components/Automation/AutomationStart";
import { diffToPills } from "@/Components/Automation/diffPills";
import {
    TriggerEditor,
    ConditionsEditor,
    ActionsEditor
} from "@/Components/Automation/AutomationEditors";
import {
    normalize,
    stripExpanded,
    getTrigger,
    validateAutomation,
    buildPreview,
    normalizeServices
} from "@/Components/Automation/automationSchemas";

import {
    StyledDiv,
    StyledButton
} from "@/Components/Commons/StyledBasedComponents";

import { useTranslation } from "react-i18next";

import {
    entityService,
    deviceService,
    automationService,
    llmService,
    userService
} from "@/Api";
import UserSelect from "@/Components/Commons/UserSelect";

import { backend, getIcon, ThinkingAnimation } from "@/Components/Commons/Constants";
import ChatMarkdown from "@/Components/Automation/Chat";
import ContextDrawer from "@/Components/Automation/ContextDrawer";
import { streamChat, setChatContext, getChatContext } from "@/Components/Automation/llmStream";
import { MessageComposer } from "@/Components/Automation/MessageComposer";
import { useSuggestion } from "@/Components/Automation/useSuggestions";
import SuggestionCard from "@/Components/Automation/SuggestionCard";

const createEmptyAutomation = () => ({
    id: Math.floor(1000000000000 + Math.random() * 9000000000000).toString(),
    alias: "",
    description: "",
    trigger: [],
    condition: [],
    action: [],
    mode: "single"
});


const PILL_STYLE = {
    added: "bg-green-100 text-green-800",
    removed: "bg-red-100 text-red-800",
    changed: "bg-amber-100 text-amber-800"
};
const PILL_SIGN = { added: "+", removed: "−", changed: "~" };

// What the assistant changed, as small pills under its message.
function DiffPills({ entry, ctx }) {
    const { t } = useTranslation();
    if (!entry) return null;

    const pills =
        entry.saved && entry.diff
            ? diffToPills(entry.diff, entry.snapshot, ctx, t)
            : [];

    // The caregiver can always tell whether a reply changed something.
    if (pills.length === 0) {
        return (
            <div className="mt-2 flex flex-row flex-wrap gap-1">
                <span className="rounded-full px-2 py-0.5 text-xs bg-gray-200 text-gray-700">
                    {t("automation_creation.no_changes_made")}
                </span>
            </div>
        );
    }

    return (
        <div className="mt-2 flex flex-row flex-wrap gap-1">
            {pills.map(p => (
                <span
                    key={p.op + p.text}
                    className={`rounded-full px-2 py-0.5 text-xs ${PILL_STYLE[p.op]}`}
                >
                    {PILL_SIGN[p.op]} {p.text}
                </span>
            ))}
        </div>
    );
}

// A confirmation (or, without onConfirm, a plain message) in a modal.
// dialog = null | { message, onConfirm? }
function ConfirmModal({ dialog, onClose }) {
    const { t } = useTranslation();

    return (
        <Modal show={!!dialog} size="md" onClose={onClose} popup>
            <Modal.Header />
            <Modal.Body>
                <p className="text-center text-lg text-gray-700">{dialog?.message}</p>
                <div className="mt-6 flex flex-row justify-center gap-3">
                    {dialog?.onConfirm ? (
                        <>
                            <StyledButton
                                variant="primary"
                                type="button"
                                onClick={() => {
                                    const confirmed = dialog.onConfirm;
                                    onClose();
                                    confirmed();
                                }}
                            >
                                {t("confirm")}
                            </StyledButton>
                            <StyledButton variant="secondary" type="button" onClick={onClose}>
                                {t("cancel")}
                            </StyledButton>
                        </>
                    ) : (
                        <StyledButton variant="primary" type="button" onClick={onClose}>
                            {t("OK")}
                        </StyledButton>
                    )}
                </div>
            </Modal.Body>
        </Modal>
    );
}

export default function AddAutomation() {
    const { t, i18n } = useTranslation();

    const [users, setUsers] = useState([])

    // `automation` is the single source of truth for rendering. Every change
    // (manual or coming from the chat/LLM) goes through updateAutomation or
    // setAutomation(normalize(...)).
    const [automation, setAutomation] = useState(() =>
        normalize(createEmptyAutomation())
    );

    const [editMode, setEditMode] = useState(false)

    // The start page (AutomationStart) shows first, unless there is already
    // something to continue. `loaded` = history and current automation fetched.
    const [started, setStarted] = useState(false);
    const [loaded, setLoaded] = useState(false);

    // The confirmation modal (see ConfirmModal).
    const [dialog, setDialog] = useState(null);

    // Counts the caregiver's manual edits (not the assistant's changes in the chat);
    // useSuggestion uses it to decide when to ask for a suggestion.
    const [edits, setEdits] = useState(0);

    // The context drawer over the chat (see ContextDrawer): null = closed,
    // { type, id: null } = a list, { type, id } = one item. A link in the
    // chat opens it directly on its subject (automation:current included).
    const [panel, setPanel] = useState(null);

    const openRef = useCallback(ref => setPanel(ref), []);

    // The person the caregiver is working for. The backend keeps it and tells the
    // model on every turn; here we only send it when the select changes.
    const [selectedUserId, setSelectedUserId] = useState(null);

    const selectUser = useCallback(
        async choice => {
            // accepts a user object, an id, or null (clear)
            const id = choice && typeof choice === "object" ? choice.id : choice;
            const user = id == null ? null : users?.find(u => u.id === id) ?? null;
            const previous = selectedUserId;
            setSelectedUserId(user ? user.id : null);
            try {
                const result = await setChatContext(user);
                // a different person starts a new conversation
                if (result.reset) setMessages([]);
            } catch (e) {
                console.error("Could not send the selected user to the assistant:", e);
                setSelectedUserId(previous);      // keep the select in step with the backend
            }
        },
        [users, selectedUserId]
    );

    // After a reload, show the selection the backend still has.
    useEffect(() => {
        getChatContext()
            .then(c => setSelectedUserId(c.user_id ?? null))
            .catch(e => console.error(e));
    }, []);

    const [entityList, setEntityList] = useState([]);
    const [deviceList, setDeviceList] = useState([]);

    // Service catalog keyed by entity_id: { entity_id: { service: def } }.
    // Filled by loadServices(), which the action editor calls when a device
    // is selected (using the device's state_entity_id).
    const [serviceMap, setServiceMap] = useState({});
    const serviceRequests = useRef(new Map());
    const mounted = useRef(true);

    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
        };
    }, []);

    // Fetch the services of one entity. One request per entity (cached, also
    // while in flight); resolves to the services, or undefined on failure
    // (a failed request is forgotten so the next call retries).
    const loadServices = useCallback(async entityId => {
        if (!entityId) return undefined;

        if (!serviceRequests.current.has(entityId)) {
            const request = entityService
                .getServices(entityId)
                .then(res => {
                    const services = normalizeServices(res);
                    if (!services) {
                        throw new Error("Unexpected services response");
                    }

                    if (mounted.current) {
                        setServiceMap(prev => ({
                            ...prev,
                            [entityId]: services
                        }));
                    }

                    return services;
                })
                .catch(error => {
                    serviceRequests.current.delete(entityId);
                    console.error(
                        `Error loading services for ${entityId}:`,
                        error
                    );
                    return undefined;
                });

            serviceRequests.current.set(entityId, request);
        }

        return serviceRequests.current.get(entityId);
    }, []);

    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState("");
    const [isAnswering, setIsAnswering] = useState(false);

    const ctx = useMemo(
        () => ({
            devices: deviceList,
            entities: entityList,
            services: serviceMap,
            loadServices
        }),
        [deviceList, entityList, serviceMap, loadServices]
    );

    const preview = useMemo(
        () => buildPreview(automation, ctx),
        [automation, ctx]
    );


    // Load the automation being edited and the chat history.
    useEffect(() => {
        const pullCurrent = async () => {
            try {
                const current = await automationService.getCurrent();
                if (current) {
                    setAutomation(normalize(current));
                }

                const msgs = await llmService.getMessages();
                setMessages(msgs.messages || []);
            } finally {
                setLoaded(true);
            }
        };

        pullCurrent();
    }, []);


    // Load entities and devices.
    useEffect(() => {
        let cancelled = false;

        async function pullData() {
            try {
                const entities = await entityService.getAll();
                const devices = await deviceService.getAll(false);
                const users = await userService.getUsers()

                if (cancelled) return;
                setEntityList(entities);
                setDeviceList(devices);
                setUsers(users)

            } catch (error) {
                console.error("Error loading automation data:", error);
            }
        }

        pullData();

        return () => {
            cancelled = true;
        };
    }, []);


    // -----------------------------------------------------------------------
    // Updates
    // -----------------------------------------------------------------------

    // Persist + render. Manual edits invalidate the backend "expanded_*"
    // metadata (names, etc.), so those are dropped; the preview rebuilds
    // them locally.
    function updateAutomation(next) {
        setEdits(n => n + 1);          // a manual edit: it can lead to a suggestion
        const cleaned = stripExpanded(normalize(next));
        automationService.setCurrent(cleaned);
        setAutomation(cleaned);
    }

    function patchAutomation(patch) {
        updateAutomation({ ...automation, ...patch });
    }


    function buildAutomation() {

        const errors = validateAutomation(automation, ctx);
        if (errors.length > 0) {
            alert(t(errors[0]));
            return;
        }

        if (!automation.action?.length) {
            alert(t("actionRequired"));
            return;
        }
        const { meta, ...metalessAutomation } = automation
        automationService.add(metalessAutomation)
        return automation;
    }


    // Start over with an empty automation (kept as the current one on the backend).
    function resetAutomation() {
        setDialog({
            message: t("automation_creation.clear_the_current_automation_and_start_a_new_one"),
            onConfirm: () => updateAutomation(createEmptyAutomation())
        });
    }


    // -----------------------------------------------------------------------
    // Chat
    // -----------------------------------------------------------------------

    // { [message index]: { saved, diff, snapshot } } for the assistant's replies.
    // It comes from the history (the backend stores the outcome of every reply),
    // so it survives a reload. Replies without an outcome (older ones) show nothing.
    const diffs = useMemo(() => {
        const out = {};
        messages.forEach((m, i) => {
            if (m.role === "assistant" && m.outcome) {
                out[i] = {
                    saved: m.outcome.saved,
                    diff: m.outcome.diff,
                    snapshot: m.outcome.snapshot ? normalize(m.outcome.snapshot) : undefined
                };
            }
        });
        return out;
    }, [messages]);

    // What the assistant is doing right now ("Checking the automation…").
    const [status, setStatus] = useState(null);

    const sendMessage = async () => {
        const text = newMessage;

        setMessages(prev => [...prev, { role: "user", content: text }]);
        setNewMessage("");
        setIsAnswering(true);
        setStatus(null);

        let final = null;     // the "message" event: the answer
        let failure = null;   // an "error" event, or the request failing

        try {
            await streamChat(text, event => {
                switch (event.type) {
                    case "tool_call":
                        setStatus(t("automation_creation.checking_the_automation"));
                        break;
                    case "validation_failed":
                        setStatus(t("automation_creation.fixing_count_problem_s", { count: event.count }));
                        break;
                    case "claim_without_save":
                        setStatus(t("automation_creation.making_sure_the_change_was_saved"));
                        break;
                    case "saved":
                        // visible right away, before the answer is written
                        setAutomation(normalize(event.automation));
                        setStatus(t("automation_creation.saved_writing_the_answer"));
                        break;
                    case "message":
                        final = event;
                        break;
                    case "error":
                        console.error("Chat error:", event.code, event.detail);
                        failure = event;
                        break;
                    default:
                        break;
                }
            });
        } catch (error) {
            console.error("Chat stream failed:", error);
            failure = failure ?? { code: "failed" };
        }

        try {
            // The history is the source of truth for the messages (it also has their links).
            const msgs = await llmService.getMessages();
            const list = msgs.messages || [];

            if (final) {
                if (final.saved) {
                    setAutomation(normalize(final.automation));
                }
                setMessages(list);
            } else {
                // No answer arrived (error, dropped connection): resync with the server.
                const current = await automationService.getCurrent();
                if (current) {
                    setAutomation(normalize(current));
                }
                setMessages(
                    failure
                        ? [...list, {
                            role: "assistant",
                            outcome: { saved: false },
                            content: failure.code === "busy"
                                ? t("I'm still working on your previous message.")
                                : t("Something went wrong. Please try again.")
                        }]
                        : list
                );
            }
        } finally {
            setIsAnswering(false);
            setStatus(null);
        }
    };

    // One suggested improvement at a time, shown at the bottom of the left section.
    const { suggestion, lookingForSuggestion, accept, dismiss, enabled, setEnabled } = useSuggestion({
        automation,
        ctx,
        edits,
        busy: isAnswering,
        language: i18n.language
    });

    const acceptSuggestion = () => {
        const suggested = accept();
        if (suggested) updateAutomation(normalize(suggested));
    };

    // Clear the conversation with the assistant (the automation is kept).
    const resetChat = () => {
        if (isAnswering) return;

        setDialog({
            message: t("automation_creation.clear_the_conversation_with_the_assistant"),
            onConfirm: async () => {
                try {
                    await llmService.deleteMessages();
                    setMessages([]);
                } catch (error) {
                    console.error("Could not clear the conversation:", error);
                    setDialog({ message: t("Could not clear the conversation.") });
                }
            }
        });
    };

    const textareaRef = useRef(null);

    // The start page: only for a new automation with no chat yet. It must stay
    // after every hook above.
    const hasContent =
        messages.length > 0 ||
        !!getTrigger(automation) ||
        automation.action?.length > 0;

    // Nothing entered yet / ready to be saved. Used to show only what makes sense.
    const isEmpty =
        !automation.alias?.trim() &&
        !automation.description?.trim() &&
        !getTrigger(automation) &&
        !automation.condition?.length &&
        !automation.action?.length;

    const canSave =
        !isEmpty &&
        automation.action?.length > 0 &&
        validateAutomation(automation, ctx).length === 0;

    if (!loaded) return null; // or a spinner

    if (!started && !hasContent) {
        return (
            <AutomationStart
                onChoose={mode => {
                    if (mode === "manual") setEditMode(true); // open the editor
                    setStarted(true);                         // "chat": the normal page
                }}
            />
        );
    }

    return (
        <div className="grid grid-cols-2 gap-3 p-5 h-[95vh]">
            <ConfirmModal dialog={dialog} onClose={() => setDialog(null)} />
            {automation && Object.keys(automation).length > 0 &&


                <StyledDiv variant="primary" className="flex flex-col gap-2 max-h-[95vh]">
                    <div className="flex-1 flex overflow-y-auto">
                        <form
                            className="flex flex-col gap-3 w-full"
                        >


                            {/* Automation name */}
                            <div className="block">
                                {editMode ?

                                    <>
                                        <Label className={"text-sm"} htmlFor="name" value={t("nameLabel")} />

                                        <TextInput
                                            id="name"
                                            type="text"
                                            placeholder={t("namePlaceholder")}
                                            value={automation.alias || ""}
                                            onChange={event =>
                                                patchAutomation({ alias: event.target.value })
                                            }
                                            required
                                        />
                                    </>
                                    :
                                    <h1 className="text-xl font-semibold">
                                        {automation.alias}
                                    </h1>
                                }
                            </div>


                            {/* Automation description */}
                            <div className="block">

                                {editMode ?
                                    <>

                                        <Label
                                            htmlFor="description"
                                            value={t("descriptionLabel")}
                                        />

                                        <Textarea
                                            id="description"
                                            placeholder={t("descriptionPlaceholder")}
                                            value={automation.description || ""}
                                            onChange={event =>
                                                patchAutomation({
                                                    description: event.target.value
                                                })
                                            }
                                            rows={3}
                                        />
                                    </>
                                    :
                                    <p className="mb-4">
                                        {automation.description}
                                    </p>
                                }
                            </div>





                            {editMode ? (
                                <div className="flex flex-col gap-5">

                                    <TriggerEditor
                                        value={getTrigger(automation)}
                                        ctx={ctx}
                                        onChange={trigger =>
                                            patchAutomation({ trigger: trigger ? [trigger] : [] })
                                        }
                                    />

                                    <ConditionsEditor
                                        value={automation.condition}
                                        ctx={ctx}
                                        onChange={condition =>
                                            patchAutomation({ condition })
                                        }
                                    />

                                    <ActionsEditor
                                        value={automation.action}
                                        ctx={ctx}
                                        onChange={action =>
                                            patchAutomation({ action })
                                        }
                                    />

                                </div>
                            ) : isEmpty ? (
                                <div className="flex flex-col items-center gap-3 rounded-md border border-dashed border-gray-300 bg-gray-50 p-8 text-center">
                                    <p className="text-lg font-semibold">
                                        {t("automation_creation.this_automation_is_still_empty")}
                                    </p>
                                    <p className="text-gray-600">
                                        {t("automation_creation.tell_the_assistant_on_the_right_what_you_need")}
                                    </p>
                                    <p className="text-gray-600">
                                        {t("automation_creation.or_add_the_trigger_conditions_and_actions")}
                                    </p>
                                    <StyledButton
                                        variant="secondary"
                                        type="button"
                                        onClick={() => setEditMode(true)}
                                    >
                                        <div className="flex flex-row gap-2 items-center">
                                            {getIcon("edit")}
                                            {t("automation_creation.add_elements_yourself")}
                                        </div>
                                    </StyledButton>
                                </div>
                            ) : (
                                <AutomationView
                                    automation={automation}
                                    ctx={ctx}
                                // later, to edit one sentence at a time instead of
                                // switching to the editor: onChange={patchAutomation}
                                />
                            )}

                        </form>
                    </div>



                    <SuggestionCard
                        suggestion={suggestion}
                        pills={
                            suggestion && (
                                <DiffPills
                                    entry={{
                                        saved: true,
                                        diff: suggestion.diff,
                                        snapshot: normalize(suggestion.automation)
                                    }}
                                    ctx={ctx}
                                />
                            )
                        }
                        onAccept={acceptSuggestion}
                        onDismiss={dismiss}
                    />

                    <div className="w-full flex flex-row justify-between items-center">
                        <ThinkingAnimation thinking={lookingForSuggestion} text={t("automation_creation.looking_for_suggestions")} />


{/*                         <label className="flex flex-row items-center gap-2 self-end text-xs text-gray-600">
                            <input
                                type="checkbox"
                                checked={enabled}
                                onChange={event => setEnabled(event.target.checked)}
                            />
                            {t("automation_creation.suggest_improvements")}
                        </label> */}
                    

                    <div className="flex flex-row gap-2 justify-end">
                            {(!isEmpty || editMode) &&

                                <StyledButton
                                    variant="secondary"
                                    className={``}
                                    onClick={() => setEditMode(!editMode)}
                                >
                                    {editMode ?
                                        <>

                                            {getIcon("check")}
                                        </>
                                        :
                                        <>
                                            {getIcon("edit")}

                                        </>
                                    }
                                </StyledButton>
                            }
                            {!isEmpty && (
                                <StyledButton
                                    variant="secondary"
                                    type="button"
                                    title={t("automation_creation.clear_automation")}
                                    aria-label={t("automation_creation.clear_automation")}
                                    onClick={resetAutomation}
                                >
                                    {getIcon("delete")}
                                </StyledButton>
                            )}
                        {canSave && (
                            <StyledButton
                                variant="primary"
                                onClick={() => buildAutomation()}
                            >
                                <div className="flex flex-row gap-4 items-center">
                                    {getIcon("save")}
                                    {/*t("automation_creation.save_automation")*/}
                                </div>
                            </StyledButton>
                        )}
                    </div>
                    </div>
                </StyledDiv>

            }
            <StyledDiv className="flex flex-col gap-4 max-h-[95vh] h-fit">

                <ContextDrawer
                    panel={panel}
                    setPanel={setPanel}
                    ctx={ctx}
                    users={users}
                    preview={preview}
                />



                {/* Chat */}
                <div className={`flex-1 flex flex-col gap-3 justify-end overflow-y-auto overflow-x-hidden`}>

                    <div className="flex-auto flex flex-col gap-5 items-end overflow-y-scroll">
                        {messages.map((msg, index) => (
                            <div key={index} className={`${index % 2 === 1 ? "text-start  w-full" : "bg-lime-200 w-fit"} p-4 rounded-lg`}>
                                {msg.role === "assistant" ? (
                                    <ChatMarkdown onOpenRef={openRef}>
                                        {msg.content}
                                    </ChatMarkdown>
                                ) : (
                                    msg.content
                                )}
                                <DiffPills entry={diffs[index]} ctx={ctx} />
                            </div>
                        ))}
                        {isAnswering && (
                            <div className="w-full p-2 rounded-md text-start">
                                <ThinkingAnimation thinking={true} text={status || t("automation_creation.answering")} />
                            </div>
                        )}
                    </div>

                    <MessageComposer
                        value={newMessage}
                        onChange={setNewMessage}
                        onSend={sendMessage}
                        disabled={isAnswering}
                        rightActions={
                            <>

                                {messages.length > 0 && (
                                    <StyledButton
                                        variant="seemless"
                                        type="button"
                                        title={t("automation_creation.clear_conversation")}
                                        aria-label={t("automation_creation.clear_conversation")}
                                        disabled={isAnswering}
                                        onClick={resetChat}
                                    >
                                        {getIcon("refresh")}
                                    </StyledButton>
                                )}
                                <StyledButton
                                    variant="seemless"
                                    className={`bg-lime-300 ${newMessage.trim().length > 0 ? "" : "hidden"}`}
                                    onClick={() => newMessage.trim() && sendMessage()}
                                >
                                    {getIcon("send")}
                                </StyledButton>
                            </>
                        }
                    />
                    <div className="flex flex-col gap-1">
                        <span className="text-sm font-medium">
                            {t("automation_creation.who_is_this_automation_for")}
                        </span>
                        <span className="text-xs text-gray-500">
                            {t("automation_creation.optional_the_assistant_will_take_their_routine")}
                        </span>
                        <UserSelect users={users} value={selectedUserId} onChange={selectUser} />
                    </div>

                </div>

            </StyledDiv>
        </div>
    );
}
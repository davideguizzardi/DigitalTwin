// Components/Chat/ContextDrawer.jsx
//
// A drawer on top of the chat with a navigation bar: Devices | Automations | Users.
// Each category has two views: a list, and the details of one item.
//
// `panel` is the whole state, kept by the page:
//   null                        closed (only the navigation bar is visible)
//   { type, id: null }          the list of that category
//   { type, id }                the details of one item
// A link in the chat ([lamp](device:<id>)) just calls setPanel({ type, id }), so it
// lands on the same view as picking the item from the list. An entity link shows
// the device it belongs to.

import { useState, useEffect, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";

import { getIcon } from "@/Components/Commons/Constants";
import { StyledButton } from "@/Components/Commons/StyledBasedComponents";
import { automationService } from "@/Api";

import { DeviceTable } from "../Commons/DeviceTable";
import DeviceDetails from "@/Components/ControlAppliance/DeviceDetails";
import { AutomationTable } from "./AutomationTable";
import AutomationView from "@/Components/Automation/AutomationView";
import { AutomationTab } from "@/Components/Automation/AutomationDetails";

import { resolveRef } from "./refLookup";

const TABS = [
    { type: "device", label: "Devices" },
    { type: "automation", label: "Automations" },
    { type: "user", label: "Users" }
];

const humanize = key => String(key).replace(/_/g, " ");
const isEmpty = v =>
    v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);

function show(value) {
    if (Array.isArray(value) && value.every(v => typeof v !== "object")) return value.join(", ");
    if (value !== null && typeof value === "object") {
        const text = JSON.stringify(value);
        return text.length > 160 ? text.slice(0, 159) + "…" : text;
    }
    return String(value);
}

// Every non-empty field of an object (users, entities without a device).
function Fields({ item }) {
    const { t } = useTranslation();
    return (
        <dl className="grid grid-cols-[max-content_1fr] gap-x-3 gap-y-1 text-sm">
            {Object.entries(item).filter(([, v]) => !isEmpty(v)).map(([key, value]) => (
                <div key={key} className="contents">
                    <dt className="text-gray-500">{t(humanize(key))}</dt>
                    <dd className="break-all">{show(value)}</dd>
                </div>
            ))}
        </dl>
    );
}

export default function ContextDrawer({ panel, setPanel, ctx, users = [], preview }) {
    const { t } = useTranslation();

    // An entity is shown as the device it belongs to.
    const resolved = panel?.type === "entity" || panel?.id ? resolveRef(panel, ctx, users) : null;
    const tab = panel ? (panel.type === "entity" ? "device" : panel.type) : null;

    // Saved automations are loaded each time the Automations category opens.
    const [automations, setAutomations] = useState(null); // null: not loaded yet
    const loadAutomations = useCallback(async () => {
        try {
            setAutomations((await automationService.getAll(false)) || []);
        } catch (error) {
            console.error("Error loading automations:", error);
            setAutomations([]);
        }
    }, []);
    useEffect(() => {
        if (tab === "automation") loadAutomations();
    }, [tab, loadAutomations]);

    // Keep the last content while the drawer slides shut.
    const last = useRef(null);
    const content = renderContent();
    if (panel) last.current = content;

    function openTab(type) {
        setPanel(panel && tab === type ? null : { type, id: null }); // the active tab closes it
    }

    function renderContent() {
        if (!panel) return null;

        // --- list ---------------------------------------------------------
        if (!panel.id) {
            if (tab === "device") {
                return {
                    body: (
                        <DeviceTable
                            deviceContext={ctx.devices}
                            onSelect={d => setPanel({ type: "device", id: d.device_id })}
                        />
                    )
                };
            }
            if (tab === "automation") {
                return {
                    body: automations === null ? (
                        <p className="text-sm text-gray-600">{t("Loading…")}</p>
                    ) : (
                        <AutomationTable
                            compact
                            automation_context={automations}
                            automationRefreshFun={loadAutomations}
                            onSelect={a => setPanel({ type: "automation", id: String(a.id) })}
                        />
                    )
                };
            }
            return {
                body: users.length === 0 ? (
                    <p className="text-sm text-gray-600">{t("No users")}</p>
                ) : (
                    <ul className="flex flex-col divide-y divide-gray-300 rounded-md bg-zinc-50">
                        {users.map(u => (
                            <li key={u.id ?? u.user_id ?? u.username}>
                                <button
                                    type="button"
                                    className="w-full p-2 text-start hover:bg-gray-100"
                                    onClick={() => setPanel({ type: "user", id: String(u.id ?? u.user_id) })}
                                >
                                    {u.name || u.username || u.email}
                                </button>
                            </li>
                        ))}
                    </ul>
                )
            };
        }

        // --- details of one item ------------------------------------------
        const gone = <p className="text-sm text-gray-600">{t("This item is no longer available.")}</p>;

        if (tab === "automation") {
            if (panel.id === "current") {
                return { title: preview?.alias || t("Current automation"), body: <AutomationView automation={preview} ctx={ctx} /> };
            }
            if (automations === null) return { body: <p className="text-sm text-gray-600">{t("Loading…")}</p> };
            const item = automations.find(a => String(a.id) === panel.id);
            return item
                ? { title: item.alias || item.name, body: <AutomationTab automation_in={item} /> }
                : { body: gone };
        }

        if (resolved?.kind === "device") {
            return {
                title: resolved.title,
                body: <DeviceDetails key={resolved.deviceId} deviceId={resolved.deviceId} focusEntity={resolved.focusEntity} />
            };
        }
        if (resolved?.kind === "item") {
            return { title: resolved.title, body: <Fields item={resolved.item} /> };
        }
        return { body: gone };
    }

    const shown = panel ? content : last.current;
    const body = shown?.body;

    return (
        <div className="flex flex-col gap-1">
            {/* Navigation bar */}
            <nav className="flex flex-row items-center gap-1">
                {TABS.map(({ type, label }) => (
                    <StyledButton
                        key={type}
                        type="button"
                        variant="secondary"
                        className={`flex flex-row items-center gap-1 ${tab === type ? "bg-lime-400" : "bg-neutral-50"}`}
                        aria-pressed={tab === type}
                        onClick={() => openTab(type)}
                    >
                        {getIcon(type)}
                        {t(label)}
                    </StyledButton>
                ))}

                {panel && (
                    <StyledButton
                        type="button"
                        variant="seemless"
                        className="ml-auto"
                        aria-label={t("Close")}
                        onClick={() => setPanel(null)}
                    >
                        {getIcon("close")}
                    </StyledButton>
                )}
            </nav>

            {/* Body: slides open under the bar */}
            <div
                className={`grid transition-[grid-template-rows] duration-200 ${panel ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
                aria-hidden={!panel}
            >
                <div className="overflow-hidden">
                    <section className="max-h-[45vh] overflow-auto rounded-md bg-gray-200 p-3">
                        {panel?.id && (
                            <div className="mb-2 flex flex-row items-center gap-2">
                                <StyledButton
                                    type="button"
                                    variant="seemless"
                                    aria-label={t("Back to the list")}
                                    onClick={() => setPanel({ type: tab, id: null })}
                                >
                                    {getIcon("back")}
                                </StyledButton>
                                <span className="font-medium">{shown?.title}</span>
                            </div>
                        )}
                        {body}
                    </section>
                </div>
            </div>
        </div>
    );
}
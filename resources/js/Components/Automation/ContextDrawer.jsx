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

import { Avatar } from "flowbite-react";

import { backend, getIcon } from "@/Components/Commons/Constants";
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

const userId = u => String(u.id ?? u.user_id);
const userName = u => u.name || u.username || u.email || "";

// The users as a row of avatars that scrolls sideways.
function UserStrip({ users, onSelect }) {
    return (
        <div className="flex flex-row items-start gap-4 overflow-x-auto pb-2">
            {users.map(user => (
                <button
                    key={userId(user)}
                    type="button"
                    onClick={() => onSelect(user)}
                    className="flex shrink-0 cursor-pointer flex-col items-center gap-1 rounded-md p-1"
                >
                    <Avatar
                        size="lg"
                        placeholderInitials={userName(user).substring(0, 2)}
                        img={user.url_photo ? `${backend}/${user.url_photo}` : undefined}
                        rounded
                    />
                    <span className="capitalize text-center text-sm">{user.username || userName(user)}</span>
                </button>
            ))}
        </div>
    );
}

const CATEGORY_STYLE = {
    medication: "bg-amber-100 text-amber-800",
    meal: "bg-green-100 text-green-800"
};

// Only the therapy of a user: who, conditions and the daily routine.
function TherapyView({ user }) {
    const { t, i18n } = useTranslation();
    const therapy = user.therapy;

    if (!therapy || typeof therapy !== "object") {
        return (
            <p className="text-sm text-gray-600">
                {t("automation_creation.no_therapy_has_been_set_for_name", { name: userName(user) })}
            </p>
        );
    }

    // ISO weekdays: 1 = Monday ... 7 = Sunday (2024-01-01 was a Monday)
    const dayName = d =>
        new Date(2024, 0, d).toLocaleDateString(i18n.language, { weekday: "short" });
    const days = list =>
        !Array.isArray(list) || list.length === 0
            ? ""
            : list.length === 7
                ? t("automation_creation.every_day")
                : [...list].sort((a, b) => a - b).map(dayName).join(", ");

    const activities = [...(therapy.activities || [])].sort((a, b) =>
        String(a.time).localeCompare(String(b.time))
    );
    const names = Object.fromEntries(activities.map(a => [String(a.activity_id), a.name]));
    const conditions = therapy.medical_conditions || [];

    return (
        <div className="flex flex-col gap-3">
            <div>
                <p className="text-lg font-semibold">{therapy.patient_full_name || userName(user)}</p>
                <p className="text-sm text-gray-600">
                    {[therapy.gender, therapy.age != null ? t("automation_creation.age_years_old", { age: therapy.age }) : ""]
                        .filter(Boolean)
                        .join(", ")}
                </p>
            </div>

            {conditions.length > 0 && (
                <div className="flex flex-row flex-wrap gap-1">
                    {conditions.map(c => (
                        <span key={c} className="rounded-full bg-gray-200 px-2 py-0.5 text-xs text-gray-700">
                            {c}
                        </span>
                    ))}
                </div>
            )}

            <div>
                <p className="mb-1 text-sm font-semibold">{t("automation_creation.daily_routine")}</p>
                {activities.length === 0 ? (
                    <p className="text-sm text-gray-600">{t("automation_creation.no_activities")}</p>
                ) : (
                    <ul className="flex flex-col divide-y divide-gray-300 rounded-md bg-zinc-50">
                        {activities.map(a => {
                            const after = (a.dependencies || []).map(d => names[String(d)] || d);
                            const description = a.description && a.description !== a.name ? a.description : "";
                            const valid = [
                                a.valid_from && `${t("from")} ${String(a.valid_from).slice(0, 10)}`,
                                a.valid_until && `${t("automation_creation.until")} ${String(a.valid_until).slice(0, 10)}`
                            ].filter(Boolean);

                            return (
                                <li key={a.activity_id ?? `${a.time}-${a.name}`} className="flex flex-row gap-3 p-2">
                                    <span className="w-12 shrink-0 font-mono text-sm">{a.time}</span>
                                    <div className="flex flex-col gap-0.5 text-sm">
                                        <div className="flex flex-row flex-wrap items-center gap-2">
                                            <span className="font-medium">{a.name}</span>
                                            {a.category && (
                                                <span className={`rounded-full px-2 py-0.5 text-xs ${CATEGORY_STYLE[a.category] || "bg-gray-200 text-gray-700"}`}>
                                                    {t(a.category)}
                                                </span>
                                            )}
                                            {a.duration_minutes ? (
                                                <span className="text-xs text-gray-500">{a.duration_minutes} {t("min")}</span>
                                            ) : null}
                                        </div>
                                        <span className="text-xs text-gray-600">
                                            {[days(a.day_of_week), after.length ? `${t("after")} ${after.join(", ")}` : "", ...valid]
                                                .filter(Boolean)
                                                .join(" · ")}
                                        </span>
                                        {description && <span className="text-xs text-gray-500">{description}</span>}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </div>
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
                    <p className="text-sm text-gray-600">{t("automation_creation.no_users")}</p>
                ) : (
                    <UserStrip
                        users={users}
                        onSelect={u => setPanel({ type: "user", id: userId(u) })}
                    />
                )
            };
        }

        // --- details of one item ------------------------------------------
        const gone = <p className="text-sm text-gray-600">{t("automation_creation.this_item_is_no_longer_available")}</p>;

        if (tab === "automation") {
            if (panel.id === "current") {
                return { title: preview?.alias || t("automation_creation.current_automation"), body: <AutomationView automation={preview} ctx={ctx} /> };
            }
            if (automations === null) return { body: <p className="text-sm text-gray-600">{t("Loading…")}</p> };
            const item = automations.find(a => String(a.id) === panel.id);
            return item
                ? { title: item.alias || item.name, body: <AutomationTab automation_in={item} /> }
                : { body: gone };
        }

        if (tab === "user") {
            const user = users.find(u => userId(u) === panel.id);
            if (!user) return { body: gone };
            // Like the other categories: the details replace the list; only the therapy is shown.
            return { body: <TherapyView user={user} /> };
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
                        {body}

                        {panel?.id && (
                            <div className="mt-2 flex flex-row">
                                <StyledButton
                                    type="button"
                                    variant="seemless"
                                    aria-label={t("automation_creation.back_to_the_list")}
                                    onClick={() => setPanel({ type: tab, id: null })}
                                >
                                    {getIcon("arrow_left")}
                                </StyledButton>
                            </div>
                        )}
                    </section>
                </div>
            </div>
        </div>
    );
}
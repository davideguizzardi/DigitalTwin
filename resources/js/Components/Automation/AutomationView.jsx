// Components/Automation/AutomationView.jsx
//
// Read-only version of the automation editor. Every trigger and condition is
// the SAME sentence the editor shows (TRIGGER_KINDS / CONDITION_KINDS), with the
// inputs replaced by their values:
//
//   When  [time is 18:00]
//   And if [time is after 08:00 and before 20:00 on Mon Tue]
//   Do    [Turn on · Kitchen plug]   [Send a notification to Anna's phone saying "..."]
//
// Optional blocks that are not set do not appear (no "+ chip", no ×).
//
// Per-sentence editing (not used yet): pass `onChange` and every row gets a
// pencil that swaps that single row for its editor; `onChange` receives a patch
// like patchAutomation does: { trigger: [...] } | { condition: [...] } | { action: [...] }.
// Without `onChange` the component is purely a display.
//
//   <AutomationView automation={automation} ctx={ctx} />
//   <AutomationView automation={saved} />              // loads devices/entities itself
//   <AutomationView automation={automation} ctx={ctx} onChange={patchAutomation} />

import { Fragment, useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useTranslation } from "react-i18next";

import { DAYS, getIcon } from "@/Components/Commons/Constants";
import { StyledButton } from "@/Components/Commons/StyledBasedComponents";
import { entityService, deviceService } from "@/Api";

import {
    TRIGGER_KINDS,
    CONDITION_KINDS,
    kindOf,
    getTrigger,
    getConditions,
    getActions,
    normalizeAction,
    kindOfAction,
    entityOfAction,
    getServiceDef,
    flattenFields,
    selectorOf,
    normalizeServices,
    parseDuration,
    getDeviceTypes,
    entityLabel,
    domainOf,
    humanize,
    languageName,
    speakerName
} from "./automationSchemas";
import { Sentence, ActionRow, actionRowFor } from "./AutomationEditors";


// ---------------------------------------------------------------------------
// Names: devices, entities and services come from ctx. Without a ctx (a saved
// automation shown on its own) they are loaded here.
// ---------------------------------------------------------------------------

function useViewContext(given) {
    const [loaded, setLoaded] = useState({ devices: [], entities: [] });
    const [services, setServices] = useState({});
    const requests = useRef(new Map());
    const mounted = useRef(true);

    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);

    useEffect(() => {
        if (given) return;
        (async () => {
            try {
                const [entities, devices] = await Promise.all([
                    entityService.getAll(),
                    deviceService.getAll(false)
                ]);
                if (mounted.current) setLoaded({ entities, devices });
            } catch (error) {
                console.error("Error loading names:", error);
            }
        })();
    }, [given]);

    const loadServices = useCallback(async entityId => {
        if (!entityId || requests.current.has(entityId)) return;
        requests.current.set(entityId, true);
        try {
            const res = normalizeServices(await entityService.getServices(entityId));
            if (res && mounted.current) setServices(prev => ({ ...prev, [entityId]: res }));
        } catch (error) {
            requests.current.delete(entityId);
            console.error(`Error loading services for ${entityId}:`, error);
        }
    }, []);

    return useMemo(
        () => given ?? { ...loaded, services, loadServices },
        [given, loaded, services, loadServices]
    );
}

// "turn_on" -> "Turn on" (used when the service catalog has no name for it)
const label = key => {
    const text = humanize(String(key ?? ""));
    return text.charAt(0).toUpperCase() + text.slice(1);
};

const deviceName = (ctx, id) => {
    const d = (ctx.devices || []).find(x => x.device_id === id);
    return d ? d.name_by_user || d.name : undefined;
};

const entityName = (ctx, id) => {
    const e = (ctx.entities || []).find(x => x.entity_id === id);
    return e ? entityLabel(e) : id;
};


// ---------------------------------------------------------------------------
// Values
// ---------------------------------------------------------------------------

const formatTime = v => {
    const s = String(v ?? "");
    return s.length === 8 && s.endsWith(":00") ? s.slice(0, 5) : s;   // 18:00:00 -> 18:00
};

function formatDuration(d, t) {
    const { hours, minutes, seconds } = parseDuration(d);
    const parts = [];
    if (hours) parts.push(`${hours} ${t("h")}`);
    if (minutes) parts.push(`${minutes} ${t("min")}`);
    if (seconds) parts.push(`${seconds} ${t("s")}`);
    return parts.join(" ") || `0 ${t("s")}`;
}

// The value of one input of a sentence, as text.
function FieldValue({ def, value, ctx, scope }) {
    const { t } = useTranslation();
    const v = value[def.field];

    let out;
    switch (def.type) {
        case "time":
            out = v ? formatTime(v) : undefined;
            break;
        case "number":
            out = v === undefined ? undefined : String(v);
            break;
        case "duration":
            out = v === undefined ? undefined : formatDuration(v, t);
            break;
        case "sunOffset": {
            const d = parseDuration(v);
            const zero = !d.hours && !d.minutes && !d.seconds;
            out = zero
                ? t("automation_creation.exactly_at")
                : `${formatDuration(d, t)} ${t(d.negative ? "before" : "after")}`;
            break;
        }
        case "device":
            out = deviceName(ctx, value.device_id) ?? value.device_name ?? value.device_id;
            break;
        case "deviceType": {
            const option = getDeviceTypes(scope, value.domain).find(o => o.value === value.type);
            out = value.type ? t(option?.label ?? humanize(value.type)) : undefined;
            break;
        }
        case "entity":
            out = [].concat(value.entity_id ?? [])
                .map(id => entityName(ctx, id))
                .join(", ") || undefined;
            break;
        case "weekdays":
            return (
                <span className="flex flex-row flex-wrap gap-1">
                    {Object.keys(DAYS).filter(d => (v || []).includes(d)).map(day => (
                        <span key={day} className="rounded-md bg-lime-400 px-1.5">
                            {t(DAYS[day].name).slice(0, 3)}
                        </span>
                    ))}
                </span>
            );
        case "select": {
            const option = (def.options || []).find(o => o.value === v);
            out = v === undefined ? undefined : t(option?.label ?? humanize(v));
            break;
        }
        default:
            out = v === undefined ? undefined : String(v);
    }

    return out === undefined || out === ""
        ? <span className="text-gray-500">…</span>
        : <span className="font-medium">{out}</span>;
}

// A trigger / condition sentence: same words as the editor, values in place of inputs.
function SentenceView({ def, value, ctx, scope }) {
    const { t } = useTranslation();

    const piece = (p, key) => {
        if (p.when && !p.when(value)) return null;
        if (p.text) return <span key={key}>{t(p.text)}</span>;
        return <FieldValue key={key} def={p} value={value} ctx={ctx} scope={scope} />;
    };

    return def.sentence.map((p, i) => {
        if (!p.group) return piece(p, i);
        if (!p.keys.some(k => value[k] !== undefined)) return null;   // optional block not set
        return <Fragment key={i}>{p.pieces.map((q, j) => piece(q, `${i}-${j}`))}</Fragment>;
    });
}


// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

// A service parameter, formatted by its selector.
function formatParam(field, v, t) {
    const { type, cfg } = selectorOf(field);

    if (Array.isArray(v) && v.every(x => typeof x !== "object")) return v.join(", ");
    if (v !== null && typeof v === "object" && type !== "duration") {
        const text = JSON.stringify(v);
        return text.length > 60 ? text.slice(0, 59) + "…" : text;
    }

    switch (type) {
        case "number":
            return cfg.unit_of_measurement ? `${v} ${cfg.unit_of_measurement}` : String(v);
        case "boolean":
            return t(v ? "Yes" : "No");
        case "time":
            return formatTime(v);
        case "duration":
            return formatDuration(v, t);
        case "select": {
            const option = (cfg.options || []).find(o => (typeof o === "string" ? o : o.value) === v);
            return typeof option === "object" ? String(option.label ?? option.value) : humanize(String(v));
        }
        default:
            return String(v);
    }
}

function ActionView({ action, ctx }) {
    const { t } = useTranslation();
    const kind = kindOfAction(action);

    if (kind === "notify") {
        const phone = deviceName(ctx, action.device_id) ?? action.device_name ?? action.device_id;
        return (
            <>
                {getIcon("notify")}
                <span>{t("automation_creation.send_a_notification_to")}</span>
                <span className="font-medium">{phone ?? "…"}</span>
                <span>{t("automation_creation.saying")}</span>
                <span className="font-medium">“{action.message}”</span>
                {action.title !== undefined && (
                    <>
                        <span>{t("automation_creation.with_title")}</span>
                        <span className="font-medium">“{action.title}”</span>
                    </>
                )}
            </>
        );
    }

    if (kind === "tts") {
        const d = action.data || {};
        return (
            <>
                {getIcon("tts")}
                <span>{t("automation_creation.say_aloud_on")}</span>
                <span className="font-medium">
                    {d.media_player_entity_id ? speakerName(d.media_player_entity_id, ctx.devices, ctx.entities) : "…"}
                </span>
                <span>{t("automation_creation.saying")}</span>
                <span className="font-medium">“{d.message}”</span>
                {d.language && (
                    <>
                        <span>{t("in")}</span>
                        <span className="font-medium">{languageName(d.language)}</span>
                    </>
                )}
            </>
        );
    }

    if (kind === "device_service") {
        const id = action.action || action.service || "";
        const [domain, name] = id.includes(".") ? id.split(".") : [undefined, id];

        const entityId = entityOfAction(action, ctx.devices);
        const def = id ? getServiceDef(ctx.services, entityId, id) : undefined;
        const fields = flattenFields(def?.fields);

        const device =
            deviceName(ctx, action.target?.device_id) ??
            action.device_name ??
            (action.target?.entity_id ? entityName(ctx, action.target.entity_id) : undefined);

        return (
            <>
                {getIcon(domain ?? (entityId ? domainOf(entityId) : undefined))}
                <span className="font-medium">{def?.name || (name ? label(name) : "…")}</span>
                {device && <span>· {device}</span>}

                {Object.entries(action.data || {}).map(([key, v]) => {
                    const field = fields.find(f => f.key === key);
                    return (
                        <span
                            key={key}
                            className="flex flex-row items-center gap-1 rounded-md bg-gray-300 px-2 py-1"
                        >
                            <span>{field?.name || label(key)}:</span>
                            <span className="font-medium">{field ? formatParam(field, v, t) : String(v)}</span>
                        </span>
                    );
                })}
            </>
        );
    }

    // delay / scene / ...: nothing in the editor knows them
    return (
        <>
            <span>{t("automation_creation.this_step_can_t_be_shown_here")}</span>
            <code className="text-xs">{JSON.stringify(action).slice(0, 120)}</code>
        </>
    );
}


// ---------------------------------------------------------------------------
// The component
// ---------------------------------------------------------------------------

export default function AutomationView({ automation, ctx: given, onChange, showHeader = false }) {
    const { t } = useTranslation();
    const ctx = useViewContext(given);

    // Which single row is being edited (only with onChange): "trigger", "condition-0", "action-2".
    const [editing, setEditing] = useState(null);
    const editable = typeof onChange === "function";

    const trigger = getTrigger(automation);
    const conditions = getConditions(automation);
    const actions = getActions(automation).map(normalizeAction);

    // Action parameters are named by the entity's services: make sure they are loaded.
    const wanted = actions
        .map(a => (kindOfAction(a) === "device_service" ? entityOfAction(a, ctx.devices) : undefined))
        .filter(Boolean)
        .join("|");
    useEffect(() => {
        wanted.split("|").filter(Boolean).forEach(id => ctx.loadServices?.(id));
    }, [wanted, ctx.loadServices]);

    useEffect(() => setEditing(null), [conditions.length, actions.length, !!trigger]);

    // --- one row: display, or (when editable and picked) its editor -----------
    const row = (key, { icon, body, editor, remove, warn }) => {
        if (editable && editing === key) {
            return (
                <div key={key} className="relative">
                    {editor}
                    <StyledButton
                        type="button"
                        variant="seemless"
                        className="absolute top-0 right-0"
                        aria-label={t("Done")}
                        onClick={() => setEditing(null)}
                    >
                        {getIcon("check")}
                    </StyledButton>
                </div>
            );
        }

        return (
            <div
                key={key}
                className={`relative flex flex-col gap-1 rounded-md bg-gray-200 p-2 ${editable ? "pr-12" : ""}`}
            >
                <div className="flex flex-row flex-wrap items-center gap-2 text-sm md:text-base">
                    {icon}
                    {body}
                </div>

                {warn && <p className="text-xs text-red-600">{warn}</p>}

                {editable && (
                    <StyledButton
                        type="button"
                        variant="seemless"
                        className="absolute bottom-0 right-0"
                        aria-label={t("Edit")}
                        onClick={() => setEditing(key)}
                    >
                        {getIcon("edit")}
                    </StyledButton>
                )}
            </div>
        );
    };

    // trigger / condition: the editor is the Sentence itself plus a delete button
    const sentenceRow = (key, value, scope, defs, replace, remove) => {
        const kind = kindOf(value, scope);
        const def = defs[kind];

        if (!def) {
            return row(key, {
                body: (
                    <span>
                        {scope === "trigger"
                            ? t("automation_creation.this_trigger_can_t_be_shown_here")
                            : t("automation_creation.this_condition_can_t_be_shown_here")}
                    </span>
                ),
                editor: null
            });
        }

        return row(key, {
            icon: getIcon(kind),
            body: <SentenceView def={def} value={value} ctx={ctx} scope={scope} />,
            warn: def.isValid(value) ? undefined : t("automation_creation.some_required_fields_are_empty"),
            editor: (
                <div className="relative">
                    <Sentence
                        key={kind}
                        def={def}
                        value={value}
                        onChange={replace}
                        ctx={ctx}
                        scope={scope}
                        attached
                    />
                    <StyledButton
                        type="button"
                        variant="seemless"
                        className="absolute bottom-0 right-0"
                        aria-label={t("Remove")}
                        onClick={remove}
                    >
                        {getIcon("delete")}
                    </StyledButton>
                </div>
            )
        });
    };

    const replaceAt = (list, i, next) => list.map((x, idx) => (idx === i ? next : x));
    const removeAt = (list, i) => list.filter((_, idx) => idx !== i);

    return (
        <div className="flex flex-col gap-4">
            {showHeader && (
                <div className="flex flex-col gap-1">
                    <h1 className="text-xl font-semibold">{automation?.alias}</h1>
                    {automation?.description && <p>{automation.description}</p>}
                </div>
            )}

            {/* When */}
            <section className="flex flex-col gap-1">
                <h2 className="text-xl font-normal">{t("When")}</h2>
                {trigger ? (
                    sentenceRow(
                        "trigger", trigger, "trigger", TRIGGER_KINDS,
                        next => onChange({ trigger: [next] }),
                        () => onChange({ trigger: [] })
                    )
                ) : (
                    <p className="text-sm text-red-600">{t("automation_creation.no_trigger_yet")}</p>
                )}
            </section>

            {/* And if */}
            {conditions.length > 0 && (
                <section className="flex flex-col gap-2">
                    <h2 className="text-xl font-normal">{t("And if")}</h2>
                    {conditions.map((c, i) => (
                        <Fragment key={i}>
                            {i !== 0 && <div className="text-center font-medium">{t("and")}</div>}
                            {sentenceRow(
                                `condition-${i}`, c, "condition", CONDITION_KINDS,
                                next => onChange({ condition: replaceAt(conditions, i, next) }),
                                () => onChange({ condition: removeAt(conditions, i) })
                            )}
                        </Fragment>
                    ))}
                </section>
            )}

            {/* Do: the order matters, so the steps are numbered */}
            <section className="flex flex-col gap-2">
                <h2 className="text-xl font-normal">{t("Do")}</h2>
                {actions.length === 0 && (
                    <p className="text-sm text-red-600">{t("automation_creation.no_actions_yet")}</p>
                )}
                {actions.map((a, i) => {
                    const kind = kindOfAction(a);
                    const Editor = actionRowFor(kind);

                    return row(`action-${i}`, {
                        icon: actions.length > 1 && (
                            <span className="grid size-5 shrink-0 place-items-center rounded-full bg-gray-500 text-xs text-white">
                                {i + 1}
                            </span>
                        ),
                        body: <ActionView action={a} ctx={ctx} />,
                        editor: kind ? (
                            <Editor
                                action={a}
                                ctx={ctx}
                                onChange={next => onChange({ action: replaceAt(actions, i, next) })}
                                onRemove={() => onChange({ action: removeAt(actions, i) })}
                            />
                        ) : null
                    });
                })}
            </section>
        </div>
    );
}

export { AutomationView };
// Components/Automation/automationSchemas.js
//
// Declarative description of every trigger / condition the editor supports.
// Each kind has a "sentence": an ordered list of text pieces and input fields.
// Adding a new kind = adding one entry here, no new JSX.
//
// Text pieces, labels, descriptions, hints and errors are i18n keys: the
// components pass them through t().

import i18n from "i18next";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export const pad = n => String(n).padStart(2, "0");
export const humanize = s => (s || "").replace(/_/g, " ");

export const toTimeString = ({ hours = 0, minutes = 0, seconds = 0 }) =>
    `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;

// Accepts {hours, minutes, seconds}, "[-]hh:mm:ss" or a number of seconds.
export function parseDuration(d) {
    const zero = { hours: 0, minutes: 0, seconds: 0, negative: false };

    if (d === undefined || d === null || d === "") return zero;

    if (typeof d === "string") {
        const negative = d.trim().startsWith("-");
        const [h = 0, m = 0, s = 0] = d
            .replace("-", "")
            .split(":")
            .map(Number);
        return {
            hours: h || 0,
            minutes: m || 0,
            seconds: s || 0,
            negative
        };
    }

    if (typeof d === "number") {
        const abs = Math.abs(d);
        return {
            hours: Math.floor(abs / 3600),
            minutes: Math.floor((abs % 3600) / 60),
            seconds: abs % 60,
            negative: d < 0
        };
    }

    return {
        hours: Number(d.hours) || 0,
        minutes: Number(d.minutes) || 0,
        seconds: Number(d.seconds) || 0,
        negative: false
    };
}

export const firstEntity = id => (Array.isArray(id) ? id[0] : id);
export const domainOf = id => (firstEntity(id) || "").split(".")[0];
export const entityLabel = e => e.name || e.friendly_name || e.entity_id;

// Reading an automation regardless of key style (singular / plural).
export const getTrigger = a => (a?.trigger ?? a?.triggers ?? [])[0];
export const getConditions = a => a?.condition ?? a?.conditions ?? [];
export const getActions = a => a?.action ?? a?.actions ?? [];

// Always write the singular keys (what AddAutomation already used) and drop
// the plural ones: an empty `triggers: []` would otherwise shadow `trigger`
// inside AutomationDetails (`triggers ?? trigger`).
export function normalize(a) {
    const { triggers, conditions, actions, ...rest } = a || {};
    return {
        ...rest,
        trigger: a?.trigger ?? triggers ?? [],
        condition: a?.condition ?? conditions ?? [],
        action: (a?.action ?? actions ?? []).map(normalizeAction)
    };
}

// After a manual edit the backend-provided expansions are stale.
export function stripExpanded(a) {
    if (!a?.meta) return a;
    const {
        expanded_triggers,
        expanded_conditions,
        expanded_actions,
        ...meta
    } = a.meta;
    return { ...a, meta };
}

// ---------------------------------------------------------------------------
// Device types per domain
// TODO: replace with the real list from HA (device_automation/trigger/list
// and device_automation/condition/list) when you have it in the API layer.
// ---------------------------------------------------------------------------

const DEVICE_TRIGGER_TYPES = {
    cover: ["opened", "closed", "opening", "closing"],
    default: ["turned_on", "turned_off", "changed_states"]
};

const DEVICE_CONDITION_TYPES = {
    cover: ["is_open", "is_closed", "is_opening", "is_closing"],
    default: ["is_on", "is_off"]
};

export function getDeviceTypes(scope, domain) {
    const map =
        scope === "condition"
            ? DEVICE_CONDITION_TYPES
            : DEVICE_TRIGGER_TYPES;

    return (map[domain] ?? map.default).map(type => ({
        value: type,
        label: humanize(type)
    }));
}

// Fields that must change together when a device is picked.
export function deviceFields(device, scope) {
    if (!device) return {};
    const entity_id = device.state_entity_id;
    const domain = domainOf(entity_id);

    return {
        device_id: device.device_id,
        entity_id,
        domain,
        type: getDeviceTypes(scope, domain)[0]?.value
    };
}

const firstDevice = ctx =>
    (ctx.devices || []).find(d => d.show) ?? (ctx.devices || [])[0];

const firstEntityIn = (ctx, domains) =>
    (ctx.entities || []).find(e =>
        domains.includes(domainOf(e.entity_id))
    )?.entity_id;

// ---------------------------------------------------------------------------
// Field shortcuts
// ---------------------------------------------------------------------------

const ON_OFF = [
    { value: "on", label: "on" },
    { value: "off", label: "off" }
];

const SWITCH_DOMAINS = ["binary_sensor", "switch"];
const SENSOR_DOMAINS = ["sensor"];

// ---------------------------------------------------------------------------
// Optional blocks
//
// A sentence is a list of pieces:
//   { text, when? }                      plain text (optionally conditional)
//   { field, type, ...opts }             an input
//   { group, label, keys, initial,       an OPTIONAL block. While none of its
//     pieces: [...] }                    `keys` exist in the value, the
//                                        sentence shows a "+ label" chip; a
//                                        click merges `initial` into the value
//                                        and shows `pieces` inline, with a ×
//                                        that removes all `keys` again.
// ---------------------------------------------------------------------------

const FOR_GROUP = {
    group: "for",
    label: "automation_creation.duration",
    keys: ["for"],
    initial: { for: { hours: 0, minutes: 1, seconds: 0 } },
    pieces: [{ text: "for" }, { field: "for", type: "duration" }]
};

const ABOVE_GROUP = {
    group: "above",
    label: "above",
    keys: ["above"],
    initial: { above: 0 },
    pieces: [
        { text: "above" },
        { field: "above", type: "number", placeholder: "automation_creation.value" }
    ]
};

const BELOW_GROUP = {
    group: "below",
    label: "below",
    keys: ["below"],
    initial: { below: 0 },
    pieces: [
        { text: "and", when: v => v.above !== undefined },
        { text: "below" },
        { field: "below", type: "number", placeholder: "automation_creation.value" }
    ]
};

const LIMITS_HINT = "automation_creation.add_an_above_and_or_a_below_limit";

// ---------------------------------------------------------------------------
// Triggers  (only one allowed)
// ---------------------------------------------------------------------------

export const TRIGGER_KINDS = {
    time: {
        label: "time",
        description: "automation_creation.it_s_a_specific_time",
        defaults: () => ({ trigger: "time", at: "12:00:00" }),
        sentence: [
            { text: "automation_creation.when_time_is" },
            { field: "at", type: "time" }
        ],
        isValid: v => !!v.at
    },

    sun: {
        label: "automation_creation.sunrise_sunset",
        description: "automation_creation.around_sunrise_or_sunset",
        defaults: () => ({ trigger: "sun", event: "sunset" }),
        sentence: [
            { text: "automation_creation.when_it_is" },
            {
                group: "offset",
                label: "automation_creation.offset",
                keys: ["offset"],
                initial: { offset: "00:00:00" },
                pieces: [{ field: "offset", type: "sunOffset" }]
            },
            {
                field: "event",
                type: "select",
                options: [
                    { value: "sunrise", label: "sunrise" },
                    { value: "sunset", label: "sunset" }
                ]
            }
        ],
        isValid: v => !!v.event
    },

    device: {
        label: "device_id",
        description: "automation_creation.a_device_changes_state",
        defaults: ctx => ({
            trigger: "device",
            ...deviceFields(firstDevice(ctx), "trigger")
        }),
        sentence: [
            { text: "When" },
            { field: "device_id", type: "device" },
            { field: "type", type: "deviceType" }
        ],
        isValid: v => !!(v.device_id && v.type)
    },

    state: {
        label: "automation_creation.switch_binary_sensor",
        description: "automation_creation.a_switch_or_sensor_turns_on_or_off",
        defaults: ctx => {
            const id = firstEntityIn(ctx, SWITCH_DOMAINS);
            return {
                trigger: "state",
                ...(id ? { entity_id: [id] } : {}),
                from: "off",
                to: "on"
            };
        },
        sentence: [
            { text: "When" },
            {
                field: "entity_id",
                type: "entity",
                domains: SWITCH_DOMAINS,
                asList: true
            },
            { text: "changes" },
            {
                group: "from",
                label: "from",
                keys: ["from"],
                initial: { from: "off" },
                pieces: [
                    { text: "from" },
                    { field: "from", type: "select", options: ON_OFF }
                ]
            },
            {
                group: "to",
                label: "to",
                keys: ["to"],
                initial: { to: "on" },
                pieces: [
                    { text: "to" },
                    { field: "to", type: "select", options: ON_OFF }
                ]
            }
        ],
        isValid: v => !!firstEntity(v.entity_id)
    },

    numeric_state: {
        label: "automation_creation.sensor_value",
        description: "automation_creation.a_sensor_value_is_in_a_range",
        defaults: ctx => {
            const id = firstEntityIn(ctx, SENSOR_DOMAINS);
            return {
                trigger: "numeric_state",
                ...(id ? { entity_id: [id] } : {}),
                above: 0
            };
        },
        sentence: [
            { text: "When" },
            {
                field: "entity_id",
                type: "entity",
                domains: SENSOR_DOMAINS,
                asList: true
            },
            { text: "automation_creation.value_is" },
            ABOVE_GROUP,
            BELOW_GROUP,
            FOR_GROUP
        ],
        hint: LIMITS_HINT,
        isValid: v =>
            !!firstEntity(v.entity_id) &&
            (v.above !== undefined || v.below !== undefined)
    }
};

// The time condition can be days-only: wording depends on after/before.
const hasTime = v => v.after !== undefined || v.before !== undefined;
const noTime = v => !hasTime(v);

// ---------------------------------------------------------------------------
// Conditions  (any number, combined with AND)
// ---------------------------------------------------------------------------

export const CONDITION_KINDS = {
    time: {
        label: "automation_creation.time_and_days",
        description: "automation_creation.it_s_a_certain_time_or_day",
        defaults: () => ({
            condition: "time",
            after: "08:00:00",
            before: "20:00:00"
        }),
        sentence: [
            { text: "automation_creation.if_time_is", when: hasTime },
            { text: "automation_creation.if", when: noTime },
            {
                group: "after",
                label: "after",
                keys: ["after"],
                initial: { after: "08:00:00" },
                pieces: [
                    { text: "after" },
                    { field: "after", type: "time" }
                ]
            },
            {
                group: "before",
                label: "before",
                keys: ["before"],
                initial: { before: "20:00:00" },
                pieces: [
                    { text: "and", when: v => v.after !== undefined },
                    { text: "before" },
                    { field: "before", type: "time" }
                ]
            },
            {
                group: "days",
                label: "automation_creation.days",
                keys: ["weekday"],
                initial: { weekday: ["mon", "tue", "wed", "thu", "fri"] },
                pieces: [
                    { text: "on", when: hasTime },
                    { text: "automation_creation.day_is", when: noTime },
                    { field: "weekday", type: "weekdays" }
                ]
            }
        ],
        hint: "automation_creation.add_at_least_one_of_after_before_days",
        isValid: v => !!(v.after || v.before || v.weekday?.length)
    },

    device: {
        label: "automation_creation.device_state",
        description: "automation_creation.a_device_is_in_a_certain_state",
        defaults: ctx => ({
            condition: "device",
            ...deviceFields(firstDevice(ctx), "condition")
        }),
        sentence: [
            { text: "automation_creation.if" },
            { field: "device_id", type: "device" },
            { field: "type", type: "deviceType" },
            FOR_GROUP
        ],
        isValid: v => !!(v.device_id && v.type)
    },

    state: {
        label: "automation_creation.switch_binary_sensor_state",
        description: "automation_creation.a_switch_or_sensor_is_on_or_off",
        defaults: ctx => {
            const id = firstEntityIn(ctx, SWITCH_DOMAINS);
            return {
                condition: "state",
                ...(id ? { entity_id: id } : {}),
                state: "on"
            };
        },
        sentence: [
            { text: "automation_creation.if" },
            {
                field: "entity_id",
                type: "entity",
                domains: SWITCH_DOMAINS
            },
            { text: "is" },
            { field: "state", type: "select", options: ON_OFF },
            FOR_GROUP
        ],
        isValid: v => !!(firstEntity(v.entity_id) && v.state)
    },

    numeric_state: {
        label: "automation_creation.sensor_value",
        description: "automation_creation.a_sensor_value_is_in_a_range",
        defaults: ctx => {
            const id = firstEntityIn(ctx, SENSOR_DOMAINS);
            return {
                condition: "numeric_state",
                ...(id ? { entity_id: id } : {}),
                above: 0
            };
        },
        sentence: [
            { text: "automation_creation.if" },
            {
                field: "entity_id",
                type: "entity",
                domains: SENSOR_DOMAINS
            },
            { text: "automation_creation.value_is" },
            ABOVE_GROUP,
            BELOW_GROUP
        ],
        hint: LIMITS_HINT,
        isValid: v =>
            !!firstEntity(v.entity_id) &&
            (v.above !== undefined || v.below !== undefined)
    }
};

export const kindOf = (item, scope) =>
    scope === "condition"
        ? item?.condition
        : item?.trigger ?? item?.platform;

// ---------------------------------------------------------------------------
// Actions
//
// `services` is the HA service catalog (the `get_services` result):
//   { domain: { service: { name, description, fields: { key: {
//       name, description, example, required, default, selector: { type: cfg } } } } } }
// ---------------------------------------------------------------------------

// `services` is keyed by ENTITY: entities of one domain can expose different
// services/fields (an RGB light vs a white-only one).
//   { entity_id: { service: { name, description, fields } } }

// Used while an entity's services are not loaded yet (or failed to load).
export const FALLBACK_SERVICES = {
    turn_on: { name: "Turn on", fields: {} },
    turn_off: { name: "Turn off", fields: {} },
    toggle: { name: "Toggle", fields: {} }
};

// Shortcuts offered in "Add an action". A new one ("delay", ...) is a new
// entry here plus a row renderer in AutomationEditors.
export const ACTION_KINDS = {
    device_service: {
        label: "automation_creation.device_action",
        description: "automation_creation.perform_an_action_on_a_device",
        icon: "device",
        create: ctx => {
            const d = (ctx.devices || []).find(
                x => x.show && x.state_entity_id
            );
            return {
                metadata: {},
                data: {},
                target: d ? { device_id: d.device_id } : {}
            };
        }
    },

    tts: {
        label: "automation_creation.spoken_message",
        description: "automation_creation.say_a_message_aloud_on_a_speaker",
        icon: "tts",
        // Hidden while the system has no text-to-speech device.
        available: ctx => !!ttsDevice(ctx.devices),
        create: ctx => ({
            action: "tts.speak",
            metadata: {},
            data: {
                cache: true,
                ...(speakerChoices(ctx.devices, ctx.entities)[0]
                    ? { media_player_entity_id: speakerChoices(ctx.devices, ctx.entities)[0].entity_id }
                    : {}),
                message: "",
                language: defaultTtsLanguage()
            },
            target: { device_id: ttsDevice(ctx.devices)?.device_id }
        })
    },

    notify: {
        label: "automation_creation.notification",
        description: "automation_creation.send_a_notification_to_a_phone",
        icon: "notify",
        create: ctx => {
            const phone = phoneChoices(ctx.devices)[0];
            return {
                ...(phone ? { device_id: phone.device_id } : {}),
                domain: "mobile_app",
                type: "notify",
                message: ""
            };
        }
    }
};

// Phones that can receive a notification: devices of the mobile_app
// integration. TODO: adjust to how your device list marks them. While no
// device is recognised as a phone, every device is offered so the action can
// still be built.
export const isPhoneDevice = d =>
    [d?.domain, d?.integration, d?.platform].includes("mobile_app") ||
    d?.category === "notify" ||
    d?.device_class === "notify" ||
    d?.state_entity_id?.startsWith("notify.");

export function phoneChoices(devices = []) {
    const phones = devices.filter(isPhoneDevice);
    return phones.length > 0 ? phones : devices;
}

// {device_id, domain: "mobile_app", type: "notify", message, title?}
export const isNotifyAction = a =>
    a?.domain === "mobile_app" && a?.type === "notify";

// Spoken message: a plain tts.speak service call that the UI presents in a
// simpler way:
//   action: tts.speak, metadata: {}, target: {device_id: <tts device>},
//   data: {cache: true, media_player_entity_id, message, language}
export const isTtsAction = a => a?.action === "tts.speak";

// The text-to-speech device. There is usually only one, so the first is used
// and the caregiver never sees it. TODO: adjust if your device list marks it
// differently (this looks at the domain of the main entity).
export const isTtsDevice = d =>
    d?.state_entity_id?.startsWith("tts.") || d?.domain === "tts";

export const ttsDevice = (devices = []) => devices.find(isTtsDevice);

// Speakers: media players as {entity_id, label}. They come from the devices
// (the label is the device's name, e.g. "Ufficio", since the entity itself often
// has no name); media_player entities without a device are added by their label.
export function speakerChoices(devices = [], entities = []) {
    const fromDevices = devices
        .filter(d => domainOf(d.state_entity_id) === "media_player")
        .map(d => ({ entity_id: d.state_entity_id, label: d.name_by_user || d.name || d.state_entity_id }));

    const known = new Set(fromDevices.map(x => x.entity_id));
    const extra = entities
        .filter(e => domainOf(e.entity_id) === "media_player" && !known.has(e.entity_id))
        .map(e => ({ entity_id: e.entity_id, label: entityLabel(e) }));

    return [...fromDevices, ...extra];
}

export const speakerName = (entityId, devices = [], entities = []) =>
    speakerChoices(devices, entities).find(x => x.entity_id === entityId)?.label ?? entityId;

// Languages offered for spoken messages (language code -> name shown to the caregiver).
export const TTS_LANGUAGES = ["it", "en", "fr", "de", "es"];

export function languageName(code, uiLanguage = i18n.language) {
    try {
        const name = new Intl.DisplayNames([uiLanguage || "en"], { type: "language" }).of(code);
        return name ? name.charAt(0).toUpperCase() + name.slice(1) : code;
    } catch {
        return code;
    }
}

// The app's language when it can be spoken, otherwise English.
export function defaultTtsLanguage() {
    const code = String(i18n.language || "").slice(0, 2).toLowerCase();
    return TTS_LANGUAGES.includes(code) ? code : "en";
}

export const kindOfAction = a =>
    isNotifyAction(a)
        ? "notify"
        : isTtsAction(a)
            ? "tts"
            : a && (a.service || a.action || a.target)
            ? "device_service"
            : undefined;

// Actions are stored as HA's current format:
//   action: switch.turn_on
//   metadata: {}
//   data: {}
//   target: { device_id: ... }
// Older automations / the chat may still use `service:`; it is converted here.
// `metadata` and `data` are always objects.
export function normalizeAction(a) {
    if (!a || typeof a !== "object") return a;

    const { service, action, metadata, data, ...rest } = a;
    const id = action ?? service;

    // delay / notify / ... steps keep their own shape untouched.
    if (!id && !rest.target) return a;

    return {
        ...(id ? { action: id } : {}),
        metadata: metadata ?? {},
        data: data ?? {},
        ...rest
    };
}

// The entity whose services apply to an action: an explicit target entity,
// otherwise the main (state) entity of the target device.
export function entityOfAction(action, devices = []) {
    const target = action?.target || {};
    const direct = firstEntity(target.entity_id);
    if (direct) return direct;

    const deviceId = target.device_id ?? action?.device_id;
    return devices.find(d => d.device_id === deviceId)?.state_entity_id;
}

// The services endpoint returns a flat map for the entity:
//   { see: { name, description, fields: { mac: { name, selector, ... } } }, ... }
// Anything that is not a plain object is rejected (-> fallback services).
export function normalizeServices(res) {
    return res && typeof res === "object" && !Array.isArray(res)
        ? res
        : undefined;
}

export const servicesForEntity = (services, entityId) =>
    services?.[entityId] ?? FALLBACK_SERVICES;

export function getServiceDef(services, entityId, serviceId) {
    const name = (serviceId || "").split(".").pop();
    return servicesForEntity(services, entityId)[name];
}

// Fields may be grouped in collapsible sections ({ section: { fields } }).
export function flattenFields(fields = {}) {
    const out = [];
    Object.entries(fields || {}).forEach(([key, f]) => {
        if (f && f.fields) out.push(...flattenFields(f.fields));
        else out.push({ key, ...f });
    });
    return out;
}

// { selector: { number: {min: 0} } }  ->  { type: "number", cfg: {min: 0} }
export function selectorOf(field) {
    const sel = field?.selector || {};
    const type = Object.keys(sel)[0] || "text";
    return { type, cfg: sel[type] || {} };
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export function validateAutomation(a, ctx = {}) {
    const errors = [];

    const trigger = getTrigger(a);
    if (!trigger) {
        errors.push("automation_creation.a_trigger_is_required");
    } else {
        const def = TRIGGER_KINDS[kindOf(trigger, "trigger")];
        if (def && !def.isValid(trigger)) {
            errors.push("automation_creation.the_trigger_is_incomplete");
        }
    }

    getConditions(a).forEach(c => {
        const def = CONDITION_KINDS[kindOf(c, "condition")];
        if (def && !def.isValid(c)) {
            errors.push("automation_creation.a_condition_is_incomplete");
        }
    });

    getActions(a).forEach(act => {
        const kind = kindOfAction(act);

        if (kind === "notify") {
            if (!act.device_id || !String(act.message ?? "").trim()) {
                errors.push("automation_creation.an_action_is_incomplete");
            }
            return;
        }

        if (kind === "tts") {
            const d = act.data || {};
            if (
                !act.target?.device_id ||
                !d.media_player_entity_id ||
                !String(d.message ?? "").trim()
            ) {
                errors.push("automation_creation.an_action_is_incomplete");
            }
            return;
        }

        if (kind !== "device_service") return;

        const id = act.service || act.action;
        if (!id) {
            errors.push("automation_creation.an_action_is_incomplete");
            return;
        }

        const data = act.data || {};
        const def = getServiceDef(
            ctx.services,
            entityOfAction(act, ctx.devices),
            id
        );

        if (
            flattenFields(def?.fields).some(
                f => f.required && data[f.key] === undefined
            )
        ) {
            errors.push("automation_creation.an_action_is_incomplete");
        }
    });

    return [...new Set(errors)];
}

// ---------------------------------------------------------------------------
// Preview: adds the names AutomationDetails/DataFormatter expect
// (device_name, domain, ...) without polluting the stored automation.
// ---------------------------------------------------------------------------

export function buildPreview(automation, { devices = [], entities = [] }) {
    const deviceName = id => {
        const d = devices.find(x => x.device_id === id);
        return d ? d.name_by_user || d.name : undefined;
    };

    const entityName = id => {
        const e = entities.find(x => x.entity_id === id);
        return e ? entityLabel(e) : id;
    };

    const enrichRule = rule => {
        const eid = firstEntity(rule.entity_id);

        const device_name =
            rule.device_name ??
            (rule.device_id
                ? deviceName(rule.device_id)
                : eid
                    ? entityName(eid)
                    : undefined);

        const numeric =
            (rule.trigger ?? rule.platform ?? rule.condition) ===
            "numeric_state";

        return {
            ...rule,
            device_name,
            // formatNumericOrSensorDesc needs a "type" key (t("value"))
            ...(numeric && !rule.type ? { type: "value" } : {})
        };
    };

    const enrichAction = a => {
        if (isNotifyAction(a)) {
            return { ...a, device_name: a.device_name ?? deviceName(a.device_id) };
        }

        const id = a?.action ?? a?.service;
        if (!id) return a;

        const [domain, name] = id.includes(".")
            ? id.split(".")
            : [a.domain, id];

        return {
            ...a,
            domain: a.domain ?? domain,
            service: name,
            device_name:
                a.device_name ?? deviceName(a.target?.device_id)
        };
    };

    return {
        ...automation,
        trigger: (automation.trigger || []).map(enrichRule),
        condition: (automation.condition || []).map(enrichRule),
        action: (automation.action || []).map(enrichAction)
    };
}
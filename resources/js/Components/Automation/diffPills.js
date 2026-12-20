import { TRIGGER_KINDS, CONDITION_KINDS } from "@/Components/Automation/automationSchemas";

const SECTION = { triggers: "trigger", conditions: "condition", actions: "action" };

const TOP_LABELS = { alias: "name", description: "description", mode: "mode" };

const FIELD_LABELS = {
    at: "time", event: "sunrise/sunset", offset: "offset",
    entity_id: "entity", device_id: "device", target: "device", type: "type",
    state: "state", from: "from state", to: "to state", for: "duration",
    above: "above limit", below: "below limit",
    after: "start time", before: "end time", weekday: "days"
};

const VERB = { added: "Added", removed: "Removed", changed: "Changed" };

const humanize = key =>
    String(key).replace(/_/g, " ").replace(/^./, c => c.toUpperCase());

const scalar = v =>
    ["string", "number", "boolean"].includes(typeof v) ? String(v) : null;

function itemLabel(section, item, ctx, t) {
    if (!item) return t(section);

    if (section === "trigger") {
        return t(TRIGGER_KINDS[item.trigger]?.label || "trigger");
    }
    if (section === "condition") {
        return t(CONDITION_KINDS[item.condition]?.label || "condition");
    }

    // action: "Turn on · Lamp"
    const [, service] = String(item.action || item.service || "").split(".");
    const device = ctx.devices?.find(d => d.device_id === item.target?.device_id);
    const entity = item.target?.entity_id || device?.state_entity_id;
    const name = ctx.services?.[entity]?.[service]?.name || humanize(service || "action");
    return device?.name ? `${name} · ${device.name}` : name;
}

/**
 * diff     : the `diff` returned by /llm/chat
 * snapshot : the automation right after the answer (normalized, singular keys),
 *            used to find names; the indexes in diff paths refer to it
 * ctx      : { devices, services }  (read live, so names appear once services load)
 */
export function diffToPills(diff, snapshot, ctx, t) {
    if (!diff?.changed) return [];
    if (diff.is_new) return [{ op: "added", text: t("New automation") }];

    const pills = [];
    const seen = new Set();
    const push = (op, text) => {
        if (!seen.has(op + text)) {
            seen.add(op + text);
            pills.push({ op, text });
        }
    };

    for (const c of diff.changes) {
        const m = c.path.match(/^(\w+)(?:\[(\d+)\])?(?:\.(.+))?$/);
        if (!m) continue;
        const [, top, idx, rest] = m;
        const section = SECTION[top];
        const verb = t(VERB[c.op]);

        // name, description, mode
        if (!section) {
            push(c.op, `${verb} ${t(TOP_LABELS[top] || humanize(top))}`);
            continue;
        }

        const list = [].concat(snapshot?.[section] || []);

        // a whole trigger / condition / action added or removed
        if (!rest) {
            const item = c.op === "removed" ? c.before : c.after;
            push(c.op, `${verb} ${t(section)}: ${itemLabel(section, item, ctx, t)}`);
            continue;
        }

        const where = `${t(section)}${list.length > 1 ? " " + (Number(idx) + 1) : ""}`;
        const parts = rest.split(".");

        // a parameter of an action: "Added value Brightness: 50"
        if (section === "action" && parts[0] === "data") {
            if (parts.length === 1) {
                push("changed", `${t("Changed values")} (${where})`);
                continue;
            }
            const item = list[Number(idx)];
            const [, service] = String(item?.action || "").split(".");
            const device = ctx.devices?.find(d => d.device_id === item?.target?.device_id);
            const entity = item?.target?.entity_id || device?.state_entity_id;
            const label =
                ctx.services?.[entity]?.[service]?.fields?.[parts[1]]?.name ||
                humanize(parts[1]);
            const value = c.op !== "removed" && parts.length === 2 ? scalar(c.after) : null;
            const op = parts.length > 2 ? "changed" : c.op;
            push(op, `${t(VERB[op])} ${t("value")} ${label}${value ? `: ${value}` : ""}`);
            continue;
        }

        // any other field: "Added duration (condition 1)"
        const field = parts[0];
        const op = parts.length > 1 ? "changed" : c.op; // deeper change = the field itself changed
        push(op, `${t(VERB[op])} ${t(FIELD_LABELS[field] || humanize(field))} (${where})`);
    }

    return pills;
}
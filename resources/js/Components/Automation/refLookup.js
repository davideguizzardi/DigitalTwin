// Components/Chat/refLookup.js
//
// Resolves a link from the chat ({ type, id }) to what the drawer should show.
// Pure functions, no React.
//
//   { kind: "device",  deviceId, focusEntity?, title }   a device (also for an entity that belongs to one)
//   { kind: "item",    item, title }                     an entity without a device, or a user
//   { kind: "missing", title? }                          the id is not in the lists any more

const entityTitle = e => e.name || e.friendly_name || e.entity_id;
const deviceTitle = d => d.name_by_user || d.name;

// The device an entity belongs to: the entity's own device_id if it has one,
// otherwise the device that lists it (main entity or any of its entities).
export function deviceOfEntity(entityId, devices = [], entities = []) {
    const entity = entities.find(e => e.entity_id === entityId);

    if (entity?.device_id) {
        const byId = devices.find(d => d.device_id === entity.device_id);
        if (byId) return byId;
    }

    return devices.find(
        d =>
            d.state_entity_id === entityId ||
            (Array.isArray(d.entities) && d.entities.some(e => (e?.entity_id ?? e) === entityId)) ||
            (Array.isArray(d.list_of_entities) && d.list_of_entities.some(e => e?.entity_id === entityId))
    );
}

export function resolveRef(panel, { devices = [], entities = [] } = {}, users = []) {
    if (!panel) return { kind: "missing" };

    if (panel.type === "device") {
        const device = devices.find(d => d.device_id === panel.id);
        return device
            ? { kind: "device", deviceId: device.device_id, title: deviceTitle(device) }
            : { kind: "missing" };
    }

    if (panel.type === "entity") {
        const entity = entities.find(e => e.entity_id === panel.id);
        const device = deviceOfEntity(panel.id, devices, entities);

        if (device) {
            return {
                kind: "device",
                deviceId: device.device_id,
                focusEntity: panel.id,
                title: entity ? entityTitle(entity) : deviceTitle(device)
            };
        }
        return entity
            ? { kind: "item", item: entity, title: entityTitle(entity) }
            : { kind: "missing" };
    }

    if (panel.type === "user") {
        const user = users.find(u => String(u.id ?? u.user_id) === panel.id);
        return user
            ? { kind: "item", item: user, title: user.name || user.username || user.email }
            : { kind: "missing" };
    }

    return { kind: "missing" };
}
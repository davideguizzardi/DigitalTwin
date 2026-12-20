// Same folder as ControlPopup.jsx.
//
// The view mode of ControlPopup as a plain block (no Modal), for the chat
// drawer: manufacturer / model, name, room, groups, state, the device's
// sensors, the automations that use it and its control. No edit mode.

import { useState, useEffect, useContext } from "react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router-dom"

import { getIcon } from "../Commons/Constants"
import { UserContext } from "@/Layouts/UserLayout"
import ToastNotification from "../Commons/ToastNotification"
import { deviceService, automationService } from "@/Api"
import { ControlSelector } from "./ControlPopup"

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

export default function DeviceDetails({ deviceId, focusEntity }) {
  const { t } = useTranslation()
  const user = useContext(UserContext)

  const [device, setDevice] = useState(null)        // null: loading, false: not available
  const [automations, setAutomations] = useState([])
  const [isError, setIsError] = useState(false)

  useEffect(() => {
    let cancelled = false
    setDevice(null)
    setAutomations([])

    async function load() {
      try {
        const [dev, all] = await Promise.all([
          deviceService.getById(deviceId),
          automationService.getAll(false)
        ])
        if (cancelled) return

        setDevice(dev || false)
        // Actions are { device_id } (old) or { target: { device_id } } (current).
        setAutomations(
          (all || []).filter(a =>
            (a.action || []).some(x => (x.device_id ?? x.target?.device_id) == deviceId)
          )
        )
      } catch (error) {
        console.error("Error loading the device:", error)
        if (!cancelled) setDevice(false)
      }
    }

    load()
    return () => { cancelled = true }
  }, [deviceId])

  // After a command the device needs a moment to report its new state.
  const refreshDevice = async () => {
    await sleep(1000)
    const updated = await deviceService.getById(deviceId)
    if (updated) setDevice(updated)
  }

  const errorFun = () => setIsError(true)

  if (device === null) {
    return <p className="text-sm text-gray-600">{t("Loading…")}</p>
  }
  if (device === false) {
    return <p className="text-sm text-gray-600">{t("This item is no longer available.")}</p>
  }

  return (
    <>
      <ToastNotification
        message={"Some error occurred while trying to change device state..."}
        isVisible={isError}
        onClose={() => setIsError(false)}
        type="error"
      />

      <div className="flex flex-col gap-3">
        <div className="flex flex-col">
          <div className="font-thin text-sm">
            {device.manufacturer} - {device.model}
          </div>
          <div className="text-2xl font-semibold">{device.name_by_user || device.name}</div>
        </div>

        {device.map_data && device.map_data.room &&
          <div className="font-light font-[Inter]">
            {t("Room")}: <span className="font-semibold">{t(device.map_data.room)}</span>
          </div>
        }

        {device.groups && device.groups.length > 0 &&
          <div className="font-light font-[Inter]">
            {t("Groups")}:
            <div className="grid grid-cols-2 md:grid-cols-4 grid-flow-row gap-2">
              {device.groups.map(group => (
                <div key={group.group_id ?? group.name} className="bg-zinc-100 rounded-md items-center flex justify-center p-2 shadow-md">
                  {group.name}
                </div>
              ))}
            </div>
          </div>
        }

        {device.state &&
          <div className="font-light font-[Inter] flex items-center">
            {t("State")}: <span className="font-semibold">{t(device.state)}</span>
            {device.state == "unavailable" &&
              getIcon("error", "size-7 rounded-full bg-red-500 animate-pulse")
            }
          </div>
        }

        {device.list_of_entities && device.list_of_entities.length > 0 &&
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 w-full font-light font-[Inter]">
            {device.list_of_entities
              .filter(e => (!e.entity_id.startsWith(device.device_class) && e.entity_class != "energy") || e.entity_id.startsWith("sensor"))
              .sort((a, b) => a.entity_class < b.entity_class ? -1 : 1)
              .map(sensor => (
                <div
                  key={sensor.entity_id}
                  className={`flex flex-col gap-1 items-start bg-zinc-50 rounded-md shadow-md p-2 ${
                    sensor.entity_id === focusEntity ? "ring-2 ring-lime-400" : ""
                  }`}
                >
                  <div className="flex flex-row gap-1 items-center">
                    {getIcon(sensor.entity_class, "size-5")}
                    <span className="text-sm capitalize">
                      {sensor.name.trim().split(" ").map(el => t(el)).join(" ")}
                    </span>
                  </div>
                  <div className="text-base flex justify-end w-full">
                    {t(sensor.state)} {sensor.unit_of_measurement != undefined && sensor.unit_of_measurement}
                  </div>
                </div>
              ))
            }
          </div>
        }

        {automations.length > 0 &&
          <span className="font-light font-[Inter]">{t("Automations")}:{" "}
            {automations.map((automation, index) => (
              <span key={automation.id}>
                <Link className="underline text-blue-500" to={`/automation/${automation.id}`}>
                  {automation.name}
                </Link>
                {index < automations.length - 1 ? ", " : "."}
              </span>
            ))}
          </span>
        }

{/*         <div className="flex flex-row items-center w-full justify-center">
          <ControlSelector
            device={device}
            user={user ?? {}}
            errorFun={errorFun}
            refreshDevice={refreshDevice}
          />
        </div> */}
      </div>
    </>
  )
}
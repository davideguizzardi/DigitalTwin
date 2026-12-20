import { useState, useEffect } from "react";
import { List, TextInput} from "flowbite-react"
import ControlPopup from "../ControlAppliance/ControlPopup";
import DeviceRecord from "./DeviceRecord";
import {useTranslation} from "react-i18next";
import { CiSearch } from "react-icons/ci";

// onSelect(device): when given, a click on a device calls it instead of opening
// the popup (used inside the chat's context drawer).
export function DeviceTable({ deviceContext, onSelect }) {
    const [openDevice,setOpenDevice]=useState({})
    const [deviceList, setDeviceList] = useState([])
    const [searchQuery, setSearchQuery] = useState("")
    const {t} = useTranslation()
    useEffect(() => {
        setDeviceList(deviceContext)
    }, [deviceContext])

    return (
        <div className="size-full flex flex-col gap-2">
            <ControlPopup openDevice={openDevice}/>
            <div>
                <TextInput id="device_search" type="text" icon={CiSearch} placeholder={t("Enter device name")} onKeyUp={(value) => setSearchQuery(value.target.value)} />
            </div>
            <div className="bg-zinc-50 text-gray-800 dark:bg-neutral-900 dark:text-gray-300 rounded-md col-span-5 h-full overflow-auto border">
                <List unstyled className="divide-y divide-gray-300 p-1 h-full">
                    {deviceList && deviceList.length > 0 &&
                        deviceList
                            .filter(d=>d.show)
                            .filter(d => d.name != "Sun" && d.name != "Forecast")
                            .filter(d => d.name.toUpperCase().includes(searchQuery.toUpperCase()))
                            .sort((a, b) => a.device_class < b.device_class ? -1 : 1)
                            .map(device => (<DeviceRecord device={device} key={device.device_id} onClickFun={()=> onSelect ? onSelect(device) : setOpenDevice(device)}/>))
                    }
                </List>
            </div >
        </div>
    )
}
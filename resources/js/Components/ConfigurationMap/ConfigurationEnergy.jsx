import { useEffect } from "react";
import { useState } from "react";
import { logsEvents } from "../Commons/Constants";
import { FaPencil } from "react-icons/fa6"
import {useTranslation} from "react-i18next";
import { StyledButton } from "../Commons/StyledBasedComponents";
import { getIcon } from "../Commons/Constants";
import { Label } from "flowbite-react";
import { useContext } from "react";
import { UserContext } from "@/Layouts/UserLayout";
import { NumericKeyboard } from "../Commons/NumericKeyboard";

import { configurationService, calendarService, logService } from "@/Api";


export default function ConfigurationEnergy({ endSection, backSection, isInitialConfiguration = true }) {
    const templateSWH1 = Array.from(Array(7).keys()).map(() => Array(24).fill(0))
    const templateSWH2 = Array.from(Array(7).keys()).map(() => Array(24).fill(1))
    const templateSWH3 = Array.from(Array(7).keys()).map(() => Array(24).fill(2))
    for (let i = 0; i < 6; i++) {
        for (let j = 0; j < 24; j++) {
            if (j > 6 && j < 22) {
                templateSWH2[i][j] = 0
                if (i < 5 && j > 7 && j < 19) {
                    templateSWH3[i][j] = 0
                } else {
                    templateSWH3[i][j] = 1
                }
            }
        }
    }
    const { t } = useTranslation()

    const user = useContext(UserContext)

    const [timeSlots, setTimeSlots] = useState(0)
    const [powerCapacity, setPowerCapacity] = useState(3.5)
    const [powerPrice, setPowerPrice] = useState([])
    const [currentSlot, setCurrentSlot] = useState(-1)
    const [selecting, setSelecting] = useState(false)
    const [slotWeekHour, setSlotWeekHour] = useState([...templateSWH1])


    const backgroundColors = [
        " bg-red-400 ",
        " bg-amber-400 ",
        " bg-emerald-400 "
    ]

    const borderColors = [
        " border-red-400 ",
        " border-amber-400 ",
        " border-emerald-400 "
    ]

    const updateTimeSlots = (value) => {
        const len = powerPrice.length
        if (value < len) {
            setPowerPrice([...powerPrice.slice(0, value)])
        } else if (value > timeSlots) {
            const updateState = [...powerPrice, ...Array(value - len).fill("0.001")]
            setPowerPrice([...updateState])
        }
        setTimeSlots(value)
        setCurrentSlot(-1)
        if (value == 1) setSlotWeekHour([...templateSWH1])
        else if (value == 2) setSlotWeekHour([...templateSWH2])
        else if (value == 3) setSlotWeekHour([...templateSWH3])
    }

    const setInputValue = (e, index) => {
        const tempPower = [...powerPrice.map((el, i) => {
            if (index == i)
                return "0." + e.target.value
            else
                return el
        })]
        setPowerPrice(tempPower)
    }

    const setDay = (index) => {
        if (currentSlot >= 0) {
            const tempSlotWeekHour = slotWeekHour.map((day, i) => {
                if (index == i) {
                    return Array(24).fill(currentSlot)
                } else {
                    return day
                }
            })
            setSlotWeekHour([...tempSlotWeekHour])
        }
    }

    const setHour = (index) => {
        if (currentSlot >= 0) {
            const tempSlotWeekHour = slotWeekHour.map((day, i) => {
                return day.map((slot, j) => {
                    return index == j ? currentSlot : slot
                })
            })
            setSlotWeekHour([...tempSlotWeekHour])
        }
    }

    const insertSlotHour = (i, j) => {
        if (currentSlot >= 0) {
            let tempSlotWeekHour = [...slotWeekHour]
            tempSlotWeekHour[i][j] = currentSlot
            setSlotWeekHour([...tempSlotWeekHour])
        }
    }

    const startSelecting = (e, i, j) => {
        e.preventDefault()
        setSelecting(true)
        console.log("start selecting")
        if (currentSlot >= 0) {
            insertSlotHour(i, j)
        }
    }

    const moveSelecting = (e, i, j) => {
        e.preventDefault()
        if (currentSlot >= 0 && selecting) {
            console.log("Move selecting")
            insertSlotHour(i, j)
        }
    }

    let table = (
        <div
            className="grid grid-cols-8 gap-0 h-full justify-center"
            onMouseLeave={() => setSelecting(false)}
        >
            <h1 className="dark:bg-neutral-700 dark:text-white text-center capitalize" style={{ cursor: "default" }}>{t("hour")}</h1>
            <h1 className="dark:bg-neutral-700 dark:text-white  text-center" style={{ cursor: "pointer" }}
                onClick={() => { setDay(0) }}
            >{t("Monday")}</h1>
            <h1 className="dark:bg-neutral-700 dark:text-white text-center" style={{ cursor: "pointer" }}
                onClick={() => { setDay(1) }}
            >{t("Tuesday")}</h1>
            <h1 className="dark:bg-neutral-700 dark:text-white text-center" style={{ cursor: "pointer" }}
                onClick={() => { setDay(2) }}
            >{t("Wednesday")}</h1>
            <h1 className="dark:bg-neutral-700 dark:text-white text-center" style={{ cursor: "pointer" }}
                onClick={() => { setDay(3) }}
            >{t("Thursday")}</h1>
            <h1 className="dark:bg-neutral-700 dark:text-white text-center" style={{ cursor: "pointer" }}
                onClick={() => { setDay(4) }}
            >{t("Friday")}</h1>
            <h1 className="dark:bg-neutral-700 dark:text-white text-center" style={{ cursor: "pointer" }}
                onClick={() => { setDay(5) }}
            >{t("Saturday")}</h1>
            <h1 className="dark:bg-neutral-700 dark:text-white text-center" style={{ cursor: "pointer" }}
                onClick={() => { setDay(6) }}
            >{t("Sunday")}</h1>
            {
                Array.from(Array(24).keys()).map((element, j) => {
                    return (
                        <>
                            <div className="py-0 dark:bg-neutral-700 dark:text-white text-center justify-center text-sm 2xl:text-lg" style={{ cursor: "pointer" }}
                                onClick={() => { setHour(j) }} >
                                {j + ":00-" + (j + 1) + ":00"}
                            </div>
                            {
                                Array.from(Array(7).keys()).map((el, i) => {
                                    const swh = slotWeekHour[i][j]
                                    const colorCell = swh >= 0 ? backgroundColors[3 - timeSlots + swh] : ""
                                    return (
                                        <div className={"border w-full dark:border-neutral-700" + colorCell} key={"cell_" + i + "_" + j}
                                            style={{ cursor: selecting ? "grabbing" : "pointer" }}
                                            onClick={() => { insertSlotHour(i, j) }}
                                            onTouchStart={() => { console.log("startTouch") }}
                                            onTouchMove={() => { console.log("touchMove") }}
                                            onTouchEnd={() => { console.log("touchEnd") }}
                                            onPointerDown={(e) => startSelecting(e, i, j)}
                                            onPointerOver={(e) => moveSelecting(e, i, j)}
                                            onPointerUp={(e) => {
                                                e.preventDefault()
                                                setSelecting(false)
                                            }}
                                        >
                                        </div>
                                    )
                                })
                            }
                        </>
                    )
                })
            }
        </div>
    )
    const saveConfiguration = async () => {
        console.log(timeSlots)
        console.log(powerPrice)
        let dataConf = [
            {
                key: "energy_slots_number",
                value: timeSlots.toString(),
                unit: ""
            },
            {
                key: "power_threshold",
                value: powerCapacity.toString(),
                unit: "kW"
            }
        ]
        powerPrice.forEach((el, i) => {
            const index = i
            if (i < timeSlots) {
                dataConf = [...dataConf, {
                    key: "cost_slot_" + index,
                    value: el.toString(),
                    unit: "€/kWh"
                }]
            }
        })

        configurationService.addValues(dataConf)
        if (user)
            await logService.add([{
                actor: user.username,
                event: logsEvents.CONFIGURATION_ADD,
                target: "",
                payload: JSON.stringify(dataConf),
            }]);

        if (timeSlots < 3) {
            const response = await configurationService.deleteByKey("cost_slot_3")
            const result = response
            console.log(result)
            if (timeSlots < 2) {
                console.log(timeSlots)
                const response = await configurationService.deleteByKey("cost_slot_2")
                const result2 = response
                console.log(result2)
            }
        }
        const dataCalendar = slotWeekHour.map((day) => day.map((hour) => hour))
        //before to save delete old calendar
        const deleteCalendar = await calendarService.clear()
        if (deleteCalendar) {
            const responseCalendar = await calendarService.set(dataCalendar)
            if (user)
                await logService.add([{
                    actor: user.username,
                    event: logsEvents.CONFIGURATION_ENERGY_ADD,
                    target: "",
                    payload: JSON.stringify(dataCalendar),
                }]);
        }
        endSection()
    }

    useEffect(() => {
        const getConfiguration = async () => {
            const result = await configurationService.getAll()
            let updatePrice = []
            result.forEach((conf) => {
                if (conf.key == "energy_slots_number") {
                    setTimeSlots(conf.value)
                    console.log(conf.value)
                }
                else if (conf.key == "cost_slot_0")
                    updatePrice[0] = conf.value
                else if (conf.key == "cost_slot_1" && conf.value > 0)
                    updatePrice[1] = conf.value
                else if (conf.key == "cost_slot_2" && conf.value > 0)
                    updatePrice[2] = conf.value
                else if (conf.key == "power_threshold")
                    setPowerCapacity(conf.value)

            })
            setPowerPrice([...updatePrice])
        }
        const getCalendar = async () => {
            const result = await calendarService.getAll()
            if (result && result.data.length > 0) {
                setSlotWeekHour([...result.data])
            }

        }
        getCalendar()
        getConfiguration()
    }, [])


    return (
        <div className="relative w-full flex flex-col gap-2 min-w-fit px-2">
            <div className="size-full flex gap-3">
                <div className="flex flex-col p-1 w-1/2 ">
                    {isInitialConfiguration &&
                        <div className="flex flex-col gap-1 pb-2" onClick={() => setCurrentSlot(-1)}>
                            <div className="flex flex-row gap-2 items-center">
                                {getIcon("power", "size-8")}
                                <h2 className="text-2xl font-bold dark:text-white">{t("first_configuration.energy.title")}</h2>
                            </div>
                            <p className="text-base text-gray-600 dark:text-gray-300">
                                {t("first_configuration.energy.description")}
                            </p>
                        </div>
                    }
                    <div className="flex py-3 items-center gap-6" onClick={() => setCurrentSlot(-1)}>
                        <Label htmlFor="maximum_capacity" className=" dark:text-white 2xl:text-lg text-md">{t("Maximum capacity")}</Label>
                        <div className="flex flex-row gap-2 items-center">
                            <NumericKeyboard id="maximum_capacity" className=" dark:text-white dark:bg-neutral-700" type="number"
                                inputValue={powerCapacity} value={powerCapacity} min="0" max="100000" step="100" onChange={e => setPowerCapacity(e.target.value)} required />
                            <p className="text-lg dark:text-white">W</p>
                        </div>
                    </div>
                    <div className="flex flex-row gap-2 items-center">
                        <Label htmlFor="slots_number" className="2xl:text-lg text-md dark:text-white">{t("Number of slot")}</Label>
                        {["1", "2", "3"].map(el => (
                            <StyledButton
                                variant={timeSlots == el ? "primary" : "secondary"}
                                className="rounded-full"
                                onClick={() => updateTimeSlots(el)}
                            >
                                {el}
                            </StyledButton>
                        ))}
                    </div>
                    <div className="flex flex-col gap-0">
                        {timeSlots > 0 &&
                            powerPrice.filter((e, i) => { return i < timeSlots }).map((element, index) => {
                                return (
                                    <div
                                        key={index}
                                        className={`flex flex-row w-fit py-3 px-2 gap-2 -mx-1 rounded-lg transition-transform duration-200 ${currentSlot == index && `translate-x-3 border-[2px] ${borderColors[3 - timeSlots + index]}`}`}
                                    >
                                        <div className="flex flex-row gap-6 items-center">
                                            <Label className="2xl:text-lg text-md dark:text-white">
                                                {t("Slot")} {index + 1}
                                            </Label>
                                            <div className="flex flex-row gap-2 items-center">
                                                0.
                                                <NumericKeyboard inputValue={element.split(".")[1]} className=" dark:text-white dark:bg-neutral-700" type="number" value={element.split(".")[1]} min="00001" max="99999" step="1"
                                                    onChange={(e) => setInputValue(e, index)}
                                                />
                                                <p className="text-xl dark:text-white">€/kWh</p>
                                            </div>
                                            <div
                                                onClick={() => setCurrentSlot(index)}
                                                className={`flex items-center rounded-lg p-2 hover:cursor-pointer ${backgroundColors[3 - timeSlots + index]}`}
                                            >
                                                <p className="2xl:text-lg text-md px-2 dark:text-white">
                                                    {t("Insert in calendar")}
                                                </p>
                                                <FaPencil size={20} />
                                            </div>

                                        </div>
                                    </div>)
                            })
                        }
                    </div>
                    <div className="size-full" onClick={() => setCurrentSlot(-1)}>
                        {currentSlot !== -1 &&
                            <div className=" p-4 mt-2  mr-5 bg-zinc-100 rounded-lg shadow-md">
                                <div className="flex flex-row items-center gap-2 mb-2">
                                    {getIcon("info")}
                                    <h3 className="text-lg font-semibold">{t("How to Use")}</h3>
                                </div>
                                <ul className="list-disc pl-5 2xl:text-base text-sm space-y-1">
                                    <li><strong>{t("Press")}</strong> {t("single_press_description")}</li>
                                    <li><strong>{t("Drag")}</strong> {t("drag_description")}</li>
                                    <li><strong>{t("Press")}</strong> {t("day_press_description")}</li>
                                    <li><strong>{t("Press")}</strong> {t("hour_press_description")}</li>
                                </ul>
                            </div>

                        }
                    </div>
                </div>
                <div className="flex flex-col h-full min-w-fit w-1/2">
                    {timeSlots > 0 ?
                        table
                        :
                        <div className="flex size-full justify-center items-center dark:text-white text-2xl">
                            {t("Before to start insert")}
                            <br />
                            {t("Number of slot")}
                        </div>
                    }
                </div>
            </div>
            {
                isInitialConfiguration ?
                    <div className="grid grid-cols-2" onClick={() => setCurrentSlot(-1)}>
                        <div className="flex justify-start">
                            <StyledButton onClick={() => { backSection() }}>
                                {getIcon("arrow_left")}{t("Back")}
                            </StyledButton>
                        </div>

                        <div className="flex justify-end">

                            <StyledButton onClick={() => { saveConfiguration() }}>
                                {t("Next")}{getIcon("arrow_right")}
                            </StyledButton>

                        </div>
                    </div>
                    :
                    <div className="w-full flex justify-center items-end">
                        <StyledButton onClick={() => { saveConfiguration() }}>{t("Save")}</StyledButton>
                    </div>
            }
        </div >
    )
}
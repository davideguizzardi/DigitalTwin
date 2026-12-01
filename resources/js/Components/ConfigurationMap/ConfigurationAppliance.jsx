import { useCallback, useEffect, useRef, useState, useContext } from "react";
import { animate, AnimatePresence, motion } from "framer-motion";
import ListButtons from "@/Components/Commons/ListButtons"
import ListAppliances from "@/Components/ConfigurationMap/ListAppliances"
import DroppableLayer from "@/Components/ConfigurationMap/DroppableLayer";
import { Modal } from "flowbite-react";
import { useSwipeable } from "react-swipeable";
import { backend, logsEvents } from "../Commons/Constants";
import { useTranslation } from "react-i18next";
import { DeviceContext } from "../ContextProviders/DeviceProvider";
import { StyledButton } from "../Commons/StyledBasedComponents";
import { getIcon } from "../Commons/Constants";
import RoomMap from "../Commons/RoomMap";
import { UserContext } from "@/Layouts/UserLayout";

import { mapService, logService } from "@/Api";

export default function ConfigurationAppliance({ editMode, endSection, backSection, isInitialConfiguration }) {
    const { deviceList, setDeviceList } = useContext(DeviceContext);
    const configRef = useRef()
    const refApplOnfFloor = useRef()
    const refUnconfAppl = useRef()
    const [applOnFloor, setApplOnFloor] = useState([])
    const [maps, setMaps] = useState([])
    refApplOnfFloor.current = applOnFloor
    const [unconfAppl, setUnconfAppl] = useState([])
    const [floor, setFloor] = useState()
    const [indexImg, setIndexImg] = useState(0);
    const [previousIndex, setPreviousIndex] = useState(0)
    const [first, setFirst] = useState(true)
    const [openModal, setOpenModal] = useState(false)
    const { t } = useTranslation()

    const user = useContext(UserContext)

    let dataBtn = []
    const offset = 100

    const floorAbove = () => {
        if (indexImg <= maps.length - 1 && indexImg > 0) {
            animate("div.floor",
                { y: offset },
                { duration: 0.25 }
            )
            setFloor(maps[indexImg - 1].floor)
            setPreviousIndex(indexImg)
            setIndexImg(indexImg - 1)
        } else if (indexImg == 0) {
            animate("div.floor",
                { y: [0, offset, 0] },
                { duration: 0.50 }
            )
        }

    }

    const floorBelow = () => {
        if (indexImg < maps.length - 1 && indexImg >= 0) {
            animate("div.floor",
                { y: -offset },
                { duration: 0.25 }
            )
            setFloor(maps[indexImg + 1].floor)
            setPreviousIndex(indexImg)
            setIndexImg(indexImg + 1)
        } else if (indexImg == maps.length - 1) {
            animate("div.floor",
                { y: [0, -offset, 0] },
                { duration: 0.50 }
            )
        }
    }

    const handlerSwipe = useSwipeable({
        onSwipedDown: () => floorAbove(),
        onSwipedUp: () => floorBelow()
    })


    maps.sort((a, b) => a.floor - b.floor).map((element, index) => {
        dataBtn = [...dataBtn, {
            callback: () => {
                if (indexImg != index) {
                    animate("div.floor",
                        { y: (indexImg < index ? -offset : offset) },
                        { duration: 0.25 }
                    )
                    setFloor(element.floor)
                    setPreviousIndex(indexImg)
                    setIndexImg(index)
                }
            },
            text: element.floor,
            icon: (<></>)
        }]
    })

    const variants = {
        initial: {
            display: "none",
            y: (previousIndex < indexImg ? offset : -offset)
        },
        animate: {
            display: "block",
            y: 0,
            transition: {
                delay: 0.25,
                duration: 0.25
            }
        },
        exit: {
            display: "none",
            opacity: 0,
            transition: {
                duration: 0.25
            }
        }
    }

    const addApplOnFloor = (posAppl) => {
        setDeviceList((prevDeviceList) =>
            prevDeviceList.map((device) =>
                device.device_id === posAppl.id
                    ? { ...device, top: posAppl.top, left: posAppl.left, floor: posAppl.floor }
                    : device
            )
        );
        if (!refApplOnfFloor.current.includes(posAppl)) {

            const updateState = [...refApplOnfFloor.current.filter(el => el.device_id !== posAppl.id),
            { ...deviceList.find(e => e.device_id == posAppl.id), top: posAppl.top, left: posAppl.left, floor: posAppl.floor }]
            setApplOnFloor([...updateState])

            const updateUnconf = [...refUnconfAppl.current.filter(el => el.device_id !== posAppl.id)]
            refUnconfAppl.current = [...updateUnconf]
            setUnconfAppl([...updateUnconf])
        }
    }

    const removeApplOnFloor = (posApplId) => {
        const updateState = refApplOnfFloor.current.filter(el => el.device_id !== posApplId)
        setApplOnFloor([...updateState])
    }

    const addUnconfAppl = (appl) => {
        if (!refUnconfAppl.current.includes(appl)) {
            const updateApplOnFloor = [...refUnconfAppl.current.filter(el => el.device_id !== appl)]
            refUnconfAppl.current = [...updateApplOnFloor]
            setApplOnFloor([...refApplOnfFloor.current.filter(el => el.device_id !== appl)])
            const updateState = [...refUnconfAppl.current, deviceList.find(dev => dev.device_id == appl)].sort()
            setUnconfAppl([...updateState])
        } else {
            setUnconfAppl([...refUnconfAppl.current])
        }

    }

    const removeUnconAppl = (appl) => {
        const updateState = refUnconfAppl.current.filter(el => appl !== el.device_id)
        setUnconfAppl([...updateState])
    }

    const deleteAppl = async (appl) => {
        const response = await mapService.deleteEntity(appl)
        console.log(response)
        if (user)
            await logService.add([{
                actor: user.username,
                event: logsEvents.CONFIGURATION_MAP_DELETE,
                target: appl,
                payload: "",
            }]);
    }

    const deleteUnconfAppl = async () => {
        unconfAppl.forEach((appl) => {
            console.log(appl)
            deleteAppl(appl.device_id)
        })
    }

    const putApplOnFloor = async () => {
        const data = applOnFloor.map((e) => {
            return {
                entity_id: e.device_id,
                y: e.top,
                x: e.left,
                floor: e.floor
            }
        })
        const response = await mapService.addEntities(data)
        if (user)
            await logService.add([{
                actor: user.username,
                event: logsEvents.CONFIGURATION_MAP_ADD,
                target: "",
                payload: JSON.stringify(data),
            }]);
    }

    const saveCallback = () => {
        if (unconfAppl.length > 0) {
            setOpenModal(true)

        } else {
            putApplOnFloor()
            endSection()
        }
    }

    const fetchMap = async () => {
        const response = await mapService.getAllFiles()
        if (response) {
            const fetched_maps = response.sort((a, b) => a.floor - b.floor)
            setMaps([...fetched_maps])
            setFloor(fetched_maps[0].floor)
        }

    }

    const fetchApplOnFloor = async () => {
        const onFloor = deviceList
            .filter(dev => dev.map_data)
            .map(dev => ({ ...dev, top: dev.map_data.y, left: dev.map_data.x, floor: dev.map_data.floor }))
        await setApplOnFloor(onFloor);
        setFirst(false);
    };

    const fetchUnconfAppl = async () => {
        const updateState = deviceList.filter((dev) => {
            return dev.show && !applOnFloor.some(e => dev.device_id == e.device_id)
        }).sort()
        await setUnconfAppl([...updateState])
        refUnconfAppl.current = [...updateState]
    }

    useEffect(() => {
        fetchMap()
        fetchApplOnFloor();
        refApplOnfFloor.current = applOnFloor
    }, []);

    useEffect(() => {
        fetchUnconfAppl()
    }, [applOnFloor])



    return (
        <div className="flex flex-col gap-2 size-full" ref={configRef} >
            <Modal size="3xl" show={openModal} onClose={() => setOpenModal(false)}>
                <Modal.Header>{t("Unconfigured Appliances")}</Modal.Header>
                <Modal.Body>
                    <div className="flex flex-col h-3/6">
                        <div className="flex w-full h-fit pb-4 gap-2 items-center">
                            <p>{t("Those appliances are not configured")}</p>
                        </div>
                        <div className="w-full h-full">
                            <ListAppliances appliances={unconfAppl} dragConstraints={configRef}
                                addAppl={addUnconfAppl} removeAppl={removeUnconAppl}
                            />
                        </div>
                        <div className="flex items-center justify-around p-2 mt-2">
                            <StyledButton className="text-lg" onClick={() => { setOpenModal(false) }}>{t("Cancel")}</StyledButton>
                            <StyledButton className="text-lg" onClick={() => {
                                deleteUnconfAppl()
                                putApplOnFloor()
                                setOpenModal(false)
                                endSection()
                            }}>{t("Save")}</StyledButton>
                        </div>
                    </div>
                </Modal.Body>
            </Modal>
            {isInitialConfiguration &&
                <div className="flex flex-col gap-1 items-center text-center py-2">
                    <div className="flex flex-row gap-2 items-center">
                        {getIcon("home_full", "size-8")}
                        <h2 className="text-2xl font-bold dark:text-white">{t("first_configuration.appliances.title")}</h2>
                    </div>
                    <p className="text-base text-gray-600 dark:text-gray-300">
                        {t("first_configuration.appliances.description")}
                    </p>
                </div>
            }
            <div className="grid grid-cols-5 w-full px-2">

                <div className="col-span-2">
                    <ListAppliances appliances={unconfAppl} dragConstraints={configRef} isEditMode={true}
                        addAppl={addUnconfAppl} removeAppl={removeUnconAppl}
                    />
                </div>

                <div className="col-span-3 h-full flex justify-center items-center">
                    <div className="relative flex justify-center items-center shadow">
                        <div {...handlerSwipe}>
                            <AnimatePresence>
                                {maps[indexImg] &&
                                    <motion.div className="floor flex w-full h-min" variants={variants}
                                        initial="initial" animate="animate" exit="exit"
                                        key={maps[indexImg].url}
                                    >
                                        <RoomMap image_url={`${backend}/${maps[indexImg].url}`} floor={maps[indexImg].floor} height_percent={70} />
                                        <DroppableLayer isEditMode={editMode} dragConstraints={configRef}
                                            listAppliancesPos={refApplOnfFloor.current} index={floor}
                                            addAppl={addApplOnFloor} removeAppl={removeApplOnFloor}
                                        />
                                    </motion.div>
                                }
                            </AnimatePresence>
                        </div>
                    </div>

                    <motion.div className="flex flex-col justify-center items-center w-min m-2 p-1 rounded-full"
                    >
                        <p className="dark:text-white">{t("Floors")}</p>
                        <ListButtons dataButtons={dataBtn} index={indexImg} />
                    </motion.div>
                </div>




            </div>

            {
                isInitialConfiguration ?
                    <div className="grid grid-cols-2 ">
                        <div className="flex justify-start">
                            <StyledButton onClick={() => backSection()}>
                                {getIcon("arrow_left")}{t("Back")}
                            </StyledButton>
                        </div>

                        <div className="flex justify-end">
                            {deviceList.filter(d => d.show).length > 0 &&

                                <StyledButton onClick={() => { saveCallback() }}>
                                    {t("Next")}{getIcon("arrow_right")}
                                </StyledButton>
                            }
                        </div>
                    </div>
                    :
                    <div className="flex w-full h-min py-3 items-end justify-center">
                        <StyledButton onClick={() => { saveCallback() }}>{t("Save")}</StyledButton>
                    </div>
            }

        </div>
    )
}
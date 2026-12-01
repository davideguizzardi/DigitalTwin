import UploadMap from '@/Components/ConfigurationMap/UploadMap';
import ConfigurationAppliance from '@/Components/ConfigurationMap/ConfigurationAppliance';
import { Fragment, useState, useEffect } from 'react';
import ConfigurationEnergy from './ConfigurationEnergy';
import WhiteCard from '../Commons/WhiteCard';
import { useTranslation } from "react-i18next";
import { getIcon } from "../Commons/Constants";
import ConfigurationHomeAssistant from './ConfigurationHomeAssistant';
import { DeviceConfiguration } from './DeviceConfiguration';
import { StyledButton } from '../Commons/StyledBasedComponents';
import RoomConfiguration from './RoomConfiguration';
import { mapService } from '@/Api';
import { configurationService } from "@/Api";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import AdminConfiguration from './AdminConfiguraton';
import ConfigurationStart from './ConfigurationStart';

const iconsSize = "xl:size-9 size-5";
const steps = [
    { key: "START", icon: getIcon("home", iconsSize), label: "first_configuration.steps.start" },
    { key: "ADMIN_CREDENTIALS", icon: getIcon("key", iconsSize), label: "House Credentials" },
    { key: "CONFIGURATION_HOME_ASSISTANT", icon: getIcon("homeassistant", iconsSize), label: "Home Assistant" },
    { key: "UPLOAD_MAP", icon: getIcon("home_empty", iconsSize), label: "House map" },
    { key: "CONFIGURATION_ROOM", icon: getIcon("room", iconsSize), label: "Rooms" },
    { key: "CONFIGURATION_APPLIANCE", icon: getIcon("light", iconsSize), label: "Devices" },
    { key: "SET_DEVICES_ON_MAP", icon: getIcon("home_full", iconsSize), label: "Devices Map" },
    { key: "CONFIGURATION_ENERGY_PLAN", icon: getIcon("power", iconsSize), label: "Energy plan" },
    { key: "FINISH", icon: getIcon("check", iconsSize), label: "Done!" }
];

const stepIndexes = steps.reduce((acc, step, index) => {
    acc[step.key] = index;
    return acc;
}, {});

function StepProgress({ state, setState, t }) {
    return (
        <div className="flex flex-row items-center px-20  rounded bg-white dark:bg-neutral-900 shadow row-span-2 h-[15%]">
            {steps.map((step, index) => (
                <Fragment key={step.key}>
                    <div className="relative flex flex-col items-center justify-center">
                        <div
                            className={"rounded-full p-3 size-fit border solid transition-colors duration-500 " + (state >= index ? "bg-lime-400" : "bg-gray-300")}
                            onClick={() => setState(index)}
                        >
                            {step.icon}
                        </div>
                        <div className="absolute top-14 text-center flex w-fit whitespace-nowrap">
                            {t(step.label)}
                        </div>
                    </div>
                    {index < steps.length - 1 && (
                        <div className="w-full h-2 rounded bg-gray-300 dark:bg-neutral-700 relative">
                            <motion.div
                                className="h-2 rounded bg-lime-400 absolute"
                                initial={false}
                                animate={{ width: state > index ? "100%" : "0%" }}
                                transition={{ duration: 0.5, ease: "easeInOut" }}
                            />
                        </div>
                    )}
                </Fragment>
            ))}
        </div>
    );
}

const FirstConfiguration = ({ step }) => {
    const [maps, setMaps] = useState([])
    // `step` can be 0 (first step), so check for a valid number instead of truthiness
    const [progressState, setProgressState] = useState(
        Number.isInteger(step) && step >= 0 && step < steps.length
            ? step
            : stepIndexes.START
    );
    const { t } = useTranslation();

    useEffect(() => {
        async function pullMaps() {
            const data = await mapService.getAllFiles()
            if (data) {
                setMaps(data)
            }
        }
        // load the saved maps every time the map step is shown, so they are always up to date
        if (progressState === stepIndexes.UPLOAD_MAP) {
            pullMaps()
        }
    }, [progressState])

    const updateState = (newState) => {
        setProgressState(newState);
        configurationService.addValues([{ key: 'initial_configuration', value: newState.toString() }])
    };

    const renderCard = () => {
        switch (progressState) {
            case stepIndexes.START:
                return <ConfigurationStart
                    endSection={() => updateState(stepIndexes.ADMIN_CREDENTIALS)} />
            case stepIndexes.ADMIN_CREDENTIALS:
                return <AdminConfiguration
                    backSection={() => updateState(stepIndexes.START)}
                    endSection={() => updateState(stepIndexes.CONFIGURATION_HOME_ASSISTANT)} />
            case stepIndexes.CONFIGURATION_HOME_ASSISTANT:
                return <ConfigurationHomeAssistant
                    backSection={() => updateState(stepIndexes.ADMIN_CREDENTIALS)}
                    endSection={() => updateState(stepIndexes.UPLOAD_MAP)} />
            case stepIndexes.UPLOAD_MAP:
                return <UploadMap
                    maps={maps}
                    backSection={() => updateState(stepIndexes.CONFIGURATION_HOME_ASSISTANT)}
                    endSection={() => updateState(stepIndexes.CONFIGURATION_ROOM)} />;
            case stepIndexes.CONFIGURATION_ROOM:
                return <RoomConfiguration
                    backSection={() => updateState(stepIndexes.UPLOAD_MAP)}
                    endSection={() => updateState(stepIndexes.CONFIGURATION_APPLIANCE)} />;
            case stepIndexes.CONFIGURATION_APPLIANCE:
                return <DeviceConfiguration
                    backSection={() => updateState(stepIndexes.UPLOAD_MAP)}
                    endSection={() => updateState(stepIndexes.SET_DEVICES_ON_MAP)} />
            case stepIndexes.SET_DEVICES_ON_MAP:
                return <ConfigurationAppliance
                    editMode={true}
                    backSection={() => updateState(stepIndexes.CONFIGURATION_APPLIANCE)}
                    endSection={() => updateState(stepIndexes.CONFIGURATION_ENERGY_PLAN)}
                    isInitialConfiguration={true}
                />;
            case stepIndexes.CONFIGURATION_ENERGY_PLAN:
                return <ConfigurationEnergy
                    isInitialConfiguration={true}
                    backSection={() => updateState(stepIndexes.SET_DEVICES_ON_MAP)}
                    endSection={() => updateState(stepIndexes.FINISH)} />;
            case stepIndexes.FINISH:
                return (<div className='size-full flex flex-col items-center justify-center gap-2'>
                    <h1 className='font-bold text-2xl'>{t("Configuration complete")}</h1>
                    <div className='flex flex-col items-center'>
                        <p>{t("configuration_complete_1")}</p>
                        <p>{t("configuration_complete_2")}</p>
                    </div>
                    <Link
                        to="/home"
                        onClick={() => updateState(-1)} // -1 is configuration ended
                    >
                        <StyledButton className='mt-5'>{getIcon("home", "mr-2 size-5")}Home</StyledButton>
                    </Link>
                </div>)
        }
    };

    return (
        <div className="flex flex-col size-full gap-1 h-full">
            <StepProgress t={t} state={progressState} setState={updateState} />
            <WhiteCard className="relative w-full p-1 mt-2 items-center flex flex-col overflow-y-auto h-full">
                {renderCard()}
            </WhiteCard>
        </div>
    );
};

export default FirstConfiguration;
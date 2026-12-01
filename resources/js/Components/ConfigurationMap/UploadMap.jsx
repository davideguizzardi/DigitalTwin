import React, { useCallback, useState, useEffect } from 'react';
import { StyledButton } from '../Commons/StyledBasedComponents';
import { FaTrashCan } from "react-icons/fa6";
import { Button } from 'flowbite-react';
import ModalUploadMap from './ModalUploadMap';
import AnimateMap from '../Commons/AnimateMap';
import { useTranslation } from "react-i18next";
import { backend, getIcon } from '../Commons/Constants';
import { domain } from '../Commons/Constants';
import { mapFileService } from '@/Api/mapService';

/**
 * House map upload step.
 *
 * Props:
 *  - maps:        maps already uploaded (if any)
 *  - backSection: called when the Back button is pressed
 *  - endSection:  called after the maps have been uploaded (Next button)
 */
export default function UploadMap({ maps, backSection, endSection }) {
    const [listMap, setListMap] = useState([]);
    const [indexThumbs, setIndexThumbs] = useState(-1);
    const [openModal, setOpenModal] = useState(false)
    const { t } = useTranslation()

    const saveCallback = useCallback((newFile) => {
        let tempList = [...listMap, newFile]
        tempList.sort((a, b) => b.floor - a.floor)
        const newIndex = tempList.indexOf(newFile)
        setListMap([...tempList])
        setOpenModal(false)
        setIndexThumbs(newIndex)
    }, [listMap])

    const cancelCallback = () => { setOpenModal(false) }

    const submit = async () => {
        await mapFileService.upload(listMap)
        endSection();
    };

    const buttons = listMap.map((map, index) => (
        <StyledButton className={`size-min  my-2 ${index == indexThumbs && "bg-lime-500"}`} onClick={() => { setIndexThumbs(index) }}
            pill key={map.file.name}><div className='text-lg'>{map.floor}</div></StyledButton>
    ));

    useEffect(() => {
        if (maps && maps.length > 0) {
            const uploadedMaps = maps.sort((m1, m2) => m1.floor > m2.floor)
                .map((m, index) => ({

                    floor: m.floor,
                    file: {
                        preview: backend + "/" + m.url,
                        name: m.url.split("/")[2]
                    }
                }
                ))
            setListMap(uploadedMaps)
            setIndexThumbs(uploadedMaps.length - 1)
        }
    }, [maps]);

    // clean up
    useEffect(() => {
        listMap.forEach(file => URL.revokeObjectURL(file.preview));
    }, [listMap]);

    const handleDeleteButton = () => {
        const updateState = listMap.filter(m => m.file.name !== listMap[indexThumbs].file.name)
        setListMap(updateState)
        setIndexThumbs(indexThumbs - 1)
    }

    return (
        <div className="size-full px-3 flex flex-col dark:text-white overflow-auto">
            <ModalUploadMap open={openModal} saveCallback={saveCallback}
                cancelCallback={cancelCallback} indexUsed={listMap.map(m => m.floor)} />

            <div className="flex flex-col gap-1 items-center text-start pt-3 pb-2">
                <div className="flex flex-row gap-2 items-center">
                    {getIcon("home_empty", "size-8")}
                    <h2 className="text-2xl font-bold">{t("first_configuration.map.title")}</h2>
                </div>
                <p className="text-base text-gray-600 dark:text-gray-300">
                    {t("first_configuration.map.description")}
                </p>
            </div>

            <form name="maps" className='relative flex-1 min-h-0 w-full flex flex-row justify-center items-center'
                onSubmit={(e) => e.preventDefault()}>

                <div className="flex h-full items-center justify-center w-2/3" >
                    {indexThumbs >= 0 ?
                        <div className='w-full'>
                            <AnimateMap map={`${listMap[indexThumbs].file.preview}`} />
                        </div>
                        :
                        <StyledButton className='absolute text-2xl' size="xl" onClick={() => { setOpenModal(true) }}>
                            <div className='flex flex-row items-center'>
                                {getIcon("upload", "size-7")}
                                {t("Load house map")}
                            </div>
                        </StyledButton>
                    }
                    {indexThumbs >= 0 &&

                        <div className="flex flex-col justify-center items-center w-min m-2 p-1 rounded-full bg-gray-100 dark:bg-neutral-700 shadow">


                            <StyledButton variant="delete" className='size-12 rounded-full items-center dark:bg-red-500' pill
                                onClick={handleDeleteButton}>

                                <FaTrashCan className='size-4' color='white' />

                            </StyledButton>
                                    {buttons}
                            <StyledButton variant='secondary' className='size-12 rounded-full items-center' pill onClick={() => { setOpenModal(true) }} >
                                {getIcon("plus")}
                            </StyledButton>


                        </div>



                    }
                </div>
            </form>

            <div className="grid grid-cols-2 py-3">
                <div className="flex justify-start">
                    <StyledButton onClick={() => backSection && backSection()}>
                        {getIcon("arrow_left")}{t("Back")}
                    </StyledButton>
                </div>
                <div className="flex justify-end">
                    {listMap.length > 0 &&
                        <StyledButton onClick={submit}>
                            {t("Next")}{getIcon("arrow_right")}
                        </StyledButton>
                    }
                </div>
            </div>
        </div>
    );
}
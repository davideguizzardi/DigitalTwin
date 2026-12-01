import { useState, useEffect } from "react"
import { Label } from "flowbite-react"
import { TouchKeyboard2 } from "../Commons/TouchKeyboard2"
import { getIcon } from "../Commons/Constants"
import { motion } from "framer-motion"
import { homeAssistantService } from "@/Api"
import { deviceService } from "@/Api"
import { useTranslation } from "react-i18next";

import { StyledButton } from "../Commons/StyledBasedComponents"

/**
 * Home Assistant configuration step.
 *
 * Props:
 *  - backSection: called when the Back button is pressed
 *  - endSection:  called when the Next button is pressed (shown after a successful test)
 */
export default function ConfigurationHomeAssistant({ backSection, endSection }) {

    const [serverUrl, setServerUrl] = useState("http://homeassistant.local:8123/api")
    const [token, setToken] = useState("")
    const [testResult, setTestResult] = useState("")
    const { t } = useTranslation()

    const renderTestStep = () => {
        switch (testResult) {
            case "":
                return <>
                </>
            case "DOING":
                return <div className="w-44 overflow-hidden flex flex-col text-center">
                    <motion.div
                        className="size-6 bg-sky-500 rounded-full"
                        animate={{ x: [0, "150px", 0] }}
                        initial={{ x: 0 }}
                        transition={{
                            repeat: Infinity,
                            repeatType: "loop",
                            duration: 2,
                            ease: "linear",
                        }}
                    />


                    {t("Test in progress...")}

                </div>
            case "SUCCESS":
                return <div className="w-44 overflow-hidden items-center flex flex-col justify-center text-lime-600">
                    {getIcon("check", "size-8")}
                    {t("Test successful!")}
                </div>
            case "FAIL":
                return <div className="w-44 overflow-hidden items-center flex flex-col justify-center text-red-600">
                    {getIcon("error", "size-10")}
                    {t("Test failed...")}
                </div>
        }
    }

    const fetchHAConfiguration = async () => {
        const data = await homeAssistantService.getConfig()
        if (data) {
            setServerUrl(data.server_url)
            setToken(data.token)
        }
    }

    const testConnection = async () => {
        setTestResult("DOING")
        const data = await homeAssistantService.getConfig()
        const update = await homeAssistantService.setConfig(token, serverUrl)
        let result = "FAIL"
        if (update) {
            const dev = await deviceService.getAll(false)
            if (dev) {
                result = "SUCCESS"
            }
            else {
                await homeAssistantService.setConfig(data.token, data.server_url)
            }
        }
        setTimeout(function () {
            setTestResult(result)
        }, 2000);

    }


    useEffect(() => {
        fetchHAConfiguration()
    }, [])

    return (
        <div className="size-full px-3 flex flex-col justify-center items-center">
            <div className="flex flex-col gap-4 w-full max-w-xl pb-8">
                <div className="flex flex-col gap-1">
                    <div className="flex flex-row gap-2 items-center">
                        {getIcon("homeassistant", "size-8 text-sky-500")}
                        <h2 className="text-2xl font-bold">{t("Configure Home Assistant")}</h2>
                    </div>
                    <p className="text-base text-gray-600 dark:text-gray-300">
                        {t("first_configuration.home_assistant.description")}
                    </p>
                </div>

                <div className="flex flex-col gap-4">
                    <div>
                        <Label className="text-base" htmlFor="serverurl" value={t("Server Url")} />
                        <TouchKeyboard2
                            id="serverurl"
                            label={t("Server Url")}
                            inputValue={serverUrl}
                            value={serverUrl}
                            onChange={(e) => setServerUrl(e.target.value)} />
                        <p className="text-xs text-gray-500 mt-1">{t("first_configuration.home_assistant.server_url_hint")}</p>
                    </div>

                    <div>
                        <div className="flex flex-row items-center justify-between">
                            <Label className="text-base" htmlFor="token" value={t("Api Token")} />
                            {token.length < 183 ?
                                getIcon("error", "size-6 text-red-600") : getIcon("check", "size-6 text-lime-400")
                            }
                        </div>
                        <TouchKeyboard2
                            id="token"
                            label={t("Api Token")}
                            inputValue={token}
                            value={token}
                            onChange={(e) => setToken(e.target.value)} />
                        <p className="text-xs text-gray-500 mt-1">{t("first_configuration.home_assistant.token_hint")}</p>
                        <a className="text-xs text-blue-500 underline mt-1"
                            href={`${serverUrl.replace("api", "")}profile/security`}
                            target="_blank"
                            rel="noopener noreferrer">
                            {t("first_configuration.home_assistant.token_page_link")}
                        </a>
                    </div>

                    <div className="flex justify-center">
                        <StyledButton onClick={() => testConnection()}>
                            {t("Try connection")}
                        </StyledButton>
                    </div>
                </div>

                {testResult != "" &&
                    <div className="flex flex-col items-center gap-1">
                        <div className="flex flex-row gap-2">
                            <div className="size-20 bg-lime-300" />
                            <div className="flex items-center">
                                {renderTestStep()}
                            </div>
                            {getIcon("homeassistant", "size-20 text-sky-500")}
                        </div>
                        <div className="flex flex-row gap-2">
                            <div className="w-20 text-center">
                                Digital Twin
                            </div>
                            <div className="w-44" />
                            <div className="w-20 text-center">
                                Home Assistant Server
                            </div>
                        </div>
                    </div>
                }

                <div className="grid grid-cols-2">
                    <div className="flex justify-start">
                        <StyledButton onClick={() => backSection && backSection()}>
                            {getIcon("arrow_left")}{t("Back")}
                        </StyledButton>
                    </div>
                    <div className="flex justify-end">
                        {testResult == "SUCCESS" &&
                            <StyledButton onClick={() => endSection()}>
                                {t("Next")}{getIcon("arrow_right")}
                            </StyledButton>
                        }
                    </div>
                </div>
            </div>
        </div>
    )
}
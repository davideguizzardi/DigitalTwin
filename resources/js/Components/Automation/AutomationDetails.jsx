
import { useState, useEffect } from "react";
import { StyledButton, StyledDiv } from "@/Components/Commons/StyledBasedComponents";
import AutomationStats from "./AutomationStats";
import { getIcon } from "@/Components/Commons/Constants";
import { SuggestionsDisplay } from "./SuggestionDisplay";

import { useTranslation } from "react-i18next";
import {
    getTriggerDescription,
    getConditionDescription
} from "@/Components/Commons/DataFormatter";


export function AutomationDetails({ automation }) {
    const { t } = useTranslation();

    const meta = automation?.meta || {};

    const block_class =
        "flex flex-row items-center gap-3 md:gap-5 bg-gray-200 rounded-md p-2 my-2 text-sm md:text-base";

    const block_or_class =
        "flex flex-col items-center gap-1 bg-gray-200 rounded-md p-2 my-2";


    function formatServiceName(str) {
        let words = str.split("_");

        words[0] = words[0].charAt(0).toUpperCase() +
            words[0].slice(1).toLowerCase();

        return words.join(" ");
    }


    function formatActionData(data) {
        if (!data || Object.keys(data).length === 0) {
            return null;
        }

        return (
            <ul className="list-disc ml-5 w-full">
                {Object.keys(data).map((key) => (
                    <li key={key}>
                        <span className="font-semibold">
                            {t(key)}
                        </span>
                        {": "}
                        {JSON.stringify(data[key])}
                    </li>
                ))}
            </ul>
        );
    }


    // Prefer enriched metadata, fall back to original configuration.
    const triggers =
        meta.expanded_triggers ??
        automation?.triggers ??
        automation?.trigger ??
        [];

    const conditions =
        meta.expanded_conditions ??
        automation?.conditions ??
        automation?.condition ??
        [];

    const actions =
        meta.expanded_actions ??
        automation?.actions ??
        automation?.action ??
        [];


    return (
        <div className="flex flex-col gap-4 transform transition-all duration-300 ease-in-out origin-top">

            {/* TRIGGERS */}

            <div>
                <h2 className="text-xl font-normal">
                    {t("When")}
                </h2>

                {triggers.map((trigger, idx) => (
                    <div key={idx}>
                        {idx !== 0 && (
                            <div className="text-center my-1 font-medium">
                                {t("or")}
                            </div>
                        )}

                        <div className={block_class}>
                            {getIcon(
                                trigger.platform ||
                                trigger.trigger ||
                                trigger.triggers
                            )}

                            {getTriggerDescription(trigger, t)}
                        </div>
                    </div>
                ))}
            </div>


            {/* CONDITIONS */}

            {conditions.length > 0 && (
                <div>
                    <h2 className="text-xl font-normal">
                        {t("And if")}
                    </h2>

                    {conditions.map((cond, idx) => {

                        if (cond.condition === "and") {
                            return cond.conditions.map((sub, subIdx) => (
                                <div key={`${idx}-${subIdx}`}>

                                    {(idx !== 0 || subIdx !== 0) && (
                                        <div className="text-center my-1 font-medium">
                                            {t("and")}
                                        </div>
                                    )}

                                    <div className={block_class}>
                                        {getIcon(
                                            sub.weekday
                                                ? "weekday"
                                                : sub.condition
                                        )}

                                        {getConditionDescription(sub, t)}
                                    </div>
                                </div>
                            ));
                        }


                        if (cond.condition === "or") {
                            return (
                                <div key={idx}>

                                    {idx !== 0 && (
                                        <div className="text-center my-2 font-medium">
                                            {t("and")}
                                        </div>
                                    )}

                                    <div className={block_or_class}>

                                        {cond.conditions.map((sub, subIdx) => (
                                            <div
                                                key={`${idx}-${subIdx}`}
                                                className="w-full"
                                            >
                                                {subIdx !== 0 && (
                                                    <div className="text-center my-2 font-medium">
                                                        {t("or")}
                                                    </div>
                                                )}

                                                <div className="flex flex-row items-center gap-10 rounded-md bg-gray-300 p-2 mx-2">

                                                    {getIcon(
                                                        sub.weekday
                                                            ? "weekday"
                                                            : sub.condition
                                                    )}

                                                    {getConditionDescription(sub, t)}

                                                </div>
                                            </div>
                                        ))}

                                    </div>
                                </div>
                            );
                        }


                        return (
                            <div key={idx}>

                                {idx !== 0 && (
                                    <div className="text-center my-1 font-medium">
                                        {t("and")}
                                    </div>
                                )}

                                <div className={block_class}>

                                    {getIcon(
                                        cond.weekday
                                            ? "weekday"
                                            : cond.condition
                                    )}

                                    {getConditionDescription(cond, t)}

                                </div>
                            </div>
                        );
                    })}
                </div>
            )}


            {/* ACTIONS */}

            <div>
                <h2 className="text-xl font-normal">
                    {t("Do")}
                </h2>

                <div className="flex flex-col gap-1">

                    {actions.map((action, idx) => (
                        <div key={idx} className={block_class}>

                            {getIcon(action.domain)}

                            <div className="flex flex-col items-start">

                                {t(
                                    formatServiceName(
                                        action.service ||
                                        action.type ||
                                        ""
                                    )
                                )}

                                {action.device_name && (
                                    <> "{action.device_name}"</>
                                )}

                                {formatActionData(action.data)}

                            </div>
                        </div>
                    ))}

                </div>
            </div>

        </div>
    );
}



export function AutomationTab({ automation_in }) {

    const [automation, setAutomation] = useState(null);
    const [detailsOpen, setDetailOpen] = useState(false);

    const { t } = useTranslation();


    useEffect(() => {
        if (automation_in) {
            setAutomation(automation_in);
        }
    }, [automation_in]);


    if (!automation) {
        return null;
    }


    const meta = automation.meta || {};


    return (
        <StyledDiv
            variant="primary"
            className="flex flex-col gap-10"
        >

            <div className="flex flex-col gap-6">

                {/* AUTOMATION NAME */}

                <div>
                    <h1 className="font-semibold text-2xl capitalize">
                        {automation.alias || automation.name || ""}
                    </h1>
                </div>


                {/* DESCRIPTION */}

                <div>
                    {automation.description || ""}
                </div>


                {/* DETAILS */}

                <div className="shadow-md rounded-md p-2">

                    <div className="flex flex-row justify-between items-center">

                        <span className="text-lg font-semibold">
                            {t("Details")}
                        </span>

                        <StyledButton
                            onClick={() => setDetailOpen(!detailsOpen)}
                            variant="secondary"
                        >
                            {detailsOpen ? "−" : "+"}
                        </StyledButton>

                    </div>


                    {detailsOpen && (
                        <div
                            className={`flex flex-col gap-4 transform transition-all duration-300 ease-in-out origin-top ${
                                detailsOpen
                                    ? "scale-y-100 opacity-100"
                                    : "scale-y-0 opacity-0"
                            }`}
                        >
                            <AutomationDetails
                                automation={automation}
                            />
                        </div>
                    )}

                </div>

            </div>


            {/* AUTOMATION STATISTICS */}

            <AutomationStats
                monthlyCost={meta.monthly_cost}
                minCost={meta.minimum_cost_per_run}
                maxCost={meta.maximum_cost_per_run}
                powerDrawn={meta.average_power_drawn}
                energyConsumption={meta.energy_consumption}
            />


            {/* SUGGESTIONS */}

            {automation.suggestions &&
                automation.suggestions.length > 0 && (
                    <SuggestionsDisplay
                        suggestion_list={automation.suggestions}
                    />
                )}

        </StyledDiv>
    );
}

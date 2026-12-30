// Components/Automation/AutomationStart.jsx
//
// Page shown before the automation editor: explains what an automation is and
// offers the ways to begin. A mode with `disabled: true` is shown but cannot
// be picked yet.
//
//   <AutomationStart onChoose={mode => ...} />   mode: "manual" | "chat" | "template"

import { useTranslation } from "react-i18next";
import { getIcon } from "@/Components/Commons/Constants";

const STEPS = [
    { title: "automation_creation.something_happens", text: "automation_creation.this_is_the_trigger_for_example_the_sun_sets_or" },
    { title: "automation_creation.only_if_it_makes_sense", text: "automation_creation.these_are_the_conditions_for_example_only_after" },
    { title: "automation_creation.the_home_acts", text: "automation_creation.these_are_the_actions_for_example_turn_on_a" }
];

const MODES = [
    {
        id: "manual",
        icon: "edit",
        title: "automation_creation.create_it_yourself",
        text: "automation_creation.build_the_automation_step_by_step_choosing_what"
    },
    {
        id: "chat",
        icon: "send",
        title: "automation_creation.chat_with_the_assistant",
        text: "automation_creation.describe_what_you_need_in_your_own_words_and"
    },
    {
        id: "template",
        icon: "plus",
        title: "automation_creation.start_from_a_template",
        text: "automation_creation.pick_a_ready_made_automation_and_adapt_it",
        disabled: true // not available yet
    }
];

export default function AutomationStart({ onChoose }) {
    const { t } = useTranslation();

    return (
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 p-6">
            <div className="flex flex-col gap-2">
                <h1 className="text-2xl font-semibold">
                    {t("automation_creation.create_an_automation")}
                </h1>
                <p className="text-gray-600">
                    {t("automation_creation.an_automation_makes_your_home_act_on_its_own")}
                </p>
            </div>

            {/* What an automation is made of */}
            <ol className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {STEPS.map((s, i) => (
                    <li key={s.title} className="flex flex-row gap-3 rounded-md bg-gray-50 p-4">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-lime-400 text-sm font-semibold">
                            {i + 1}
                        </span>
                        <div className="flex flex-col gap-1">
                            <span className="font-medium">{t(s.title)}</span>
                            <span className="text-sm text-gray-600">{t(s.text)}</span>
                        </div>
                    </li>
                ))}
            </ol>

            <div className="flex flex-col gap-3">
                <p className="font-medium">
                    {t("automation_creation.choose_how_you_want_to_start_you_can_change")}
                </p>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    {MODES.map(m => (
                        <button
                            key={m.id}
                            type="button"
                            disabled={m.disabled}
                            onClick={() => onChoose(m.id)}
                            className={`flex flex-col items-start gap-3 rounded-md border p-5 text-left transition ${
                                m.disabled
                                    ? "cursor-not-allowed border-gray-200 bg-gray-50 opacity-60"
                                    : "border-gray-300 bg-white hover:border-lime-500 hover:bg-lime-50 focus:outline-none focus:ring-2 focus:ring-lime-400"
                            }`}
                        >
                            <span className="text-2xl">{getIcon(m.icon)}</span>
                            <span className="font-semibold">{t(m.title)}</span>
                            <span className="text-sm text-gray-600">{t(m.text)}</span>
                            {m.disabled && (
                                <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs text-gray-700">
                                    {t("automation_creation.coming_soon")}
                                </span>
                            )}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}

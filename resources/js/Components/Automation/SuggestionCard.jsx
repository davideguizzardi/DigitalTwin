import { useTranslation } from "react-i18next";

import { StyledButton } from "@/Components/Commons/StyledBasedComponents";
import { getIcon } from "@/Components/Commons/Constants";

// The suggestion under the automation: why, what would change, Accept / Dismiss.
// `pills` is the rendered "what would change" (the same pills as in the chat).
export default function SuggestionCard({ suggestion, pills, onAccept, onDismiss }) {
    const { t } = useTranslation();
    if (!suggestion) return null;

    return (
        <div className="flex flex-col gap-2 rounded-md border border-lime-500 bg-lime-50 p-3">
            <div className="text-xs font-semibold uppercase text-lime-700">{t("automation_creation.suggestion")}</div>

            <p>{suggestion.reason}</p>

            {pills}

            <div className="flex flex-row gap-2">
                <StyledButton variant="primary" type="button" onClick={onAccept}>
                    <div className="flex flex-row items-center gap-2">
                        {getIcon("check")}
                        {t("Accept")}
                    </div>
                </StyledButton>
                <StyledButton variant="secondary" type="button" onClick={onDismiss}>
                    {t("Dismiss")}
                </StyledButton>
            </div>
        </div>
    );
}
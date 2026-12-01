import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Label } from "flowbite-react";
import { StyledButton } from "@/Components/Commons/StyledBasedComponents";
import { PasswordInput } from "@/Components/Commons/PasswordInput";
import { TouchKeyboard2 } from "@/Components/Commons/TouchKeyboard2";
import { getIcon } from "@/Components/Commons/Constants";
import { authService } from "@/Api";

/**
 * House credentials creation step.
 *
 * Props:
 *  - backSection: called when the Back button is pressed
 *  - endSection:  called after the credentials have been saved successfully
 *  - onSubmit:    optional async ({ username, email, password }) => void
 *                 (put the API call that creates the house credentials here;
 *                  throw an error with .status to show a specific message)
 */
export default function AdminConfiguration({ backSection, endSection }) {
    const { t } = useTranslation();

    const [username, setUsername] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);
    const [success, setSucccess] = useState(false);

    const submitCredentials = async (e) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {

            const data = await authService.create_admin(username, email, password)
            if (data["status"] == "success") {
                setSucccess(true)
                setLoading(false)
            }
        } catch (err) {
            setError(
                err.status === 409 ? t("first_configuration.admin.error_exists") :
                    t("Connection error")
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="size-full px-3 flex flex-col justify-center items-center">
            <div className="flex flex-col gap-4 w-full max-w-xl pb-8">
                <div className="flex flex-col gap-1">
                    <h2 className="text-2xl font-bold">{t("first_configuration.admin.title")}</h2>
                    <p className="text-base text-gray-600 dark:text-gray-300">
                        {t("first_configuration.admin.description")}
                    </p>
                </div>

                <form className="flex flex-col gap-4" onSubmit={submitCredentials}>
                    <div>
                        <Label className="text-base" htmlFor="admin-username" value={t("Username")} />
                        <TouchKeyboard2
                            id="admin-username"
                            label={t("Username")}
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                        />
                        <p className="text-xs text-gray-500 mt-1">{t("first_configuration.admin.username_hint")}</p>
                    </div>
                    <div>
                        <Label className="text-base" htmlFor="house-email" value={t("Email")} />
                        <TouchKeyboard2
                            id="house-email"
                            label={t("House email")}
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                        />
                        <p className="text-xs text-gray-500 mt-1">{t("first_configuration.admin.email_hint")}</p>
                    </div>
                    <div>
                        <PasswordInput
                            id="house-password"
                            label={t("Password")}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />
                        <p className="text-xs text-gray-500 mt-1">{t("first_configuration.admin.password_hint")}</p>
                    </div>

                    {error && <p className="text-red-500 text-sm">{error}</p>}

                    {success ?
                        <p className="text-lime-600 text-base text-center">
                            {t("first_configuration.admin.admin_success")}
                        </p>
                        :
                        <StyledButton type="submit" disabled={loading}>
                            {loading ? t("Loading...") : t("first_configuration.admin.create_admin")}
                        </StyledButton>
                    }


                    <div className="grid grid-cols-2">
                        <div className="flex justify-start">
                            <StyledButton type="button" onClick={() => backSection && backSection()}>
                                {getIcon("arrow_left")}{t("Back")}
                            </StyledButton>
                        </div>
                        {success &&
                            <div className="flex justify-end">
                                <StyledButton onClick={()=>endSection()}>
                                    {t("Next")}{getIcon("arrow_right")}
                                </StyledButton>
                            </div>
                        }
                    </div>
                </form>
            </div>
        </div>
    );
}
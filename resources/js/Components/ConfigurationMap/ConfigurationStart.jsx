import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { StyledButton as Button } from "@/Components/Commons/StyledBasedComponents";

const items = [
    "House credentials",
    "Home Assistant",
    "House map",
    "Rooms",
    "Devices",
    "Energy plan",
];

export default function ConfigurationStart({ endSection }) {
    const { t } = useTranslation();

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="size-full px-3 flex flex-col justify-center items-center gap-6 pb-8"
        >
            <h1 className="text-3xl font-bold text-center">
                {t("first_configuration.start.title")}
            </h1>
            <p className="text-center max-w-xl text-gray-600 dark:text-gray-300">
                {t("first_configuration.start.description")}
            </p>

            <ul className="flex flex-wrap justify-center gap-2 max-w-xl">
                {items.map((item) => (
                    <li
                        key={item}
                        className="px-3 py-1 rounded-full bg-lime-100 dark:bg-neutral-800 text-sm"
                    >
                        {t(item)}
                    </li>
                ))}
            </ul>

            <Button onClick={endSection}>{t("first_configuration.start.button")}</Button>
        </motion.div>
    );
}
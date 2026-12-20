
import { useCallback, useState, useEffect } from "react";
import { Modal } from "flowbite-react";
import { useDropzone } from "react-dropzone";
import DragDropFile from "@/Components/ConfigurationMap/DragDropFile";
import { MdOutlineFileUpload } from "react-icons/md";
import { StyledButton } from "../Commons/StyledBasedComponents";
import { useTranslation } from "react-i18next";
import { userService } from "@/Api";

export default function ModalUploadPhoto({
    open = true,
    closeCallback,
    username,
}) {
    const [file, setFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const { t } = useTranslation();

    const onDrop = useCallback((acceptedFiles) => {
        const firstFile = acceptedFiles[0];

        if (firstFile) {
            setFile(
                Object.assign(firstFile, {
                    preview: URL.createObjectURL(firstFile),
                })
            );
        }
    }, []);

    // Clean up preview URL
    useEffect(() => {
        return () => {
            if (file?.preview) {
                URL.revokeObjectURL(file.preview);
            }
        };
    }, [file]);

    const {
        getRootProps,
        getInputProps,
        isDragActive,
        isDragAccept,
        isDragReject,
    } = useDropzone({
        onDrop,
        accept: {
            "image/*": [],
        },
        maxFiles: 1,
    });

    const cancelCall = () => {
        setFile(null);
        closeCallback(false);
    };

    const saveCall = async () => {
        if (!file) {
            alert(t("Insert photo"));
            return;
        }

        if (!username) {
            alert(t("Username is required"));
            return;
        }

        try {
            setUploading(true);

            // Backend expects files: List[UploadFile]
            // and usernames: List[str]
            const response = await userService.uploadPhoto(
                [file],
                [username]
            );

            console.log("Photo uploaded:", response);

            setFile(null);
            closeCallback(true);

            window.location.reload();

        } catch (error) {
            console.error("Photo upload failed:", error);
            alert(t("Photo upload failed"));
        } finally {
            setUploading(false);
        }
    };

    return (
        <Modal size="3xl" show={open} onClose={cancelCall}>
            <Modal.Header>
                {t("Upload Profile Photo")}
            </Modal.Header>

            <Modal.Body>
                <div className="flex flex-col h-3/6">
                    <div className="flex justify-center">
                        {file ? (
                            <img
                                className="max-w-full max-h-96"
                                src={file.preview}
                                alt={file.name}
                            />
                        ) : (
                            <DragDropFile
                                getRootProps={getRootProps}
                                getInputProps={getInputProps}
                                isDragAccept={isDragAccept}
                                isDragActive={isDragActive}
                                isDragReject={isDragReject}
                            />
                        )}
                    </div>

                    {file && (
                        <div className="flex items-center justify-around p-2 mt-2">
                            <StyledButton
                                onClick={cancelCall}
                                disabled={uploading}
                            >
                                {t("Cancel")}
                            </StyledButton>

                            <StyledButton
                                className="flex flex-row items-center"
                                variant="secondary"
                                onClick={saveCall}
                                disabled={uploading}
                            >
                                <MdOutlineFileUpload className="size-5" />

                                {uploading
                                    ? t("Uploading...")
                                    : t("Upload photo")}
                            </StyledButton>
                        </div>
                    )}
                </div>
            </Modal.Body>
        </Modal>
    );
}

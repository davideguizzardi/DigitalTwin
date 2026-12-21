
import { useState } from "react";
import { backend } from "./Constants";
import { Avatar } from "flowbite-react";

const UserSelect = ({ users = [], onChange }) => {
    const [selectedUser, setSelectedUser] = useState(null);
    const [isOpen, setIsOpen] = useState(false);

    const handleSelect = (user) => {
        setSelectedUser(user);
        setIsOpen(false);
        onChange?.(user);
    };

    return (
        <div className="relative max-w-md">
            {/* Selected user */}
            <div
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-center justify-between gap-3 p-2 border border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50"
            >
                {selectedUser ? (
                    <div className="flex items-center gap-2">
                        <Avatar
                            placeholderInitials={selectedUser.username.substring(0, 2)}
                            img={
                                selectedUser.url_photo
                                    ? `${backend}/${selectedUser.url_photo}`
                                    : undefined
                            }
                            rounded
                        />
                        <span className="capitalize">
                            {selectedUser.username}
                        </span>
                    </div>
                ) : (
                    <span className="text-gray-400">
                        Select a user...
                    </span>
                )}

                <span>▼</span>
            </div>

            {/* Dropdown */}
            {isOpen && (
                <div className="absolute z-50 mt-2 w-full bg-white border rounded-lg shadow-lg max-h-60 overflow-y-auto -top-4 -translate-y-[100%]">
                    {users.length > 0 ? (
                        users.map((user) => (
                            <div
                                key={user.email}
                                onClick={() => handleSelect(user)}
                                className="flex items-center gap-3 p-2 cursor-pointer hover:bg-gray-100"
                            >
                                <Avatar
                                    placeholderInitials={user.username.substring(0, 2)}
                                    img={
                                        user.url_photo
                                            ? `${backend}/${user.url_photo}`
                                            : undefined
                                    }
                                    rounded
                                />

                                <p className="capitalize">
                                    {user.username}
                                </p>
                            </div>
                        ))
                    ) : (
                        <p className="p-3 text-gray-400">
                            No users available
                        </p>
                    )}
                </div>
            )}
        </div>
    );
};

export default UserSelect;

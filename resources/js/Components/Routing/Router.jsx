// src/router.jsx
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { tokenStorage } from '@/Api';
import { configurationService } from "@/Api";

import { UserLayout } from '@/Layouts/UserLayout';
import GuestLayout from '@/Layouts/GuestLayout';
// Pages
import Login from '@/Pages/Auth/Login';
import Dashboard3 from '@/Pages/Dashboard3';
import Configuration from '@/Pages/Configuration';
import UserArea from '@/Pages/UserArea';
import Consumption from '@/Pages/Consumption';
import Automation from '@/Pages/Automation';
import AddAutomation from '@/Pages/AddAutomation';
import RoomConfiguration from '@/Pages/RoomConfiguration';
import FirstConfigurationPage from '@/Pages/FirstConfigurationPage';
import DeviceSimulation from '@/Pages/DeviceSimulation';

// Guard per le route protette
const PrivateRoute = ({ children }) => {
    return tokenStorage.get() ? children : <Navigate to="/login" replace />;
};


const ConfigurationRoute = ({ children }) => {
    const [configStep, setConfigStep] = useState(null);

    useEffect(() => {
        configurationService
            .getByKey('initial_configuration')
            .then(response => {
                const data = response.data ?? response;
                setConfigStep(Number(data.value));
            })
            .catch(error => {
                console.error(error);
                setConfigStep(-2);
            });
    }, []);

    if (configStep === null) {
        return <div>Loading configuration...</div>;
    }

    return configStep === -1
        ? children
        : <Navigate
            to="/first-configuration"
            state={{ configStep }}
            replace
        />;
};


export const router = createBrowserRouter([
    // Redirect root
    {
        path: '/',
        element: <Navigate to="/home" replace />,
    },

    // Pubbliche
    {
        element: <GuestLayout />,
        children: [
            {
                path: '/login',
                element: <ConfigurationRoute><Login /> </ConfigurationRoute>
            }, 
        ],
    },

        {
        element: <UserLayout/>,
        children: [
            {
                path: '/first-configuration',
                element: <FirstConfigurationPage />,
            }
        ],
    },




    // Protette

    {
        element: <PrivateRoute><UserLayout /></PrivateRoute>,
        children: [
            {
                path: '/home/:firstAccess?',
                element: <PrivateRoute><Dashboard3 /></PrivateRoute>,
            },
            {
                path: '/configuration',
                element: <PrivateRoute><Configuration /></PrivateRoute>,
            },
            {
                path: '/userarea',
                element: <PrivateRoute><UserArea /></PrivateRoute>,
            },
            {
                path: '/consumption',
                element: <PrivateRoute><Consumption /></PrivateRoute>,
            },
            {
                path: '/automation/:id?',
                element: <PrivateRoute><Automation /></PrivateRoute>,
            },
            {
                path: '/automation_add',
                element: <PrivateRoute><AddAutomation /></PrivateRoute>,
            },
            {
                path: '/room',
                element: <PrivateRoute><RoomConfiguration /></PrivateRoute>, //TODO:find out what is this
            },
            {
                path: '/simulation',
                element: <PrivateRoute><DeviceSimulation /></PrivateRoute>,
            }
        ],
    },

    // Fallback
    {
        path: '*',
        element: <Navigate to="/home" replace />,
    },
]);
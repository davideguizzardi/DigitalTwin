import FirstConfiguration from '@/Components/ConfigurationMap/FirstConfiguration';
import RoutineConfiguration from '@/Components/ConfigurationMap/RoutineConfiguration';
import { useEffect } from 'react';
import { DeviceProvider } from '@/Components/ContextProviders/DeviceProvider';
import Cookies from "js-cookie";
import { useState } from 'react';

import { useLocation } from 'react-router-dom';
import AdminConfiguration from '@/Components/ConfigurationMap/AdminConfiguraton';

const FirstConfigurationPage = ({ maps,token }) => {
    const location = useLocation();
    const [phase,setPhase] = useState(1);

    const configStep = location.state?.configStep ?? 0;
    useEffect(() => {
        if (token) {
            Cookies.set("auth-token", token)
        }
    }, [])

    return (
        <div className='size-full flex min-w-fit min-h-fit p-4'>
            {phase ==0&&
            <AdminConfiguration/>
            }
            {phase ==1&&

                <DeviceProvider>
                <FirstConfiguration step={configStep} maps={maps} />
            </DeviceProvider>
            }

        </div>
    )
}

export default FirstConfigurationPage;
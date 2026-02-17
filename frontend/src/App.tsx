import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Devices from './pages/Devices';
import History from './pages/History';
import DeviceWorkspace from './pages/DeviceWorkspace';

const App: React.FC = () => {
    return (
        <BrowserRouter>
            <Layout>
                <Routes>
                    <Route path="/" element={<Navigate to="/devices" replace />} />
                    <Route path="/devices" element={<Devices />} />
                    <Route path="/history" element={<History />} />
                    <Route path="/device/:deviceId" element={<DeviceWorkspace />} />
                </Routes>
            </Layout>
        </BrowserRouter>
    );
};

export default App;

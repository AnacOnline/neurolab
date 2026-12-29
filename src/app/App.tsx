import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { AboutView } from '../features/about/AboutView';
import { DashboardView } from '../features/dashboard/DashboardView';
import { FaceView } from '../features/face-detection/FaceView';
import { HandView } from '../features/hand-detection/HandView';
import { LiveVisionView } from '../features/live-vision/LiveVisionView';
import { ObjectView } from '../features/object-detection/ObjectView';
import { PoseView } from '../features/pose-detection/PoseView';
import { SettingsView } from '../features/settings/SettingsView';

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<DashboardView />} />
        <Route path="live" element={<LiveVisionView />} />
        <Route path="face" element={<FaceView />} />
        <Route path="hand" element={<HandView />} />
        <Route path="object" element={<ObjectView />} />
        <Route path="pose" element={<PoseView />} />
        <Route path="settings" element={<SettingsView />} />
        <Route path="about" element={<AboutView />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

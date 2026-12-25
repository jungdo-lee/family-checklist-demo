import { Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './components/Toast';
import { Dashboard } from './pages/Dashboard';
import { MemberProfile } from './pages/MemberProfile';
import { AllChecklist } from './pages/AllChecklist';
import { Notifications } from './pages/Notifications';
import { Calendar } from './pages/Calendar';
import { agentUrl, useFamilySync } from './lib/sync';

export default function App() {
  const familyId = useFamilySync();
  return (
    <ToastProvider>
      <div className="mx-auto min-h-dvh w-full max-w-[430px] bg-paper shadow-[0_0_40px_rgba(0,0,0,0.08)]">
        {familyId && (
          <a href={agentUrl()} className="flex items-center justify-between gap-2 bg-[#FFF1E8] px-5 py-2 text-[12px] text-[#B2521A]">
            <span className="font-semibold">You are viewing the same family data as Family Check Agent</span>
            <span className="shrink-0 underline">Back to Agent</span>
          </a>
        )}
        <div className="relative min-h-dvh">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/member/:id" element={<MemberProfile />} />
            <Route path="/checklist" element={<AllChecklist />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/calendar" element={<Calendar />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </div>
    </ToastProvider>
  );
}

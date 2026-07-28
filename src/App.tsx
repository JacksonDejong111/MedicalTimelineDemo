import { DashboardProvider } from "./state/DashboardContext";
import { AppShell } from "./components/AppShell";

export default function App() {
  return (
    <DashboardProvider>
      <AppShell />
    </DashboardProvider>
  );
}

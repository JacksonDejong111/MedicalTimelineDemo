import { I18nProvider } from "./i18n/i18n";
import { DashboardProvider } from "./state/DashboardContext";
import { AppShell } from "./components/AppShell";

export default function App() {
  return (
    <I18nProvider>
      <DashboardProvider>
        <AppShell />
      </DashboardProvider>
    </I18nProvider>
  );
}

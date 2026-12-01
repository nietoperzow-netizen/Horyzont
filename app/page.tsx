import { I18nProvider } from '@/lib/i18n';
import { ThemeProvider } from '@/lib/theme';
import { WorkspaceShell } from '@/components/WorkspaceShell';

export default function HomePage() {
  return (
    <ThemeProvider initialTheme="light">
      <I18nProvider initialLocale="pl">
        <WorkspaceShell />
      </I18nProvider>
    </ThemeProvider>
  );
}

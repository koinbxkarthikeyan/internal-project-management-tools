import { ToastProvider } from "@/components/ui/Toast";
import ScrollNav from "@/components/layout/ScrollNav";
import Sidebar from "@/components/layout/Sidebar";
import AuthGate from "@/features/auth/components/AuthGate";
import { BacklogProvider } from "@/features/backlog/context/BacklogContext";
import CreateBacklogDrawer from "@/features/backlog/components/CreateBacklogDrawer";
import BacklogDataGate from "@/features/backlog/components/BacklogDataGate";
import BacklogSidebar from "@/features/backlog/components/BacklogSidebar";
import LeaveLoader from "@/features/work/components/LeaveLoader";
import NotificationTicker from "@/features/notifications/components/NotificationTicker";
import NotificationFeed from "@/features/notifications/components/NotificationFeed";
import QuickCreateShortcuts from "@/features/backlog/components/QuickCreateShortcuts";
import TypeToSearch from "@/features/backlog/components/TypeToSearch";
import RecentPageTracker from "@/features/overview/components/RecentPageTracker";
import SprintNotifications from "@/features/backlog/components/SprintNotifications";

export default function DashboardLayout({ children }: LayoutProps<"/">) {
  return (
    <ToastProvider>
    <AuthGate>
    <BacklogProvider>
    <div className="min-h-screen">
      <Sidebar>
        <BacklogSidebar />
      </Sidebar>
      <CreateBacklogDrawer />
      <QuickCreateShortcuts />
      <TypeToSearch />
      <SprintNotifications />
      <LeaveLoader />
      <RecentPageTracker />
      <NotificationFeed />
      <main className="sb-main min-w-0 px-4 pb-6 pt-16 sm:px-6 lg:pl-80 lg:pr-8 lg:pt-4">
        <NotificationTicker />
        <BacklogDataGate>{children}</BacklogDataGate>
      </main>
      <ScrollNav />
    </div>
    </BacklogProvider>
    </AuthGate>
    </ToastProvider>
  );
}

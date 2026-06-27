import { Switch, Route, Router as WouterRouter, Link, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { LayoutDashboard, PlusCircle, Settings, Video, Mic, FileText, Headphones } from "lucide-react";
import Dashboard from "./pages/dashboard";
import NewJob from "./pages/new-job";
import SettingsPage from "./pages/settings";
import JobTranscript from "./pages/job/transcript";
import JobAudio from "./pages/job/audio";
import JobVideo from "./pages/job/video";

const queryClient = new QueryClient();

function Sidebar() {
  const [location] = useLocation();

  const links = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/new", label: "New Job", icon: PlusCircle },
    { href: "/settings", label: "Settings", icon: Settings },
  ];

  return (
    <div className="w-64 border-r border-border bg-card flex flex-col h-full shrink-0">
      <div className="p-6 border-b border-border flex items-center gap-3">
        <div className="w-8 h-8 rounded bg-primary flex items-center justify-center text-primary-foreground">
          <Headphones size={18} />
        </div>
        <h1 className="font-bold text-xl tracking-tight">DubAI Studio</h1>
      </div>
      <div className="flex-1 overflow-auto py-4 flex flex-col gap-1 px-3">
        <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-3">
          Main Menu
        </div>
        {links.map((link) => {
          const Icon = link.icon;
          const active = location === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
                active 
                  ? "bg-secondary text-secondary-foreground font-medium" 
                  : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
              }`}
            >
              <Icon size={16} />
              {link.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen w-full bg-background overflow-hidden selection:bg-primary/20 selection:text-primary">
      <Sidebar />
      <main className="flex-1 overflow-auto h-full flex flex-col relative">
        {children}
      </main>
    </div>
  );
}

function Router() {
  return (
    <MainLayout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/new" component={NewJob} />
        <Route path="/settings" component={SettingsPage} />
        
        {/* Job sub-routes */}
        <Route path="/job/:id/transcript" component={JobTranscript} />
        <Route path="/job/:id/audio" component={JobAudio} />
        <Route path="/job/:id/video" component={JobVideo} />
        
        {/* Redirect base job to transcript */}
        <Route path="/job/:id">
          {params => {
            window.location.replace(`/job/${params.id}/transcript`);
            return null;
          }}
        </Route>

        <Route component={NotFound} />
      </Switch>
    </MainLayout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;

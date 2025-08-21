import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Navigation } from "@/components/layout/navigation";
import Dashboard from "@/pages/dashboard";
import Configuration from "@/pages/configuration";
// Sync mappings functionality moved to subdivisions table
import Logs from "@/pages/logs";
import Contacts from "@/pages/contacts";
import Subdivisions from "@/pages/subdivisions";
import JobTypes from "@/pages/job-types";
import Sync from "@/pages/sync";
import AsanaSyncManagement from "@/pages/asana-sync-management";
import ParsingTest from "@/pages/parsing-test";
import OrderDetails from "@/pages/order-details";

import NotFound from "@/pages/not-found";

function Router() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation />
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/configuration" component={Configuration} />
        {/* Sync mappings functionality moved to subdivisions table */}
        <Route path="/logs" component={Logs} />
        <Route path="/contacts" component={Contacts} />
        <Route path="/subdivisions" component={Subdivisions} />
        <Route path="/job-types" component={JobTypes} />
        <Route path="/sync" component={Sync} />
        <Route path="/asana-sync" component={AsanaSyncManagement} />
        <Route path="/parsing-test" component={ParsingTest} />
        <Route path="/order-details/:orderId" component={OrderDetails} />

        <Route component={NotFound} />
      </Switch>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;

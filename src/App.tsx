import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { AppLayout } from "@/components/AppLayout";
import { WhatsAppFab } from "@/components/WhatsAppFab";
import LoginPage from "@/pages/Login";
import DashboardPage from "@/pages/Dashboard";
import LeadsPage from "@/pages/Leads";
import AgendaPage from "@/pages/Agenda";
import FinanceiroPage from "@/pages/Financeiro";
import EstoquePage from "@/pages/Estoque";
import ClientesPage from "@/pages/Clientes";
import OrcamentoPDF from "@/pages/OrcamentoPDF";
import NotFound from "@/pages/NotFound";

const queryClient = new QueryClient();

function ProtectedRoutes() {
  const { user, loading, role } = useAuth();
  const isPDFRoute = window.location.pathname.startsWith('/orcamento');

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!user) return <LoginPage />;

  // Rota de orçamento: só precisa estar logado, sem verificar role
  if (isPDFRoute) {
    return (
      <Routes>
        <Route path="/orcamento/:id" element={<OrcamentoPDF />} />
      </Routes>
    );
  }

  if (!role) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="text-center space-y-2 max-w-sm">
          <h2 className="text-lg font-bold">Sem permissão</h2>
          <p className="text-sm text-muted-foreground">
            Sua conta ainda não tem um papel atribuído. Peça ao administrador para liberar seu acesso.
          </p>
          <button onClick={() => supabase.auth.signOut()} className="text-sm text-primary underline">
            Sair
          </button>
        </div>
      </div>
    );
  }

  return (
    <AppLayout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/leads" element={<LeadsPage />} />
        <Route path="/agenda" element={<AgendaPage />} />
        <Route path="/financeiro" element={<FinanceiroPage />} />
        <Route path="/estoque" element={<EstoquePage />} />
        <Route path="/clientes" element={<ClientesPage />} />
        <Route path="/orcamento/:id" element={<OrcamentoPDF />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AppLayout>
  );
}

import { supabase } from "@/integrations/supabase/client";

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/*" element={<ProtectedRoutes />} />
          </Routes>
          <WhatsAppFab />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;

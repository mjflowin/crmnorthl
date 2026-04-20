import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Users, Calendar, DollarSign, Package, Plus, AlertTriangle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { startOfMonth, endOfMonth, format, subMonths, addDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, CartesianGrid } from "recharts";

export default function DashboardPage() {
  const navigate = useNavigate();
  const now = new Date();
  const monthStart = format(startOfMonth(now), "yyyy-MM-dd");
  const monthEnd = format(endOfMonth(now), "yyyy-MM-dd");
  const todayStr = format(now, "yyyy-MM-dd");
  const weekEndStr = format(addDays(now, 7), "yyyy-MM-dd");
  const sixMonthsAgo = format(startOfMonth(subMonths(now, 5)), "yyyy-MM-dd");

  const { data: leads } = useQuery({
    queryKey: ["dashboard-leads", monthStart],
    queryFn: async () => {
      const { data } = await supabase.from("leads").select("*").gte("data_contato", monthStart).lte("data_contato", monthEnd);
      return data ?? [];
    },
  });

  const { data: allLeads } = useQuery({
    queryKey: ["dashboard-leads-6m", sixMonthsAgo],
    queryFn: async () => {
      const { data } = await supabase.from("leads").select("*").gte("data_contato", sixMonthsAgo);
      return data ?? [];
    },
  });

  const { data: weekEvents } = useQuery({
    queryKey: ["dashboard-events-week", todayStr],
    queryFn: async () => {
      const { data } = await supabase.from("events").select("*").gte("event_date", todayStr).lte("event_date", weekEndStr);
      return data ?? [];
    },
  });

  const { data: finances } = useQuery({
    queryKey: ["dashboard-finances", monthStart],
    queryFn: async () => {
      const { data } = await supabase.from("finances").select("*").gte("event_date", monthStart).lte("event_date", monthEnd);
      return data ?? [];
    },
  });

  const { data: allFinances } = useQuery({
    queryKey: ["dashboard-finances-6m", sixMonthsAgo],
    queryFn: async () => {
      const { data } = await supabase.from("finances").select("*").gte("event_date", sixMonthsAgo);
      return data ?? [];
    },
  });

  const { data: inventory } = useQuery({
    queryKey: ["dashboard-inventory"],
    queryFn: async () => {
      const { data } = await supabase.from("inventory").select("*");
      return data ?? [];
    },
  });

  const { data: activeEvents } = useQuery({
    queryKey: ["dashboard-active-events"],
    queryFn: async () => {
      const { data } = await supabase.from("events").select("*").in("status", ["agendado", "entregue"]).eq("event_date", todayStr);
      return data ?? [];
    },
  });

  // Calc critical stock items (< 20% available today)
  const getCriticalCount = () => {
    if (!inventory || !activeEvents) return 0;
    let count = 0;
    for (const inv of inventory) {
      let used = 0;
      for (const evt of activeEvents) {
        if (evt.items && Array.isArray(evt.items)) {
          for (const item of evt.items as any[]) {
            if (item.item_name === inv.item_name) used += Number(item.qty) || 0;
          }
        }
      }
      const available = inv.qty_total - used;
      if (inv.qty_total > 0 && available / inv.qty_total <= 0.2) count++;
    }
    return count;
  };

  const totalLeads = leads?.length ?? 0;
  const closedLeads = leads?.filter((l) => l.status === "fechado").length ?? 0;
  const conversionRate = totalLeads > 0 ? Math.round((closedLeads / totalLeads) * 100) : 0;
  const totalFaturado = finances?.reduce((s, f) => s + Number(f.valor_orcado), 0) ?? 0;
  const totalRecebido = finances?.reduce((s, f) => s + Number(f.valor_recebido), 0) ?? 0;
  const pendente = totalFaturado - totalRecebido;
  const criticalCount = getCriticalCount();

  const leadsChartData = Array.from({ length: 6 }, (_, i) => {
    const month = subMonths(now, 5 - i);
    const key = format(month, "yyyy-MM");
    const label = format(month, "MMM", { locale: ptBR });
    const monthLeads = allLeads?.filter((l) => l.data_contato.startsWith(key)) ?? [];
    return {
      name: label.charAt(0).toUpperCase() + label.slice(1),
      total: monthLeads.length,
      fechados: monthLeads.filter((l) => l.status === "fechado").length,
    };
  });

  const revenueChartData = Array.from({ length: 6 }, (_, i) => {
    const month = subMonths(now, 5 - i);
    const key = format(month, "yyyy-MM");
    const label = format(month, "MMM", { locale: ptBR });
    const monthFinances = allFinances?.filter((f) => f.event_date.startsWith(key)) ?? [];
    return {
      name: label.charAt(0).toUpperCase() + label.slice(1),
      recebido: monthFinances.reduce((s, f) => s + Number(f.valor_recebido), 0),
      orcado: monthFinances.reduce((s, f) => s + Number(f.valor_orcado), 0),
    };
  });

  const cards = [
    {
      title: "Leads este mês",
      value: totalLeads.toString(),
      sub: `${conversionRate}% conversão`,
      icon: Users,
      color: "text-primary",
      bgColor: "bg-primary/10",
    },
    {
      title: "Eventos esta semana",
      value: (weekEvents?.length ?? 0).toString(),
      sub: "próximos 7 dias",
      icon: Calendar,
      color: "text-accent-foreground",
      bgColor: "bg-accent",
    },
    {
      title: "Receita do mês",
      value: `R$ ${totalFaturado.toLocaleString("pt-BR", { minimumFractionDigits: 0 })}`,
      sub: `R$ ${pendente.toLocaleString("pt-BR", { minimumFractionDigits: 0 })} pendente`,
      icon: DollarSign,
      color: "text-green-600",
      bgColor: "bg-green-50",
    },
    {
      title: "Estoque crítico",
      value: criticalCount.toString(),
      sub: criticalCount > 0 ? "itens com <20% disponível" : "Tudo OK",
      icon: criticalCount > 0 ? AlertTriangle : Package,
      color: criticalCount > 0 ? "text-yellow-600" : "text-green-600",
      bgColor: criticalCount > 0 ? "bg-yellow-50" : "bg-green-50",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            {format(now, "EEEE, dd 'de' MMMM", { locale: ptBR })}
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" onClick={() => navigate("/leads", { state: { openNew: true } })}>
            <Plus className="h-4 w-4 mr-1" /> Novo Lead
          </Button>
          <Button size="sm" variant="outline" onClick={() => navigate("/agenda", { state: { openNew: true } })}>
            <Plus className="h-4 w-4 mr-1" /> Novo Evento
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => (
          <Card key={card.title} className="animate-fade-in">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{card.title}</CardTitle>
              <div className={`${card.bgColor} p-2 rounded-lg`}>
                <card.icon className={`h-4 w-4 ${card.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{card.value}</div>
              <p className="text-xs text-muted-foreground mt-1 truncate">{card.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">Leads — Últimos 6 meses</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={leadsChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                  labelStyle={{ color: "hsl(var(--foreground))" }}
                />
                <Bar dataKey="total" name="Total" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                <Bar dataKey="fechados" name="Fechados" fill="hsl(142 71% 45%)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">Receita — Últimos 6 meses</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={revenueChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip
                  formatter={(value: number) => `R$ ${value.toLocaleString("pt-BR")}`}
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                  labelStyle={{ color: "hsl(var(--foreground))" }}
                />
                <Line type="monotone" dataKey="orcado" name="Orçado" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="recebido" name="Recebido" stroke="hsl(142 71% 45%)" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

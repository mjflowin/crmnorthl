import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { CheckCircle, FileText, RefreshCw } from "lucide-react";
import { format, startOfMonth, endOfMonth, subMonths } from "date-fns";
import { ptBR } from "date-fns/locale";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, CartesianGrid, PieChart, Pie, Cell, Legend } from "recharts";
import type { Database } from "@/integrations/supabase/types";

type Finance = Database["public"]["Tables"]["finances"]["Row"];
type PaymentStatus = Database["public"]["Enums"]["payment_status"];

const statusLabels: Record<PaymentStatus, string> = { pendente: "Pendente", parcial: "Parcial", pago: "Pago" };
const statusColors: Record<PaymentStatus, string> = { pendente: "bg-red-100 text-red-800", parcial: "bg-yellow-100 text-yellow-800", pago: "bg-green-100 text-green-800" };
const PIE_COLORS = { pago: "#22c55e", parcial: "#f59e0b", pendente: "#ef4444" };

const formatCurrency = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

export default function FinanceiroPage() {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const now = new Date();
  const [monthFilter, setMonthFilter] = useState(format(now, "yyyy-MM"));
  const [paymentModal, setPaymentModal] = useState<Finance | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");

  const monthStart = format(startOfMonth(new Date(monthFilter + "-01")), "yyyy-MM-dd");
  const monthEnd = format(endOfMonth(new Date(monthFilter + "-01")), "yyyy-MM-dd");
  const twelveMonthsAgo = format(startOfMonth(subMonths(now, 11)), "yyyy-MM-dd");

  const { data: finances = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["finances", monthFilter],
    queryFn: async () => {
      const { data, error } = await supabase.from("finances").select("*")
        .gte("event_date", monthStart).lte("event_date", monthEnd)
        .order("event_date", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: allFinances12m = [] } = useQuery({
    queryKey: ["finances-12m", twelveMonthsAgo],
    queryFn: async () => {
      const { data, error } = await supabase.from("finances").select("*").gte("event_date", twelveMonthsAgo);
      if (error) throw error;
      return data ?? [];
    },
  });

  const markPaidMutation = useMutation({
    mutationFn: async (id: string) => {
      const fin = finances.find((f) => f.id === id);
      if (!fin) return;
      const { error } = await supabase.from("finances").update({
        valor_recebido: fin.valor_orcado,
        status_pagamento: "pago" as PaymentStatus,
      }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["finances"] }); toast.success("Marcado como pago!"); },
    onError: (err: any) => toast.error(err.message),
  });

  const registerPaymentMutation = useMutation({
    mutationFn: async ({ id, amount }: { id: string; amount: number }) => {
      const fin = finances.find((f) => f.id === id);
      if (!fin) return;
      const newReceived = Number(fin.valor_recebido) + amount;
      const newStatus: PaymentStatus = newReceived >= Number(fin.valor_orcado) ? "pago" : "parcial";
      const { error } = await supabase.from("finances").update({
        valor_recebido: Math.min(newReceived, Number(fin.valor_orcado)),
        status_pagamento: newStatus,
      }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["finances"] });
      setPaymentModal(null); setPaymentAmount("");
      toast.success("Pagamento registrado!");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const totalFaturado = finances.reduce((s, f) => s + Number(f.valor_orcado), 0);
  const totalRecebido = finances.reduce((s, f) => s + Number(f.valor_recebido), 0);
  const aReceber = totalFaturado - totalRecebido;

  // Chart 1: Faturamento por mês (últimos 6 meses)
  const barChartData = useMemo(() => Array.from({ length: 6 }, (_, i) => {
    const month = subMonths(now, 5 - i);
    const key = format(month, "yyyy-MM");
    const label = format(month, "MMM", { locale: ptBR });
    const mf = allFinances12m.filter((f) => f.event_date.startsWith(key));
    return { name: label.charAt(0).toUpperCase() + label.slice(1), faturado: mf.reduce((s, f) => s + Number(f.valor_orcado), 0) };
  }), [allFinances12m]);

  // Chart 2: Recebido vs Pendente por mês
  const stackedData = useMemo(() => Array.from({ length: 6 }, (_, i) => {
    const month = subMonths(now, 5 - i);
    const key = format(month, "yyyy-MM");
    const label = format(month, "MMM", { locale: ptBR });
    const mf = allFinances12m.filter((f) => f.event_date.startsWith(key));
    const rec = mf.reduce((s, f) => s + Number(f.valor_recebido), 0);
    const orc = mf.reduce((s, f) => s + Number(f.valor_orcado), 0);
    return { name: label.charAt(0).toUpperCase() + label.slice(1), recebido: rec, pendente: Math.max(0, orc - rec) };
  }), [allFinances12m]);

  // Chart 3: Donut - Status pagamentos (mês filtrado)
  const pieData = useMemo(() => {
    const counts: Record<PaymentStatus, number> = { pago: 0, parcial: 0, pendente: 0 };
    finances.forEach((f) => counts[f.status_pagamento]++);
    return Object.entries(counts).filter(([, v]) => v > 0).map(([k, v]) => ({ name: statusLabels[k as PaymentStatus], value: v, key: k }));
  }, [finances]);

  // Chart 4: Evolução da receita (12 meses)
  const lineData = useMemo(() => Array.from({ length: 12 }, (_, i) => {
    const month = subMonths(now, 11 - i);
    const key = format(month, "yyyy-MM");
    const label = format(month, "MMM", { locale: ptBR });
    const mf = allFinances12m.filter((f) => f.event_date.startsWith(key));
    return {
      name: label.charAt(0).toUpperCase() + label.slice(1),
      faturado: mf.reduce((s, f) => s + Number(f.valor_orcado), 0),
      recebido: mf.reduce((s, f) => s + Number(f.valor_recebido), 0),
    };
  }), [allFinances12m]);

  const months: string[] = [];
  for (let i = -6; i <= 6; i++) { const d = new Date(); d.setMonth(d.getMonth() + i); months.push(format(d, "yyyy-MM")); }

  const tooltipStyle = { background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <h1 className="text-2xl font-display font-bold">Financeiro</h1>
        <Select value={monthFilter} onValueChange={setMonthFilter}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            {months.map((m) => (
              <SelectItem key={m} value={m}>{format(new Date(m + "-01"), "MMMM yyyy", { locale: ptBR })}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card><CardContent className="p-4 text-center"><p className="text-xs text-muted-foreground">Faturado</p><p className="text-xl font-bold">{formatCurrency(totalFaturado)}</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-xs text-muted-foreground">Recebido</p><p className="text-xl font-bold text-green-600">{formatCurrency(totalRecebido)}</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-xs text-muted-foreground">A receber</p><p className="text-xl font-bold text-destructive">{formatCurrency(aReceber)}</p></CardContent></Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-sm text-muted-foreground">Faturamento por mês</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={barChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip formatter={(v: number) => formatCurrency(v)} contentStyle={tooltipStyle} />
                <Bar dataKey="faturado" name="Faturado" fill="#8B0000" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm text-muted-foreground">Recebido vs Pendente</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={stackedData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip formatter={(v: number) => formatCurrency(v)} contentStyle={tooltipStyle} />
                <Bar dataKey="recebido" name="Recebido" fill="#22c55e" stackId="a" radius={[0, 0, 0, 0]} />
                <Bar dataKey="pendente" name="Pendente" fill="#ef4444" stackId="a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm text-muted-foreground">Status de pagamentos - {format(new Date(monthFilter + "-01"), "MMMM", { locale: ptBR })}</CardTitle></CardHeader>
          <CardContent className="flex justify-center">
            {pieData.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8">Sem dados neste mês</p>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                    {pieData.map((entry) => (
                      <Cell key={entry.key} fill={PIE_COLORS[entry.key as PaymentStatus]} />
                    ))}
                  </Pie>
                  <Legend />
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm text-muted-foreground">Evolução da receita - 12 meses</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={lineData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip formatter={(v: number) => formatCurrency(v)} contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="faturado" name="Faturado" stroke="#8B0000" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="recebido" name="Recebido" stroke="#22c55e" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Transactions */}
      <h2 className="text-lg font-semibold">Transações</h2>
      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Carregando...</div>
      ) : isError ? (
        <Card className="py-12">
          <CardContent className="text-center">
            <p className="text-destructive mb-2">Erro: {(error as Error)?.message}</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}><RefreshCw className="h-4 w-4 mr-1" /> Tentar novamente</Button>
          </CardContent>
        </Card>
      ) : finances.length === 0 ? (
        <Card className="py-12">
          <CardContent className="text-center">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground/40 mb-3" />
            <p className="text-muted-foreground">Nenhum registro financeiro neste mês</p>
            <p className="text-sm text-muted-foreground">Crie eventos na Agenda com valor orçado para gerar registros</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {finances.map((fin) => {
            const saldo = Number(fin.valor_orcado) - Number(fin.valor_recebido);
            return (
              <Card key={fin.id} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => { if (fin.status_pagamento !== "pago") { setPaymentModal(fin); setPaymentAmount(""); } }}>
                <CardContent className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm">{fin.client_name}</span>
                        <Badge className={statusColors[fin.status_pagamento]}>{statusLabels[fin.status_pagamento]}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{new Date(fin.event_date + "T12:00:00").toLocaleDateString("pt-BR")}</p>
                      <div className="flex gap-4 mt-1 text-xs flex-wrap">
                        <span>Orçado: <strong>{formatCurrency(Number(fin.valor_orcado))}</strong></span>
                        <span>Recebido: <strong>{formatCurrency(Number(fin.valor_recebido))}</strong></span>
                        {saldo > 0 && <span className="text-destructive">Saldo: {formatCurrency(saldo)}</span>}
                      </div>
                    </div>
                    {isAdmin && fin.status_pagamento !== "pago" && (
                      <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); markPaidMutation.mutate(fin.id); }} disabled={markPaidMutation.isPending}>
                        <CheckCircle className="h-3 w-3 mr-1" /> Pago
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Payment modal */}
      <Dialog open={!!paymentModal} onOpenChange={() => setPaymentModal(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Registrar pagamento</DialogTitle></DialogHeader>
          {paymentModal && (
            <div className="space-y-3 mt-2">
              <p className="text-sm"><strong>{paymentModal.client_name}</strong></p>
              <p className="text-xs text-muted-foreground">
                Orçado: {formatCurrency(Number(paymentModal.valor_orcado))} •
                Recebido: {formatCurrency(Number(paymentModal.valor_recebido))} •
                Saldo: {formatCurrency(Number(paymentModal.valor_orcado) - Number(paymentModal.valor_recebido))}
              </p>
              <div>
                <Label>Valor do pagamento (R$)</Label>
                <Input type="text" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} placeholder="0,00" autoFocus />
              </div>
              <div className="flex gap-2">
                <Button onClick={() => {
                  const amount = parseFloat(paymentAmount.replace(/[^\d,.-]/g, "").replace(",", ".")) || 0;
                  if (amount <= 0) { toast.error("Informe um valor válido"); return; }
                  registerPaymentMutation.mutate({ id: paymentModal.id, amount });
                }} disabled={registerPaymentMutation.isPending} className="flex-1">
                  {registerPaymentMutation.isPending ? "Salvando..." : "Registrar"}
                </Button>
                <Button variant="outline" onClick={() => { markPaidMutation.mutate(paymentModal.id); setPaymentModal(null); }} disabled={markPaidMutation.isPending}>
                  Pagar total
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

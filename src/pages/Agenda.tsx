import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Plus, ChevronLeft, ChevronRight, Trash2, AlertTriangle, RefreshCw, Printer } from "lucide-react";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, startOfWeek, endOfWeek, isSameMonth, isSameDay, addMonths, subMonths, addDays, isWithinInterval } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Database } from "@/integrations/supabase/types";

type Event = Database["public"]["Tables"]["events"]["Row"];
type EventInsert = Database["public"]["Tables"]["events"]["Insert"];
type EventStatus = Database["public"]["Enums"]["event_status"];

const statusLabels: Record<EventStatus, string> = {
  agendado: "Agendado",
  entregue: "Entregue",
  devolvido: "Devolvido",
  concluido: "Concluído",
};

const statusColors: Record<EventStatus, string> = {
  agendado: "bg-yellow-100 text-yellow-800",
  entregue: "bg-blue-100 text-blue-800",
  devolvido: "bg-orange-100 text-orange-800",
  concluido: "bg-green-100 text-green-800",
};

const emptyEvent: EventInsert = {
  client_name: "",
  event_date: format(new Date(), "yyyy-MM-dd"),
  bairro: "",
  status: "agendado",
  items: [],
  notes: "",
  lead_id: null,
  time_delivery: null,
  time_collection: null,
  logistica_status: "Pendente",
};

export default function AgendaPage() {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const location = useLocation();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editEvent, setEditEvent] = useState<EventInsert>(emptyEvent);
  const [editId, setEditId] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [valorOrcado, setValorOrcado] = useState("");
  const [stockWarnings, setStockWarnings] = useState<string[]>([]);

  useEffect(() => {
    if ((location.state as any)?.openNew) {
      setEditEvent(emptyEvent);
      setEditId(null);
      setValorOrcado("");
      setDialogOpen(true);
    }
  }, [location.state]);

  const { data: events = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["events"],
    queryFn: async () => {
      const { data, error } = await supabase.from("events").select("*").order("event_date", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  const { data: leads = [] } = useQuery({
    queryKey: ["leads-for-events"],
    queryFn: async () => {
      const { data } = await supabase.from("leads").select("id, nome").order("nome");
      return data ?? [];
    },
  });

  const { data: inventory = [] } = useQuery({
    queryKey: ["inventory-for-events"],
    queryFn: async () => {
      const { data } = await supabase.from("inventory").select("*");
      return data ?? [];
    },
  });

  // Items management
  const [selectedItems, setSelectedItems] = useState<{ item_name: string; qty: number }[]>([]);

  useEffect(() => {
    if (editEvent.items && Array.isArray(editEvent.items)) {
      setSelectedItems(editEvent.items as any);
    } else {
      setSelectedItems([]);
    }
  }, [editEvent.items]);

  // Stock conflict check
  const checkStockConflicts = useMemo(() => {
    return (items: { item_name: string; qty: number }[], eventDate: string, excludeId?: string | null) => {
      const warnings: string[] = [];
      const activeOnDate = events.filter(
        (e) => e.event_date === eventDate && e.id !== excludeId && ["agendado", "entregue"].includes(e.status)
      );

      for (const item of items) {
        const inv = inventory.find((i) => i.item_name === item.item_name);
        if (!inv) continue;
        let usedOnDate = 0;
        for (const evt of activeOnDate) {
          if (evt.items && Array.isArray(evt.items)) {
            for (const ei of evt.items as any[]) {
              if (ei.item_name === item.item_name) usedOnDate += Number(ei.qty) || 0;
            }
          }
        }
        const available = inv.qty_total - usedOnDate;
        if (item.qty > available) {
          warnings.push(`${item.item_name}: solicitado ${item.qty}, disponível ${Math.max(0, available)}`);
        }
      }
      return warnings;
    };
  }, [events, inventory]);

  useEffect(() => {
    if (selectedItems.length > 0 && editEvent.event_date) {
      setStockWarnings(checkStockConflicts(selectedItems, editEvent.event_date, editId));
    } else {
      setStockWarnings([]);
    }
  }, [selectedItems, editEvent.event_date, editId, checkStockConflicts]);

  const saveMutation = useMutation({
    mutationFn: async (evt: EventInsert & { id?: string; valor_orcado?: number }) => {
      const { valor_orcado, ...eventData } = evt;
      if (evt.id) {
        const { id, ...rest } = eventData;
        const { error } = await supabase.from("events").update(rest).eq("id", id);
        if (error) throw error;

        // Update finance if exists
        if (valor_orcado !== undefined) {
          const { data: existingFin } = await supabase.from("finances").select("id").eq("event_id", id).maybeSingle();
          if (existingFin) {
            await supabase.from("finances").update({
              client_name: rest.client_name!,
              event_date: rest.event_date!,
              valor_orcado: valor_orcado,
            }).eq("id", existingFin.id);
          } else if (valor_orcado > 0) {
            await supabase.from("finances").insert({
              event_id: id,
              client_name: rest.client_name!,
              event_date: rest.event_date!,
              valor_orcado: valor_orcado,
              valor_recebido: 0,
              status_pagamento: "pendente",
            });
          }
        }

        // Auto-update lead status if linked and event concluido
        if (rest.status === "concluido" && rest.lead_id) {
          // no need to update lead to fechado on concluido, already done on creation
        }
      } else {
        // Create event
        const { data: newEvent, error } = await supabase.from("events").insert(eventData).select().single();
        if (error) throw error;

        // Auto-create finance row if valor > 0
        if (valor_orcado && valor_orcado > 0) {
          await supabase.from("finances").insert({
            event_id: newEvent.id,
            client_name: newEvent.client_name,
            event_date: newEvent.event_date,
            valor_orcado: valor_orcado,
            valor_recebido: 0,
            status_pagamento: "pendente",
          });
        }

        // Auto-update lead to "fechado" if linked
        if (newEvent.lead_id) {
          await supabase.from("leads").update({ status: "fechado" }).eq("id", newEvent.lead_id);
          queryClient.invalidateQueries({ queryKey: ["leads"] });
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["finances"] });
      setDialogOpen(false);
      toast.success(editId ? "Evento atualizado!" : "Evento criado!");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      // Delete associated finance
      await supabase.from("finances").delete().eq("event_id", id);
      const { error } = await supabase.from("events").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["finances"] });
      toast.success("Evento removido!");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const handleSave = () => {
    if (!editEvent.client_name || !editEvent.event_date) {
      toast.error("Nome e data são obrigatórios");
      return;
    }
    const parsed = parseFloat(valorOrcado.replace(/[^\d,.-]/g, "").replace(",", ".")) || 0;
    saveMutation.mutate(editId ? { ...editEvent, items: selectedItems as any, id: editId, valor_orcado: parsed } : { ...editEvent, items: selectedItems as any, valor_orcado: parsed });
  };

  const openEditDialog = (evt: Event) => {
    setEditEvent({
      client_name: evt.client_name,
      event_date: evt.event_date,
      bairro: evt.bairro,
      status: evt.status,
      items: evt.items as any,
      notes: evt.notes,
      lead_id: evt.lead_id,
      time_delivery: evt.time_delivery,
      time_collection: evt.time_collection,
      logistica_status: evt.logistica_status,
    });
    setEditId(evt.id);
    // Try to get valor from finance
    supabase.from("finances").select("valor_orcado").eq("event_id", evt.id).maybeSingle().then(({ data }) => {
      setValorOrcado(data ? String(data.valor_orcado) : "");
    });
    setDialogOpen(true);
  };

  const addItem = () => {
    const newItems = [...selectedItems, { item_name: inventory[0]?.item_name || "", qty: 1 }];
    setSelectedItems(newItems);
  };

  const removeItem = (idx: number) => {
    setSelectedItems(selectedItems.filter((_, i) => i !== idx));
  };

  const updateItem = (idx: number, field: "item_name" | "qty", value: string | number) => {
    const newItems = [...selectedItems];
    newItems[idx] = { ...newItems[idx], [field]: field === "qty" ? Math.max(1, Number(value)) : value };
    setSelectedItems(newItems);
  };

  // Calendar
  const monthStart = startOfMonth(currentMonth);
  const monthEnd2 = endOfMonth(currentMonth);
  const calStart = startOfWeek(monthStart, { locale: ptBR });
  const calEnd = endOfWeek(monthEnd2, { locale: ptBR });
  const days = eachDayOfInterval({ start: calStart, end: calEnd });
  const next7 = { start: new Date(), end: addDays(new Date(), 7) };
  const isUpcoming = (date: string) => {
    try { return isWithinInterval(new Date(date + "T12:00:00"), next7); } catch { return false; }
  };
  const getEventsForDay = (day: Date) => events.filter((e) => isSameDay(new Date(e.event_date + "T12:00:00"), day));

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <h1 className="text-2xl font-display font-bold">Agenda</h1>
        <div className="flex gap-2">
          {isAdmin && (
            <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) setStockWarnings([]); }}>
              <DialogTrigger asChild>
                <Button size="sm" onClick={() => { setEditEvent(emptyEvent); setEditId(null); setValorOrcado(""); setSelectedItems([]); }}>
                  <Plus className="h-4 w-4 mr-1" /> Novo Evento
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{editId ? "Editar Evento" : "Novo Evento"}</DialogTitle>
                </DialogHeader>
                <div className="space-y-3 mt-2">
                  <div>
                    <Label>Cliente *</Label>
                    <Input value={editEvent.client_name} onChange={(e) => setEditEvent({ ...editEvent, client_name: e.target.value })} />
                  </div>
                  <div>
                    <Label>Lead vinculado</Label>
                    <Select value={editEvent.lead_id ?? "none"} onValueChange={(v) => {
                      const leadId = v === "none" ? null : v;
                      const lead = leads.find((l) => l.id === v);
                      setEditEvent({
                        ...editEvent,
                        lead_id: leadId,
                        client_name: lead ? lead.nome : editEvent.client_name,
                      });
                    }}>
                      <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Nenhum</SelectItem>
                        {leads.map((l) => (
                          <SelectItem key={l.id} value={l.id}>{l.nome}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Data do evento *</Label>
                    <Input type="date" value={editEvent.event_date} onChange={(e) => setEditEvent({ ...editEvent, event_date: e.target.value })} />
                  </div>
                  <div>
                    <Label>Endereço / Bairro</Label>
                    <Input value={editEvent.bairro ?? ""} onChange={(e) => setEditEvent({ ...editEvent, bairro: e.target.value })} placeholder="Ex: Meireles, Fortaleza" />
                  </div>
                  <div>
                    <Label>Status</Label>
                    <Select value={editEvent.status} onValueChange={(v) => setEditEvent({ ...editEvent, status: v as EventStatus })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(statusLabels).map(([k, v]) => (
                          <SelectItem key={k} value={k}>{v}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Items */}
                  <div>
                    <Label>Itens locados</Label>
                    {selectedItems.map((item, idx) => (
                      <div key={idx} className="flex gap-2 mt-1">
                        <Select value={item.item_name} onValueChange={(v) => updateItem(idx, "item_name", v)}>
                          <SelectTrigger className="flex-1"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {inventory.map((inv) => (
                              <SelectItem key={inv.id} value={inv.item_name}>{inv.item_name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Input type="number" value={item.qty} onChange={(e) => updateItem(idx, "qty", e.target.value)} className="w-16" min={1} />
                        <Button size="icon" variant="ghost" onClick={() => removeItem(idx)}>
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                    <Button size="sm" variant="outline" onClick={addItem} className="mt-2 w-full">
                      <Plus className="h-3 w-3 mr-1" /> Adicionar item
                    </Button>
                  </div>

                  {/* Stock warnings */}
                  {stockWarnings.length > 0 && (
                    <div className="bg-destructive/10 border border-destructive/30 rounded-md p-3">
                      <div className="flex items-center gap-2 text-destructive font-medium text-sm mb-1">
                        <AlertTriangle className="h-4 w-4" /> Conflito de estoque!
                      </div>
                      {stockWarnings.map((w, i) => (
                        <p key={i} className="text-xs text-destructive">{w}</p>
                      ))}
                    </div>
                  )}

                  <div>
                    <Label>Valor orçado (R$)</Label>
                    <Input
                      type="text"
                      value={valorOrcado}
                      onChange={(e) => setValorOrcado(e.target.value)}
                      placeholder="0,00"
                    />
                  </div>
                  <div>
                    <Label>Observações</Label>
                    <Textarea value={editEvent.notes ?? ""} onChange={(e) => setEditEvent({ ...editEvent, notes: e.target.value })} rows={2} />
                  </div>

                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 mt-2 space-y-3">
                    <h3 className="text-sm font-semibold text-slate-800">Campos de Logística</h3>
                    <div className="grid grid-cols-2 gap-2">
                       <div>
                         <Label>Hora Entrega</Label>
                         <Input type="time" value={editEvent.time_delivery ?? ""} onChange={(e) => setEditEvent({ ...editEvent, time_delivery: e.target.value })} />
                       </div>
                       <div>
                         <Label>Hora Coleta</Label>
                         <Input type="time" value={editEvent.time_collection ?? ""} onChange={(e) => setEditEvent({ ...editEvent, time_collection: e.target.value })} />
                       </div>
                    </div>
                    <div>
                       <Label>Status Logístico (Motorista)</Label>
                       <Select value={editEvent.logistica_status ?? "Pendente"} onValueChange={(v) => setEditEvent({ ...editEvent, logistica_status: v })}>
                         <SelectTrigger><SelectValue /></SelectTrigger>
                         <SelectContent>
                           <SelectItem value="Pendente">Pendente</SelectItem>
                           <SelectItem value="Em trânsito">Em trânsito</SelectItem>
                           <SelectItem value="Concluído">Concluído</SelectItem>
                           <SelectItem value="Atrasado">Atrasado</SelectItem>
                         </SelectContent>
                       </Select>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button onClick={handleSave} disabled={saveMutation.isPending} className="flex-1">
                      {saveMutation.isPending ? "Salvando..." : "Salvar"}
                    </Button>
                    {editId && (
                      <Button variant="outline" onClick={() => window.open(`/orcamento/${editId}`, '_blank')}>
                        <Printer className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {isError ? (
        <Card className="py-12">
          <CardContent className="text-center">
            <p className="text-destructive mb-2">Erro ao carregar eventos: {(error as Error)?.message}</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="h-4 w-4 mr-1" /> Tentar novamente
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Month navigation */}
          <div className="flex items-center justify-between">
            <Button size="icon" variant="ghost" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="font-medium capitalize">{format(currentMonth, "MMMM yyyy", { locale: ptBR })}</span>
            <Button size="icon" variant="ghost" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          {/* Calendar grid */}
          <div className="grid grid-cols-7 gap-px bg-border rounded-lg overflow-hidden">
            {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => (
              <div key={d} className="bg-muted p-1.5 text-center text-xs font-medium text-muted-foreground">{d}</div>
            ))}
            {days.map((day) => {
              const dayEvents = getEventsForDay(day);
              const isToday = isSameDay(day, new Date());
              const inMonth = isSameMonth(day, currentMonth);
              const hasUpcoming = dayEvents.some((e) => isUpcoming(e.event_date));
              return (
                <div
                  key={day.toISOString()}
                  className={`bg-card min-h-[60px] p-1 cursor-pointer hover:bg-accent/50 transition-colors ${!inMonth ? "opacity-40" : ""} ${isToday ? "ring-2 ring-primary ring-inset" : ""} ${hasUpcoming && !isToday ? "ring-1 ring-warning ring-inset" : ""}`}
                  onClick={() => setSelectedDay(day)}
                >
                  <span className={`text-xs ${isToday ? "text-primary font-bold" : ""}`}>{format(day, "d")}</span>
                  {dayEvents.slice(0, 2).map((evt) => (
                    <div
                      key={evt.id}
                      className={`text-[10px] leading-tight px-1 py-0.5 rounded mt-0.5 truncate cursor-pointer ${statusColors[evt.status]}`}
                      onClick={(e) => { e.stopPropagation(); openEditDialog(evt); }}
                    >
                      {evt.client_name}
                    </div>
                  ))}
                  {dayEvents.length > 2 && (
                    <span className="text-[10px] text-muted-foreground">+{dayEvents.length - 2}</span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Selected day events */}
          {selectedDay && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium">
                {format(selectedDay, "dd 'de' MMMM", { locale: ptBR })}
              </h3>
              {getEventsForDay(selectedDay).length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum evento neste dia.</p>
              ) : (
                getEventsForDay(selectedDay).map((evt) => (
                  <Card key={evt.id} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => openEditDialog(evt)}>
                    <CardContent className="p-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="font-medium text-sm">{evt.client_name}</span>
                          {evt.bairro && <span className="text-xs text-muted-foreground ml-2">{evt.bairro}</span>}
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge className={statusColors[evt.status]}>{statusLabels[evt.status]}</Badge>
                          {isAdmin && (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button size="icon" variant="ghost" onClick={(e) => e.stopPropagation()}>
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Excluir evento?</AlertDialogTitle>
                                  <AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => deleteMutation.mutate(evt.id)}>Excluir</AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          )}
                        </div>
                      </div>
                      {/* Rental manifest */}
                      {evt.items && (evt.items as any[]).length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {(evt.items as any[]).map((item: any, i: number) => (
                            <span key={i} className="text-[10px] bg-muted px-1.5 py-0.5 rounded">{item.item_name} ×{item.qty}</span>
                          ))}
                        </div>
                      )}
                      {evt.notes && <p className="text-xs text-muted-foreground mt-1">{evt.notes}</p>}
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

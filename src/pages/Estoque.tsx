import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Package, AlertTriangle, Plus, Edit, RefreshCw, Calendar, Search, Layers } from "lucide-react";
import { format, addDays, eachDayOfInterval, startOfMonth, endOfMonth, isSameDay } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function EstoquePage() {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [editItem, setEditItem] = useState<{ id: string; item_name: string; qty_total: number; image_url: string | null; valor_reposicao: number | null; valor_locacao: number | null } | null>(null);
  const [newItemName, setNewItemName] = useState("");
  const [newItemQty, setNewItemQty] = useState("0");
  const [newItemCat, setNewItemCat] = useState("Geral");
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [calendarItem, setCalendarItem] = useState<string | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkQty, setBulkQty] = useState("");
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);
  const [inlineEditValue, setInlineEditValue] = useState("");

  const { data: inventory = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["inventory"],
    queryFn: async () => {
      const { data, error } = await supabase.from("inventory").select("*").order("categoria").order("item_name");
      if (error) throw error;
      return data;
    },
  });

  const { data: activeEvents = [] } = useQuery({
    queryKey: ["active-events-for-stock"],
    queryFn: async () => {
      const { data, error } = await supabase.from("events").select("*").in("status", ["agendado", "entregue"]);
      if (error) throw error;
      return data;
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, qty_total, image_url, valor_reposicao, valor_locacao }: { id: string; qty_total: number; image_url: string | null; valor_reposicao: number | null; valor_locacao: number | null }) => {
      const { error } = await supabase.from("inventory").update({ qty_total, image_url, valor_reposicao, valor_locacao }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      setEditItem(null);
      setInlineEditId(null);
      toast.success("Estoque atualizado!");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const addMutation = useMutation({
    mutationFn: async ({ item_name, qty_total, categoria }: { item_name: string; qty_total: number; categoria: string }) => {
      const { error } = await supabase.from("inventory").insert({ item_name, qty_total, categoria } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      setAddDialogOpen(false);
      setNewItemName("");
      setNewItemQty("0");
      setNewItemCat("Geral");
      toast.success("Item adicionado!");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const bulkUpdateMutation = useMutation({
    mutationFn: async ({ ids, qty_total }: { ids: string[]; qty_total: number }) => {
      for (const id of ids) {
        const { error } = await supabase.from("inventory").update({ qty_total }).eq("id", id);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      setSelectedIds(new Set());
      setBulkDialogOpen(false);
      setBulkQty("");
      toast.success(`${selectedIds.size} itens atualizados!`);
    },
    onError: (err: any) => toast.error(err.message),
  });

  const today = format(new Date(), "yyyy-MM-dd");

  const getUsageOnDate = (itemName: string, date: string): number => {
    let total = 0;
    for (const evt of activeEvents) {
      if (evt.event_date !== date) continue;
      if (evt.items && Array.isArray(evt.items)) {
        for (const item of evt.items as any[]) {
          if (item.item_name === itemName) total += Number(item.qty) || 0;
        }
      }
    }
    return total;
  };

  const getInUseToday = (itemName: string) => getUsageOnDate(itemName, today);

  const getNextCriticalDate = (itemName: string, qtyTotal: number): string | null => {
    if (qtyTotal <= 0) return null;
    for (let i = 0; i <= 60; i++) {
      const d = format(addDays(new Date(), i), "yyyy-MM-dd");
      const used = getUsageOnDate(itemName, d);
      if (used / qtyTotal >= 0.8) return d;
    }
    return null;
  };

  const categories = useMemo(() => {
    const cats = new Set<string>();
    inventory.forEach((i: any) => cats.add(i.categoria || "Geral"));
    return Array.from(cats).sort();
  }, [inventory]);

  const filtered = useMemo(() => {
    return inventory.filter((item: any) => {
      if (categoryFilter !== "all" && (item.categoria || "Geral") !== categoryFilter) return false;
      if (searchTerm && !item.item_name.toLowerCase().includes(searchTerm.toLowerCase())) return false;
      return true;
    });
  }, [inventory, categoryFilter, searchTerm]);

  const groupedItems = useMemo(() => {
    const groups: Record<string, typeof filtered> = {};
    for (const item of filtered) {
      const cat = (item as any).categoria || "Geral";
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(item);
    }
    return groups;
  }, [filtered]);

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelectedIds(next);
  };

  const calendarDays = calendarItem
    ? eachDayOfInterval({ start: startOfMonth(calendarMonth), end: endOfMonth(calendarMonth) })
    : [];
  const calendarInv = inventory.find((i) => i.item_name === calendarItem);

  const handleInlineSave = (id: string) => {
    const val = parseInt(inlineEditValue);
    if (isNaN(val) || val < 0) { toast.error("Valor inválido"); return; }
    updateMutation.mutate({ id, qty_total: val });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <h1 className="text-2xl font-display font-bold">Estoque</h1>
        <div className="flex gap-2">
          {isAdmin && selectedIds.size > 0 && (
            <Button size="sm" variant="outline" onClick={() => setBulkDialogOpen(true)}>
              <Layers className="h-4 w-4 mr-1" /> Atualizar {selectedIds.size} itens
            </Button>
          )}
          {isAdmin && (
            <Button size="sm" onClick={() => setAddDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-1" /> Novo Item
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar item..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-9" />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-full sm:w-56"><SelectValue placeholder="Categoria" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas categorias</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Carregando...</div>
      ) : isError ? (
        <Card className="py-12">
          <CardContent className="text-center">
            <p className="text-destructive mb-2">Erro ao carregar estoque: {(error as Error)?.message}</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="h-4 w-4 mr-1" /> Tentar novamente
            </Button>
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="py-12">
          <CardContent className="text-center">
            <Package className="h-12 w-12 mx-auto text-muted-foreground/40 mb-3" />
            <p className="text-muted-foreground">Nenhum item encontrado</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedItems).map(([cat, items]) => (
            <div key={cat}>
              <h2 className="text-sm font-semibold text-muted-foreground mb-2 uppercase tracking-wide">{cat} ({items.length})</h2>
              <div className="space-y-1">
                {items.map((item) => {
                  const inUse = getInUseToday(item.item_name);
                  const available = item.qty_total - inUse;
                  const pct = item.qty_total > 0 ? (available / item.qty_total) * 100 : 0;
                  const isCritical = item.qty_total > 0 && available <= 0;
                  const isLow = item.qty_total > 0 && pct <= 20 && !isCritical;
                  const nextCritical = getNextCriticalDate(item.item_name, item.qty_total);

                  return (
                    <Card key={item.id} className={`${isCritical ? "border-destructive/50" : ""}`}>
                      <CardContent className="p-3">
                        <div className="flex items-center gap-2">
                          {isAdmin && (
                            <Checkbox
                              checked={selectedIds.has(item.id)}
                              onCheckedChange={() => toggleSelect(item.id)}
                            />
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-medium text-sm truncate">{item.item_name}</span>
                              {isCritical && <Badge variant="destructive" className="text-[10px]"><AlertTriangle className="h-3 w-3 mr-1" />Esgotado</Badge>}
                              {isLow && <Badge className="bg-yellow-100 text-yellow-800 text-[10px]">Baixo</Badge>}
                            </div>
                            <div className="grid grid-cols-4 gap-2 text-xs text-center mt-1">
                              <div>
                                <p className="text-muted-foreground">Total</p>
                                {isAdmin && inlineEditId === item.id ? (
                                  <Input
                                    type="number"
                                    min={0}
                                    value={inlineEditValue}
                                    onChange={(e) => setInlineEditValue(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === "Enter") handleInlineSave(item.id); if (e.key === "Escape") setInlineEditId(null); }}
                                    onBlur={() => handleInlineSave(item.id)}
                                    className="h-6 w-16 text-xs text-center mx-auto"
                                    autoFocus
                                  />
                                ) : (
                                  <p
                                    className={`font-bold ${isAdmin ? "cursor-pointer hover:text-primary underline-offset-2 hover:underline" : ""}`}
                                    onClick={() => { if (isAdmin) { setInlineEditId(item.id); setInlineEditValue(String(item.qty_total)); } }}
                                  >
                                    {item.qty_total}
                                  </p>
                                )}
                              </div>
                              <div>
                                <p className="text-muted-foreground">Em uso</p>
                                <p className="font-bold">{inUse}</p>
                              </div>
                              <div>
                                <p className="text-muted-foreground">Disponível</p>
                                <p className={`font-bold ${isCritical ? "text-destructive" : ""}`}>{Math.max(0, available)}</p>
                              </div>
                              <div>
                                <p className="text-muted-foreground">Próx. crítica</p>
                                <p className="font-bold text-xs">
                                  {nextCritical ? new Date(nextCritical + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) : "—"}
                                </p>
                              </div>
                            </div>
                          </div>
                          <div className="flex gap-1 flex-shrink-0">
                            <Button size="icon" variant="ghost" onClick={() => setCalendarItem(item.item_name)} title="Ver disponibilidade">
                              <Calendar className="h-3 w-3" />
                            </Button>
                            {isAdmin && (
                              <Button size="icon" variant="ghost" onClick={() => setEditItem({ id: item.id, item_name: item.item_name, qty_total: item.qty_total, image_url: item.image_url, valor_reposicao: item.valor_reposicao, valor_locacao: item.valor_locacao })}>
                                <Edit className="h-3 w-3" />
                              </Button>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit quantity dialog */}
      <Dialog open={!!editItem} onOpenChange={() => setEditItem(null)}>
        <DialogContent className="max-w-xs">
          <DialogHeader><DialogTitle>Editar item</DialogTitle></DialogHeader>
          {editItem && (
            <div className="space-y-3 mt-2">
              <p className="text-sm font-semibold">{editItem.item_name}</p>
              {/* Preview da imagem */}
              {editItem.image_url && (
                <div className="w-full h-32 rounded-md overflow-hidden border bg-gray-50 flex items-center justify-center">
                  <img src={editItem.image_url} alt={editItem.item_name} className="h-full object-contain" />
                </div>
              )}
              <div>
                <Label>Quantidade total</Label>
                <Input type="number" min={0} value={editItem.qty_total} onChange={(e) => setEditItem({ ...editItem, qty_total: Number(e.target.value) })} />
              </div>
              <div>
                <Label>URL da Imagem</Label>
                <Input value={editItem.image_url || ""} onChange={(e) => setEditItem({ ...editItem, image_url: e.target.value })} placeholder="/catalog/nome-do-item.jpeg" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Valor Locação (R$)</Label>
                  <Input type="number" min={0} value={editItem.valor_locacao || ""} onChange={(e) => setEditItem({ ...editItem, valor_locacao: Number(e.target.value) })} />
                </div>
                <div>
                  <Label>Valor Reposição (R$)</Label>
                  <Input type="number" min={0} value={editItem.valor_reposicao || ""} onChange={(e) => setEditItem({ ...editItem, valor_reposicao: Number(e.target.value) })} />
                </div>
              </div>
              <Button onClick={() => updateMutation.mutate({ id: editItem.id, qty_total: editItem.qty_total, image_url: editItem.image_url, valor_reposicao: editItem.valor_reposicao, valor_locacao: editItem.valor_locacao })} disabled={updateMutation.isPending} className="w-full">
                {updateMutation.isPending ? "Salvando..." : "Salvar"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Add item dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="max-w-xs">
          <DialogHeader><DialogTitle>Novo item</DialogTitle></DialogHeader>
          <div className="space-y-3 mt-2">
            <div>
              <Label>Nome do item</Label>
              <Input value={newItemName} onChange={(e) => setNewItemName(e.target.value)} />
            </div>
            <div>
              <Label>Categoria</Label>
              <Input value={newItemCat} onChange={(e) => setNewItemCat(e.target.value)} placeholder="Ex: Cadeiras e Capas" />
            </div>
            <div>
              <Label>Quantidade total</Label>
              <Input type="number" min={0} value={newItemQty} onChange={(e) => setNewItemQty(e.target.value)} />
            </div>
            <Button
              onClick={() => {
                if (!newItemName.trim()) { toast.error("Nome é obrigatório"); return; }
                addMutation.mutate({ item_name: newItemName.trim(), qty_total: Number(newItemQty) || 0, categoria: newItemCat.trim() || "Geral" });
              }}
              disabled={addMutation.isPending}
              className="w-full"
            >
              {addMutation.isPending ? "Salvando..." : "Adicionar"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Bulk update dialog */}
      <Dialog open={bulkDialogOpen} onOpenChange={setBulkDialogOpen}>
        <DialogContent className="max-w-xs">
          <DialogHeader><DialogTitle>Atualizar {selectedIds.size} itens</DialogTitle></DialogHeader>
          <div className="space-y-3 mt-2">
            <div>
              <Label>Nova quantidade para todos</Label>
              <Input type="number" min={0} value={bulkQty} onChange={(e) => setBulkQty(e.target.value)} />
            </div>
            <Button
              onClick={() => {
                const val = parseInt(bulkQty);
                if (isNaN(val) || val < 0) { toast.error("Valor inválido"); return; }
                bulkUpdateMutation.mutate({ ids: Array.from(selectedIds), qty_total: val });
              }}
              disabled={bulkUpdateMutation.isPending}
              className="w-full"
            >
              {bulkUpdateMutation.isPending ? "Atualizando..." : "Atualizar todos"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Availability calendar */}
      <Dialog open={!!calendarItem} onOpenChange={() => setCalendarItem(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{calendarItem} — Disponibilidade</DialogTitle></DialogHeader>
          {calendarInv && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Button size="sm" variant="ghost" onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1))}>←</Button>
                <span className="text-sm font-medium capitalize">{format(calendarMonth, "MMMM yyyy", { locale: ptBR })}</span>
                <Button size="sm" variant="ghost" onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1))}>→</Button>
              </div>
              <div className="grid grid-cols-7 gap-1">
                {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => (
                  <div key={i} className="text-center text-xs text-muted-foreground font-medium">{d}</div>
                ))}
                {Array.from({ length: startOfMonth(calendarMonth).getDay() }).map((_, i) => (
                  <div key={`pad-${i}`} />
                ))}
                {calendarDays.map((day) => {
                  const dateStr = format(day, "yyyy-MM-dd");
                  const used = getUsageOnDate(calendarInv.item_name, dateStr);
                  const pctUsed = calendarInv.qty_total > 0 ? (used / calendarInv.qty_total) * 100 : 0;
                  const isToday = isSameDay(day, new Date());
                  let bg = "bg-green-100 text-green-800";
                  if (pctUsed >= 100) bg = "bg-red-100 text-red-800";
                  else if (pctUsed >= 50) bg = "bg-yellow-100 text-yellow-800";

                  return (
                    <div key={dateStr} className={`text-center text-xs rounded p-1 ${bg} ${isToday ? "ring-1 ring-primary" : ""}`}
                      title={`${calendarInv.qty_total - used}/${calendarInv.qty_total} disponíveis`}>
                      {format(day, "d")}
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-3 text-xs justify-center mt-2">
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-green-100 border border-green-300" /> Disponível</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-yellow-100 border border-yellow-300" /> 50%+</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-red-100 border border-red-300" /> Esgotado</span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

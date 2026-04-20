import { useState, useEffect } from "react";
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
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Plus, Search, Trash2, Edit, FileText, MessageCircle, RefreshCw } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";

type Lead = Database["public"]["Tables"]["leads"]["Row"];
type LeadInsert = Database["public"]["Tables"]["leads"]["Insert"];
type LeadOrigin = Database["public"]["Enums"]["lead_origin"];
type LeadStatus = Database["public"]["Enums"]["lead_status"];

const originLabels: Record<LeadOrigin, string> = {
  anuncio_meta: "Anúncio Meta",
  instagram_organico: "Instagram Orgânico",
  indicacao: "Indicação",
  site: "Site",
  whatsapp_direto: "WhatsApp Direto",
};

const statusLabels: Record<LeadStatus, string> = {
  novo: "Novo",
  em_contato: "Em contato",
  orcamento_enviado: "Orçamento enviado",
  fechado: "Fechado",
  perdido: "Perdido",
};

const statusColors: Record<LeadStatus, string> = {
  novo: "bg-blue-100 text-blue-800",
  em_contato: "bg-yellow-100 text-yellow-800",
  orcamento_enviado: "bg-purple-100 text-purple-800",
  fechado: "bg-green-100 text-green-800",
  perdido: "bg-red-100 text-red-800",
};

const emptyLead: LeadInsert = {
  nome: "",
  whatsapp: "",
  origem: "whatsapp_direto",
  status: "novo",
  observacoes: "",
  ad_campaign: "",
};

function formatWhatsAppUrl(phone: string | null) {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) return null;
  const number = digits.startsWith("55") ? digits : `55${digits}`;
  return `https://wa.me/${number}`;
}

export default function LeadsPage() {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const location = useLocation();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [detailLead, setDetailLead] = useState<Lead | null>(null);
  const [editLead, setEditLead] = useState<LeadInsert>(emptyLead);
  const [editId, setEditId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterOrigin, setFilterOrigin] = useState<string>("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    if ((location.state as any)?.openNew) {
      setEditLead(emptyLead);
      setEditId(null);
      setDialogOpen(true);
    }
  }, [location.state]);

  const { data: leads = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["leads"],
    queryFn: async () => {
      const { data, error } = await supabase.from("leads").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (lead: LeadInsert & { id?: string }) => {
      if (lead.id) {
        const { id, ...rest } = lead;
        const { error } = await supabase.from("leads").update(rest).eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("leads").insert(lead);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      setDialogOpen(false);
      toast.success(editId ? "Lead atualizado!" : "Lead criado!");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("leads").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      setDetailLead(null);
      toast.success("Lead removido!");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const openEdit = (lead: Lead) => {
    setEditLead({
      nome: lead.nome,
      whatsapp: lead.whatsapp,
      origem: lead.origem,
      status: lead.status,
      observacoes: lead.observacoes,
      ad_campaign: lead.ad_campaign,
    });
    setEditId(lead.id);
    setDialogOpen(true);
  };

  const handleSave = () => {
    if (!editLead.nome) {
      toast.error("Nome é obrigatório");
      return;
    }
    saveMutation.mutate(editId ? { ...editLead, id: editId } : editLead);
  };

  const filtered = leads.filter((l) => {
    if (filterStatus !== "all" && l.status !== filterStatus) return false;
    if (filterOrigin !== "all" && l.origem !== filterOrigin) return false;
    if (search && !l.nome.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <h1 className="text-2xl font-display font-bold">Leads</h1>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm" onClick={() => { setEditLead(emptyLead); setEditId(null); }}>
              <Plus className="h-4 w-4 mr-1" /> Novo Lead
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editId ? "Editar Lead" : "Novo Lead"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 mt-2">
              <div>
                <Label>Nome completo *</Label>
                <Input value={editLead.nome} onChange={(e) => setEditLead({ ...editLead, nome: e.target.value })} />
              </div>
              <div>
                <Label>WhatsApp</Label>
                <Input value={editLead.whatsapp ?? ""} onChange={(e) => setEditLead({ ...editLead, whatsapp: e.target.value })} placeholder="(85) 99999-9999" />
              </div>
              <div>
                <Label>Origem</Label>
                <Select value={editLead.origem} onValueChange={(v) => setEditLead({ ...editLead, origem: v as LeadOrigin })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(originLabels).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Status</Label>
                <Select value={editLead.status} onValueChange={(v) => setEditLead({ ...editLead, status: v as LeadStatus })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(statusLabels).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {editLead.origem === "anuncio_meta" && (
                <div>
                  <Label>Campanha (Ads)</Label>
                  <Input value={editLead.ad_campaign ?? ""} onChange={(e) => setEditLead({ ...editLead, ad_campaign: e.target.value })} />
                </div>
              )}
              <div>
                <Label>Observações</Label>
                <Textarea value={editLead.observacoes ?? ""} onChange={(e) => setEditLead({ ...editLead, observacoes: e.target.value })} rows={3} />
              </div>
              <Button onClick={handleSave} disabled={saveMutation.isPending} className="w-full">
                {saveMutation.isPending ? "Salvando..." : "Salvar"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar por nome..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-full sm:w-40"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos status</SelectItem>
            {Object.entries(statusLabels).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterOrigin} onValueChange={setFilterOrigin}>
          <SelectTrigger className="w-full sm:w-44"><SelectValue placeholder="Origem" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas origens</SelectItem>
            {Object.entries(originLabels).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Lead list */}
      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Carregando...</div>
      ) : isError ? (
        <Card className="py-12">
          <CardContent className="text-center">
            <p className="text-destructive mb-2">Erro ao carregar leads: {(error as Error)?.message}</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="h-4 w-4 mr-1" /> Tentar novamente
            </Button>
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="py-12">
          <CardContent className="text-center">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground/40 mb-3" />
            <p className="text-muted-foreground">Nenhum lead encontrado</p>
            <p className="text-sm text-muted-foreground">Clique em "Novo Lead" para começar</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((lead) => (
            <Card
              key={lead.id}
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => setDetailLead(lead)}
            >
              <CardContent className="p-3 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-sm truncate">{lead.nome}</span>
                    <Badge variant="secondary" className={`text-xs ${statusColors[lead.status]}`}>
                      {statusLabels[lead.status]}
                    </Badge>
                    {lead.ad_campaign && (
                      <Badge variant="outline" className="text-xs">Ads</Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                    {lead.whatsapp && <span>{lead.whatsapp}</span>}
                    <span>{originLabels[lead.origem]}</span>
                    <span>{new Date(lead.data_contato).toLocaleDateString("pt-BR")}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {formatWhatsAppUrl(lead.whatsapp) && (
                    <Button size="icon" variant="ghost" className="text-green-600 hover:text-green-700" onClick={(e) => { e.stopPropagation(); window.open(formatWhatsAppUrl(lead.whatsapp)!, "_blank"); }}>
                      <MessageCircle className="h-4 w-4" />
                    </Button>
                  )}
                  <Button size="icon" variant="ghost" className="flex-shrink-0" onClick={(e) => { e.stopPropagation(); openEdit(lead); }}>
                    <Edit className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Detail Sheet */}
      <Sheet open={!!detailLead} onOpenChange={() => setDetailLead(null)}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          {detailLead && (
            <>
              <SheetHeader>
                <SheetTitle>{detailLead.nome}</SheetTitle>
              </SheetHeader>
              <div className="space-y-4 mt-4">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-muted-foreground">WhatsApp</p>
                    {formatWhatsAppUrl(detailLead.whatsapp) ? (
                      <a
                        href={formatWhatsAppUrl(detailLead.whatsapp)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-green-600 hover:underline inline-flex items-center gap-1"
                      >
                        <MessageCircle className="h-3 w-3" />
                        {detailLead.whatsapp}
                      </a>
                    ) : (
                      <p className="font-medium">{detailLead.whatsapp || "Não informado"}</p>
                    )}
                  </div>
                  <div>
                    <p className="text-muted-foreground">Origem</p>
                    <p className="font-medium">{originLabels[detailLead.origem]}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Status</p>
                    <Badge className={statusColors[detailLead.status]}>{statusLabels[detailLead.status]}</Badge>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Data</p>
                    <p className="font-medium">{new Date(detailLead.data_contato).toLocaleDateString("pt-BR")}</p>
                  </div>
                  {detailLead.ad_campaign && (
                    <div className="col-span-2">
                      <p className="text-muted-foreground">Campanha</p>
                      <p className="font-medium">{detailLead.ad_campaign}</p>
                    </div>
                  )}
                </div>
                {detailLead.observacoes && (
                  <div>
                    <p className="text-sm text-muted-foreground">Observações</p>
                    <p className="text-sm">{detailLead.observacoes}</p>
                  </div>
                )}
                <div className="flex gap-2">
                  {formatWhatsAppUrl(detailLead.whatsapp) && (
                    <Button size="sm" variant="outline" className="text-green-600" onClick={() => window.open(formatWhatsAppUrl(detailLead.whatsapp)!, "_blank")}>
                      <MessageCircle className="h-4 w-4 mr-1" /> Abrir WhatsApp
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => openEdit(detailLead)} className="flex-1">
                    <Edit className="h-4 w-4 mr-1" /> Editar
                  </Button>
                  {isAdmin && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button size="sm" variant="destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Excluir lead?</AlertDialogTitle>
                          <AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancelar</AlertDialogCancel>
                          <AlertDialogAction onClick={() => deleteMutation.mutate(detailLead.id)}>Excluir</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

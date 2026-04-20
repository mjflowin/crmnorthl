import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Plus, Search, Trash2, Edit, User, MessageCircle, RefreshCw, Crown } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";

type Client = Database["public"]["Tables"]["clients"]["Row"];
type ClientInsert = Database["public"]["Tables"]["clients"]["Insert"];

const emptyClient: ClientInsert = {
  nome: "",
  whatsapp: "",
  documento: "",
  endereco: "",
  fidelity_level: "Bronze",
  historico_notas: "",
  faturamento_total: 0
};

const fidelityColors: Record<string, string> = {
  "Bronze": "bg-orange-100 text-orange-800",
  "Prata": "bg-slate-200 text-slate-800",
  "Ouro": "bg-yellow-100 text-yellow-800",
  "Diamante": "bg-blue-100 text-blue-800"
};

function formatWhatsAppUrl(phone: string | null) {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) return null;
  const number = digits.startsWith("55") ? digits : `55${digits}`;
  return `https://wa.me/${number}`;
}

export default function ClientesPage() {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [detailClient, setDetailClient] = useState<Client | null>(null);
  const [editClient, setEditClient] = useState<ClientInsert>(emptyClient);
  const [editId, setEditId] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const { data: clients = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["clients"],
    queryFn: async () => {
      const { data, error } = await supabase.from("clients").select("*").order("nome", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (client: ClientInsert & { id?: string }) => {
      if (client.id) {
        const { id, ...rest } = client;
        const { error } = await supabase.from("clients").update(rest).eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("clients").insert(client);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      setDialogOpen(false);
      toast.success(editId ? "Cliente atualizado!" : "Cliente criado!");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("clients").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      setDetailClient(null);
      toast.success("Cliente removido!");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const openEdit = (client: Client) => {
    setEditClient({
      nome: client.nome,
      whatsapp: client.whatsapp,
      documento: client.documento,
      endereco: client.endereco,
      fidelity_level: client.fidelity_level,
      historico_notas: client.historico_notas,
    });
    setEditId(client.id);
    setDialogOpen(true);
  };

  const handleSave = () => {
    if (!editClient.nome) {
      toast.error("Nome é obrigatório");
      return;
    }
    saveMutation.mutate(editId ? { ...editClient, id: editId } : editClient);
  };

  const filtered = clients.filter((c) => {
    if (search && !(c.nome.toLowerCase().includes(search.toLowerCase()) || (c.documento && c.documento.includes(search)))) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <h1 className="text-2xl font-display font-bold">Clientes VIP</h1>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm" onClick={() => { setEditClient(emptyClient); setEditId(null); }}>
              <Plus className="h-4 w-4 mr-1" /> Novo Cliente
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editId ? "Editar Cliente" : "Novo Cliente"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 mt-2">
              <div>
                <Label>Nome completo / Empresa *</Label>
                <Input value={editClient.nome} onChange={(e) => setEditClient({ ...editClient, nome: e.target.value })} />
              </div>
              <div>
                <Label>WhatsApp / Contato</Label>
                <Input value={editClient.whatsapp ?? ""} onChange={(e) => setEditClient({ ...editClient, whatsapp: e.target.value })} placeholder="(85) 99999-9999" />
              </div>
              <div>
                <Label>Documento (CPF/CNPJ)</Label>
                <Input value={editClient.documento ?? ""} onChange={(e) => setEditClient({ ...editClient, documento: e.target.value })} placeholder="000.000.000-00" />
              </div>
              <div>
                <Label>Endereço de Faturamento / Padrão</Label>
                <Textarea value={editClient.endereco ?? ""} onChange={(e) => setEditClient({ ...editClient, endereco: e.target.value })} rows={2} />
              </div>
              <div>
                <Label>Nível de Fidelidade</Label>
                <select 
                  className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  value={editClient.fidelity_level ?? "Bronze"} 
                  onChange={(e) => setEditClient({ ...editClient, fidelity_level: e.target.value })}
                >
                  <option value="Bronze">Bronze (Padrão)</option>
                  <option value="Prata">Prata</option>
                  <option value="Ouro">Ouro</option>
                  <option value="Diamante">Diamante (VIP)</option>
                </select>
              </div>
              <div>
                <Label>Histórico & Notas Internas</Label>
                <Textarea value={editClient.historico_notas ?? ""} onChange={(e) => setEditClient({ ...editClient, historico_notas: e.target.value })} rows={3} placeholder="Preferências do cliente, parceiros..." />
              </div>
              <Button onClick={handleSave} disabled={saveMutation.isPending} className="w-full">
                {saveMutation.isPending ? "Salvando..." : "Salvar Cliente"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar por cliente ou documento..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Carregando carteira de clientes...</div>
      ) : isError ? (
        <Card className="py-12">
          <CardContent className="text-center">
            <p className="text-destructive mb-2">Erro ao carregar clientes: {(error as Error)?.message}</p>
            <p className="text-sm">Nota: Verifique se o Setup SQL dos Clientes foi rodado no painel.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-3">
              <RefreshCw className="h-4 w-4 mr-1" /> Tentar novamente
            </Button>
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="py-12">
          <CardContent className="text-center">
            <User className="h-12 w-12 mx-auto text-muted-foreground/40 mb-3" />
            <p className="text-muted-foreground">Sua carteira de clientes está vazia.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((client) => (
            <Card
              key={client.id}
              className="cursor-pointer hover:shadow-md transition-all border-l-4"
              style={{ borderLeftColor: client.fidelity_level === 'Diamante' ? '#3b82f6' : client.fidelity_level === 'Ouro' ? '#eab308' : '#cbd5e1' }}
              onClick={() => setDetailClient(client)}
            >
              <CardContent className="p-4 flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-bold text-lg leading-tight truncate" title={client.nome}>{client.nome}</span>
                  <Badge variant="secondary" className={`text-xs ${fidelityColors[client.fidelity_level || 'Bronze']}`}>
                    {client.fidelity_level}
                  </Badge>
                </div>
                <div className="text-sm text-muted-foreground mt-1 line-clamp-2">
                  {client.documento && <div className="text-xs">DOC: {client.documento}</div>}
                  {client.whatsapp && <div className="text-xs mt-1">📞 {client.whatsapp}</div>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Detail Sheet */}
      <Sheet open={!!detailClient} onOpenChange={() => setDetailClient(null)}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          {detailClient && (
            <>
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  {detailClient.nome}
                  <Crown className={`h-5 w-5 ${detailClient.fidelity_level === 'Diamante' ? 'text-blue-500' : 'text-yellow-500'}`} />
                </SheetTitle>
              </SheetHeader>
              <div className="space-y-4 mt-6">
                <div className="bg-slate-50 p-4 rounded-lg space-y-3">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">Documento (CPF/CNPJ)</p>
                    <p className="font-medium text-sm">{detailClient.documento || "Não cadastrado"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">WhatsApp</p>
                    {formatWhatsAppUrl(detailClient.whatsapp) ? (
                      <a href={formatWhatsAppUrl(detailClient.whatsapp)!} target="_blank" rel="noopener noreferrer" className="font-medium text-green-600 hover:underline inline-flex items-center gap-1 text-sm">
                        <MessageCircle className="h-4 w-4" /> {detailClient.whatsapp}
                      </a>
                    ) : (
                      <p className="font-medium text-sm">{detailClient.whatsapp || "—"}</p>
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">Endereço Principal</p>
                    <p className="font-medium text-sm">{detailClient.endereco || "—"}</p>
                  </div>
                </div>

                {detailClient.historico_notas && (
                  <div>
                    <p className="text-sm font-semibold mb-1">Anotações do Cliente</p>
                    <div className="bg-yellow-50/50 border border-yellow-100 p-3 rounded text-sm text-slate-700 whitespace-pre-wrap">
                      {detailClient.historico_notas}
                    </div>
                  </div>
                )}

                <div className="flex gap-2 pt-4">
                  <Button variant="outline" onClick={() => openEdit(detailClient)} className="flex-1">
                    <Edit className="h-4 w-4 mr-2" /> Editar Dados
                  </Button>
                  {isAdmin && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="destructive" size="icon">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Excluir cliente?</AlertDialogTitle>
                          <AlertDialogDescription>Esta ação apagará o cliente. Caso ele tenha eventos atrelados, a exclusão pode falhar ou o cliente do evento ficará em branco.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancelar</AlertDialogCancel>
                          <AlertDialogAction onClick={() => deleteMutation.mutate(detailClient.id)}>Confirmar Exclusão</AlertDialogAction>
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

import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Printer, ArrowLeft, Phone, Mail, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";

// Logo e Cores da Marca
const logoURL = "https://northlocacoes.com.br/favicon.png"; // Ícone "N" dourado oficial
const WINE_COLOR = "#800000"; 
const GOLD_COLOR = "#C5A028";

export default function OrcamentoPDF() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const { data: event, isLoading } = useQuery({
    queryKey: ["event-orcamento", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("events").select("*").eq("id", id).single();
      if (error) throw error;
      return data;
    },
    enabled: !!id && !!user,
  });

  const { data: inventory = [] } = useQuery({
    queryKey: ["inventory-orcamento"],
    queryFn: async () => {
      const { data, error } = await supabase.from("inventory").select("*");
      if (error) return [];
      return data ?? [];
    },
    enabled: !!user,
  });

  const { data: finance } = useQuery({
    queryKey: ["finance-orcamento", id],
    queryFn: async () => {
      const { data } = await supabase.from("finances").select("*").eq("event_id", id).maybeSingle();
      return data;
    },
    enabled: !!id && !!user,
  });

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-red-800 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-gray-500 text-sm">Gerando orçamento...</p>
        </div>
      </div>
    );
  }
  if (!user) return <div className="p-10 text-center text-red-500">Sessão expirada. Feche esta aba e faça login novamente.</div>;
  if (!event) return <div className="p-10 text-center text-red-500">Evento não encontrado.</div>;

  const items = Array.isArray(event.items) ? event.items as { item_name: string; qty: number }[] : [];

  // Calcula totais automaticamente com base nos valores do estoque
  const itemsComValor = items.map((item) => {
    const inv = inventory.find((i) => i.item_name === item.item_name);
    const valorUnit = inv?.valor_locacao ?? 0;
    return { ...item, inv, valorUnit, subtotal: valorUnit * item.qty };
  });

  const totalCalculado = itemsComValor.reduce((acc, i) => acc + i.subtotal, 0);
  // Usa o valor do financeiro se disponível, senão usa o calculado do estoque
  const totalFinal = finance?.valor_orcado ?? totalCalculado;

  // Gera número do orçamento baseado no ID curto do evento
  const numOrcamento = `NL-${id?.slice(0, 8).toUpperCase()}`;

  return (
    <div className="min-h-screen bg-gray-100 py-8 print:py-0 print:bg-white font-sans text-gray-900">
      {/* Botões de ação - ocultos na impressão */}
      <div className="max-w-4xl mx-auto mb-4 flex justify-between items-center print:hidden px-2">
        <Button variant="outline" onClick={() => window.close()}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Fechar
        </Button>
        <Button onClick={() => window.print()} className="bg-red-800 hover:bg-red-900 text-white">
          <Printer className="h-4 w-4 mr-2" /> Imprimir / Salvar PDF
        </Button>
      </div>

      <div className="max-w-4xl mx-auto bg-white shadow-md print:shadow-none">
        {/* Cabeçalho */}
        <div className="bg-[#800000] text-white px-8 py-8 flex items-center justify-between border-b-4 border-[#C5A028]">
          <div className="flex items-center gap-5">
            <div className="w-20 h-20 bg-white rounded-full p-2 flex items-center justify-center shrink-0 shadow-xl border-2 border-[#C5A028]">
              <img src={logoURL} alt="North Locações" className="object-contain w-full h-full" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tighter text-[#C5A028] font-serif">NORTH LOCAÇÕES</h1>
              <p className="text-gray-100 text-sm italic opacity-90">Do sonho ao evento.</p>
              <p className="text-[10px] text-red-200 mt-1 uppercase tracking-widest">Aluguel de Móveis para Eventos</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-[#C5A028] font-bold uppercase tracking-widest">Proposta de Locação</p>
            <p className="text-2xl font-bold mt-1 text-white">{numOrcamento}</p>
            <p className="text-sm text-red-100 mt-1">
              {format(new Date(), "dd/MM/yyyy", { locale: ptBR })}
            </p>
          </div>
        </div>

        <div className="px-8 py-6 space-y-6">
          {/* Dados */}
          <div className="grid grid-cols-2 gap-6">
            {/* Dados do Cliente */}
            <div className="bg-gray-50 rounded-lg p-4 border border-gray-100">
              <p className="text-xs font-bold text-red-800 uppercase tracking-widest mb-3">📋 Dados do Cliente</p>
              <div className="space-y-1.5 text-sm">
                <p><span className="font-semibold text-gray-600">Nome:</span> {event.client_name || "Não informado"}</p>
                <p><span className="font-semibold text-gray-600">Bairro/Endereço:</span> {(event as any).bairro || "Não informado"}</p>
                {(event as any).client_phone && (
                  <p><span className="font-semibold text-gray-600">Telefone:</span> {(event as any).client_phone}</p>
                )}
              </div>
            </div>

            {/* Dados do Evento */}
            <div className="bg-gray-50 rounded-lg p-4 border border-gray-100">
              <p className="text-xs font-bold text-red-800 uppercase tracking-widest mb-3">📅 Detalhes do Evento</p>
              <div className="space-y-1.5 text-sm">
                <p><span className="font-semibold text-gray-600">Data:</span> {format(new Date(event.event_date + "T12:00:00"), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}</p>
                {(event as any).time_delivery && (
                  <p><span className="font-semibold text-gray-600">Entrega:</span> {(event as any).time_delivery}</p>
                )}
                {(event as any).time_collection && (
                  <p><span className="font-semibold text-gray-600">Coleta:</span> {(event as any).time_collection}</p>
                )}
                <p>
                  <span className="font-semibold text-gray-600">Status:</span>{" "}
                  <span className="capitalize">{event.status}</span>
                </p>
              </div>
            </div>
          </div>

          {/* Tabela de Itens */}
          <div>
            <p className="text-xs font-bold text-red-800 uppercase tracking-widest mb-3">🛋️ Itens Solicitados</p>
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-red-800 text-white text-left">
                  <th className="py-2.5 px-3 rounded-tl-md w-14">Foto</th>
                  <th className="py-2.5 px-3">Descrição do Item</th>
                  <th className="py-2.5 px-3 text-center w-16">Qtd</th>
                  <th className="py-2.5 px-3 text-right w-28">Unitário</th>
                  <th className="py-2.5 px-3 text-right rounded-tr-md w-28">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {itemsComValor.map((item, idx) => (
                  <tr key={idx} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                    <td className="py-2 px-3 border-b border-gray-100">
                      {item.inv?.image_url ? (
                        <img
                          src={item.inv.image_url}
                          alt={item.item_name}
                          className="w-10 h-10 object-cover rounded border border-gray-200"
                        />
                      ) : (
                        <div className="w-10 h-10 bg-gray-100 border border-gray-200 rounded flex items-center justify-center text-[9px] text-gray-400 text-center leading-tight">
                          Sem<br/>Foto
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-3 border-b border-gray-100">
                      <p className="font-medium text-gray-800">{item.item_name}</p>
                      {item.inv?.valor_reposicao ? (
                        <p className="text-[10px] text-gray-400">
                          Reposição por avaria: R$ {Number(item.inv.valor_reposicao).toFixed(2).replace(".", ",")}
                        </p>
                      ) : null}
                    </td>
                    <td className="py-2 px-3 border-b border-gray-100 text-center font-semibold text-gray-700">
                      {item.qty}
                    </td>
                    <td className="py-2 px-3 border-b border-gray-100 text-right text-gray-600">
                      R$ {item.valorUnit.toFixed(2).replace(".", ",")}
                    </td>
                    <td className="py-2 px-3 border-b border-gray-100 text-right font-semibold text-gray-800">
                      R$ {item.subtotal.toFixed(2).replace(".", ",")}
                    </td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-gray-400 text-sm">
                      Nenhum item adicionado a este evento
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Totais */}
          <div className="flex justify-end">
            <div className="w-72 space-y-2">
              {totalCalculado > 0 && finance?.valor_orcado && Math.abs(totalCalculado - finance.valor_orcado) > 0.01 && (
                <div className="flex justify-between text-sm text-gray-500">
                  <span>Subtotal (itens)</span>
                  <span>R$ {totalCalculado.toFixed(2).replace(".", ",")}</span>
                </div>
              )}
              <div className="flex justify-between text-sm text-gray-500">
                <span>Frete / Entrega</span>
                <span className="italic">A combinar</span>
              </div>
              <div className="border-t-2 border-red-800 pt-2 flex justify-between items-center">
                <span className="font-bold text-gray-800 text-base">TOTAL DO ORÇAMENTO</span>
                <span className="font-bold text-red-800 text-xl">
                  R$ {totalFinal.toFixed(2).replace(".", ",")}
                </span>
              </div>
              <p className="text-[10px] text-gray-400 text-right">Sinal (50%): R$ {(totalFinal / 2).toFixed(2).replace(".", ",")}</p>
            </div>
          </div>

          {/* Termos */}
          <div className="border-l-4 border-red-800 pl-4 text-[10px] text-gray-600 space-y-1.5 bg-gray-50 py-3 rounded-r-md">
            <p className="font-bold text-xs text-red-800 uppercase tracking-wider">Termos e Condições de Locação</p>
            <p>1. O locatário é inteiramente responsável pelos bens locados a partir do momento da entrega até a coleta.</p>
            <p>2. Em caso de avaria, perda, quebra ou mancha irreversível, o locatário concorda em pagar o <strong>Valor de Reposição</strong> estipulado na tabela acima para o respectivo item.</p>
            <p>3. A reserva dos itens só é efetivada mediante pagamento de <strong>sinal (50%)</strong> do valor total do orçamento.</p>
            <p>4. Cancelamentos com prazo inferior a <strong>48h</strong> da data do evento não terão o valor do sinal reembolsado.</p>
            <p>5. Os itens locados não devem ser desmontados, modificados ou utilizados fora do endereço informado sem autorização prévia.</p>
          </div>

          {/* Assinaturas */}
          <div className="grid grid-cols-2 gap-12 pt-8 pb-2">
            <div className="text-center">
              <div className="border-t-2 border-gray-300 pt-2">
                <p className="font-semibold text-gray-700">{event.client_name || "Cliente"}</p>
                <p className="text-xs text-gray-400">Locatário / Assinatura e Data</p>
              </div>
            </div>
            <div className="text-center">
              <div className="border-t-2 border-gray-300 pt-2">
                <p className="font-semibold text-gray-700">North Locações</p>
                <p className="text-xs text-gray-400">Locador / Responsável</p>
              </div>
            </div>
          </div>

          {/* Rodapé com contato direto do site */}
          <div className="border-t border-gray-200 pt-6 flex flex-wrap justify-center gap-x-10 gap-y-3 text-[11px] text-gray-500 font-medium">
            <span className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-[#800000]" /> (85) 98802-9005</span>
            <span className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-[#800000]" /> northlocacoes@gmail.com</span>
            <span className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-[#800000]" /> Tv. Antônio Joaquim, 11 - Fortaleza - CE</span>
            <a href="https://www.instagram.com/northlocacoes/" target="_blank" rel="noreferrer" className="flex items-center gap-1.5 font-bold text-[#C5A028] hover:underline">
              @northlocacoes
            </a>
            <span className="flex items-center gap-1.5 font-bold text-[#800000]">northlocacoes.com.br</span>
          </div>
        </div>
      </div>
    </div>
  );
}

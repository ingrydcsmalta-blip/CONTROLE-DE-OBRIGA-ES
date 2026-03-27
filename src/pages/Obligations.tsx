import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Filter, MapPin, X } from "lucide-react";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";

type Obligation = Tables<"obligations">;

const regimeLabels: Record<string, string> = {
  mei: "MEI",
  simples: "Simples Nacional",
  presumido: "Lucro Presumido",
};

const recorrenciaLabels: Record<string, string> = {
  mensal: "Mensal",
  anual: "Anual",
  continuo: "Contínuo",
};

const atividadeLabels: Record<string, string> = {
  comercio: "Comércio",
  servico: "Serviço",
  ambos: "Ambos",
};

const emptyForm: Omit<TablesInsert<"obligations">, "id"> = {
  nome: "",
  regime: "mei",
  recorrencia: "mensal",
  dia_vencimento: null,
  mes_vencimento: null,
  atividade_required: null,
  descricao: null,
  municipios: null,
};

// Componente de seleção múltipla de municípios
function MunicipiosSelector({
  value,
  onChange,
}: {
  value: string[];
  onChange: (v: string[]) => void;
}) {
  const [inputValue, setInputValue] = useState("");

  const addMunicipio = () => {
    const trimmed = inputValue.trim();
    if (!trimmed) return;
    if (value.map((m) => m.toLowerCase()).includes(trimmed.toLowerCase())) {
      toast.error("Município já adicionado");
      return;
    }
    onChange([...value, trimmed]);
    setInputValue("");
  };

  const removeMunicipio = (m: string) => {
    onChange(value.filter((v) => v !== m));
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input
          placeholder="Digite o nome do município..."
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addMunicipio();
            }
          }}
        />
        <Button type="button" variant="outline" onClick={addMunicipio}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>
      {value.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Nenhum município selecionado — obrigação se aplica a todos os municípios.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {value.map((m) => (
            <Badge key={m} variant="secondary" className="flex items-center gap-1 pr-1">
              <MapPin className="h-3 w-3" />
              {m}
              <button
                type="button"
                onClick={() => removeMunicipio(m)}
                className="ml-1 rounded-full hover:bg-muted p-0.5"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Obligations() {
  const qc = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [filterRegime, setFilterRegime] = useState<string>("all");
  const [filterRecorrencia, setFilterRecorrencia] = useState<string>("all");

  const { data: obligations = [], isLoading } = useQuery({
    queryKey: ["obligations"],
    queryFn: async () => {
      const { data, error } = await supabase.from("obligations").select("*").order("nome");
      if (error) throw error;
      return data as Obligation[];
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (ob: Omit<TablesInsert<"obligations">, "id">) => {
      // Converte array vazio para null (sem restrição de município)
      const payload = {
        ...ob,
        municipios: ob.municipios && (ob.municipios as string[]).length > 0 ? ob.municipios : null,
      };
      if (editingId) {
        const { error } = await supabase.from("obligations").update(payload).eq("id", editingId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("obligations").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["obligations"] });
      toast.success(editingId ? "Obrigação atualizada!" : "Obrigação cadastrada!");
      closeDialog();
    },
    onError: () => toast.error("Erro ao salvar obrigação"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("obligations").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["obligations"] });
      toast.success("Obrigação excluída!");
    },
    onError: () => toast.error("Erro ao excluir obrigação"),
  });

  function closeDialog() {
    setDialogOpen(false);
    setEditingId(null);
    setForm(emptyForm);
  }

  function openEdit(ob: Obligation) {
    setEditingId(ob.id);
    setForm({
      nome: ob.nome,
      regime: ob.regime,
      recorrencia: ob.recorrencia,
      dia_vencimento: ob.dia_vencimento,
      mes_vencimento: ob.mes_vencimento,
      atividade_required: ob.atividade_required,
      descricao: ob.descricao,
      municipios: ob.municipios ?? null,
    });
    setDialogOpen(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.nome.trim()) return toast.error("Nome é obrigatório");
    saveMutation.mutate(form);
  }

  const filtered = obligations.filter((ob) => {
    if (filterRegime !== "all" && ob.regime !== filterRegime) return false;
    if (filterRecorrencia !== "all" && ob.recorrencia !== filterRecorrencia) return false;
    return true;
  });

  const currentMunicipios = (form.municipios as string[] | null) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-2xl font-bold tracking-tight">Obrigações</h2>
        <Dialog open={dialogOpen} onOpenChange={(o) => { if (!o) closeDialog(); else setDialogOpen(true); }}>
          <DialogTrigger asChild>
            <Button onClick={() => { setEditingId(null); setForm(emptyForm); }}>
              <Plus className="mr-2 h-4 w-4" /> Nova Obrigação
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingId ? "Editar Obrigação" : "Nova Obrigação"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label>Nome *</Label>
                <Input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} placeholder="Ex: DAS MEI" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Regime *</Label>
                  <Select value={form.regime} onValueChange={(v) => setForm({ ...form, regime: v as any })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mei">MEI</SelectItem>
                      <SelectItem value="simples">Simples Nacional</SelectItem>
                      <SelectItem value="presumido">Lucro Presumido</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Recorrência *</Label>
                  <Select value={form.recorrencia} onValueChange={(v) => setForm({ ...form, recorrencia: v as any })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mensal">Mensal</SelectItem>
                      <SelectItem value="anual">Anual</SelectItem>
                      <SelectItem value="continuo">Contínuo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label>Dia Vencimento</Label>
                  <Input type="number" min={1} max={31} value={form.dia_vencimento ?? ""} onChange={(e) => setForm({ ...form, dia_vencimento: e.target.value ? Number(e.target.value) : null })} />
                </div>
                <div>
                  <Label>Mês Vencimento</Label>
                  <Input type="number" min={1} max={12} value={form.mes_vencimento ?? ""} onChange={(e) => setForm({ ...form, mes_vencimento: e.target.value ? Number(e.target.value) : null })} />
                </div>
                <div>
                  <Label>Atividade</Label>
                  <Select value={form.atividade_required ?? "none"} onValueChange={(v) => setForm({ ...form, atividade_required: v === "none" ? null : v as any })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Todas</SelectItem>
                      <SelectItem value="comercio">Comércio</SelectItem>
                      <SelectItem value="servico">Serviço</SelectItem>
                      <SelectItem value="ambos">Ambos</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Municípios */}
              <div className="space-y-2 rounded-lg border p-3">
                <Label className="flex items-center gap-1.5 text-sm font-medium">
                  <MapPin className="h-4 w-4 text-primary" />
                  Municípios com esta obrigação
                </Label>
                <p className="text-xs text-muted-foreground">
                  Deixe em branco para aplicar a <strong>todos os municípios</strong>. Se preencher, a obrigação só será gerada para clientes da cidade correspondente.
                </p>
                <MunicipiosSelector
                  value={currentMunicipios}
                  onChange={(v) => setForm({ ...form, municipios: v.length > 0 ? v : null })}
                />
              </div>

              <div>
                <Label>Descrição</Label>
                <Textarea value={form.descricao ?? ""} onChange={(e) => setForm({ ...form, descricao: e.target.value || null })} placeholder="Descrição da obrigação..." />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={closeDialog}>Cancelar</Button>
                <Button type="submit" disabled={saveMutation.isPending}>{editingId ? "Salvar" : "Cadastrar"}</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-wrap gap-4 pt-4">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium text-muted-foreground">Filtros:</span>
          </div>
          <Select value={filterRegime} onValueChange={setFilterRegime}>
            <SelectTrigger className="w-44"><SelectValue placeholder="Regime" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os Regimes</SelectItem>
              <SelectItem value="mei">MEI</SelectItem>
              <SelectItem value="simples">Simples Nacional</SelectItem>
              <SelectItem value="presumido">Lucro Presumido</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filterRecorrencia} onValueChange={setFilterRecorrencia}>
            <SelectTrigger className="w-44"><SelectValue placeholder="Recorrência" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas Recorrências</SelectItem>
              <SelectItem value="mensal">Mensal</SelectItem>
              <SelectItem value="anual">Anual</SelectItem>
              <SelectItem value="continuo">Contínuo</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Lista de Obrigações ({filtered.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-center text-muted-foreground py-8">Carregando...</p>
          ) : filtered.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">Nenhuma obrigação encontrada.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Regime</TableHead>
                    <TableHead>Recorrência</TableHead>
                    <TableHead>Vencimento</TableHead>
                    <TableHead>Atividade</TableHead>
                    <TableHead>Municípios</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((ob) => (
                    <TableRow key={ob.id}>
                      <TableCell className="font-medium">{ob.nome}</TableCell>
                      <TableCell><Badge variant="secondary">{regimeLabels[ob.regime] ?? ob.regime}</Badge></TableCell>
                      <TableCell>{recorrenciaLabels[ob.recorrencia] ?? ob.recorrencia}</TableCell>
                      <TableCell>
                        {ob.dia_vencimento ? `Dia ${ob.dia_vencimento}` : "—"}
                        {ob.mes_vencimento ? ` / Mês ${ob.mes_vencimento}` : ""}
                      </TableCell>
                      <TableCell>{ob.atividade_required ? atividadeLabels[ob.atividade_required] : "Todas"}</TableCell>
                      <TableCell>
                        {ob.municipios && ob.municipios.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {ob.municipios.map((m) => (
                              <Badge key={m} variant="outline" className="text-xs flex items-center gap-1">
                                <MapPin className="h-2.5 w-2.5" />{m}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">Todos</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(ob)}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" className="text-destructive" onClick={() => deleteMutation.mutate(ob.id)}><Trash2 className="h-4 w-4" /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

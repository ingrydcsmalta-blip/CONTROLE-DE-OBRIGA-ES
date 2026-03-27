import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Plus, Search, Pencil, Trash2 } from "lucide-react";
import { generateTasksForClient } from "@/lib/task-generator";
import type { TablesInsert } from "@/integrations/supabase/types";

const regimeLabels: Record<string, string> = { mei: "MEI", simples: "Simples Nacional", presumido: "Lucro Presumido" };
const atividadeLabels: Record<string, string> = { comercio: "Comércio", servico: "Serviço", ambos: "Ambos" };

const UFS = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"];

function formatCNPJ(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 14);
  return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5")
    .replace(/^(\d{2})(\d{3})(\d{3})(\d{4})/, "$1.$2.$3/$4")
    .replace(/^(\d{2})(\d{3})(\d{3})/, "$1.$2.$3")
    .replace(/^(\d{2})(\d{3})/, "$1.$2");
}

function formatCPF(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  return digits.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4")
    .replace(/^(\d{3})(\d{3})(\d{3})/, "$1.$2.$3")
    .replace(/^(\d{3})(\d{3})/, "$1.$2");
}

const emptyForm = { razao_social: "", cnpj: "", inscricao_estadual: "", inscricao_municipal: "", cidade: "", uf: "", regime: "" as any, atividade: "" as any, tipo_documento: "cnpj" as "cpf" | "cnpj" };

export default function Clients() {
  const { userName } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [regimeFilter, setRegimeFilter] = useState<string>("all");
  const [atividadeFilter, setAtividadeFilter] = useState<string>("all");
  const [ufFilter, setUfFilter] = useState<string>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const { data: clients = [], isLoading } = useQuery({
    queryKey: ["clients"],
    queryFn: async () => {
      const { data, error } = await supabase.from("clients").select("*").order("razao_social");
      if (error) throw error;
      return data;
    },
  });

  const { data: obligations = [] } = useQuery({
    queryKey: ["obligations"],
    queryFn: async () => {
      const { data, error } = await supabase.from("obligations").select("*");
      if (error) throw error;
      return data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (formData: typeof form) => {
      const docClean = formData.cnpj.replace(/\D/g, "");
      const expectedLen = formData.tipo_documento === "cpf" ? 11 : 14;
      if (docClean.length !== expectedLen) throw new Error(`${formData.tipo_documento.toUpperCase()} inválido`);

      const payload: TablesInsert<"clients"> = {
        razao_social: formData.razao_social.trim(),
        cnpj: docClean,
        inscricao_estadual: formData.inscricao_estadual || null,
        inscricao_municipal: formData.inscricao_municipal || null,
        cidade: formData.cidade.trim(),
        uf: formData.uf,
        regime: formData.regime,
        atividade: formData.atividade,
        user_id: userName || "anon",
        tipo_documento: formData.tipo_documento,
      };

      if (editingId) {
        const { error } = await supabase.from("clients").update(payload).eq("id", editingId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from("clients").insert(payload).select().single();
        if (error) throw error;

        const generatedTasks = generateTasksForClient(data.id, userName || "anon", data.regime, data.atividade, obligations, data.cidade);
        if (generatedTasks.length > 0) {
          const { error: taskError } = await supabase.from("tasks").insert(generatedTasks);
          if (taskError) throw taskError;
        }
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clients"] });
      qc.invalidateQueries({ queryKey: ["tasks"] });
      toast({ title: editingId ? "Cliente atualizado!" : "Cliente cadastrado e tarefas geradas!" });
      setDialogOpen(false);
      setEditingId(null);
      setForm(emptyForm);
    },
    onError: (error: any) => {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("clients").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clients"] });
      qc.invalidateQueries({ queryKey: ["tasks"] });
      toast({ title: "Cliente excluído" });
    },
  });

  const filtered = clients.filter((c) => {
    const matchSearch = c.razao_social.toLowerCase().includes(search.toLowerCase()) || c.cnpj.includes(search.replace(/\D/g, ""));
    const matchRegime = regimeFilter === "all" || c.regime === regimeFilter;
    const matchAtividade = atividadeFilter === "all" || c.atividade === atividadeFilter;
    const matchUf = ufFilter === "all" || c.uf === ufFilter;
    return matchSearch && matchRegime && matchAtividade && matchUf;
  });

  const openEdit = (client: any) => {
    setEditingId(client.id);
    const tipo = client.tipo_documento || (client.cnpj.length <= 11 ? "cpf" : "cnpj");
    setForm({
      razao_social: client.razao_social,
      cnpj: tipo === "cpf" ? formatCPF(client.cnpj) : formatCNPJ(client.cnpj),
      inscricao_estadual: client.inscricao_estadual || "",
      inscricao_municipal: client.inscricao_municipal || "",
      cidade: client.cidade,
      uf: client.uf,
      regime: client.regime,
      atividade: client.atividade,
      tipo_documento: tipo,
    });
    setDialogOpen(true);
  };

  const openNew = () => {
    setEditingId(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const handleDocChange = (value: string) => {
    if (form.tipo_documento === "cpf") {
      setForm({ ...form, cnpj: formatCPF(value) });
    } else {
      setForm({ ...form, cnpj: formatCNPJ(value) });
    }
  };

  const handleTipoChange = (tipo: "cpf" | "cnpj") => {
    setForm({ ...form, tipo_documento: tipo, cnpj: "" });
  };

  const formatDoc = (cnpj: string, tipo?: string) => {
    if (tipo === "cpf" || (!tipo && cnpj.length <= 11)) return formatCPF(cnpj);
    return formatCNPJ(cnpj);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Buscar por nome ou CPF/CNPJ..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
          </div>
          <Select value={regimeFilter} onValueChange={setRegimeFilter}>
            <SelectTrigger className="w-44"><SelectValue placeholder="Regime" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os regimes</SelectItem>
              <SelectItem value="mei">MEI</SelectItem>
              <SelectItem value="simples">Simples Nacional</SelectItem>
              <SelectItem value="presumido">Lucro Presumido</SelectItem>
            </SelectContent>
          </Select>
          <Select value={atividadeFilter} onValueChange={setAtividadeFilter}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Atividade" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas atividades</SelectItem>
              <SelectItem value="comercio">Comércio</SelectItem>
              <SelectItem value="servico">Serviço</SelectItem>
              <SelectItem value="ambos">Ambos</SelectItem>
            </SelectContent>
          </Select>
          <Select value={ufFilter} onValueChange={setUfFilter}>
            <SelectTrigger className="w-28"><SelectValue placeholder="UF" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos UFs</SelectItem>
              {UFS.map((uf) => <SelectItem key={uf} value={uf}>{uf}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={openNew}><Plus className="mr-2 h-4 w-4" /> Novo Cliente</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{editingId ? "Editar Cliente" : "Novo Cliente"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(form); }} className="space-y-4">
              <div className="space-y-2">
                <Label>Razão Social / Nome *</Label>
                <Input value={form.razao_social} onChange={(e) => setForm({ ...form, razao_social: e.target.value })} required />
              </div>
              <div className="space-y-2">
                <Label>Tipo de Documento *</Label>
                <div className="flex gap-2">
                  <Button type="button" variant={form.tipo_documento === "cpf" ? "default" : "outline"} size="sm" onClick={() => handleTipoChange("cpf")}>
                    CPF
                  </Button>
                  <Button type="button" variant={form.tipo_documento === "cnpj" ? "default" : "outline"} size="sm" onClick={() => handleTipoChange("cnpj")}>
                    CNPJ
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <Label>{form.tipo_documento === "cpf" ? "CPF" : "CNPJ"} *</Label>
                <Input
                  value={form.cnpj}
                  onChange={(e) => handleDocChange(e.target.value)}
                  required
                  placeholder={form.tipo_documento === "cpf" ? "000.000.000-00" : "00.000.000/0000-00"}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Inscrição Estadual</Label>
                  <Input value={form.inscricao_estadual} onChange={(e) => setForm({ ...form, inscricao_estadual: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Inscrição Municipal</Label>
                  <Input value={form.inscricao_municipal} onChange={(e) => setForm({ ...form, inscricao_municipal: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Cidade *</Label>
                  <Input value={form.cidade} onChange={(e) => setForm({ ...form, cidade: e.target.value })} required />
                </div>
                <div className="space-y-2">
                  <Label>UF *</Label>
                  <Select value={form.uf} onValueChange={(v) => setForm({ ...form, uf: v })}>
                    <SelectTrigger><SelectValue placeholder="UF" /></SelectTrigger>
                    <SelectContent>{UFS.map((uf) => <SelectItem key={uf} value={uf}>{uf}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Regime Tributário *</Label>
                  <Select value={form.regime} onValueChange={(v: any) => setForm({ ...form, regime: v })}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mei">MEI</SelectItem>
                      <SelectItem value="simples">Simples Nacional</SelectItem>
                      <SelectItem value="presumido">Lucro Presumido</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Atividade Econômica *</Label>
                  <Select value={form.atividade} onValueChange={(v: any) => setForm({ ...form, atividade: v })}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="comercio">Comércio</SelectItem>
                      <SelectItem value="servico">Serviço</SelectItem>
                      <SelectItem value="ambos">Ambos</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button type="submit" className="w-full" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? "Salvando..." : editingId ? "Salvar Alterações" : "Cadastrar Cliente"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Razão Social</TableHead>
                <TableHead>CPF/CNPJ</TableHead>
                <TableHead>Cidade/UF</TableHead>
                <TableHead>Regime</TableHead>
                <TableHead>Atividade</TableHead>
                <TableHead className="w-24">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Carregando...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Nenhum cliente encontrado</TableCell></TableRow>
              ) : (
                filtered.map((c: any) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.razao_social}</TableCell>
                    <TableCell className="font-mono text-sm">{formatDoc(c.cnpj, c.tipo_documento)}</TableCell>
                    <TableCell>{c.cidade}/{c.uf}</TableCell>
                    <TableCell><Badge variant="secondary">{regimeLabels[c.regime]}</Badge></TableCell>
                    <TableCell>{atividadeLabels[c.atividade] || c.atividade}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(c)}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => deleteMutation.mutate(c.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

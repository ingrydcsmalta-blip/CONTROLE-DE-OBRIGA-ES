import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { LayoutGrid, List, Upload, FileText, AlertTriangle, CalendarIcon, X, MessageSquare, Check, Clock, Pause } from "lucide-react";
import { format, isBefore, isToday, startOfToday } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import type { Tables } from "@/integrations/supabase/types";

type Task = Tables<"tasks"> & { clients: { razao_social: string } | null; observacoes?: string | null };
type TaskStatus = "pendente" | "em_andamento" | "revisao" | "concluida";

const STATUS_CONFIG: Record<TaskStatus, { label: string; color: string; badgeClass: string; icon: any }> = {
  pendente: { label: "Pendente", color: "bg-warning/10 text-warning border-warning/30", badgeClass: "bg-warning text-warning-foreground", icon: Pause },
  em_andamento: { label: "Em Andamento", color: "bg-primary/10 text-primary border-primary/30", badgeClass: "bg-primary text-primary-foreground", icon: Clock },
  revisao: { label: "Revisão", color: "bg-accent text-accent-foreground border-border", badgeClass: "bg-accent text-accent-foreground", icon: MessageSquare },
  concluida: { label: "Concluída", color: "bg-success/10 text-success border-success/30", badgeClass: "bg-success text-success-foreground", icon: Check },
};

const COLUMNS: TaskStatus[] = ["pendente", "em_andamento", "revisao", "concluida"];

export default function TasksPage() {
  const { userName } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [view, setView] = useState<"kanban" | "list">("kanban");
  const [statusFilter, setStatusFilter] = useState("all");
  const [regimeFilter, setRegimeFilter] = useState("all");
  const [clientFilter, setClientFilter] = useState("all");
  const [criticalOnly, setCriticalOnly] = useState(false);
  const [uploadTask, setUploadTask] = useState<Task | null>(null);
  const [dateFrom, setDateFrom] = useState<Date | undefined>();
  const [dateTo, setDateTo] = useState<Date | undefined>();
  const [editingObs, setEditingObs] = useState<string | null>(null);
  const [obsText, setObsText] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ["tasks-full"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tasks")
        .select("*, clients(razao_social, regime)")
        .order("data_vencimento", { ascending: true });
      if (error) throw error;
      return data as any as (Task & { clients: { razao_social: string; regime: string } | null })[];
    },
  });

  const { data: clients = [] } = useQuery({
    queryKey: ["clients-list"],
    queryFn: async () => {
      const { data, error } = await supabase.from("clients").select("id, razao_social").order("razao_social");
      if (error) throw error;
      return data;
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ taskId, newStatus, oldStatus }: { taskId: string; newStatus: TaskStatus; oldStatus: TaskStatus }) => {
      const updates: any = { status: newStatus };
      if (newStatus === "concluida") updates.data_conclusao = new Date().toISOString();

      const { error } = await supabase.from("tasks").update(updates).eq("id", taskId);
      if (error) throw error;

      await supabase.from("audit_logs").insert({
        user_id: userName || "anon",
        task_id: taskId,
        status_anterior: oldStatus,
        status_novo: newStatus,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tasks-full"] });
      qc.invalidateQueries({ queryKey: ["tasks"] });
    },
    onError: (e: any) => toast({ title: "Erro", description: e.message, variant: "destructive" }),
  });

  const saveObsMutation = useMutation({
    mutationFn: async ({ taskId, obs }: { taskId: string; obs: string }) => {
      const { error } = await supabase.from("tasks").update({ observacoes: obs || null } as any).eq("id", taskId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tasks-full"] });
      toast({ title: "Observação salva!" });
      setEditingObs(null);
    },
    onError: (e: any) => toast({ title: "Erro", description: e.message, variant: "destructive" }),
  });

  const uploadMutation = useMutation({
    mutationFn: async ({ taskId, file }: { taskId: string; file: File }) => {
      const path = `${userName || "anon"}/${taskId}/${file.name}`;
      const { error: upError } = await supabase.storage.from("comprovantes").upload(path, file, { upsert: true });
      if (upError) throw upError;

      const { data: urlData } = supabase.storage.from("comprovantes").getPublicUrl(path);
      const { error } = await supabase.from("tasks").update({ comprovante_url: urlData.publicUrl }).eq("id", taskId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tasks-full"] });
      toast({ title: "Comprovante enviado!" });
      setUploadTask(null);
    },
    onError: (e: any) => toast({ title: "Erro no upload", description: e.message, variant: "destructive" }),
  });

  const today = startOfToday();

  const filtered = tasks.filter((t) => {
    if (statusFilter !== "all" && t.status !== statusFilter) return false;
    if (regimeFilter !== "all" && (t as any).clients?.regime !== regimeFilter) return false;
    if (clientFilter !== "all" && t.client_id !== clientFilter) return false;
    if (dateFrom && t.data_vencimento && isBefore(new Date(t.data_vencimento), dateFrom)) return false;
    if (dateTo && t.data_vencimento && isBefore(dateTo, new Date(t.data_vencimento))) return false;
    if (!t.data_vencimento && (dateFrom || dateTo)) return false;
    if (criticalOnly) {
      if (!t.data_vencimento) return false;
      const d = new Date(t.data_vencimento);
      if (!isToday(d) && !isBefore(d, today)) return false;
      if (t.status === "concluida") return false;
    }
    return true;
  });

  const getUrgencyBadge = (task: Task) => {
    if (task.status === "concluida") return null;
    if (!task.data_vencimento) return null;
    const d = new Date(task.data_vencimento);
    if (isBefore(d, today)) return <Badge variant="destructive">Atrasada</Badge>;
    if (isToday(d)) return <Badge className="bg-warning text-warning-foreground">Hoje</Badge>;
    return null;
  };

  const handleDrop = (taskId: string, newStatus: TaskStatus) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task || task.status === newStatus) return;
    updateStatusMutation.mutate({ taskId, newStatus, oldStatus: task.status });
  };

  const clearDateFilters = () => {
    setDateFrom(undefined);
    setDateTo(undefined);
  };

  const openObs = (task: Task) => {
    setEditingObs(task.id);
    setObsText((task as any).observacoes || "");
  };

  const StatusButtons = ({ task }: { task: Task }) => (
    <div className="flex gap-1">
      {COLUMNS.map((s) => {
        const Icon = STATUS_CONFIG[s].icon;
        const isActive = task.status === s;
        return (
          <Button
            key={s}
            variant={isActive ? "default" : "outline"}
            size="icon"
            className={cn("h-6 w-6", isActive && STATUS_CONFIG[s].badgeClass)}
            title={STATUS_CONFIG[s].label}
            onClick={(e) => {
              e.stopPropagation();
              if (!isActive) updateStatusMutation.mutate({ taskId: task.id, newStatus: s, oldStatus: task.status });
            }}
          >
            <Icon className="h-3 w-3" />
          </Button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-lg border">
          <Button variant={view === "kanban" ? "default" : "ghost"} size="sm" onClick={() => setView("kanban")}>
            <LayoutGrid className="mr-1 h-4 w-4" /> Kanban
          </Button>
          <Button variant={view === "list" ? "default" : "ghost"} size="sm" onClick={() => setView("list")}>
            <List className="mr-1 h-4 w-4" /> Lista
          </Button>
        </div>
        <Select value={clientFilter} onValueChange={setClientFilter}>
          <SelectTrigger className="w-48"><SelectValue placeholder="Cliente" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos clientes</SelectItem>
            {clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.razao_social}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos status</SelectItem>
            {COLUMNS.map((s) => <SelectItem key={s} value={s}>{STATUS_CONFIG[s].label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={regimeFilter} onValueChange={setRegimeFilter}>
          <SelectTrigger className="w-44"><SelectValue placeholder="Regime" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos regimes</SelectItem>
            <SelectItem value="mei">MEI</SelectItem>
            <SelectItem value="simples">Simples</SelectItem>
            <SelectItem value="presumido">Presumido</SelectItem>
          </SelectContent>
        </Select>

        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className={cn("gap-1", dateFrom && "text-foreground")}>
              <CalendarIcon className="h-4 w-4" />
              {dateFrom ? format(dateFrom, "dd/MM/yy") : "De"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar mode="single" selected={dateFrom} onSelect={setDateFrom} locale={ptBR} className={cn("p-3 pointer-events-auto")} />
          </PopoverContent>
        </Popover>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className={cn("gap-1", dateTo && "text-foreground")}>
              <CalendarIcon className="h-4 w-4" />
              {dateTo ? format(dateTo, "dd/MM/yy") : "Até"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar mode="single" selected={dateTo} onSelect={setDateTo} locale={ptBR} className={cn("p-3 pointer-events-auto")} />
          </PopoverContent>
        </Popover>
        {(dateFrom || dateTo) && (
          <Button variant="ghost" size="sm" onClick={clearDateFilters}>
            <X className="h-4 w-4" />
          </Button>
        )}

        <Button variant={criticalOnly ? "destructive" : "outline"} size="sm" onClick={() => setCriticalOnly(!criticalOnly)}>
          <AlertTriangle className="mr-1 h-4 w-4" /> Críticas
        </Button>
      </div>

      {isLoading ? (
        <p className="py-12 text-center text-muted-foreground">Carregando tarefas...</p>
      ) : view === "kanban" ? (
        <div className="grid gap-4 lg:grid-cols-4">
          {COLUMNS.map((col) => {
            const colTasks = filtered.filter((t) => t.status === col);
            return (
              <div
                key={col}
                className="rounded-xl border bg-muted/30 p-3"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const taskId = e.dataTransfer.getData("taskId");
                  if (taskId) handleDrop(taskId, col);
                }}
              >
                <div className="mb-3 flex items-center justify-between">
                  <Badge className={STATUS_CONFIG[col].badgeClass}>{STATUS_CONFIG[col].label}</Badge>
                  <span className="text-xs text-muted-foreground">{colTasks.length}</span>
                </div>
                <div className="space-y-2">
                  {colTasks.map((t) => (
                    <Card
                      key={t.id}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData("taskId", t.id)}
                      className="cursor-grab active:cursor-grabbing"
                    >
                      <CardContent className="p-3 space-y-2">
                        <p className="text-sm font-medium leading-tight">{t.titulo}</p>
                        <p className="text-xs text-muted-foreground">{t.clients?.razao_social}</p>
                        
                        {(t as any).observacoes && (
                          <p className="text-xs text-muted-foreground italic border-l-2 border-primary/30 pl-2 line-clamp-2">
                            {(t as any).observacoes}
                          </p>
                        )}

                        <div className="flex items-center justify-between">
                          {t.data_vencimento && (
                            <span className="text-xs text-muted-foreground">{format(new Date(t.data_vencimento), "dd/MM/yy")}</span>
                          )}
                          {getUrgencyBadge(t)}
                        </div>

                        <div className="flex items-center justify-between pt-1 border-t border-border/50">
                          <StatusButtons task={t} />
                          <div className="flex gap-1">
                            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => openObs(t)} title="Observações">
                              <MessageSquare className="h-3 w-3" />
                            </Button>
                            {t.comprovante_url ? (
                              <FileText className="h-3.5 w-3.5 text-success" />
                            ) : (
                              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setUploadTask(t)}>
                                <Upload className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                  {colTasks.length === 0 && <p className="py-6 text-center text-xs text-muted-foreground">Vazio</p>}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tarefa</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Vencimento</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Observações</TableHead>
                  <TableHead>Urgência</TableHead>
                  <TableHead className="w-36">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="py-8 text-center text-muted-foreground">Nenhuma tarefa encontrada</TableCell></TableRow>
                ) : (
                  filtered.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="font-medium">{t.titulo}</TableCell>
                      <TableCell>{t.clients?.razao_social}</TableCell>
                      <TableCell>{t.data_vencimento ? format(new Date(t.data_vencimento), "dd/MM/yyyy") : "—"}</TableCell>
                      <TableCell>
                        <StatusButtons task={t} />
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="sm" className="gap-1 text-xs" onClick={() => openObs(t)}>
                          <MessageSquare className="h-3 w-3" />
                          {(t as any).observacoes ? "Ver" : "Adicionar"}
                        </Button>
                      </TableCell>
                      <TableCell>{getUrgencyBadge(t)}</TableCell>
                      <TableCell>
                        {t.comprovante_url ? (
                          <a href={t.comprovante_url} target="_blank" rel="noopener noreferrer" className="text-sm text-primary underline">Ver comprovante</a>
                        ) : (
                          <Button variant="outline" size="sm" onClick={() => setUploadTask(t)}>
                            <Upload className="mr-1 h-3.5 w-3.5" /> Upload
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Observations dialog */}
      <Dialog open={!!editingObs} onOpenChange={() => setEditingObs(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Observações</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{tasks.find((t) => t.id === editingObs)?.titulo}</p>
          <Textarea
            value={obsText}
            onChange={(e) => setObsText(e.target.value)}
            placeholder="Digite suas observações sobre esta tarefa..."
            rows={4}
          />
          <Button
            onClick={() => editingObs && saveObsMutation.mutate({ taskId: editingObs, obs: obsText })}
            disabled={saveObsMutation.isPending}
          >
            {saveObsMutation.isPending ? "Salvando..." : "Salvar Observação"}
          </Button>
        </DialogContent>
      </Dialog>

      {/* Upload dialog */}
      <Dialog open={!!uploadTask} onOpenChange={() => setUploadTask(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enviar Comprovante</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{uploadTask?.titulo}</p>
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            className="mt-4"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file && uploadTask) uploadMutation.mutate({ taskId: uploadTask.id, file });
            }}
          />
          {uploadMutation.isPending && <p className="text-sm text-muted-foreground">Enviando...</p>}
        </DialogContent>
      </Dialog>
    </div>
  );
}

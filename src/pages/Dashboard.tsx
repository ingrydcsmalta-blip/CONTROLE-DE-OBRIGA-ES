import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CheckCircle2, Clock, ListChecks } from "lucide-react";
import { format, isToday, isBefore, startOfToday } from "date-fns";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";

const statusColors: Record<string, string> = {
  pendente: "hsl(38, 92%, 50%)",
  em_andamento: "hsl(250, 65%, 55%)",
  revisao: "hsl(172, 60%, 42%)",
  concluida: "hsl(160, 60%, 40%)",
};

const statusLabels: Record<string, string> = {
  pendente: "Pendente",
  em_andamento: "Em Andamento",
  revisao: "Revisão",
  concluida: "Concluída",
};

export default function Dashboard() {
  const { data: tasks = [] } = useQuery({
    queryKey: ["tasks"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tasks")
        .select("*, clients(razao_social)")
        .order("data_vencimento", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  const today = startOfToday();
  const pendentes = tasks.filter((t) => t.status !== "concluida");
  const atrasadas = pendentes.filter((t) => t.data_vencimento && isBefore(new Date(t.data_vencimento), today));
  const vencendoHoje = pendentes.filter((t) => t.data_vencimento && isToday(new Date(t.data_vencimento)));
  const concluidasMes = tasks.filter((t) => {
    if (t.status !== "concluida" || !t.data_conclusao) return false;
    const d = new Date(t.data_conclusao);
    return d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
  });

  const chartData = Object.entries(
    tasks.reduce((acc, t) => {
      acc[t.status] = (acc[t.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>)
  ).map(([status, count]) => ({ status: statusLabels[status] || status, count, fill: statusColors[status] }));

  const criticalTasks = [...atrasadas, ...vencendoHoje].slice(0, 10);

  const stats = [
    { label: "Pendentes", value: pendentes.length, icon: Clock, color: "text-warning" },
    { label: "Vencendo Hoje", value: vencendoHoje.length, icon: AlertTriangle, color: "text-destructive" },
    { label: "Atrasadas", value: atrasadas.length, icon: AlertTriangle, color: "text-destructive" },
    { label: "Concluídas (mês)", value: concluidasMes.length, icon: CheckCircle2, color: "text-success" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{s.label}</CardTitle>
              <s.icon className={`h-5 w-5 ${s.color}`} />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ListChecks className="h-5 w-5" /> Tarefas por Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="status" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {chartData.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-8 text-center text-muted-foreground">Nenhuma tarefa ainda</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-5 w-5 text-destructive" /> Tarefas Críticas
            </CardTitle>
          </CardHeader>
          <CardContent>
            {criticalTasks.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">Nenhuma tarefa crítica 🎉</p>
            ) : (
              <div className="space-y-3">
                {criticalTasks.map((t) => {
                  const isOverdue = t.data_vencimento && isBefore(new Date(t.data_vencimento), today);
                  return (
                    <div key={t.id} className="flex items-center justify-between rounded-lg border p-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{t.titulo}</p>
                        <p className="text-xs text-muted-foreground">{(t as any).clients?.razao_social}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {t.data_vencimento && (
                          <span className="whitespace-nowrap text-xs text-muted-foreground">
                            {format(new Date(t.data_vencimento), "dd/MM/yyyy")}
                          </span>
                        )}
                        <Badge variant={isOverdue ? "destructive" : "default"} className={isOverdue ? "" : "bg-warning text-warning-foreground"}>
                          {isOverdue ? "Atrasada" : "Hoje"}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

import type { Tables } from "@/integrations/supabase/types";

type Obligation = Tables<"obligations">;

export interface GeneratedTask {
  titulo: string;
  descricao: string | null;
  obligation_id: string;
  data_vencimento: string | null;
  client_id: string;
  user_id: string;
}

function normalizeCity(city: string): string {
  return city
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export function generateTasksForClient(
  clientId: string,
  userId: string,
  regime: string,
  atividade: string,
  obligations: Obligation[],
  cidade?: string
): GeneratedTask[] {
  const tasks: GeneratedTask[] = [];
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-indexed

  const normalizedCidade = cidade ? normalizeCity(cidade) : null;

  const matchingObligations = obligations.filter((o) => {
    if (o.regime !== regime) return false;
    if (o.atividade_required && o.atividade_required !== atividade) return false;
    // Se a obrigação tem municípios restritos, verifica se o cliente está na lista
    if (o.municipios && o.municipios.length > 0) {
      if (!normalizedCidade) return false;
      const match = o.municipios.some(
        (m) => normalizeCity(m) === normalizedCidade
      );
      if (!match) return false;
    }
    return true;
  });

  for (const obligation of matchingObligations) {
    if (obligation.recorrencia === "mensal") {
      for (let i = 0; i < 12; i++) {
        const month = (currentMonth + i) % 12;
        const year = currentYear + Math.floor((currentMonth + i) / 12);
        const day = obligation.dia_vencimento || 15;
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const actualDay = Math.min(day, daysInMonth);
        const dueDate = new Date(year, month, actualDay);

        tasks.push({
          titulo: `${obligation.nome} - ${String(month + 1).padStart(2, "0")}/${year}`,
          descricao: obligation.descricao,
          obligation_id: obligation.id,
          data_vencimento: dueDate.toISOString().split("T")[0],
          client_id: clientId,
          user_id: userId,
        });
      }
    } else if (obligation.recorrencia === "anual") {
      const month = (obligation.mes_vencimento || 3) - 1;
      let year = currentYear;
      if (month < currentMonth) year++;
      const dueDate = new Date(year, month, 28);

      tasks.push({
        titulo: `${obligation.nome} - ${year}`,
        descricao: obligation.descricao,
        obligation_id: obligation.id,
        data_vencimento: dueDate.toISOString().split("T")[0],
        client_id: clientId,
        user_id: userId,
      });
    } else {
      // continuo - no fixed date
      tasks.push({
        titulo: obligation.nome,
        descricao: obligation.descricao,
        obligation_id: obligation.id,
        data_vencimento: null,
        client_id: clientId,
        user_id: userId,
      });
    }
  }

  return tasks;
}

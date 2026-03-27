
# TaxControl SaaS — Plano de Implementação

## 1. Configuração do Backend (Lovable Cloud)
- Habilitar Lovable Cloud para banco de dados, autenticação e storage
- Configurar autenticação simples (email/senha) sem papéis por enquanto
- Criar buckets de storage para upload de comprovantes (PDFs/protocolos)

## 2. Banco de Dados — Tabelas Principais
- **clients** — Razão Social, CNPJ, Inscrição Estadual, Inscrição Municipal, Cidade, UF, Regime Tributário (MEI/Simples/Presumido), Atividade Econômica (Comércio/Serviço), user_id
- **obligations** — Template de obrigações por regime (DAS, DASN-SIMEI, SPED, EFD, etc.) com recorrência e regras de vencimento
- **tasks** — Tarefas geradas automaticamente: client_id, obligation_id, título, status (pendente/em_andamento/revisao/concluida), data_vencimento, data_conclusão, comprovante_url, user_id
- **audit_logs** — Quem alterou o status, quando, de qual para qual
- RLS policies para isolamento por user_id

## 3. Geração Automática de Tarefas
- Ao cadastrar um cliente com regime + atividade, gerar automaticamente 12 meses de tarefas baseadas na matriz de obrigações do PRD
- Lógica condicional: SPED ICMS/IPI só aparece se regime = Presumido E atividade = Comércio

## 4. Páginas e Componentes

### Login/Cadastro
- Tela de login e registro simples com email/senha

### Dashboard Principal
- Cards resumo: total pendentes, vencendo hoje, atrasadas, concluídas no mês
- Gráfico de tarefas por status
- Lista de "Tarefas Críticas" (vencendo hoje e atrasadas)

### Gestão de Clientes
- Listagem com busca e filtro por regime
- Formulário CRUD completo com validação de CNPJ
- Ao salvar novo cliente, gerar tarefas automaticamente

### Painel de Tarefas (Toggle Kanban/Lista)
- **Kanban**: Colunas Pendente → Em Andamento → Revisão → Concluída com drag-and-drop
- **Lista/Tabela**: Tabela com colunas sortáveis e badges de status
- Toggle para alternar entre as duas views
- Filtros: por regime, por vencimento, por status, "Tarefas Críticas"
- Upload de comprovante (PDF) em cada tarefa
- Registro automático no audit_log a cada mudança de status

## 5. Notificações por E-mail
- Configurar domínio de e-mail via Lovable
- Template de e-mail "Lembrete de Vencimento" — enviado 48h antes da data de vencimento
- Edge Function com cron job para verificar tarefas vencendo em 48h e disparar e-mails

## 6. Design e UX
- Interface em português (PT-BR)
- Design limpo e profissional com cores corporativas (azul marinho + branco)
- Responsivo para uso em desktop e tablets
- Badges coloridos para status (vermelho=atrasada, amarelo=vencendo, verde=concluída)
- Toast notifications para ações do usuário

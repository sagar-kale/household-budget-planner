// ─── Enums ───────────────────────────────────────────────────────────────────

export type TransactionType = 'INCOME' | 'EXPENSE';
export type CategoryType = 'INCOME' | 'EXPENSE';

// ─── Auth ────────────────────────────────────────────────────────────────────

export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  name: string;
}

// ─── Categories ──────────────────────────────────────────────────────────────

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: CategoryType;
  isSavings?: boolean;
  householdId: string;
}

// ─── Accounts ────────────────────────────────────────────────────────────────

export type AccountType = 'PERSONAL' | 'JOINT';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  color: string;
  householdId: string;
  createdAt: string;
}

export interface CreateAccountRequest {
  name: string;
  type: AccountType;
  color?: string;
}

export interface UpdateAccountRequest {
  name?: string;
  color?: string;
}

// ─── Transactions ────────────────────────────────────────────────────────────

export interface Transaction {
  id: string;
  amount: number;
  description: string;
  date: string;
  type: TransactionType;
  tags: string[];
  categoryId: string;
  category?: Category;
  householdId: string;
  createdAt: string;
  accountId?: string;
  account?: Account;
}

export interface CreateTransactionRequest {
  amount: number;
  description: string;
  date: string;
  type: TransactionType;
  categoryId: string;
  tags?: string[];
  accountId?: string;
}

export interface UpdateTransactionRequest extends Partial<CreateTransactionRequest> {}

// ─── Budgets ─────────────────────────────────────────────────────────────────

export interface Budget {
  id: string;
  amount: number;
  spent: number;
  month: number;
  year: number;
  categoryId: string;
  category?: Category;
  householdId: string;
}

export interface CreateBudgetRequest {
  amount: number;
  categoryId: string;
  month: number;
  year: number;
}

// ─── Analytics ───────────────────────────────────────────────────────────────

export interface MonthlySummary {
  month: number;
  year: number;
  totalIncome: number;
  totalExpenses: number;
  savingsTransfers: number;
  netSavings: number;
  savingsRate: number;
  byCategory: CategorySummary[];
}

export interface CategorySummary {
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon?: string;
  total: number;
  budgeted?: number;
  percentOfBudget?: number;
}

export interface TrendPoint {
  month: number;
  year: number;
  income: number;
  expenses: number;
  savings: number;
}

// ─── AI ──────────────────────────────────────────────────────────────────────

export interface AISummaryResponse {
  summary: string;
  month: number;
  year: number;
}

export interface AIInsight {
  type: 'warning' | 'info' | 'success';
  title: string;
  description: string;
  categoryId?: string;
}

export interface AIInsightsResponse {
  insights: AIInsight[];
}

export interface AIRecommendation {
  category: string;
  current: number;
  recommended: number;
  reason: string;
}

export interface AIRecommendationsResponse {
  recommendations: AIRecommendation[];
  summary: string;
}

export interface AIChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface AIChatRequest {
  message: string;
  history: AIChatMessage[];
}

export interface AIChatResponse {
  message: string;
}

// ─── PDF Import ──────────────────────────────────────────────────────────────

export interface ExtractedTransaction {
  date: string;
  description: string;
  amount: number;
  type: TransactionType;
  suggestedCategoryId?: string;
  suggestedCategoryName?: string;
  accountId?: string;
}

export interface ImportStatementResponse {
  sessionId: string;
  transactions: ExtractedTransaction[];
  filename: string;
  count: number;
}

export interface ImportLog {
  id: string;
  filename: string;
  transactionCount: number;
  status: 'success' | 'failed';
  createdAt: string;
}

// ─── Pagination ──────────────────────────────────────────────────────────────

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

// ─── API Errors ──────────────────────────────────────────────────────────────

export interface ApiError {
  message: string;
  errors?: Record<string, string[]>;
}

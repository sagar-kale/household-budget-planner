import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { ExtractedTransaction } from '@budget-planner/shared';

type ImportStep = 'idle' | 'uploading' | 'reviewing' | 'done';

interface ImportState {
  step: ImportStep;
  sessionId: string | null;
  transactions: ExtractedTransaction[];
  filename: string;
  error: string | null;
  selectedAccountId: string | null;
}

const initialState: ImportState = {
  step: 'idle',
  sessionId: null,
  transactions: [],
  filename: '',
  error: null,
  selectedAccountId: null,
};

const importSlice = createSlice({
  name: 'import',
  initialState,
  reducers: {
    setUploading(state) {
      state.step = 'uploading';
      state.error = null;
    },
    setReviewing(state, action: PayloadAction<{ sessionId: string; transactions: ExtractedTransaction[]; filename: string }>) {
      state.step = 'reviewing';
      state.sessionId = action.payload.sessionId;
      state.transactions = action.payload.transactions;
      state.filename = action.payload.filename;
    },
    updateTransaction(state, action: PayloadAction<{ index: number; transaction: ExtractedTransaction }>) {
      state.transactions[action.payload.index] = action.payload.transaction;
    },
    setDone(state) {
      state.step = 'done';
    },
    reset(state) {
      state.step = 'idle';
      state.sessionId = null;
      state.transactions = [];
      state.filename = '';
      state.error = null;
    },
    setError(state, action: PayloadAction<string>) {
      state.step = 'idle';
      state.error = action.payload;
    },
    setSelectedAccount(state, action: PayloadAction<string | null>) {
      state.selectedAccountId = action.payload;
    },
  },
});

export const { setUploading, setReviewing, updateTransaction, setDone, reset, setError, setSelectedAccount } = importSlice.actions;
export default importSlice.reducer;

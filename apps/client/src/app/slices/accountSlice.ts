import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Account } from '@budget-planner/shared';

interface AccountState {
  accounts: Account[];
  activeAccountId: string | null; // null = all accounts (consolidated view)
}

const initialState: AccountState = {
  accounts: [],
  activeAccountId: null,
};

const accountSlice = createSlice({
  name: 'account',
  initialState,
  reducers: {
    setAccounts(state, action: PayloadAction<Account[]>) {
      state.accounts = action.payload;
    },
    setActiveAccount(state, action: PayloadAction<string | null>) {
      state.activeAccountId = action.payload;
    },
  },
});

export const { setAccounts, setActiveAccount } = accountSlice.actions;
export default accountSlice.reducer;

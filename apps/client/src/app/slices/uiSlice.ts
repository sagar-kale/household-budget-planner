import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface UIState {
  sidebarOpen: boolean;
  activeMonth: number;
  activeYear: number;
  theme: 'light' | 'dark';
}

const initialState: UIState = {
  sidebarOpen: true,
  activeMonth: new Date().getMonth() + 1,
  activeYear: new Date().getFullYear(),
  theme: 'light',
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleSidebar(state) {
      state.sidebarOpen = !state.sidebarOpen;
    },
    setActiveMonth(state, action: PayloadAction<{ month: number; year: number }>) {
      state.activeMonth = action.payload.month;
      state.activeYear = action.payload.year;
    },
    setTheme(state, action: PayloadAction<'light' | 'dark'>) {
      state.theme = action.payload;
    },
  },
});

export const { toggleSidebar, setActiveMonth, setTheme } = uiSlice.actions;
export default uiSlice.reducer;

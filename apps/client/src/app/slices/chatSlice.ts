import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { AIChatMessage } from '@budget-planner/shared';

interface ChatState {
  history: AIChatMessage[];
  isLoading: boolean;
  currentMessage: string;
}

const initialState: ChatState = {
  history: [],
  isLoading: false,
  currentMessage: '',
};

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    addMessage(state, action: PayloadAction<AIChatMessage>) {
      state.history.push(action.payload);
    },
    setLoading(state, action: PayloadAction<boolean>) {
      state.isLoading = action.payload;
    },
    setCurrentMessage(state, action: PayloadAction<string>) {
      state.currentMessage = action.payload;
    },
    clearHistory(state) {
      state.history = [];
    },
  },
});

export const { addMessage, setLoading, setCurrentMessage, clearHistory } = chatSlice.actions;
export default chatSlice.reducer;

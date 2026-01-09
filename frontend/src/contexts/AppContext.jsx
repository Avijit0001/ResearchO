import { createContext, useContext, useReducer, useEffect } from 'react';

const AppContext = createContext();

// Initial state
const initialState = {
  documents: [],
  chatHistory: [],
  toasts: [],
  activeSection: 'home',
  isLoading: false,
  error: null,
};

// Action types
const actionTypes = {
  SET_ACTIVE_SECTION: 'SET_ACTIVE_SECTION',
  ADD_DOCUMENT: 'ADD_DOCUMENT',
  REMOVE_DOCUMENT: 'REMOVE_DOCUMENT',
  ADD_CHAT_MESSAGE: 'ADD_CHAT_MESSAGE',
  CLEAR_CHAT_HISTORY: 'CLEAR_CHAT_HISTORY',
  SET_LOADING: 'SET_LOADING',
  SET_ERROR: 'SET_ERROR',
  CLEAR_ERROR: 'CLEAR_ERROR',
  ADD_TOAST: 'ADD_TOAST',
  REMOVE_TOAST: 'REMOVE_TOAST',
  LOAD_FROM_STORAGE: 'LOAD_FROM_STORAGE',
};

// Reducer
function appReducer(state, action) {
  switch (action.type) {
    case actionTypes.SET_ACTIVE_SECTION:
      return { ...state, activeSection: action.payload };

    case actionTypes.ADD_DOCUMENT:
      const newDocuments = [...state.documents, action.payload];
      localStorage.setItem('researcho_documents', JSON.stringify(newDocuments));
      return { ...state, documents: newDocuments };

    case actionTypes.REMOVE_DOCUMENT:
      const filteredDocuments = state.documents.filter(
        doc => doc.id !== action.payload
      );
      localStorage.setItem('researcho_documents', JSON.stringify(filteredDocuments));
      return { ...state, documents: filteredDocuments };

    case actionTypes.ADD_CHAT_MESSAGE:
      const newChatHistory = [...state.chatHistory, action.payload];
      localStorage.setItem('researcho_chat', JSON.stringify(newChatHistory));
      return { ...state, chatHistory: newChatHistory };

    case actionTypes.CLEAR_CHAT_HISTORY:
      localStorage.setItem('researcho_chat', JSON.stringify([]));
      return { ...state, chatHistory: [] };

    case actionTypes.SET_LOADING:
      return { ...state, isLoading: action.payload };

    case actionTypes.SET_ERROR:
      return { ...state, error: action.payload };

    case actionTypes.CLEAR_ERROR:
      return { ...state, error: null };

    case actionTypes.ADD_TOAST:
      const newToast = { ...action.payload, id: action.payload.id || Date.now() };
      return { ...state, toasts: [...state.toasts, newToast] };

    case actionTypes.REMOVE_TOAST:
      return { ...state, toasts: state.toasts.filter(t => t.id !== action.payload) };

    case actionTypes.LOAD_FROM_STORAGE:
      return {
        ...state,
        documents: action.payload.documents || [],
        chatHistory: action.payload.chatHistory || [],
      };

    default:
      return state;
  }
}

// Provider component
export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(appReducer, initialState);

  // Load from localStorage on mount
  useEffect(() => {
    const documents = JSON.parse(localStorage.getItem('researcho_documents') || '[]');
    const chatHistory = JSON.parse(localStorage.getItem('researcho_chat') || '[]');
    dispatch({
      type: actionTypes.LOAD_FROM_STORAGE,
      payload: { documents, chatHistory },
    });
  }, []);

  const value = {
    ...state,
    dispatch,
    actions: {
      setActiveSection: (section) => dispatch({ type: actionTypes.SET_ACTIVE_SECTION, payload: section }),
      addDocument: (document) => dispatch({ type: actionTypes.ADD_DOCUMENT, payload: document }),
      removeDocument: (id) => dispatch({ type: actionTypes.REMOVE_DOCUMENT, payload: id }),
      addChatMessage: (message) => dispatch({ type: actionTypes.ADD_CHAT_MESSAGE, payload: message }),
      clearChatHistory: () => dispatch({ type: actionTypes.CLEAR_CHAT_HISTORY }),
      setLoading: (loading) => dispatch({ type: actionTypes.SET_LOADING, payload: loading }),
      setError: (error) => dispatch({ type: actionTypes.SET_ERROR, payload: error }),
      clearError: () => dispatch({ type: actionTypes.CLEAR_ERROR }),
      addToast: (toast) => {
        const id = toast.id || Date.now();
        dispatch({ type: actionTypes.ADD_TOAST, payload: { ...toast, id } });
        // Auto-remove toast after 5 seconds
        setTimeout(() => dispatch({ type: actionTypes.REMOVE_TOAST, payload: id }), 5000);
      },
      removeToast: (id) => dispatch({ type: actionTypes.REMOVE_TOAST, payload: id }),
    },
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

// Custom hook
export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
}


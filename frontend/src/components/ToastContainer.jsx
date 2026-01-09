import { useEffect, useState } from 'react';
import { useApp } from '../contexts/AppContext';
import Toast from './Toast';
import './Toast.css';

function ToastContainer() {
  const { error, toasts: contextToasts, actions } = useApp();
  const [localToasts, setLocalToasts] = useState([]);

  useEffect(() => {
    if (error) {
      const newToast = {
        id: Date.now(),
        message: error,
        type: 'error',
      };
      setLocalToasts((prev) => [...prev, newToast]);
    }
  }, [error]);

  const handleClose = (id, isContextToast = false) => {
    if (isContextToast) {
      actions.removeToast(id);
    } else {
      setLocalToasts((prev) => {
        const filtered = prev.filter((toast) => toast.id !== id);
        if (filtered.length === 0) {
          actions.clearError();
        }
        return filtered;
      });
    }
  };

  // Combine local toasts with context toasts
  const allToasts = [
    ...localToasts.map(t => ({ ...t, isContext: false })),
    ...(contextToasts || []).map(t => ({ ...t, isContext: true }))
  ];

  return (
    <div className="toast-container">
      {allToasts.map((toast) => (
        <Toast
          key={toast.id}
          message={toast.message}
          type={toast.type}
          onClose={() => handleClose(toast.id, toast.isContext)}
        />
      ))}
    </div>
  );
}

export default ToastContainer;


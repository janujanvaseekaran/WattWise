import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import PhoneControllerPage from './components/PhoneControllerPage.jsx';
import './styles.css';

// The engine owns a single requestAnimationFrame loop, so the tree is mounted
// once (no StrictMode double-mount) to keep exactly one simulation running.
const container = document.getElementById('root');
const isPhoneController = window.location.pathname.replace(/\/+$/, '') === '/phone';
createRoot(container).render(isPhoneController ? <PhoneControllerPage /> : <App />);

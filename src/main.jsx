import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './style.css';

// StrictMode ataylab ishlatilmagan: u effektni ikki marta ishga tushirib,
// o'yinni (WebGL) va tarmoq ulanishini ikki marta yaratib yuborardi.
createRoot(document.getElementById('root')).render(<App />);
